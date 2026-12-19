"""Check offline CLI discovery and the independent controlled transfer oracles."""

import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile


ROOT = Path(__file__).resolve().parents[2]
EVIDENCE = ROOT / "1.0.9" / "evidence"
PYTHON = ROOT / "11.25.2026" / "live-python-lab" / "python"


def digest(content):
    return hashlib.sha256(content).hexdigest()


def main():
    with tempfile.TemporaryDirectory(prefix="redown-diagnostic-") as state:
        env = dict(os.environ, PYTHONPATH=str(PYTHON), REDOWN_LAB_STATE_DIR=state)
        command = [sys.executable, "-m", "redown_live_lab", "doctor"]
        ready = subprocess.run(command, env=env, cwd=ROOT, capture_output=True, check=True, timeout=10)
        blocked = subprocess.run(
            [*command, "--session", "--diagnostics"],
            env=env, cwd=ROOT, capture_output=True, timeout=10)
    offline = json.loads(ready.stdout)
    failure = json.loads(blocked.stdout)
    assert offline["protocol"] == "1.0.0" and offline["providerRoundTrip"] == "NOT_TESTED_OFFLINE"
    assert blocked.returncode == 2 and failure["code"] == "EXTENSION_UNAVAILABLE"
    assert failure["detail"] == {"stage": "native-endpoint", "reason": "NATIVE_ENDPOINT_MISSING"}

    corpus = json.loads((EVIDENCE / "lab-corpus.json").read_text())
    selection = json.loads((EVIDENCE / "lab-preexisting.json").read_text())
    assert all(run["state"] == "PASS" and run["remoteCloudflareWrites"] == 0 for run in (corpus, selection))
    upload = next(row for row in corpus["checks"] if "mixed nested corpus objects" in row["name"])
    oracle = digest(b"a" * 310_000)
    assert upload["example"]["sha256"] == upload["example"]["roundTripHash"] == oracle
    assert upload["verifiedBytes"] == 310_004 and upload["example"]["uploadOnlySavedCopy"] is None

    originals = {"empty.bin": b"", "nested/two.txt": b"two", "one.txt": b"one"}
    oracle = {path: (len(data), digest(data)) for path, data in originals.items()}
    download = next(row for row in selection["checks"] if "separate read-only selection" in row["name"])
    actual = {row["path"]: (row["size"], row["sha256"]) for row in download["independentFixtureFiles"]}
    assert download["reopenedDiskHashes"] == len(originals) == len(actual)
    assert download["additionalPublicationWrites"] == 0 and actual == oracle

    print(json.dumps({
        "status": "PASS",
        "tier": "deterministic diagnostic and recorded loopback oracles",
        "uploadOnlyAndRoundtripBytes": upload["verifiedBytes"],
        "preexistingFilesVerified": len(actual),
        "unexpectedPublicationWrites": download["additionalPublicationWrites"],
        "installedSession": "BLOCKED/NATIVE_ENDPOINT_MISSING",
        "failureOwner": "redown_live_lab/transport.py:ExtensionClient",
        "independentAgent": "OPEN",
    }, indent=2))


if __name__ == "__main__":
    main()
