#!/usr/bin/env python3
"""Prepare and qualify a bounded corpus through the existing paired ReDown CLI."""
import argparse
import hashlib
import json
import os
from collections import Counter
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
LAB = ROOT / '11.25.2026' / 'live-python-lab' / 'python'
SCHEMA = 'redown.campaign-007-corpus/1'
SIZES = (0, 4096, 256 * 1024, 2 * 1024**2, 8 * 1024**2, 64 * 1024, 32 * 1024, 512 * 1024)
MAX_FILES = 2000
MAX_BYTES = 3 * 1024**3
sys.path.insert(0, str(LAB))
from redown_live_lab.download_output import verify_disk
from redown_live_lab.errors import LabError
from redown_live_lab.evidence import Journal, document
from redown_live_lab.inventory import ordinary_directory, relative_path
from redown_live_lab.owner_campaign import download_outcomes, load_plan, receipt_copy


def prepare(root, seed, count):
    if not 1 <= count <= MAX_FILES or not 0 <= seed <= 2**64-1:
        raise ValueError('Choose 1–2000 files and a nonnegative 64-bit seed.')
    sizes = [SIZES[index % len(SIZES)] for index in range(count)]
    if sum(sizes) > MAX_BYTES:
        raise ValueError('Generated data must fit within 3 GiB.')
    ordinary_directory(root.parent)
    root.mkdir(mode=0o700)
    (root / 'input').mkdir(mode=0o700)
    rows = []
    for index, size in enumerate(sizes):
        path = f'{index//100:03d}/{index:06d}.bin'
        raw = hashlib.shake_256(f'{SCHEMA}/{seed}/{index}'.encode('ascii')).digest(size)
        output = root / 'input' / path
        output.parent.mkdir(exist_ok=True)
        with output.open('xb') as handle:
            handle.write(raw)
        rows.append({'path': path, 'bytes': size, 'sha256': hashlib.sha256(raw).hexdigest()})
    manifest = root / 'manifest.json'
    document(manifest, {'schema': SCHEMA, 'seed': seed, 'bytes': sum(sizes), 'files': rows,
                        'sizeDistribution': dict(Counter(map(str, sizes)))})
    print(manifest)


def load(path):
    return json.loads(path.read_text(encoding='utf-8'))


def corpus(path):
    manifest = load(path)
    rows = manifest['files']
    expected = {relative_path(row['path']): row for row in rows}
    if (manifest['schema'] != SCHEMA or not 1 <= len(expected) == len(rows) <= MAX_FILES
            or sum(row['bytes'] for row in rows) != manifest['bytes'] or manifest['bytes'] > MAX_BYTES):
        raise ValueError('Corpus manifest does not match the bounded Campaign 007 format.')
    return manifest, expected


def verify(root, manifest_path):
    manifest, expected = corpus(manifest_path)
    summary, plan = load(root / 'summary.json'), load_plan(root)
    events = [event for event in Journal(root).rows() if event.get('windowId') == summary['windowId']]
    observed = download_outcomes(plan, events, summary['windowId'])
    count = byte_count = disk_count = disk_bytes = 0
    mismatches, planned_paths = [], set()
    for row in plan['inventory']:
        path = row['remotePath']
        planned_paths.add(path)
        original = expected.get(path)
        if not original or row['sizeBytes'] != original['bytes'] or row['sha256'] not in (None, original['sha256']):
            mismatches.append(path)
            continue
        result = observed.get(row['operationId'], {})
        if result.get('state') != 'PASS':
            continue
        proof = result['readback']
        if proof.get('clientSha256') != original['sha256']:
            mismatches.append(path)
            continue
        count += 1
        byte_count += original['bytes']
        if proof.get('savedCopy'):
            try:
                verify_disk(receipt_copy(root, proof['savedCopy']), original['bytes'], original['sha256'])
            except (OSError, LabError):
                mismatches.append(path)
            else:
                disk_count += 1
                disk_bytes += original['bytes']
    mismatches.extend(sorted(expected.keys() - planned_paths))
    mode, benchmark = summary['windowMode'], summary['benchmark']
    upload = mode in ('upload', 'round-trip')
    retained = mode in ('download', 'round-trip')
    coverage_complete = not mismatches and count == len(expected) and (not retained or disk_count == count)
    window = benchmark.get('measuredTransferPhaseMs')
    sustained = benchmark['windowSeconds'] == 2700
    if mismatches:
        result = 'FAIL'
    elif sustained:
        pending = summary['statusCounts'].get('PENDING', 0)
        terminal = summary['terminationReason']
        complete_before_cutoff = terminal == 'COMPLETED' and window is not None and window >= 2700000
        reached_deadline = terminal == 'CAMPAIGN_TRANSFER_DEADLINE' and benchmark['cutoffReached']
        result = ('PASS' if (complete_before_cutoff or reached_deadline and pending)
                  and count and (not retained or disk_count == count)
                  and not any(summary['statusCounts'].get(state) for state in ('UNCERTAIN', 'FAIL', 'CANCELLED'))
                  else 'OPEN')
    else:
        result = 'PASS' if coverage_complete and summary['status'] == 'PASS' else 'PARTIAL'
    evidence = {'schema': 'redown.campaign-007-qualification/1', 'result': result, 'mode': mode,
                'fixtureManifestSha256': hashlib.sha256(manifest_path.read_bytes()).hexdigest(),
                'fixtureSeed': manifest['seed'], 'sizeDistribution': manifest['sizeDistribution'],
                'plannedFiles': len(expected), 'plannedBytes': manifest['bytes'], 'benchmark': benchmark,
                'terminationReason': summary['terminationReason'], 'window': summary['windowId'],
                'policy': summary['preflight']['policy'], 'environment': summary['preflight']['environment'],
                'usage': summary['usage'], 'resources': summary['resourceEvidence'],
                'attempts': dict(Counter(event['direction'] for event in events if event['event'] == 'attemptStarted')),
                'outcomes': summary['statusCounts'], 'mismatchedPaths': sorted(set(mismatches)),
                'uploadFinalSha256': {'files': count if upload else 0, 'bytes': byte_count if upload else 0},
                'remoteReadSha256': {'files': count, 'bytes': byte_count},
                'localReopenedSha256': {'files': disk_count, 'bytes': disk_bytes}}
    return evidence


def run(args):
    manifest, expected = corpus(args.manifest)
    generated_input = args.manifest.resolve().parent / 'input'
    sustained = args.profile == 'sustained'
    if not sustained and len(expected) > 8:
        raise ValueError('Smoke is limited to eight files. Prepare a smoke corpus or select sustained.')
    window, execution, audit = (2700, 3300, 300) if sustained else (30, 90, 30)
    command = ['--live', '--approve-cost-usd', args.approve_cost_usd, '--output', args.output,
               '--authorization-minutes', '65' if sustained else '5', '--concurrency', '1',
               '--execution', 'timed', '--active-transfer-window', '--benchmark-seconds', str(window),
               '--execution-seconds', str(execution), '--audit-seconds', str(audit),
               '--expect-files', str(len(expected))]
    if args.mode == 'download':
        command = ['download-selection', '--retain-downloads', *command]
        if args.download_to:
            command.extend(('--download-to', str(args.download_to)))
    else:
        for path, row in expected.items():
            verify_disk(generated_input / path, row['bytes'], row['sha256'])
        command = ['campaign', '--input', str(generated_input), '--verification', 'sha256',
                   '--operations', args.mode, *command]
        if args.mode == 'round-trip':
            command.append('--retain-downloads')
    env = {**os.environ, 'PYTHONPATH': str(LAB)}
    child = subprocess.run([sys.executable, '-B', '-m', 'redown_live_lab', *command],
                           env=env, stdout=subprocess.PIPE, text=True, check=False)
    try:
        completed = json.loads(child.stdout)
    except ValueError:
        print(child.stdout, end='')
        return child.returncode or 2
    if 'receiptBundle' not in completed:
        print(child.stdout, end='')
        return child.returncode or 2
    receipt = Path(completed['receiptBundle'])
    if not (receipt / 'summary.json').is_file():
        print(child.stdout, end='')
        return child.returncode or 2
    evidence = verify(receipt, args.manifest)
    result_path = receipt / 'window-receipts' / evidence['window'] / 'campaign-007-qualification.json'
    document(result_path, evidence)
    print(json.dumps({'result': evidence['result'], 'qualification': str(result_path), 'receiptBundle': str(receipt),
                      'fixtureBytes': manifest['bytes']}))
    return 0 if evidence['result'] == 'PASS' else child.returncode or 2


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest='command', required=True)
    make = commands.add_parser('prepare', help='Create a new deterministic local corpus without network access.')
    make.add_argument('root', type=Path)
    make.add_argument('--seed', type=int, default=7)
    make.add_argument('--files', type=int, default=8)
    execute = commands.add_parser('run', help='Use an independently authorized paired Chrome scope.')
    execute.add_argument('mode', choices=('upload', 'download', 'round-trip'))
    execute.add_argument('--manifest', type=Path, required=True)
    execute.add_argument('--profile', choices=('smoke', 'sustained'), default='smoke')
    execute.add_argument('--output', default='campaign-007')
    execute.add_argument('--download-to', type=Path)
    execute.add_argument('--live', action='store_true', required=True)
    execute.add_argument('--approve-cost-usd', required=True)
    audit = commands.add_parser('verify', help='Reopen retained bytes and compare with the independent corpus manifest.')
    audit.add_argument('--run', type=Path, required=True)
    audit.add_argument('--manifest', type=Path, required=True)
    args = parser.parse_args()
    if args.command == 'prepare':
        prepare(args.root, args.seed, args.files)
    elif args.command == 'run':
        return run(args)
    else:
        evidence = verify(args.run, args.manifest)
        print(json.dumps(evidence, indent=2, ensure_ascii=False))
        return 0 if evidence['result'] == 'PASS' else 2
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
