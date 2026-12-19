"""Exercise Current Version navigation against the exact incoming Campaign V handoff."""

from argparse import ArgumentParser
from hashlib import sha256
import json
from copy import deepcopy
from pathlib import Path
import re
import subprocess
import sys
import time

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from campaign6 import parity
import current_version
import source_index as source

QUERY = "laboratory/agent-native/query.py"
RUNTIME = "60fadf284a690db606868045a1b62736b7fc0c55"
BACKGROUND = "extension/background.mjs"
HELPER = "src/core/json-value.mjs"


class Walkthrough:
    def __init__(self, root):
        self.root = root
        self.steps = []

    def query(self, *args):
        start = time.perf_counter()
        proc = subprocess.run([sys.executable, "-B", QUERY, *args], cwd=self.root,
                              stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=45)
        value = json.loads(proc.stdout) if proc.stdout.startswith(b"{") else {}
        self.steps.append({"arguments": list(args), "exit": proc.returncode,
                           "seconds": round(time.perf_counter() - start, 4),
                           "responseBytes": len(proc.stdout)})
        return proc.returncode, value

    def source(self, revision, path):
        start = time.perf_counter()
        data = source.git("show", revision + ":" + path, root=self.root)
        self.steps.append({"arguments": ["git", "show", revision + ":" + path], "exit": 0,
                           "seconds": round(time.perf_counter() - start, 4), "responseBytes": len(data)})
        return data


def run_baseline(root):
    walk = Walkthrough(root)
    code, orientation = walk.query("current", "orient")
    assert code == 0 and orientation["studiedRuntimeRevision"] == parity.BASELINE
    code, method = walk.query("current", "get", "recoverOperations", "--type", "api")
    assert code == 0 and method["records"][0]["id"] == "recoverOperations"
    code, issue = walk.query("current", "issues", "P0-appearance")
    source_path = walk.source(parity.BASELINE, BACKGROUND)
    assert b"RECOVERY_APPEARANCE_UNCONFIRMED" in source_path
    return {"questions": {"exactBuild": True, "routeToAPI": True, "appearanceIssueByAlias": code == 0,
                          "namedFailureToSourceByKnownPath": True,
                          "matchedPartialSaveEvidence": False},
            "steps": walk.steps,
            "scope": "Incoming navigation and direct pinned code after the API result. The Campaign VI appearance evidence postdates this revision."}


def run_current(root):
    walk = Walkthrough(root)
    code, initial = walk.query("current", "orient")
    assert code == 0 and initial["entrypoint"] == "laboratory/agent-native/CURRENT-VERSION.md"
    code, version = walk.query("current", "reference", "--section", "Identity", "--revision", RUNTIME)
    assert code == 0 and version["identity"]["runtime"] == RUNTIME and version["identity"]["installedOwnerBuild"] == "UNKNOWN"
    code, method = walk.query("current", "get", "recoverOperations", "--type", "api")
    assert code == 0 and method["records"][0]["id"] == "recoverOperations"
    code, issue = walk.query("current", "issues", "P0-appearance")
    assert code == 0 and issue["records"][0]["id"] == "C2C-RECOVERY-APPEARANCE"
    code, refs = walk.query("current", "refs", "CV-RECOVERY")
    assert code == 0
    owner = next(row for row in refs["records"] if row["id"] == "component-errors")
    path = "src/persistence/operational-recovery.mjs"
    assert owner["readSource"] == ["git", "show", parity.BASELINE + ":" + path]
    assert owner["anchor"] in "\n".join(walk.source(parity.BASELINE, path).decode().splitlines()[96:121])
    code, reverse = walk.query("current", "refs", "--path", HELPER)
    assert code == 0 and "CV-FALLBACK" in reverse["records"][0]["claimIds"]
    code, evidence = walk.query("current", "refs", "appearance-byte-readback")
    assert code == 0
    row, = evidence["records"]
    evidence_path = "laboratory/agent-native/evidence/campaign-vi/appearance-19.json"
    assert row["path"] == evidence_path
    pinned = walk.source(row["revision"], evidence_path)
    assert sha256(pinned).hexdigest() == row["sha256"]
    case = next(run["observation"] for run in json.loads(pinned)["runs"] if run["id"] == "partial-save")
    assert case["marker"] and case["state"] == "partial" and case["save"]["fixtureBytes"] == 9
    code, queue = walk.query("campaign5", "queue", "--revision", RUNTIME, "--role", "runtime-or-build", "--status", "UNREVIEWED", "--limit", "3")
    assert code == 0 and queue["rows"] and queue["rows"][0]["unreviewedLines"]
    code, wrong = walk.query("current", "reference", "--revision", parity.BASELINE)
    assert code == 3 and wrong["status"] == "stale-or-invalid"
    text = current_version.PAGE.read_text()
    calls = set(re.findall(r"\[\^([a-z0-9-]+)\](?!:)", text))
    definitions = set(re.findall(r"(?m)^\[\^([a-z0-9-]+)\]: ", text))
    assert calls == definitions
    model = current_version.read(current_version.DATA)
    assert calls == {ref["id"] for ref in model["refs"]}
    invalid = deepcopy(model)
    invalid["refs"][0]["blob"] = "0" * 40
    try:
        current_version.checked(invalid, page=False)
    except ValueError as error:
        assert "Stale blob" in str(error)
    else:
        raise AssertionError("A false citation blob was accepted")
    return {"questions": {"exactBuild": True, "routeToAPI": True, "appearanceIssueByAlias": True,
                          "namedFailureToExactLines": True, "reverseSmallHelper": True,
                          "matchedPartialSaveEvidence": True, "hotContinuation": True,
                          "wrongRevisionRejected": True, "footnotesReciprocal": True, "changedBlobRejected": True},
            "steps": walk.steps, "scope": "Single scripted walkthrough under new processes. No independent human or agent trial."}


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--baseline", type=Path, required=True)
    args = parser.parse_args()
    if source.identity(args.baseline, "HEAD") != parity.HANDOFF:
        raise SystemExit("Supply a checkout at the exact Campaign V handoff")
    result = {"schemaVersion": 1, "baseline": run_baseline(args.baseline), "current": run_current(source.ROOT)}
    print(source.encode(result).decode(), end="")
