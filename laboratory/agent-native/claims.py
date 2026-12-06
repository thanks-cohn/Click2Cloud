"""Adjudicate structured observations from fresh, controlled probe attempts."""

from hashlib import sha256
import json
from pathlib import Path
import runpy
import subprocess
from tempfile import TemporaryDirectory

import topology

PROBES = {
    "ANC-CURRENT-03": {
        "script": "laboratory/agent-native/current-probe.mjs",
        "boundaries": ["fake IndexedDB", "fixture establishment marker", "scripted OAuth status",
                       "native ACK unobserved", "no external backup"],
    },
    "SS-SHORTCUT-01": {
        "script": "laboratory/agent-native/shortcut-probe.mjs",
        "fixture": "tests/fixtures/images/picture.png",
        "boundaries": ["Chrome tabs/commands", "local storage", "delivery"],
    },
}
# Each obligation admits a known subject, oracle and exact set of observation fields.
OBLIGATIONS = {
    "AUTH-CURRENT-FENCE-003": ("operation:ANC-AUTH-03", "auth-request-resolution-response", "ANC-CURRENT-03",
                               ("authorization",)),
    "CURRENT-REVISION-003": ("operation:ANC-CURRENT-03", "config-revision-and-replay", "ANC-CURRENT-03",
                             ("revisionAndReplay",)),
    "CURRENT-ATOMIC-003": ("operation:ANC-CURRENT-03", "config-atomic-abort", "ANC-CURRENT-03", ("atomicAbort",)),
    "CURRENT-LOSS-003": ("operation:ANC-CURRENT-03", "missing-established-current", "ANC-CURRENT-03",
                         ("establishedMissing",)),
    "SS-ROUTE-002": ("operation:SS-SHORTCUT-01", "routes", "SS-SHORTCUT-01", ("attempts",)),
    "SS-STATE-002": ("operation:SS-SHORTCUT-01", "persisted-rules", "SS-SHORTCUT-01",
                     ("staleEditRejected", "reopenedDefaultAndOtherCardPreserved")),
    "SS-BIND-002": ("operation:SS-SHORTCUT-01", "unassigned-binding", "SS-SHORTCUT-01",
                    ("unassignedChromeBindingFixture", "permittedSharedFirstCommand")),
    "SS-FAIL-CLOSED-002": ("operation:SS-SHORTCUT-01", "corrupt-rules", "SS-SHORTCUT-01", ("corruptRules",)),
}


def canonical(value):
    return json.dumps(value, sort_keys=True, separators=(",", ":"), allow_nan=False).encode()


def digest(data):
    return sha256(data).hexdigest()


def check_observation(attempt, stdout, test_id, package, fixture_digest):
    """An elapsed attempt must match the receipt, artifact and fixture before scoring."""
    if attempt["exitCode"] is None:
        return "NOT RUN", None, f'probe {attempt["status"]}'
    if attempt["exitCode"] != 0:
        return "FAIL", None, f'probe exited {attempt["exitCode"]}'
    try:
        observation = json.loads(stdout)
    except (ValueError, UnicodeError):
        observation = None
    if (attempt["status"] != "pass" or attempt["testId"] != test_id
            or attempt["stdoutSha256"] != digest(stdout) or not isinstance(observation, dict)
            or not attempt.get("attemptId") or observation.get("attemptId") != attempt["attemptId"]
            or observation.get("testId") != test_id or observation.get("status") != "PASS"
            or observation.get("build") != package or package.get("revision") != topology.PIN
            or observation.get("fixtureSha256") != fixture_digest):
        return "FAIL", None, "probe receipt, attempt, result, build or fixture identity mismatch"
    return "PASS", observation, None


def compare(claim, observation):
    """Compare exactly the declared fields, with strict JSON scalar types."""
    try:
        actual = {field: observation[field] for field in claim["expected"]}
        return "PASS" if canonical(actual) == canonical(claim["expected"]) else "FAIL"
    except (KeyError, ValueError, TypeError):
        return "FAIL"


def verify(graph, runtime, claim_id=None):
    runtime = runtime.resolve()
    errors = topology.validate(graph)
    if errors:
        return {"status": "invalid", "reason": "invalid obligations", "errors": errors, "claims": {}}
    selected = [claim for claim in graph["claims"] if claim_id is None or claim["id"] == claim_id]
    if not selected:
        return {"status": "NOT RUN", "reason": "unknown claim ID", "claims": {}}
    runner_path = topology.HERE / "run-controlled.py"
    runner = runpy.run_path(str(runner_path))
    try:
        package = runner["check_runtime"](runtime)
        checkpoint = json.loads((topology.HERE / "evidence/package-checkpoint.json").read_text(encoding="utf-8"))
        if package["packageTreeSha256"] != checkpoint["baseline"]["packageTreeSha256"]:
            raise ValueError("exact package tree digest differs from the frozen baseline")
    except (OSError, ValueError, subprocess.SubprocessError) as error:
        return {"status": "BLOCKED", "reason": str(error),
                "claims": dict.fromkeys((claim["id"] for claim in selected), "NOT RUN")}

    results, receipts, obligations = {}, {}, {}
    implementation = {"oracleSha256": digest(Path(__file__).read_bytes()), "runnerSha256": digest(runner_path.read_bytes()),
                      "dependencyLockSha256": digest((runtime / "package-lock.json").read_bytes())}
    for test_id in dict.fromkeys(OBLIGATIONS[claim["id"]][2] for claim in selected):
        probe = PROBES[test_id]
        script = topology.ROOT / probe["script"]
        probe_digest = digest(script.read_bytes())
        fixture = runtime / probe["fixture"] if probe.get("fixture") else None
        fixture_digest = digest(fixture.read_bytes()) if fixture else None
        with TemporaryDirectory(prefix="redown-claim-") as directory:
            output = Path(directory)
            attempt = runner["run_probe"](runtime, output, test_id, script.name)
            stdout = (output / attempt["stdoutPath"]).read_bytes()
            stderr = (output / attempt["stderrPath"]).read_bytes()
        status, observation, reason = check_observation(attempt, stdout, test_id, package["build"], fixture_digest)
        if digest(script.read_bytes()) != probe_digest or fixture and digest(fixture.read_bytes()) != fixture_digest:
            status, reason = "FAIL", "probe or fixture changed during execution"
        receipts[test_id] = attempt | {
            "command": ["node", str(script), str(runtime)], "tier": "controlled", "mockBoundaries": probe["boundaries"],
            "fixture": probe.get("fixture"), "fixtureSha256": fixture_digest, "probeSha256": probe_digest,
            "inlineFixtureSha256": probe_digest if fixture is None else None,
            "stdout": stdout.decode(errors="replace"), "stderr": stderr.decode(errors="replace"),
            "stderrSha256": digest(stderr), "status": status, "reason": reason,
        }
        for claim in selected:
            if OBLIGATIONS[claim["id"]][2] == test_id:
                claim_key = claim["id"]
                results[claim_key] = compare(claim, observation) if status == "PASS" else status
                obligations[claim_key] = {"testId": test_id, "attemptId": attempt["attemptId"],
                                          "obligationSha256": digest(canonical(claim))}
    verdicts = set(results.values())
    status = "FAIL" if "FAIL" in verdicts else "PASS" if verdicts == {"PASS"} else "BLOCKED"
    return {"status": status, "package": package, "claims": results, "obligations": obligations,
            "receipts": receipts, **implementation}
