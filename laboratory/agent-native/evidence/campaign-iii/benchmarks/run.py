"""Run the frozen task benchmark from either checkout with an external output path."""

import argparse
from hashlib import sha256
import json
from pathlib import Path
import resource
import subprocess
import sys
import time

PLAN = Path(__file__).with_name("benchmark-plan.json")
QUERY = ["-B", "laboratory/agent-native/query.py"]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("profile", choices=("incoming", "candidate"))
    parser.add_argument("checkout", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    plan = json.loads(PLAN.read_bytes())
    cases = plan["cases"] + [
        {"id": "legacy-symbol-corrected", "incoming": ["current", "get", "operationId", "--type", "symbol", "--limit", "5"]},
        {"id": "unfamiliar-explorer", "term": "createDirectorySearch",
         "incoming": ["current", "get", "createDirectorySearch", "--type", "symbol", "--limit", "5"]},
    ]
    records = []
    for case in cases:
        command = case["incoming"]
        if args.profile == "candidate" and "term" in case:
            action = "impact" if case["id"] == "invalidation" else "plan"
            command = ["campaign3", action, case["term"], "--limit", "5"]
        argv = [sys.executable, *QUERY, *command]
        for mode in ("first", "repeat"):
            start = time.monotonic()
            result = subprocess.run(argv, cwd=args.checkout, capture_output=True, timeout=plan["budgetSecondsPerCommand"])
            try:
                answer = json.loads(result.stdout)
            except ValueError:
                answer = {}
            records.append({"id": case["id"], "mode": mode, "command": argv, "seconds": round(time.monotonic() - start, 4),
                            "exit": result.returncode, "bytes": len(result.stdout) + len(result.stderr),
                            "peakChildrenRssKiB": resource.getrusage(resource.RUSAGE_CHILDREN).ru_maxrss,
                            "sha256": sha256(result.stdout).hexdigest(), "manualSteps": 1, "status": answer.get("status"),
                            "total": answer.get("total"), "firstIds": [row.get("id") for row in answer.get("records", [])[:5]],
                            "instrument": next((row["instrument"] for row in answer.get("records", []) if row.get("instrument")), None)})
    with args.output.open("x") as output:
        json.dump(records, output, indent=2)
        output.write("\n")


if __name__ == "__main__":
    main()
