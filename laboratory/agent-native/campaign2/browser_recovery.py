"""Orchestrate exact existing continuity/strict cohort in disposable worktrees."""
import argparse
import json
import os
from pathlib import Path
import signal
import subprocess
import sys
from tempfile import mkdtemp
import shutil
import time

root = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(root/'laboratory/agent-native'))
from campaign2.runner import git, sha, snapshot
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--evidence-dir", type=Path, required=True)
evidence = parser.parse_args().evidence_dir.resolve()
if root in evidence.parents or evidence == root or evidence.exists():
    raise ValueError("Supply a new absolute evidence directory outside the checkout")
if not (root / "node_modules/playwright-core/package.json").is_file():
    raise ValueError("Install the project's pinned dependencies with npm ci")
evidence.mkdir()
fixture = Path(mkdtemp(prefix='isolated-', dir=evidence))
temp = Path(mkdtemp(prefix='c2c-ii-', dir='/tmp'))
archives = json.loads((root/'laboratory/agent-native/evidence/graft-4-i2/recovery.json').read_text())['archives']
revisions = {'base': 'fd22de6fd0573eeca6cdcff5d2dfd4112d146cc4',
             'incoming': '987fe3d4c228443814f7a1f2206c15a64f14d1fe',
             'candidate': '6602927b5a40db3ca77ec33bb0a09e8f2689dc4d', **archives}
worktrees = {}
before = {}
results = {}
changed = ['scripts/test-current-recovery-browser.mjs','tests/current-recovery-browser.mjs',
           'laboratory/agent-native/graft4-current-upgrade-probe.mjs']

def attempt(name, argv):
    subprocess.run(['/usr/bin/chromium','--version'],check=True,timeout=10)
    env = {'PATH': os.environ['PATH'], 'HOME': str(temp), 'TMPDIR': str(temp),
           'C2C_RECOVERY_EVIDENCE': str(evidence/'strict'), 'TZ': 'UTC', 'LANG': 'C.UTF-8'}
    started = time.monotonic()
    with (evidence/(name+'.log')).open('xb') as log, subprocess.Popen(
        argv, cwd=candidate, env=env, stdin=subprocess.DEVNULL, stdout=log, stderr=log,
        start_new_session=True
    ) as process:
        try:
            process.wait(timeout=75)
        except (subprocess.TimeoutExpired, KeyboardInterrupt):
            os.killpg(process.pid, signal.SIGKILL)
            process.wait()
            raise
        finally:
            results[name]={'exit':process.returncode, 'seconds':round(time.monotonic()-started,3),
                           'argv':argv, 'sha256':sha((evidence/(name+'.log')).read_bytes())}

try:
    for label,pin in revisions.items():
        path=fixture/label
        git(root,'worktree','add','--quiet','--detach',str(path),pin)
        worktrees[label]=path
        before[label]=snapshot(path)
        assert before[label]['status']=='' and not before[label]['generatedArtifactPresent']
    (evidence/'before.json').write_text(json.dumps(before,indent=2)+'\n')
    candidate=worktrees['candidate']
    (candidate/'node_modules').symlink_to(root/'node_modules',target_is_directory=True)
    guarded="'--proxy-server=http://127.0.0.1:1','--host-resolver-rules=EXCLUDE 127.0.0.1, EXCLUDE localhost, MAP * ~NOTFOUND'"
    script=candidate/changed[2]
    text=script.read_text()
    owner="headless:true};"
    assert text.count(owner)==1
    script.write_text(text.replace(owner, "headless:true,args:["+guarded+"]};"))
    attempt('continuity',['node',changed[2],*(str(worktrees[key]) for key in ('base','incoming','candidate'))])
    git(candidate,'apply','--check',str(root/'laboratory/agent-native/evidence/graft-4-i2/recovery-historical-seed-experiment.diff'))
    git(candidate,'apply',str(root/'laboratory/agent-native/evidence/graft-4-i2/recovery-historical-seed-experiment.diff'))
    script=candidate/changed[0]
    text=script.read_text().replace("args:['--no-sandbox']", "args:['--no-sandbox',"+guarded+"]")
    for key,edge in {'baseline':'c2c-current-baseline','v012':'c2c-boot-before','ratchet':'c2c-ratchet-baseline','scope':'c2c-agent-scope-baseline'}.items():
        text=text.replace('/tmp/'+edge,str(worktrees[key]))
    script.write_text(text)
    attempt('strict',['node',changed[0]])
finally:
    diffs = {}
    if 'candidate' in worktrees:
        candidate=worktrees['candidate']
        diff=git(candidate,'diff','--binary','--',*changed)
        if diff:
            (evidence/'browser-fixture.diff').write_bytes(diff)
        git(candidate,'restore','--source=HEAD','--worktree','--',*changed)
        dependency=candidate/'node_modules'
        if dependency.is_symlink():
            dependency.unlink()
    after={}
    for key,path in worktrees.items():
        after[key]=snapshot(path)
        diffs[key]=sorted(name for name in before[key] if after[key][name]!=before[key][name])
    profile_paths=sorted(path.name for path in temp.iterdir())
    active = []
    for candidate_process in Path('/proc').glob('[0-9]*/cmdline'):
        try:
            argv = candidate_process.read_bytes().split(b'\0')
        except OSError:
            continue
        if any(arg.startswith(b'--user-data-dir=' + bytes(temp) + b'/') for arg in argv):
            active.append(candidate_process.parent.name)
    if not any(diffs.values()) and not active:
        for path in worktrees.values():
            git(root,'worktree','remove',str(path))
        shutil.rmtree(temp)
        fixture.rmdir()
    receipt={'before':before,'after':after,'differences':diffs,'profileResiduals':profile_paths,
             'activeProfileProcesses':active,'restored':not any(diffs.values()) and not fixture.exists() and not temp.exists(),'attempts':results,
             'network':'127.0.0.1 fixture listener; external fallback sent to closed local proxy; Chromium background DNS disabled',
             'tier':'controlled Chromium IndexedDB; no installed Chrome or live provider',
             'browser':subprocess.check_output(['/usr/bin/chromium','--version'],text=True).strip()}
    (evidence/'restoration.json').write_text(json.dumps(receipt,indent=2)+'\n')
    print(json.dumps({'attempts': results, 'restored': receipt['restored']}, sort_keys=True))

raise SystemExit(int(not receipt['restored'] or any(item['exit'] for item in results.values())))
