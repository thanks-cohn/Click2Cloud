"""Explicitly run two isolated Node probes and retain a portable report bundle."""

import argparse
from datetime import datetime, timezone
from hashlib import sha256
import json
import os
from pathlib import Path
import platform
import runpy
import subprocess
import sys
from time import monotonic
from uuid import uuid4

HERE = Path(__file__).resolve().parent
PACKAGE = runpy.run_path(str(HERE / "package-check.py"))
PROBES = {
    "ANC-API-01": "trusted-api-probe.mjs",
    "SS-SHORTCUT-01": "shortcut-probe.mjs",
}


def command(*args, cwd):
    return subprocess.check_output(args, cwd=cwd, encoding="utf-8", timeout=30).strip()


def run_probe(runtime, output, test_id, script):
    tag = str(uuid4())
    stdout = test_id + ".json"
    stderr = test_id + ".stderr.txt"
    started = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    start = monotonic()
    code = None
    with (output / stdout).open("xb") as data, (output / stderr).open("xb") as errors:
        try:
            code = subprocess.run(["node", str(HERE / script), str(runtime)], cwd=runtime,
                                  stdout=data, stderr=errors, timeout=30, check=False,
                                  env=os.environ | {"REDOWN_PROBE_ATTEMPT_ID": tag}).returncode
            status = "pass" if code == 0 else "fail"
        except subprocess.TimeoutExpired:
            status = "timeout"
        except OSError as error:
            errors.write(str(error).encode("utf-8"))
            status = "blocked"
    contents = (output / stdout).read_bytes()
    if status == "pass":
        try:
            observed = json.loads(contents)
            if (not isinstance(observed, dict) or
                    (observed.get("status"), observed.get("testId")) != ("PASS", test_id)):
                status = "fail"
        except ValueError:
            status = "fail"
    return {"testId": test_id, "attemptId": tag, "priorAttemptId": None, "status": status,
            "startedAt": started, "elapsedMs": round((monotonic() - start) * 1000),
            "timeoutSeconds": 30, "exitCode": code, "stdoutPath": stdout,
            "stdoutSha256": sha256(contents).hexdigest(), "stderrPath": stderr,
            "peakResidentBytes": None, "cpuMs": None}


def check_runtime(runtime):
    if command("git", "rev-parse", "--show-toplevel", cwd=runtime) != str(runtime):
        raise ValueError("use the root directory of the pinned runtime checkout")
    source = command("git", "rev-parse", "HEAD", cwd=runtime)
    if source != PACKAGE["PIN"] or command("git", "status", "--porcelain", "--untracked-files=all", cwd=runtime):
        raise ValueError("use an unmodified detached pinned runtime with its normal package")
    if command("git", "ls-files", "--others", "--", *PACKAGE["SOURCE_ROOTS"], cwd=runtime):
        raise ValueError("unexpected untracked or ignored file under a package input root")
    expected = PACKAGE["source_tree"]()
    expected.update({"manifest.json": expected["extension/manifest.json"], "api-tools.json": None})
    artifact, _ = PACKAGE["load_package"](runtime / "dist/click2cloud", expected)
    if artifact["errors"] or artifact["build"]["revision"] != source:
        raise ValueError("built package failed pin or membership check")
    return artifact


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("runtime", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    runtime = args.runtime.resolve()
    try:
        artifact = check_runtime(runtime)
    except (OSError, ValueError, subprocess.SubprocessError) as error:
        parser.error(str(error))
    source = artifact["build"]["revision"]
    os_family = platform.system().lower()
    if os_family not in ("linux", "windows"):
        parser.error("envelope currently supports Linux and Windows")
    environment = {"environmentId": "local-controlled", "tier": "controlled", "osFamily": os_family,
                   "osVersion": platform.platform(), "architecture": platform.machine(), "cpuCount": os.cpu_count(),
                   "ramBytes": None, "nodeVersion": command("node", "--version", cwd=runtime),
                   "browserName": None, "browserVersion": None, "profileMode": "synthetic-memory",
                   "providerMode": "none"}
    output = args.output.resolve()
    output.mkdir(parents=True, exist_ok=False)
    report = {"schemaVersion": 1, "runId": str(uuid4()), "sourceRevision": source,
              "artifactSha256": artifact["packageTreeSha256"], "environment": environment,
              "attempts": [run_probe(runtime, output, case, script) for case, script in PROBES.items()]}
    (output / "report.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(report, indent=2))
    return int(any(row["status"] != "pass" for row in report["attempts"]))


if __name__ == "__main__":
    sys.exit(main())
