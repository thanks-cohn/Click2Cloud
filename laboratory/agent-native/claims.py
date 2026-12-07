"""Adjudicate structured observations from fresh, controlled probe attempts."""

from hashlib import sha256
from inspect import getsource
import json
from pathlib import Path
import runpy
import subprocess
from tempfile import TemporaryDirectory

import topology

PROBES = {
    "ANC-MANIFEST-03": {
        "script": "laboratory/agent-native/manifest-probe.mjs",
        "fixture": "tests/fixtures/menu-manifest.mjs",
        "boundaries": ["fake IndexedDB", "synthetic draft port", "scripted binding/consent",
                       "synthetic Chrome callbacks", "network denied"],
    },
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
    "MANIFEST-INSPECT-003": ("operation:ANC-MANIFEST-03", "manifest-draft-preview-and-native-inspection",
                             "ANC-MANIFEST-03", ("inspection",)),
    "HISTORY-RECEIPT-003": ("operation:ANC-HISTORY-03", "verified-receipt-readback", "ANC-CURRENT-03", ("history",)),
    "MANIFEST-PREVIEW-003": ("operation:ANC-MANIFEST-03", "manifest-preview-and-consent", "ANC-MANIFEST-03", ("preview",)),
    "MANIFEST-APPLY-003": ("operation:ANC-MANIFEST-03", "manifest-current-and-ack", "ANC-MANIFEST-03", ("apply",)),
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


def oracle_digest():
    sources = (getsource(function) for function in (canonical, digest, check_observation, compare))
    return digest("".join(sources).encode())


def retained_passes(graph, report, claim_ids):
    """Check retained bytes and applicable inputs. This performs no probe execution."""
    by_id = {claim["id"]: claim for claim in graph["claims"]}
    runner_path = topology.HERE / "run-controlled.py"
    checkpoint = json.loads((topology.HERE / "evidence/package-checkpoint.json").read_text(encoding="utf-8"))
    package = report["package"]
    if (report["studiedRuntimeRevision"] != topology.PIN or package["build"] != checkpoint["baseline"]["build"]
            or package["packageTreeSha256"] != checkpoint["baseline"]["packageTreeSha256"]
            or report["oracleSha256"] != oracle_digest()
            or report["runnerSha256"] != digest(runner_path.read_bytes())
            or report["dependencyLockSha256"] != digest((topology.ROOT / "package-lock.json").read_bytes())):
        return set()
    passed, observations = set(), {}
    for key in claim_ids:
        obligation = report["obligations"].get(key, {})
        claim = by_id.get(key)
        if (claim is None or report["claims"].get(key) != "PASS"
                or obligation.get("obligationSha256") != digest(canonical(claim))):
            continue
        test_id = OBLIGATIONS[key][2]
        if test_id not in observations:
            probe = PROBES[test_id]
            receipt = report["receipts"].get(test_id, {})
            script_digest = digest((topology.ROOT / probe["script"]).read_bytes())
            fixture = probe.get("fixture")
            fixture_digest = digest((topology.ROOT / fixture).read_bytes()) if fixture else None
            observations[test_id] = None
            if (receipt.get("status") == "PASS" and receipt.get("probeSha256") == script_digest
                    and receipt.get("fixture") == fixture and receipt.get("fixtureSha256") == fixture_digest
                    and receipt.get("inlineFixtureSha256") == (script_digest if fixture is None else None)
                    and receipt.get("tier") == claim["tier"]):
                status, observation, _ = check_observation(
                    receipt | {"status": receipt["runnerStatus"]},
                    receipt["stdout"].encode(), test_id, package["build"], fixture_digest,
                )
                if status == "PASS":
                    observations[test_id] = observation
        observation = observations[test_id]
        if (observation is not None and obligation.get("testId") == test_id
                and obligation.get("attemptId") == observation["attemptId"] and compare(claim, observation) == "PASS"):
            passed.add(key)
    return passed


def verify(graph, runtime, claim_id=None, *, graft3=False):
    runtime = runtime.resolve()
    if graft3:
        # Expected values are inherited hypotheses. The original runtime edges remain historical.
        errors = topology.validate_claims(graph["claims"], {topology.edge_key(row) for row in graph["edges"]})
    else:
        errors = topology.validate(graph)
    if errors:
        return {"status": "invalid", "reason": "invalid obligations", "errors": errors, "claims": {}}
    selected = [claim for claim in graph["claims"] if claim_id is None or claim["id"] == claim_id]
    if not selected:
        return {"status": "NOT RUN", "reason": "unknown claim ID", "claims": {}}
    runner_path = topology.HERE / "run-controlled.py"
    runner = runpy.run_path(str(runner_path))
    try:
        if graft3:
            package = current_package(runtime)
        else:
            package = runner["check_runtime"](runtime)
            checkpoint = json.loads((topology.HERE / "evidence/package-checkpoint.json").read_text(encoding="utf-8"))
            if package["packageTreeSha256"] != checkpoint["baseline"]["packageTreeSha256"]:
                raise ValueError("exact package tree digest differs from the frozen baseline")
    except (OSError, ValueError, subprocess.SubprocessError) as error:
        return {"status": "BLOCKED", "reason": str(error),
                "claims": dict.fromkeys((claim["id"] for claim in selected), "NOT RUN")}

    results, receipts, obligations = {}, {}, {}
    implementation = {"oracleSha256": oracle_digest(), "verifierSourceSha256": digest(Path(__file__).read_bytes()),
                      "runnerSha256": digest(runner_path.read_bytes()),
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
        check = current_observation if graft3 else check_observation
        status, observation, reason = check(attempt, stdout, test_id, package["build"], fixture_digest)
        if digest(script.read_bytes()) != probe_digest or fixture and digest(fixture.read_bytes()) != fixture_digest:
            status, reason = "FAIL", "probe or fixture changed during execution"
        receipts[test_id] = attempt | {
            "command": ["node", str(script), str(runtime)], "tier": "controlled", "mockBoundaries": probe["boundaries"],
            "fixture": probe.get("fixture"), "fixtureSha256": fixture_digest, "probeSha256": probe_digest,
            "inlineFixtureSha256": probe_digest if fixture is None else None,
            "stdout": stdout.decode(errors="replace"), "stderr": stderr.decode(errors="replace"),
            "stderrSha256": digest(stderr), "runnerStatus": attempt["status"], "status": status, "reason": reason,
        }
        for claim in selected:
            if OBLIGATIONS[claim["id"]][2] == test_id:
                claim_key = claim["id"]
                results[claim_key] = compare(claim, observation) if status == "PASS" else status
                obligations[claim_key] = {"testId": test_id, "attemptId": attempt["attemptId"],
                                          "obligationSha256": digest(canonical(claim))}
    verdicts = set(results.values())
    status = "FAIL" if "FAIL" in verdicts else "PASS" if verdicts == {"PASS"} else "BLOCKED"
    if graft3:
        implementation["observationBindingSha256"] = digest(getsource(current_observation).encode())
        implementation["expectationOriginRevision"] = topology.PIN
    return {"status": status, "package": package, "claims": results, "obligations": obligations,
            "receipts": receipts, **implementation}


def current_package(runtime):
    """Require a pristine, exactly built graft-3 checkout before invoking probes."""
    import source_index as source

    actual = source.identity(runtime, "HEAD")
    if actual != source.PIN or source.git("status", "--porcelain", "--untracked-files=all", root=runtime):
        raise ValueError("use the clean detached graft-3 checkout and its normal package")
    if source.changed_paths(runtime, source.PIN):
        raise ValueError("graft-3 protected files or checkout flags differ")
    package_check = runpy.run_path(str(topology.HERE / "package-check.py"))
    expected = package_check["source_tree"](source.PIN)
    expected.update({"manifest.json": expected["extension/manifest.json"], "api-tools.json": None})
    package, _ = package_check["load_package"](runtime / "dist/click2cloud", expected)
    report = json.loads((source.INDEX.parent / "package-graft3-sync.json").read_text(encoding="utf-8"))
    if package["errors"] or package["packageTreeSha256"] != report["baseline"]["packageTreeSha256"]:
        raise ValueError("artifact differs from the verified graft-3 package")
    return package


def current_observation(attempt, stdout, test_id, package, fixture_digest):
    """Check fresh receipt, attempt, artifact and fixture before using the inherited oracle."""
    try:
        raw = json.loads(stdout)
    except (ValueError, UnicodeError):
        return "FAIL" if attempt["exitCode"] is not None else "NOT RUN", None, "missing structured result"
    checks = (
        attempt["exitCode"] == 0 and attempt["status"] == "pass",
        isinstance(raw, dict),
        attempt["testId"] == test_id,
        attempt["stdoutSha256"] == digest(stdout),
    )
    if (not all(checks) or raw.get("testId") != test_id or raw.get("status") != "PASS"
            or not attempt["attemptId"] or raw.get("attemptId") != attempt["attemptId"]
            or raw.get("build") != package or raw.get("fixtureSha256") != fixture_digest):
        return "FAIL", None, "attempt, output, artifact or fixture identity mismatch"
    return "PASS", raw, None
