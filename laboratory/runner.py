"""CJL v0.1: isolated fixture campaign runner; never a live-provider acceptance tool."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import signal
import subprocess
import sys
import time
import platform

PIN = "d2968ccfb8313d77df7d2915e13d4a11f26f1aef"
CASES = {
    "screenshot-routing": ("tests/screenshot.test.mjs", "tests/screenshot-manifest.test.mjs"),
    "basic-history": ("tests/basic-history-download.test.mjs",),
    "storage-full": ("tests/storage-full.test.mjs",),
}
VERSION = "0.1"
MAX_TIMEOUT = 180
MAX_REPEAT = 3

def validate(data):
    if type(data) is not dict or set(data) != {"protocolVersion", "revision", "seed", "repeat", "timeoutSeconds", "cases"}:
        raise ValueError("Unexpected or missing campaign fields")
    if data["protocolVersion"] != VERSION or data["revision"] != PIN:
        raise ValueError("Unsupported protocol or product revision")
    for key, lo, hi in [("seed", 0, 2**32-1), ("repeat", 1, MAX_REPEAT), ("timeoutSeconds", 1, MAX_TIMEOUT)]:
        if type(data[key]) is not int or not lo <= data[key] <= hi:
            raise ValueError("Invalid " + key)
    cases = data["cases"]
    if type(cases) is not list or not cases or any(type(c) is not str or c not in CASES for c in cases) or len(set(cases)) != len(cases):
        raise ValueError("Use unique, registered fixture cases only")
    return data

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def write_json(path, value):
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(value, indent=2) + "\n", encoding="utf-8")
    tmp.replace(path)

def git(root, *args):
    return subprocess.check_output(["git", "-C", str(root), *args], text=True, timeout=20).strip()

def preflight(root, node):
    if git(root, "rev-parse", "HEAD") != PIN:
        raise ValueError("Product HEAD does not match pinned revision")
    if git(root, "status", "--porcelain", "--untracked-files=no"):
        raise ValueError("Product tracked working tree is dirty")
    if not (root / "node_modules").is_dir():
        raise ValueError("Install product dependencies before executing")
    raw = (root / "dist/click2cloud/src/build-info.mjs").read_text(encoding="utf-8")
    match = re.fullmatch(r"export const BUILD_INFO=Object.freeze\((\{.*\})\);\s*", raw)
    if not match:
        raise ValueError("Invalid generated build metadata")
    build = json.loads(match.group(1))
    if build.get("revision") != PIN or build.get("productVersion") != "1.0.5" or build.get("extensionVersion") != "3.35.5" or not build.get("sourceDigest"):
        raise ValueError("Rebuild pinned product with npm run build:extension")
    return {"build": build, "node": subprocess.check_output([node, "--version"], text=True, timeout=10).strip(),
            "python": platform.python_version(), "platform": platform.platform(),
            "manifestSha256": digest(root / "dist/click2cloud/manifest.json")}

def classify(code, timed_out=False):
    return "INCONCLUSIVE" if timed_out else "PASS" if code == 0 else "FAIL"

def run_case(root, node, case, timeout, log):
    args = [node, "--test", *CASES[case]]
    # Do not inherit provider tokens, arbitrary NODE_OPTIONS or credentials from the parent.
    allowed = {"path", "systemroot", "windir", "comspec", "pathext", "temp", "tmp", "tmpdir", "home", "userprofile", "appdata", "localappdata", "lang", "lc_all"}
    env = {k: v for k, v in os.environ.items() if k.lower() in allowed}
    start = time.monotonic()
    timed_out = False
    with log.open("wb") as stream:
        kwargs = {"creationflags": subprocess.CREATE_NEW_PROCESS_GROUP} if os.name == "nt" else {"start_new_session": True}
        child = subprocess.Popen(args, cwd=root, env=env, stdout=stream, stderr=subprocess.STDOUT, **kwargs)
        try:
            child.wait(timeout=timeout)
        except (subprocess.TimeoutExpired, KeyboardInterrupt) as exc:
            timed_out = True
            if os.name == "nt":
                subprocess.run(["taskkill", "/PID", str(child.pid), "/T", "/F"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=15)
            else:
                try:
                    os.killpg(child.pid, signal.SIGKILL)
                except ProcessLookupError:
                    pass
            child.wait(timeout=15)
            if isinstance(exc, KeyboardInterrupt):
                raise
    return {"status": classify(child.returncode, timed_out), "exitCode": child.returncode,
            "timedOut": timed_out, "durationSeconds": round(time.monotonic()-start, 3),
            "log": log.name, "logSha256": digest(log), "command": ["node", *args[1:]],
            "evidenceTier": "fixture-process", "independentLiveOracle": False}

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--product", required=True, type=Path)
    parser.add_argument("--campaign", required=True, type=Path)
    parser.add_argument("--out", required=True, type=Path)
    options = parser.parse_args()
    root, out = options.product.resolve(), options.out.resolve()
    if out == root or root in out.parents:
        parser.error("Evidence must be outside the product checkout")
    data = validate(json.loads(options.campaign.read_text(encoding="utf-8")))
    out.mkdir(parents=True, exist_ok=False)
    write_json(out / "campaign.json", data)
    results = [{"case": name, "iteration": i, "status": "NOT_RUN"} for name in data["cases"] for i in range(1, data["repeat"] + 1)]
    report = {"revision": PIN, "scope": "synthetic fixture command results only", "seed": data["seed"],
              "seedAppliedToFixtures": False, "runnerSha256": digest(Path(__file__)),
              "status": "NOT_RUN", "results": results, "liveAcceptance": "NOT_RUN"}
    write_json(out / "results.json", report)
    try:
        node = shutil.which("node")
        if not node:
            raise ValueError("Node executable unavailable")
        report["environment"] = preflight(root, node)
    except (OSError, ValueError, subprocess.SubprocessError) as exc:
        report.update(status="BLOCKED", blocker=str(exc))
        write_json(out / "results.json", report)
        return 2
    report["status"] = "INCONCLUSIVE"
    write_json(out / "results.json", report)
    for row in results:
        log = out / ("%s-%s.log" % (row["case"], row["iteration"]))
        try:
            row.update(run_case(root, node, row["case"], data["timeoutSeconds"], log))
        except (OSError, subprocess.SubprocessError) as exc:
            row.update(status="BLOCKED", blocker=str(exc))
        except KeyboardInterrupt:
            row.update(status="INCONCLUSIVE", blocker="Interrupted")
            write_json(out / "results.json", report)
            return 2
        write_json(out / "results.json", report)
        print(row["case"], row["iteration"], row["status"], flush=True)
    statuses = {r["status"] for r in results}
    report["status"] = "FAIL" if "FAIL" in statuses else "PASS" if statuses == {"PASS"} else "INCONCLUSIVE"
    write_json(out / "results.json", report)
    return 0 if report["status"] == "PASS" else 1 if report["status"] == "FAIL" else 2

if __name__ == "__main__":
    sys.exit(main())
