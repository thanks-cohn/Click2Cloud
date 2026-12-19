"""Compare exact Git cues, inherited lookup and the expanded lookup on one runtime."""

import argparse
from hashlib import sha256
import json
from pathlib import Path
import runpy
import statistics
import subprocess
import sys

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
HELPERS = runpy.run_path(str(HERE / "campaign-002-benchmark.py"))
OBSERVE = HELPERS["observe"]
PIN = HELPERS["PIN"]
LIMIT = HELPERS["LIMIT_BYTES"]
BASELINE = "285cd1cec48cb0200079e22dc31bc43d0fa96126"
QUERY = "laboratory/agent-native/query.py"
CURRENT = "src/persistence/current-store.mjs"
API = "src/api/service.mjs"
BACKGROUND = "extension/background.mjs"
REGISTRAR = "src/chrome/registrar.mjs"
MANIFEST = "src/manifest/service.mjs"


def grep(paths, *terms):
    needles = [item for term in terms for item in ("-e", term)]
    return [["git", "grep", "-n", "-F", *needles, PIN, "--", *paths]]


def query(*args):
    return [sys.executable, "-B", QUERY, *args]


def topology(origin, direction, depth, limit):
    return [query("related", origin, "--topology", "--direction", direction,
                  "--depth", str(depth), "--limit", str(limit))]


# Inherited and candidate commands follow the frozen design. The corrected
# CURRENT cue is a separate author-known task. The original miss stays scored.
TASKS = {
    "current-frozen": {
        "A": grep([CURRENT, API], "getConfiguration')data=state;", "commitConfiguration"),
        "B": [query("anchor", CURRENT)],
        "C": topology(CURRENT, "dependents", 2, 12),
        "terms": [CURRENT, API, "getConfiguration", "commitConfiguration"],
    },
    "current-corrected": {
        "A": grep([CURRENT, API], "getConfiguration')data=state;", "commitConfigChange') {",
                  "await current.commitProduct({...next", "async function commitProduct("),
        "B": [query("anchor", CURRENT)],
        "C": topology(CURRENT, "dependents", 2, 12),
        "terms": [CURRENT, API, "commitProduct", "current.read"],
    },
    "authorization": {
        "A": grep([BACKGROUND, API], "const api=createEngineApi(", "permissions.authorize(r)",
                  "export function createEngineApi(", "result:data,phase:'response'"),
        "B": [query("anchor", API)],
        "C": topology(API, "both", 1, 12),
        "terms": [BACKGROUND, API, "createEngineApi", "authorize"],
    },
    "native-lifecycle": {
        "A": grep([BACKGROUND, REGISTRAR], "contextMenus.onClicked", "chrome?.contextMenus?.create",
                  "const registrar=createChromeRegistrar("),
        "B": [query("anchor", BACKGROUND)],
        "C": topology("operation:ANC-NATIVE-03", "both", 2, 8),
        "terms": [BACKGROUND, REGISTRAR, "onClicked", "contextMenus", "create"],
    },
    "manifest": {
        "A": grep([API, MANIFEST], "previewMenuManifest:[", "inspectManifestBindings:[",
                  "provisionMenuManifest:[", "commitMenuManifest:[", "await current.commitProduct({...candidate.configuration"),
        "B": [query("get", "previewMenuManifest", "--type", "method"),
              query("get", "commitMenuManifest", "--type", "method")],
        "C": topology("operation:ANC-MANIFEST-03", "dependencies", 2, 8),
        "terms": ["previewMenuManifest", "inspectManifestBindings", "provisionMenuManifest", "commitMenuManifest", "current"],
    },
}


def revision(directory):
    return subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=directory, text=True).strip()


def evaluate(task, condition, iteration, entry, cwd):
    commands = entry[condition]
    observations = [OBSERVE(command, cwd) for command in commands]
    payload = b"".join(raw for raw, _, _ in observations)
    outcomes = [cost for _, _, cost in observations]
    missing = [term for term in entry["terms"] if term.encode() not in payload[:LIMIT]]
    return {
        "task": task, "condition": condition, "iteration": iteration, "commands": commands, "calls": len(commands),
        "stdoutBytes": len(payload), "stdoutSha256": sha256(payload).hexdigest(),
        "stderrBytes": sum(len(err) for _, err, _ in observations),
        "exits": [item["exit"] for item in outcomes], "missing": missing,
        "complete": len(payload) <= LIMIT and not missing and all(item["exit"] == 0 for item in outcomes),
        "wallMs": round(sum(item["wallMs"] for item in outcomes), 3),
        "cpuMs": round(sum(item["cpuMs"] for item in outcomes), 3),
        "peakRssKiB": max(item["peakRssKiB"] for item in outcomes),
    }


def summarize(rows):
    warm = [row for row in rows if row["iteration"]]
    return {
        "complete": sum(row["complete"] for row in rows),
        "trials": len(rows),
        "calls": sum(row["calls"] for row in rows),
        "bytes": sum(row["stdoutBytes"] for row in rows),
        "warmMedianWallMs": round(statistics.median(row["wallMs"] for row in warm), 3),
        "medianCpuMs": round(statistics.median(row["cpuMs"] for row in rows), 3),
        "maxRssKiB": max(row["peakRssKiB"] for row in rows),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("baseline", type=Path)
    parser.add_argument("candidate", type=Path, nargs="?", default=ROOT)
    args = parser.parse_args()
    baseline, candidate = args.baseline.resolve(), args.candidate.resolve()
    if revision(baseline) != BASELINE:
        parser.error("use the exact inherited Campaign 003 checkout")
    trials = []
    for iteration in range(5):
        order = "ABC"[iteration % 3:] + "ABC"[:iteration % 3]
        for task, entry in TASKS.items():
            trials.extend(evaluate(task, arm, iteration, entry, candidate if arm == "C" else baseline)
                          for arm in order)
    summary = {arm: summarize([row for row in trials if row["condition"] == arm]) for arm in "ABC"}
    by_task = {task: {arm: summarize([row for row in trials if row["task"] == task and row["condition"] == arm])
                      for arm in "ABC"} for task in TASKS}
    print(json.dumps({"runtime": PIN, "baselineKnowledgeRevision": BASELINE,
                      "candidateKnowledgeRevision": revision(candidate), "byteCap": LIMIT,
                      "referenceTerms": {task: value["terms"] for task, value in TASKS.items()},
                      "summary": summary, "byTask": by_task, "trials": trials}, indent=2))


if __name__ == "__main__":
    main()
