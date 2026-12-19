"""Reconcile the exact Campaign 007 packages and validate a separate candidate index."""
import argparse
import json
from pathlib import Path
import runpy

import source_index as source

BASELINE = 'd82902fe4e1ab608644efc1b4fc0b64d471f9d0a'
REFERENCE = runpy.run_path(str(source.HERE / 'campaign-006-snapshot.py'))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('baseline', type=Path)
    parser.add_argument('candidate', type=Path)
    parser.add_argument('revision')
    parser.add_argument('--index', type=Path)
    args = parser.parse_args()
    baseline, candidate = args.baseline.resolve(), args.candidate.resolve()
    exact_package = REFERENCE['exact_package']
    before_files, before_hashes, before = exact_package(baseline, BASELINE)
    after_files, after_hashes, after = exact_package(candidate, args.revision, '1.0.11', '3.35.11')
    changes = {path.decode() for path in source.git('diff', '--name-only', '-z', BASELINE, args.revision,
                                                   root=candidate).split(b'\0') if path}
    package_changes = {name for name in before_hashes.keys() | after_hashes.keys()
                       if before_hashes.get(name) != after_hashes.get(name)}
    expected = {path for path in changes if path.startswith(source.COPIED)} | {'manifest.json', 'src/build-info.mjs'}
    if package_changes != expected:
        raise ValueError(f'Package delta differs from tracked inputs. Missing {expected-package_changes}, extra {package_changes-expected}')
    manifest_before, manifest_after = (json.loads(data['manifest.json']) for data in (before_files, after_files))
    for manifest in (manifest_before, manifest_after):
        del manifest['version'], manifest['version_name']
    if (manifest_before != manifest_after or before_files['api-tools.json'] != after_files['api-tools.json']
            or before['build']['workerCodeDigest'] != after['build']['workerCodeDigest']):
        raise ValueError('Manifest permissions, API schema or Worker bytes changed')
    facts = REFERENCE['build_snapshot'](candidate, args.revision, after_hashes, args.index)
    print(json.dumps({'schemaVersion': 1, 'status': 'PASS', 'baseline': before, 'candidate': after,
                      'changedFiles': sorted(changes), 'changedPackageMembers': sorted(package_changes),
                      'memberHashes': {name: {'baseline': before_hashes.get(name), 'candidate': after_hashes.get(name)}
                                       for name in sorted(package_changes)},
                      'sourceIndex': {key: value for key, value in facts.items() if not isinstance(value, list)}}, indent=2))


if __name__ == '__main__':
    main()
