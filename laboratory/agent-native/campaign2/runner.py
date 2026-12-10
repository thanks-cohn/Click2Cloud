"""Run explicitly reviewed local fixtures with bounded execution and independent readback."""

import argparse
import ctypes
import hashlib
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

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
INCOMING = "987fe3d4c228443814f7a1f2206c15a64f14d1fe"
HASHES = {
    "extension/background.mjs": "80fb99ede047891bb5525cdcec747662ee0576885163203792f161974d4fb2e5",
    "tests/portable-menu-manifest.test.mjs": "90e81aeb6fe5d7ffadd10ea47aea4ac5a54726d6215aca3469b66a8d0bb595a6",
    "tests/native-menu-lifecycle.test.mjs": "3165edcc4d0f5291852f7f5f11968c3e03f0ad7cf4d521d1e8ffe6eb060f51e4",
    "tests/screenshot.test.mjs": "64c2e1d7f3d9c65afe3a9cac14e061841e750658587d6ed712d394f10f205502",
    "tests/fixtures/screenshot-worker.mjs": "162eaa98cd26f83a058812eacc1a0cf053e1ffb9ad3fe9b0519ffab49c968855",
    "tests/part1-reliability.test.mjs": "571f1aaae00110f742789347f99ec9fdadb9ecc63f2340c5e757059346509300",
    "tests/basic-providers.test.mjs": "f2f8f254230232ba5faf08e9220b540a9b476542076007f1a4dc15dc853564bc",
}
SLICES = {
    "native": ("tests/native-menu-lifecycle.test.mjs", "^P0 100, 500 and 1000 native clicks"),
    "receipt": ("tests/part1-reliability.test.mjs", "^an accepted receipt download survives"),
    "screenshot": ("tests/screenshot.test.mjs", "^(Both browser commands|committed cloud after remote authorization loss|Screenshot S02)"),
    "basic": ("tests/basic-providers.test.mjs", "^(Dropbox sessions append|OneDrive uses exact known total|Google refuses untrusted session)"),
}
INSTRUMENTS = ("manifest", "cloudflare", *SLICES, "abort")
PROBE = "tests/campaign-ii-temporary-probe.mjs"
SOURCE_SCOPE = ("src", "extension", "right2cloud-module/src", "tests", "scripts", "package.json", "package-lock.json")


def git(root, *args):
    return subprocess.check_output(["git", "-c", "core.hooksPath=/dev/null", *args], cwd=root, timeout=60)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def snapshot(root):
    tree = git(root, "ls-tree", "-r", "-z", "HEAD")
    digests = hashlib.sha256()
    paths = [item.split(b"\t", 1)[1] for item in tree.split(b"\0") if item]
    for path in paths:
        candidate = root / os.fsdecode(path)
        data = os.fsencode(os.readlink(candidate)) if candidate.is_symlink() else candidate.read_bytes()
        digests.update(path + b"\0" + hashlib.sha256(data).digest())
    return {
        "revision": git(root, "rev-parse", "HEAD").decode().strip(),
        "tree": git(root, "rev-parse", "HEAD^{tree}").decode().strip(),
        "treeListingSha256": sha(tree),
        "trackedBytesSha256": digests.hexdigest(),
        "trackedPaths": len(paths),
        "status": git(root, "status", "--porcelain=v1", "--untracked-files=all", "--ignored").decode(),
        "generatedArtifactPresent": (root / "dist/click2cloud").exists(),
        "fixtureDependencyLinkPresent": (root / "node_modules").exists(),
    }


def restrict():
    """Deny socket creation (including loopback), with no subprocess permission in Node."""
    import resource

    resource.setrlimit(resource.RLIMIT_FSIZE, (1024 * 1024, 1024 * 1024))
    resource.setrlimit(resource.RLIMIT_CPU, (25, 26))
    lib = ctypes.CDLL("libseccomp.so.2")
    lib.seccomp_init.argtypes = [ctypes.c_uint32]
    lib.seccomp_init.restype = ctypes.c_void_p
    lib.seccomp_rule_add.argtypes = [ctypes.c_void_p, ctypes.c_uint32, ctypes.c_int, ctypes.c_uint]
    lib.seccomp_syscall_resolve_name.argtypes = [ctypes.c_char_p]
    lib.seccomp_load.argtypes = [ctypes.c_void_p]
    ctx = lib.seccomp_init(0x7FFF0000)
    if not ctx:
        raise RuntimeError("Could not initialize socket restrictions")
    for name in (b"socket", b"socketpair", b"socketcall", b"io_uring_setup"):
        syscall = lib.seccomp_syscall_resolve_name(name)
        if syscall >= 0 and lib.seccomp_rule_add(ctx, 0x00050001, syscall, 0):
            raise RuntimeError("Could not add socket restriction")
    if lib.seccomp_load(ctx):
        raise RuntimeError("Could not enforce socket restrictions")


def exact_text(root, path):
    raw = (root / path).read_bytes()
    if sha(raw) != HASHES[path]:
        raise ValueError("Instrument prerequisite changed: " + path)
    return raw.decode()


def prepare(root, instrument):
    probe = root / PROBE
    if instrument in SLICES:
        path, test = SLICES[instrument]
        fixture = exact_text(root, path)
        if instrument == "screenshot":
            worker = exact_text(root, "tests/fixtures/screenshot-worker.mjs")
            constants = worker[worker.index("export const fixtureTarget="):worker.index("export async function localScreenshotWorker")]
            import_line = "import {fixtureTarget,fixtureSecret,fixtureSession,localScreenshotWorker} from './fixtures/screenshot-worker.mjs';"
            if fixture.count(import_line) != 1:
                raise ValueError("The exact synthetic worker fixture import is missing")
            unavailable = "const localScreenshotWorker=()=>{throw new Error('Worker fixture is outside this slice');};"
            probe.write_text(fixture.replace(import_line, constants + unavailable))
            path = PROBE
        if instrument in {"receipt", "basic"}:
            dependency = ROOT / "node_modules/fake-indexeddb"
            installed = json.loads((dependency / "package.json").read_text())["version"]
            lock = json.loads((root / "package-lock.json").read_text())
            if installed != lock["packages"]["node_modules/fake-indexeddb"]["version"]:
                raise ValueError("Need root npm ci with the pinned fake-indexeddb version")
            shutil.copytree(dependency, root / "node_modules/fake-indexeddb")
        return ["--test", "--test-isolation=none", "--test-reporter=tap", "--test-name-pattern", test, path]
    if instrument == "manifest":
        text = exact_text(root, "tests/portable-menu-manifest.test.mjs")
        setup, marker, _ = text.partition("\ntest('personal manifest round trip")
        if not marker:
            raise ValueError("Manifest fixture setup boundary missing")
        probe.write_text(setup + "\n" + (HERE / "manifest-probe.mjs").read_text())
        return ["--test", "--test-isolation=none", "--test-reporter=tap", PROBE]
    if instrument == "cloudflare":
        text = exact_text(root, "extension/background.mjs")
        start = text.index("async function prepareCloudflareSave(")
        end = text.index("\nasync function isCurrentCloudflareRoute(", start)
        probe.write_text((HERE / "root-probe.mjs").read_text() + "\n" + text[start:end] + "\n")
    else:
        with (root / "package.json").open("ab") as handle:
            handle.write(b"\n")
        # Node must report EPERM for a real socket attempt. Both paths deliberately exit nonzero.
        probe.write_text("import net from 'node:net';\nconst server=net.createServer();\n"
                         "server.on('error',e=>{ console.log(JSON.stringify({socket:e.code})); process.exit(e.code==='EPERM'?19:20); });\n"
                         "server.listen(0,'127.0.0.1',()=>process.exit(21));\n")
    return [PROBE]


def run(instrument, revision, work):
    if os.name != "posix" or platform.system() != "Linux":
        raise UnsupportedPlatform("Fixture isolation requires Linux and libseccomp")
    try:
        import resource
    except ImportError as error:
        raise UnsupportedPlatform("Linux resource limits are unavailable") from error
    if not re.fullmatch(r"[0-9a-f]{40}", revision):
        raise ValueError("Supply a full immutable Git revision")
    git(ROOT, "cat-file", "-e", revision + "^{commit}")
    delta = set(git(ROOT, "diff", "--name-only", INCOMING, revision, "--", *SOURCE_SCOPE).decode().splitlines())
    allowed = {"extension/manifest.json", "src/build-info.mjs", "tests/alpha1-build.test.mjs", "package.json", "package-lock.json"}
    if delta and (delta != allowed or any(
        git(ROOT, "show", INCOMING + ":" + path).replace(b"1.0.14", b"1.0.15").replace(b"3.35.14", b"3.35.15")
        != git(ROOT, "show", revision + ":" + path) for path in delta
    )):
        raise ValueError("Fixture revision changes protected source")
    work = work.resolve(strict=True)
    if work == ROOT or ROOT in work.parents or any(work.iterdir()):
        raise ValueError("Use a fresh empty evidence directory outside the checkout")
    if shutil.disk_usage(work).free < 512 * 1024**2:
        raise ValueError("Require at least 512 MiB free before creating the fixture")
    node = shutil.which("node")
    if not node:
        raise ValueError("Node is unavailable")
    output = work / "raw.txt"
    owned = Path(tempfile.mkdtemp(prefix="fixture-", dir=work))
    root = owned / "checkout"
    git(ROOT, "worktree", "add", "--quiet", "--detach", str(root), revision)
    before = snapshot(root)
    (work / "before.json").write_text(json.dumps({"fixture": str(root), "instrument": instrument, "before": before},
                                                 indent=2, sort_keys=True) + "\n")
    result = {"instrument": instrument, "before": before, "fixture": owned.name, "tier": "controlled",
              "runnerSha256": sha(Path(__file__).read_bytes()),
              "limits": {"seconds": 30, "cpuSeconds": 25, "outputBytes": 1048576, "v8OldSpaceMiB": 384},
              "environment": {"node": subprocess.check_output([node, "--version"], text=True).strip(),
                              "system": platform.system(), "machine": platform.machine(),
                              "locale": "C.UTF-8", "timezone": "UTC", "clock": "test-specific",
                              "network": "Linux seccomp socket denial", "profile": "synthetic, no browser"}}
    start = time.monotonic()
    try:
        if before["status"] or before["generatedArtifactPresent"]:
            raise ValueError("Disposable fixture is not clean")
        args = prepare(root, instrument)
        result["invocation"] = args
        (owned / "home").mkdir()
        env = {"PATH": str(Path(node).parent) + ":/usr/bin:/bin", "HOME": str(owned / "home"), "TZ": "UTC", "LANG": "C.UTF-8"}
        with output.open("xb") as log:
            with subprocess.Popen(
                [node, "--permission", "--allow-fs-read=" + str(root), "--max-old-space-size=384",
                 "--disallow-code-generation-from-strings", *args],
                cwd=root, env=env, stdin=subprocess.DEVNULL, stdout=log, stderr=log,
                preexec_fn=restrict, start_new_session=True,
            ) as child:
                try:
                    result["exit"] = child.wait(timeout=30)
                finally:
                    if child.poll() is None:
                        os.killpg(child.pid, signal.SIGKILL)
                        child.wait()
        if instrument == "abort":
            result["outcome"] = "expected-abort" if result["exit"] == 19 else "failed"
        else:
            # For Node test slices, zero selected tests is a failed prerequisite.
            tap = output.read_text(errors="replace")
            tests_present = bool(re.search(r"^# pass [1-9][0-9]*$", tap, re.MULTILINE))
            result["outcome"] = "pass" if not result["exit"] and (instrument == "cloudflare" or tests_present) else "failed"
    except (OSError, ValueError, subprocess.SubprocessError, KeyboardInterrupt) as error:
        result.update(outcome="failed", failure=str(error) or type(error).__name__)
    finally:
        result["seconds"] = round(time.monotonic() - start, 4)
        result["experimentalStatus"] = git(root, "status", "--porcelain=v1", "--untracked-files=all").decode()
        diff = git(root, "diff", "--binary")
        if diff:
            (work / "experiment.diff").write_bytes(diff)
        probe = root / PROBE
        if probe.exists():
            result["temporaryProbeSha256"] = sha(probe.read_bytes())
            probe.unlink()
        if instrument in {"receipt", "basic"} and (root / "node_modules/fake-indexeddb").exists():
            shutil.rmtree(root / "node_modules")
        if instrument == "abort":
            git(root, "restore", "--source=HEAD", "--worktree", "--", "package.json")
        result["after"] = snapshot(root)
        result["differences"] = sorted(key for key in before if before[key] != result["after"][key])
        result["restored"] = not result["differences"]
        result["rawSha256"] = sha(output.read_bytes()) if output.exists() else None
        if result["restored"]:
            git(ROOT, "worktree", "remove", str(root))
            shutil.rmtree(owned)
        result["disposableResourcesRemoved"] = not owned.exists()
        (work / "restoration.json").write_text(json.dumps(result, indent=2, sort_keys=True) + "\n")
    return result


class UnsupportedPlatform(ValueError):
    code = "UNSUPPORTED_PLATFORM"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("instrument", choices=INSTRUMENTS)
    parser.add_argument("--revision", required=True)
    parser.add_argument("--evidence-dir", required=True, type=Path)
    args = parser.parse_args()
    try:
        result = run(args.instrument, args.revision, args.evidence_dir)
    except UnsupportedPlatform as error:
        print(json.dumps({"status": error.code, "error": str(error)}), file=sys.stderr)
        return 3
    print(json.dumps(result, sort_keys=True))
    return 0 if result["restored"] and result["outcome"] in {"pass", "expected-abort"} else 1


if __name__ == "__main__":
    raise SystemExit(main())
