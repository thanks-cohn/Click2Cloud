"""Plan and replay allowlisted ReDown fixtures in a bounded read-only Linux namespace."""

import argparse
from hashlib import sha256
import json
import os
from pathlib import Path
import platform
import re
import shutil
import signal
import subprocess
import sys
import tempfile
import time

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from campaign2 import extract, runner as legacy
from campaign3 import pins
import source_index as source

HERE = Path(__file__).resolve().parent
ROOT = source.ROOT
SCOPE = ("src", "extension", "right2cloud-module/src", "tests", "package.json")
BUDGET = {"seconds": 30, "outputBytes": 1048576, "fixtureBytes": 64 * 1024**2, "addressSpaceBytes": 3 * 1024**3, "concurrency": 1}
CUSTOM = {
    "manifest-readback": ("manifest.mjs", "readback"),
    "manifest-replay": ("manifest.mjs", "replay"),
    "native-identity": ("native.mjs", "identity"),
    "native-delivery": ("native.mjs", "delivery"),
}
SLICES = {
    "local-save": ("local-save-downloads", r"^(Chrome acceptance|a worker restart before|A reused Chrome download ID)"),
    "explorer": ("filename-search", r"^(cancellation during|a changed OAuth authority|stalled IndexedDB invalidations)"),
    "notices": ("release-0327", r"^(Verified save notices|A claimed renderer|each window claims)"),
    "recorder": ("recorder", r"^(B09/F08|B07/P07|R07/R08)"),
    "history": ("release-0327", r"^(History V2 defaults|Basic screenshot preview validates)"),
    "python-bridge": ("python-lab-startup", r"^(permission denial|cancelled and stale|worker restart preserves)"),
    "trusted-api": ("final-v3p1", r"^trusted scoped grants"),
    "transfer": ("part1-reliability", r"^(ordinary folder admission|the same exact upload path)"),
    "screenshot-manifest": ("screenshot-manifest", r"^invalid, canceled or stale"),
    "settings-shortcuts": ("release-0320", r"^(canonical shortcut methods|shortcut storage serializes)"),
    "manifest-plan": ("portable-menu-manifest", r"^(concurrent manifest preparation|restart/resume|draft release)"),
}
ROOT_PROFILE = "root-cohort"
INSTRUMENTS = (*CUSTOM, *SLICES, ROOT_PROFILE, "containment")
PAYLOAD = r"""
import os, resource, runpy, socket, sys
interfaces = [line.split(':')[0].strip() for line in open('/proc/net/dev').readlines()[2:]]
if interfaces != ['lo']:
    raise SystemExit('External network interface in fixture namespace')
runpy.run_path('/fixture/laboratory/agent-native/campaign2/runner.py')['restrict']()
try:
    socket.socket()
except PermissionError:
    pass
else:
    raise SystemExit('Socket creation was not denied')
os.execv('/node', ['node', *sys.argv[1:]])
"""


def digest(data):
    return sha256(data).hexdigest()


def tree_digest(directory):
    checksum = sha256()
    for path in sorted(directory.rglob("*")):
        if path.is_symlink():
            raise ValueError("Unexpected symbolic link in isolated fixture")
        if path.is_file():
            checksum.update(source.encode([path.relative_to(directory).as_posix(), digest(path.read_bytes())]))
    return checksum.hexdigest()


def selection(instrument, revision, reviewed=None, *, version_aware=False):
    if instrument not in INSTRUMENTS and reviewed is None:
        raise ValueError("Instrument is outside the allowlist")
    if not re.fullmatch(r"[a-f0-9]{40}", revision) or source.identity(ROOT, revision) != revision:
        raise ValueError("Supply a full immutable revision")
    if reviewed is not None or version_aware:
        from campaign4 import protocol
        protocol.protected_delta(revision)
    else:
        pins.protected_delta(revision)
    if reviewed is not None:
        path, pattern = protocol.reviewed_selection(instrument, reviewed)
        return [path], ["--test", "--test-isolation=none", "--test-reporter=tap", "--test-name-pattern", pattern, path]
    if instrument in SLICES:
        stem, pattern = SLICES[instrument]
        path = f"tests/{stem}.test.mjs"
        return [path], ["--test", "--test-isolation=none", "--test-reporter=tap", "--test-name-pattern", pattern, path]
    if instrument in CUSTOM:
        path, stage = CUSTOM[instrument]
        return [path, "fixture.mjs"], ["tests/campaign-iii-probe.mjs", stage]
    if instrument == ROOT_PROFILE:
        return ["../campaign2/root-probe.mjs"], ["tests/campaign-iii-probe.mjs"]
    return ["containment.mjs"], ["tests/campaign-iii-probe.mjs"]


def prepare(stage, instrument, revision, files, *, tap):
    rows = extract.inventory(revision)
    scope = (*SCOPE, "codex/redown-3.35/manifests") if instrument == "screenshot-manifest" else SCOPE
    if instrument == "remotes-optional-ui":
        scope += ("scripts/build-cluddy-opacity.mjs",)
    paths = [path for path in rows if path in scope or path.startswith(tuple(item + "/" for item in scope))]
    if sum(rows[path][3] or 0 for path in paths) >= BUDGET["fixtureBytes"] or any(rows[path][1] != "blob" for path in paths):
        raise ValueError("Fixture Git inputs exceed the budget or contain non-blob objects")
    archive = subprocess.Popen(["git", "archive", "--format=tar", revision, *scope], cwd=ROOT, stdout=subprocess.PIPE)
    try:
        subprocess.run(["tar", "-xf", "-", "-C", str(stage)], stdin=archive.stdout, check=True, timeout=15)
        if archive.wait(timeout=5):
            raise ValueError("Git archive failed")
    finally:
        archive.stdout.close()
        if archive.poll() is None:
            archive.kill()
            archive.wait()
    dependency = ROOT / "node_modules/fake-indexeddb"
    pin = json.loads(source.git("show", revision + ":package-lock.json"))["packages"]["node_modules/fake-indexeddb"]
    if json.loads((dependency / "package.json").read_bytes())["version"] != pin["version"]:
        raise ValueError("Run npm ci with the pinned lockfile")
    if sum(path.stat().st_size for path in dependency.rglob("*") if path.is_file()) > 4 * 1024**2:
        raise ValueError("Fixture dependency exceeds its budget")
    dependency_digest = tree_digest(dependency)
    shutil.copytree(dependency, stage / "node_modules/fake-indexeddb")
    if tree_digest(stage / "node_modules/fake-indexeddb") != dependency_digest:
        raise ValueError("Fixture dependency differs after copy")
    worker = stage / "laboratory/agent-native/campaign2/runner.py"
    worker.parent.mkdir(parents=True)
    shutil.copyfile(legacy.__file__, worker)
    if not tap:
        script = (HERE / files[0]).read_text()
        if instrument == ROOT_PROFILE:
            owner = (stage / "extension/background.mjs").read_text()
            start = owner.index("async function prepareCloudflareSave(")
            end = owner.index("\nasync function isCurrentCloudflareRoute(", start)
            script += "\n" + owner[start:end]
        (stage / "tests/campaign-iii-probe.mjs").write_text(script)
    if instrument in CUSTOM:
        shutil.copyfile(HERE / files[1], stage / "tests/campaign-iii-fixture.mjs")
    return {"fakeIndexedDB": {"version": pin["version"], "lockIntegrity": pin["integrity"], "treeSha256": dependency_digest},
            "reviewedFiles": {file: digest(((stage if tap else HERE) / file).read_bytes()) for file in files},
            "legacySandboxSha256": digest(Path(legacy.__file__).read_bytes())}


def limits():
    import resource

    resource.setrlimit(resource.RLIMIT_FSIZE, (BUDGET["outputBytes"], BUDGET["outputBytes"]))
    resource.setrlimit(resource.RLIMIT_AS, (BUDGET["addressSpaceBytes"], BUDGET["addressSpaceBytes"]))
    resource.setrlimit(resource.RLIMIT_CPU, (25, 26))
    resource.setrlimit(resource.RLIMIT_CORE, (0, 0))


def sandbox_command(bwrap, node, stage, args):
    return [bwrap, "--unshare-net", "--unshare-pid", "--die-with-parent",
            "--ro-bind", "/usr", "/usr", "--symlink", "usr/lib", "/lib",
            "--symlink", "usr/lib64", "/lib64", "--symlink", "usr/bin", "/bin",
            "--ro-bind", str(Path(node).resolve()), "/node", "--ro-bind", str(stage), "/fixture",
            "--dev", "/dev", "--proc", "/proc", "--dir", "/tmp", "--clearenv",
            "--setenv", "TZ", "UTC", "--setenv", "LANG", "C.UTF-8", "--setenv", "HOME", "/tmp",
            "--chdir", "/fixture", "--", "/usr/bin/python3", "-I", "-c", PAYLOAD,
            "--permission", "--allow-fs-read=/fixture", "--max-old-space-size=384",
            "--disallow-code-generation-from-strings", *args]


def run(instrument, revision, evidence, *, reviewed=None, version_aware=False):
    if platform.system() != "Linux":
        raise legacy.UnsupportedPlatform("Fixture isolation requires Linux")
    try:
        import fcntl
        import resource
    except ImportError as error:
        raise legacy.UnsupportedPlatform("Linux file locks or resource limits are unavailable") from error
    files, args = selection(instrument, revision, reviewed, version_aware=version_aware)
    tap = instrument in SLICES or reviewed is not None
    evidence = evidence.resolve(strict=True)
    if ROOT in (evidence, *evidence.parents) or any(evidence.iterdir()):
        raise ValueError("Supply an empty external evidence directory")
    node = shutil.which("node")
    bwrap = shutil.which("bwrap")
    if not node or not bwrap or not Path("/usr/bin/python3").exists():
        raise ValueError("Linux, Bubblewrap, Node and system Python are required")
    if shutil.disk_usage(evidence).free < 512 * 1024**2:
        raise ValueError("512 MiB free is required before staging")
    receipt = {"schemaVersion": 1, "instrument": instrument, "revision": revision,
               "tree": source.git("rev-parse", revision + "^{tree}").decode().strip(),
               "tier": "controlled", "limits": BUDGET, "invocation": args,
               "node": subprocess.check_output([node, "-v"], text=True, timeout=5).strip(),
               "runnerSha256": digest(Path(__file__).read_bytes())}
    start = time.monotonic()
    output = evidence / "raw.txt"
    with Path(f"/tmp/redown-campaign-iii-{os.getuid()}.lock").open("a") as guard:
        fcntl.flock(guard, fcntl.LOCK_EX | fcntl.LOCK_NB)
        with tempfile.TemporaryDirectory(prefix="fixture-", dir=evidence) as work:
            stage = Path(work)
            receipt["beforeSha256"] = None
            try:
                receipt["inputs"] = prepare(stage, instrument, revision, files, tap=tap)
                receipt["beforeSha256"] = tree_digest(stage)
                command = sandbox_command(bwrap, node, work, args)
                with output.open("xb") as handle, subprocess.Popen(
                    command, stdin=subprocess.DEVNULL, stdout=handle, stderr=handle,
                    preexec_fn=limits, start_new_session=True,
                ) as child:
                    try:
                        receipt["exit"] = child.wait(timeout=BUDGET["seconds"])
                    finally:
                        if child.poll() is None:
                            os.killpg(child.pid, signal.SIGKILL)
                            child.wait()
                text = output.read_text(errors="replace")
                positive = re.search(r"^# pass [1-9][0-9]*$", text, re.MULTILINE) if tap else text.startswith(("{", "["))
                receipt["outcome"] = "pass" if receipt["exit"] == 0 and positive else "fixture-or-isolation-failed"
            except (OSError, ValueError, subprocess.SubprocessError, KeyboardInterrupt) as error:
                receipt.update(outcome="timeout" if isinstance(error, subprocess.TimeoutExpired) else "incomplete",
                               failure=str(error) or type(error).__name__)
            finally:
                receipt["afterSha256"] = tree_digest(stage)
                receipt["restored"] = receipt["beforeSha256"] == receipt["afterSha256"]
        receipt["disposableResourcesRemoved"] = not stage.exists()
    receipt["seconds"] = round(time.monotonic() - start, 4)
    receipt["rawSha256"] = digest(output.read_bytes()) if output.exists() else None
    (evidence / "receipt.json").write_bytes(source.encode(receipt))
    return receipt


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("instrument", choices=INSTRUMENTS)
    parser.add_argument("--revision", required=True)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--plan", action="store_true")
    mode.add_argument("--evidence-dir", type=Path)
    args = parser.parse_args()
    try:
        if args.plan:
            files, invocation = selection(args.instrument, args.revision)
            print(json.dumps({"files": files, "invocation": invocation, "limits": BUDGET,
                              "effects": "synthetic offline read/write in memory; read-only fixture files"}, sort_keys=True))
            return 0
        receipt = run(args.instrument, args.revision, args.evidence_dir)
        print(json.dumps(receipt, sort_keys=True))
        return 0 if receipt["restored"] and receipt["disposableResourcesRemoved"] and receipt["outcome"] == "pass" else 1
    except legacy.UnsupportedPlatform as error:
        print(json.dumps({"status": error.code, "error": str(error)}), file=sys.stderr)
        return 3
    except (OSError, ValueError, subprocess.SubprocessError) as error:
        print(str(error), file=sys.stderr)
        return 3


if __name__ == "__main__":
    raise SystemExit(main())
