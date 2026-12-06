"""Run the fixed screenshot probe and adjudicate its observations."""

from hashlib import sha256
import json
from pathlib import Path
import runpy
import subprocess
from tempfile import TemporaryDirectory

import topology

FIXTURE = "tests/fixtures/images/picture.png"
ROUTES = (
    ("alt-q", 1, 1), ("ctrl-shift-y", 2, 1), ("ctrl-shift-y", 2, 2),
    ("alt-q", 1, 1), ("ctrl-shift-y", 1, 1),
)


def check_observation(exit_code, observation, package, fixture_digest):
    """Only observations from the exact successful run are eligible for proof."""
    oracles = {oracle: "NOT RUN" for oracle in topology.ORACLES}
    if exit_code is None:
        return oracles, "no completed probe execution"
    if exit_code != 0:
        return dict.fromkeys(oracles, "FAIL"), f"probe exited {exit_code}"
    if (not isinstance(observation, dict) or observation.get("testId") != "SS-SHORTCUT-01"
            or observation.get("status") != "PASS" or observation.get("build") != package
            or package.get("revision") != topology.PIN or observation.get("fixtureSha256") != fixture_digest):
        return dict.fromkeys(oracles, "FAIL"), "probe type, result, build or fixture identity mismatch"

    expected = [{"command": "screenshot.capture." + key, "matched": cards, "outputs": outputs,
                 "chromeCaptureCalls": 1, "independentlyHashedOutputs": outputs, "observedState": "confirmed"}
                for key, cards, outputs in ROUTES]
    verdicts = {
        "routes": observation.get("attempts") == expected,
        "persisted-rules": observation.get("staleEditRejected") is True
                           and observation.get("reopenedDefaultAndOtherCardPreserved") is True,
        "unassigned-binding": observation.get("unassignedChromeBindingFixture") is True
                              and observation.get("permittedSharedFirstCommand") is True,
        "corrupt-rules": observation.get("corruptRules") == {
            "state": "blocked", "code": "SCREENSHOT_RULES_UNAVAILABLE", "captures": 0, "deliveries": 0, "writes": 0,
        },
    }
    return {key: "PASS" if passed else "FAIL" for key, passed in verdicts.items()}, None


def verify(graph, runtime):
    runtime = runtime.resolve()
    runner = runpy.run_path(str(topology.HERE / "run-controlled.py"))
    command = ["node", str(topology.ROOT / topology.PROBE), str(runtime)]
    result = {"command": command, "fixture": FIXTURE, "tier": "controlled",
              "mockBoundaries": ["Chrome tabs/commands", "local storage", "delivery"]}
    try:
        report = runner["check_runtime"](runtime)
        checkpoint = json.loads((topology.HERE / "evidence/package-checkpoint.json").read_text(encoding="utf-8"))
        if report["packageTreeSha256"] != checkpoint["baseline"]["packageTreeSha256"]:
            raise ValueError("exact package tree digest differs from the frozen baseline")
    except (OSError, ValueError, subprocess.SubprocessError) as error:
        return result | {"exit": None, "status": "BLOCKED", "reason": str(error),
                         "claims": {claim["id"]: "NOT RUN" for claim in graph["claims"]}}

    fixture_digest = sha256((runtime / FIXTURE).read_bytes()).hexdigest()
    result.update(package=report, fixtureSha256=fixture_digest,
                  probeSha256=sha256(Path(command[1]).read_bytes()).hexdigest())
    with TemporaryDirectory(prefix="redown-claim-") as directory:
        output = Path(directory)
        attempt = runner["run_probe"](runtime, output, "SS-SHORTCUT-01", Path(topology.PROBE).name)
        stdout = (output / attempt["stdoutPath"]).read_bytes()
        stderr = (output / attempt["stderrPath"]).read_bytes()
    try:
        observation = json.loads(stdout)
    except (ValueError, UnicodeError):
        observation = None
    exit_code = attempt["exitCode"]
    outcomes, reason = check_observation(exit_code, observation, report["build"], fixture_digest)
    status = "BLOCKED" if exit_code is None else "PASS" if set(outcomes.values()) == {"PASS"} else "FAIL"
    return result | {"exit": exit_code, "stdout": stdout.decode(errors="replace"),
                     "stdoutSha256": attempt["stdoutSha256"], "stderr": stderr.decode(errors="replace"),
                     "startedAt": attempt["startedAt"], "elapsedMs": attempt["elapsedMs"],
                     "claims": {claim["id"]: outcomes[claim["oracle"]] for claim in graph["claims"]},
                     "status": status, "reason": reason}
