"""Deterministic source/query payload trials for the frozen Campaign 002 slice."""

import argparse
import json
import os
from pathlib import Path
import statistics
import subprocess
import sys
from tempfile import TemporaryFile
from time import perf_counter

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
QUERY = "laboratory/agent-native/query.py"
PIN = "deadeed78990e575a176eb30af06b02936d2f271"
LIMIT_BYTES = 8192
TIMEOUT = 5

# Expected terms come from source inspection, independently of the new graph.
TASKS = {
    "command-dispatch": {
        "A": ["git", "grep", "-n", "-F", "-e", "screenshotHost().onCommand", "-e", "runner.start(command,tab)",
              PIN, "--", "extension"],
        "B": ["anchor", "extension/screenshot-background.mjs"],
        "C": ["related", "extension/screenshot-background.mjs", "--topology"],
        "terms": ["extension/background.mjs", "extension/screenshot-background.mjs",
                  "screenshotHost().onCommand", "runner.start(command,tab)"],
    },
    "rules-state": {
        "A": ["git", "grep", "-n", "-F", "-e", "screenshotRulesV1", "-e", "storage.get(screenshotPreference)",
              "-e", "storage.set({[screenshotPreference]", PIN, "--", "src/screenshot/rules.mjs"],
        "B": ["get", "screenshotRulesV1", "--type", "state"],
        "C": ["related", "state:screenshotRulesV1", "--topology"],
        "terms": ["src/screenshot/rules.mjs", "screenshotRulesV1", "storage.get", "storage.set"],
    },
    "authorization-route": {
        "A": ["git", "grep", "-n", "-F", "-e", "basic.deliver(input)", "-e", "createBasicScreenshotTransport",
              PIN, "--", "extension/screenshot-background.mjs", "src/basic/host.mjs"],
        "B": ["anchor", "src/basic/host.mjs"],
        "C": ["related", "extension/screenshot-background.mjs", "--topology"],
        "terms": ["src/basic/host.mjs", "extension/screenshot-background.mjs",
                  "basic.deliver(input)", "createBasicScreenshotTransport"],
    },
}


def observe(command, cwd):
    start = perf_counter()
    with TemporaryFile() as output, TemporaryFile() as errors:
        # GNU timeout keeps a stalled subprocess bounded. wait4 isolates RSS to this trial.
        with subprocess.Popen(["timeout", str(TIMEOUT), *command], cwd=cwd,
                              stdout=output, stderr=errors) as process:
            _, status, usage = os.wait4(process.pid, 0)
            process.returncode = os.waitstatus_to_exitcode(status)
        elapsed = (perf_counter() - start) * 1000
        output.seek(0)
        errors.seek(0)
        return output.read(), errors.read(), {
            "exit": process.returncode, "wallMs": round(elapsed, 3),
            "cpuMs": round((usage.ru_utime + usage.ru_stime) * 1000, 3),
            "peakRssKiB": usage.ru_maxrss,
        }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("baseline", type=Path)
    parser.add_argument("--baseline-only", action="store_true")
    args = parser.parse_args()
    baseline = args.baseline.resolve()
    original = "348cac0326c4099a95f5f437772bc1de0db89fc1"
    revision = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=baseline, text=True).strip()
    if revision != original or subprocess.check_output(["git", "status", "--porcelain"], cwd=baseline):
        parser.error("use a clean checkout of the Campaign 002 start as the B baseline")
    candidate = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip()
    conditions = "AB" if args.baseline_only else "ABC"
    trials = []
    for iteration in range(5):
        for task, entry in TASKS.items():
            order = conditions[iteration % len(conditions):] + conditions[:iteration % len(conditions)]
            for condition in order:
                command = entry[condition]
                if condition != "A":
                    command = [sys.executable, "-B", QUERY, *command]
                result, errors, cost = observe(command, ROOT if condition == "C" else baseline)
                missing = [term for term in entry["terms"] if term.encode() not in result[:LIMIT_BYTES]]
                trials.append({"task": task, "condition": condition, "iteration": iteration,
                               "command": command, "stdoutBytes": len(result), "stderrBytes": len(errors),
                               "missing": missing, "complete": not missing and cost["exit"] == 0
                               and len(result) <= LIMIT_BYTES, **cost})
    summary = {}
    for condition in conditions:
        selected = [row for row in trials if row["condition"] == condition]
        warm = [row for row in selected if row["iteration"]]
        summary[condition] = {"complete": sum(row["complete"] for row in selected), "trials": len(selected),
                              "bytes": sum(row["stdoutBytes"] for row in selected),
                              "firstWallMs": [row["wallMs"] for row in selected if not row["iteration"]],
                              "warmMedianWallMs": statistics.median(row["wallMs"] for row in warm),
                              "medianCpuMs": statistics.median(row["cpuMs"] for row in selected),
                              "maxRssKiB": max(row["peakRssKiB"] for row in selected)}
    print(json.dumps({"runtime": PIN, "baselineKnowledgeRevision": revision, "candidateKnowledgeRevision": candidate,
                      "summary": summary, "trials": trials}, indent=2))


if __name__ == "__main__":
    main()
