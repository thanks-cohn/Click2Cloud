"""Compare identical navigation questions with pinned, scripted local and file-only walks."""

from argparse import ArgumentParser
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from campaign6.benchmark import Walkthrough
from campaign7 import pins
from campaign7.conservation import INCOMING
import source_index as source

QUESTIONS = {
    "build": "What is the exact qualified runtime and the installed owner build?",
    "issue": "What is the appearance issue ID and its current disposition?",
    "state": "Who owns the preference, CURRENT and native generation?",
    "source": "Where does the recovery handler live, with an exact source anchor?",
    "script": "Which registered instrument reproduces partial appearance recovery?",
    "negative": "What does the numeric quota exception demonstrate?",
    "evidence": "Where is the independently checked nine-byte Local fixture outcome?",
    "continuation": "What stable task resumes the late-write / restart investigation?",
}


def structured(model, expected):
    claims = {row["id"]: row["statement"] for row in model["claims"]}
    refs = {row["id"]: row for row in model["refs"]}
    return {
        "build": model["identity"]["runtime"] == expected and model["identity"]["installedOwnerBuild"] == "UNKNOWN",
        "state": "aestheticPreferenceV1" in claims["CV-APPEARANCE-STORE"] and "IndexedDB" in claims["CV-CURRENT"]
                 and "Native callback" in claims["CV-CURRENT"],
        "source": refs["appearance-handler"]["path"] == "extension/background.mjs" and
                  len(refs["appearance-handler"]["blob"]) == 40 and bool(refs["appearance-handler"]["lines"]),
        "negative": "numeric code 22" in claims["CV-QUOTA"] and "RECOVERY_COMPONENT_UNAVAILABLE" in claims["CV-QUOTA"],
        "evidence": refs["appearance-byte-readback"]["evidenceId"] == "EV-VI-APPEARANCE-19" and
                    "nine delivered fixture bytes" in claims["CV-LOCAL-SAVE"],
        "continuation": any(row["id"] == "VII-NEXT-02" and "appearance-late-write" in row["citations"] and row["command"]
                            for row in model.get("navigation", [])),
    }


def local(root, expected):
    walk = Walkthrough(root)
    code, model = walk.query("current", "reference")
    if code:
        raise ValueError(f"Current Version lookup exited {code}: {model}")
    answers = structured(model, expected)
    if "issueStatuses" in model:
        answers["issue"] = model["issueStatuses"].get("C2C-RECOVERY-APPEARANCE") == "reproduced"
    else:
        code, issue = walk.query("current", "issues", "P0-appearance")
        answers["issue"] = code == 0 and issue["records"][0]["id"] == "C2C-RECOVERY-APPEARANCE" and (
            issue["records"][0]["status"] == "reproduced")
    if "instruments" in model:
        answers["script"] = any(row["id"] == "cap:operational-appearance" and row["instrument"] == "VI-P0-appearance"
                                for row in model["instruments"])
    else:
        code, instrument = walk.query("campaign2", "capabilities", "cap:operational-appearance", "--exact")
        answers["script"] = code == 0 and instrument["records"][0]["instrument"] == "VI-P0-appearance"
    comparable = len(walk.steps)
    if expected == pins.RUNTIME:
        code, held = walk.query("current", "navigate", "--kind", "journey", "src/chrome/provider-panel.mjs")
        a = code == 0 and held["records"][0]["id"] == "JOURNEY-SHELF-OPEN" and held["records"][0]["status"] == "blocked"
        code, reject = walk.query("current", "navigate", "--kind", "journey", "C2C-NONEXISTENT-TEST")
        b = code == 1 and reject["total"] == 0
        code, reject = walk.query("current", "reference", "--revision", pins.BASELINE)
        c = code == 3 and reject["status"] == "stale-or-invalid"
        held_out = {"reverseJourneyBySource": a, "unknownNavigatorTermRejected": b, "historicalRuntimeRejected": c}
    else:
        held_out = {}
    return {"answers": answers, "comparableSteps": walk.steps[:comparable], "heldOut": held_out,
            "heldOutSteps": walk.steps[comparable:]}


def file_only(root, expected):
    from time import perf_counter

    steps = []

    def read(path):
        start = perf_counter()
        contents = (root / path).read_bytes()
        steps.append({"file": path, "responseBytes": len(contents), "seconds": round(perf_counter() - start, 5)})
        return contents.decode()

    text = read("laboratory/agent-native/CURRENT-VERSION.md")
    script = "`cap:operational-appearance`" in text
    if not script:
        script = "cap:operational-appearance" in read("laboratory/agent-native/Script_belongs_here.md")
    issue = "`C2C-RECOVERY-APPEARANCE`](../../bugs-and-issues/registry.json) · reproduced" in text
    if not issue:
        registry = read("bugs-and-issues/registry.json")
        issue = '"id": "C2C-RECOVERY-APPEARANCE"' in registry and '"status": "reproduced"' in (
            registry.split('"id": "C2C-RECOVERY-APPEARANCE"', 1)[1].split('"owners"', 1)[0])
    return {"answers": {
        "build": expected in text and ("installed build is unknown" in text or "Owner-installed build" in text),
        "issue": issue,
        "state": all(word in text for word in ("aestheticPreferenceV1", "IndexedDB", "Native callback")),
        "source": all(word in text for word in ("[^appearance-handler]", "extension/background.mjs", "L736–L771")),
        "script": script,
        "negative": "numeric code 22" in text and "RECOVERY_COMPONENT_UNAVAILABLE" in text,
        "evidence": "appearance-byte-readback" in text and "nine delivered fixture bytes" in text,
        "continuation": "VII-NEXT-02" in text and "submitted-write ordering" in text,
    }, "comparableSteps": steps}


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--incoming", type=Path, required=True)
    args = parser.parse_args()
    if source.identity(args.incoming, "HEAD") != INCOMING:
        raise SystemExit("Use the exact incoming Campaign VI handoff")
    result = {"schemaVersion": 1, "method": "Scripted simulation using identical questions. File-only reads require no executable index.",
              "questions": QUESTIONS,
              "incoming": {"local": local(args.incoming, pins.BASELINE), "fileOnly": file_only(args.incoming, pins.BASELINE)},
              "current": {"local": local(source.ROOT, pins.RUNTIME), "fileOnly": file_only(source.ROOT, pins.RUNTIME)}}
    print(source.encode(result).decode(), end="")
    return int(not all(value for profile in result["current"].values() for value in
                       (*profile["answers"].values(), *profile.get("heldOut", {}).values())))


if __name__ == "__main__":
    raise SystemExit(main())
