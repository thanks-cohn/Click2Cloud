"""Run fixed graft-3 source, inherited lookup and current lookup trials."""

import argparse
from hashlib import sha256
import json
from pathlib import Path
import runpy
import statistics
import subprocess
import sys

from source_index import PIN, ROOT, RUN, changed_paths, identity

QUERY = "laboratory/agent-native/query.py"
OBSERVE = runpy.run_path(str(Path(__file__).with_name("campaign-002-benchmark.py")))["observe"]
BYTE_CAP = 24 * 1024


def query(*arguments, current=False):
    return [sys.executable, "-B", QUERY, *("current",) * current, *arguments]


def access(operation):
    return query("access", operation, current=True)


def grep(*needles):
    terms = [argument for needle in needles for argument in ("-e", needle)]
    return ["git", "grep", "-n", "-o", "-F", *terms, PIN, "--", "extension", "src", "laboratory/agent-native"]


# Source witnesses were located and written down before collecting timing data.
# Each arm is given the same task and emits locators rather than full source lines.
TASKS = {
    "notification": {
        "expected": [
            ["extension/background.mjs", "onVerifiedCurrent"],
            ["src/chrome/save-notice.mjs", "createClosedShelfSaveNotice"],
            ["src/aesthetic/visual-feedback.mjs", "notificationAllowed"],
            ["extension/console-save-notice.js", "redown-priority-notice"],
            ["extension/shelf-notifications.mjs", "onReconnect?.()"],
            ["extension/app.mjs", "onReconnect:()=>login()"],
        ],
        "source": [grep("onVerifiedCurrent", "createClosedShelfSaveNotice", "notificationAllowed",
                        "redown-priority-notice", "onReconnect?.()", "onReconnect:()=>login()")],
        "inherited": [query("get", "N08", "--type", "rule"), query("anchor", "extension/shelf-notifications.mjs")],
        "current": [access("NOTIFY-DELIVERY"), access("NOTIFY-SETTINGS"), access("NOTIFY-RECONNECT")],
    },
    "screenshot-accounting": {
        "expected": [
            ["extension/background.mjs", "screenshotHost().onCommand"],
            ["extension/screenshot-background.mjs", "localSaves.screenshot"],
            ["extension/screenshot-background.mjs", "if(job.localOnly)return"],
            ["extension/background.mjs", "accountQueueReceipt(currentReceipt,row)"],
            ["extension/background.mjs", "accountQueueReceipt(localSaveReceipt,row)"],
            ["src/queue/store.mjs", "createHistoryStore"],
        ],
        "source": [grep("screenshotHost().onCommand", "localSaves.screenshot", "if(job.localOnly)return",
                        "accountQueueReceipt(currentReceipt,row)", "accountQueueReceipt(localSaveReceipt,row)",
                        "createHistoryStore")],
        "inherited": [query("related", "extension/screenshot-background.mjs", "--topology"),
                      query("get", "SS-SHORTCUT-01", "--type", "operation")],
        "current": [access("SCREENSHOT-CAPTURE"), query("related", "extension/screenshot-background.mjs",
                    "--limit", "18", current=True)],
    },
    "history-navigation": {
        "expected": [
            ["extension/navigation.mjs", "shelfNavigationPlacementV1"],
            ["extension/app.mjs", "async function show(next)"],
            ["extension/app.css", "history-unavailable-login-title"],
            ["extension/app.css", "history-unavailable-login-subtitle"],
            ["extension/history-v2-cards.mjs", "createHistoryCards"],
        ],
        "source": [grep("shelfNavigationPlacementV1", "async function show(next)", "history-unavailable-login-title",
                        "history-unavailable-login-subtitle", "createHistoryCards")],
        "inherited": [query("anchor", "extension/navigation.mjs"), query("anchor", "extension/app.css")],
        "current": [access("NAV-HISTORY"), access("HISTORY-ARTWORK")],
    },
    "authorized-invocation": {
        "expected": [
            ["src/api/service.mjs", "commitConfigChange"],
            ["src/persistence/current-store.mjs", "commitProduct"],
            ["laboratory/agent-native/current-probe.mjs", "snapshot()"],
        ],
        "source": [grep("commitConfigChange", "commitProduct", "snapshot()")],
        "inherited": [query("get", "commitConfigChange", "--type", "method"), query("anchor", "commitProduct")],
        "current": [query("get", "commitConfigChange", "--type", "api", current=True), access("CURRENT-CONFIG")],
    },
    "storage-auth": {
        "expected": [
            ["src/persistence/current-store.mjs", "CONFIGURATION_RECORD_MISSING"],
            ["src/basic/host.mjs", "BASIC_STORAGE_UNAVAILABLE"],
            ["src/basic/lib/auth.js", "createAuth"],
            ["src/auth/cloudflare-oauth.mjs", "createCloudflareOAuth"],
        ],
        "source": [grep("CONFIGURATION_RECORD_MISSING", "BASIC_STORAGE_UNAVAILABLE", "createAuth", "createCloudflareOAuth")],
        "inherited": [query("get", "CONFIGURATION_RECORD_MISSING", "--type", "diagnostic"),
                      query("anchor", "src/basic/lib/auth.js"), query("anchor", "src/auth/cloudflare-oauth.mjs")],
        "current": [query("get", "CONFIGURATION_RECORD_MISSING", "--type", "error", current=True),
                    access("BASIC-AUTH"), access("CLOUDFLARE-AUTH")],
    },
}


def oracle():
    expected = {}
    for task, entry in TASKS.items():
        witnesses = []
        for path, literal in entry["expected"]:
            raw = subprocess.check_output(["git", "show", PIN + ":" + path], cwd=ROOT, encoding="utf-8")
            lines = [n for n, line in enumerate(raw.splitlines(), 1) if literal in line]
            if not lines:
                raise ValueError(f"oracle witness missing: {path} {literal}")
            witnesses.append({"path": path, "literal": literal, "lines": lines})
        expected[task] = witnesses
    return expected


def json_witnesses(value):
    if isinstance(value, dict):
        path = value.get("path")
        line = value.get("line")
        if not line and isinstance(value.get("span"), list):
            line = value["span"][0]
        if isinstance(path, str) and isinstance(line, int):
            yield path, line
        for field in value.values():
            yield from json_witnesses(field)
    elif isinstance(value, list):
        for field in value:
            yield from json_witnesses(field)


def trial(task, arm, commands, root, expected, iteration):
    runs = [OBSERVE(command, root) for command in commands]
    output = b"\n".join(raw for raw, _, _ in runs)
    cut = output[:BYTE_CAP].decode(errors="replace")
    locators = set()
    if arm == "source":
        for line in cut.splitlines():
            items = line.split(":", 3)
            if len(items) == 4 and items[2].isdigit():
                locators.add((items[1], int(items[2])))
    else:
        for raw, _, _ in runs:
            try:
                locators.update(json_witnesses(json.loads(raw)))
            except (ValueError, UnicodeError):
                continue
    matches = [row for row in expected if any((row["path"], line) in locators for line in row["lines"])]
    hints = [row for row in expected if row["path"] in cut and row["literal"] in cut]
    return {"task": task, "arm": arm, "iteration": iteration, "commands": commands,
            "stdoutBytes": len(output), "stdoutSha256": sha256(output).hexdigest(), "overBudget": len(output) > BYTE_CAP,
            "stderrBytes": sum(len(error) for _, error, _ in runs), "exits": [run["exit"] for _, _, run in runs],
            "matchingSourceLocators": len(matches), "textHints": len(hints), "expected": len(expected),
            "missing": [row for row in expected if row not in matches],
            "returnedSourceRefs": [{"path": path, "line": line} for path, line in sorted(locators)[:45]],
            "returnedSourceRefTotal": len(locators),
            "wallMs": round(sum(run["wallMs"] for _, _, run in runs), 3),
            "cpuMs": round(sum(run["cpuMs"] for _, _, run in runs), 3),
            "peakRssKiB": max(run["peakRssKiB"] for _, _, run in runs)}


def summarize(rows):
    return {"witnessesFound": sum(row["matchingSourceLocators"] for row in rows),
            "witnessesExpected": sum(row["expected"] for row in rows),
            "textHints": sum(row["textHints"] for row in rows), "stdoutBytes": sum(row["stdoutBytes"] for row in rows),
            "overBudget": sum(row["overBudget"] for row in rows),
            "medianWallMs": round(statistics.median(row["wallMs"] for row in rows), 3),
            "medianCpuMs": round(statistics.median(row["cpuMs"] for row in rows), 3),
            "maxPeakRssKiB": max(row["peakRssKiB"] for row in rows)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("inherited", type=Path, help="detached checkout of the pinned request revision")
    args = parser.parse_args()
    inherited = args.inherited.resolve()
    if identity(inherited, "HEAD") != RUN or changed_paths(inherited, PIN) or changed_paths(ROOT, PIN):
        parser.error("use the exact request checkout with matching graft-3 protected files in both arms")
    answers = oracle()
    arms = ("source", "inherited", "current")
    rows = []
    for iteration in range(3):
        for task, entry in TASKS.items():
            for arm in arms[iteration:] + arms[:iteration]:
                rows.append(trial(task, arm, entry[arm], inherited if arm == "inherited" else ROOT, answers[task], iteration))
    summary = {arm: summarize([row for row in rows if row["arm"] == arm]) for arm in arms}
    print(json.dumps({"runtimeRevision": PIN, "inheritedKnowledgeRevision": RUN,
                      "candidateKnowledgeRevision": identity(ROOT, "HEAD"), "byteCap": BYTE_CAP,
                      "coldAgentReview": "NOT RUN", "sourceWitnessOracle": answers,
                      "summary": summary, "trials": rows}, sort_keys=True, separators=(",", ":")))


if __name__ == "__main__":
    main()
