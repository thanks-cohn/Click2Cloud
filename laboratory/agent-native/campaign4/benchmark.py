"""Measure equal-result lookups and evidence yield on retained question pairs."""

import argparse
from hashlib import sha256
import json
from pathlib import Path
import resource
from statistics import median
import subprocess
import sys
import time

SAMPLES = 3
QUERY = [sys.executable, "-B", "laboratory/agent-native/query.py"]
METHOD = ["current", "get", "commitMenuManifest", "--type", "api", "--limit", "1"]
EXAMPLES = {
    "manifest-method": (METHOD, ["campaign4", "lookup", "commitMenuManifest", "--kind", "api", "--limit", "1"]),
    "native-receipt": (["campaign3", "matrix", "iii:native-delivery", "--limit", "4"],
                       ["campaign4", "matrix", "native-delivery", "--limit", "4"]),
    "media-holdout": (["campaign3", "plan", "readSavedMedia", "--limit", "4"],
                      ["campaign4", "lookup", "ordered bounded ranges reconstruct every byte", "--kind", "test", "--limit", "4"]),
    "unknown": (["campaign3", "plan", "NO_ENTRY_72408ABC", "--limit", "4"],
                ["campaign4", "lookup", "NO_ENTRY_72408ABC", "--limit", "4"]),
}


def sample(checkout, args):
    readings = []
    for _ in range(SAMPLES):
        start = time.monotonic()
        run = subprocess.run(QUERY + args, cwd=checkout, capture_output=True, timeout=35)
        parsed = json.loads(run.stdout)
        rows = parsed.get("records", [])
        readings.append({"elapsed": round(time.monotonic() - start, 5), "exit": run.returncode,
                         "stdoutBytes": len(run.stdout), "stderrBytes": len(run.stderr),
                         "status": parsed.get("status"), "count": parsed.get("total"),
                         "answerSha256": sha256(run.stdout).hexdigest(),
                         "keys": [row.get("id", row.get("name")) for row in rows],
                         "rows": rows})
    timings = [row.pop("elapsed") for row in readings]
    first = readings[0]
    if any(row != first for row in readings[1:]):
        raise ValueError("Benchmark answer changed between identical read-only queries")
    return first | {"seconds": timings, "medianSeconds": round(median(timings), 5), "agentCommands": 1, "ownerCommands": 0}


def reduce_api(rows):
    if not rows:
        return None
    row = rows[0]
    # Legacy command wraps the metadata and adds source provenance.
    registry = row.get("schema", row)
    return {key: registry.get(key) for key in ("name", "inputSchema", "outputSchema", "scope", "transport", "version", "effectful")}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("incoming", type=Path)
    parser.add_argument("candidate", type=Path)
    args = parser.parse_args()
    cells = {}
    for name, (before, after) in EXAMPLES.items():
        cells[name] = {"incoming": sample(args.incoming, before), "candidate": sample(args.candidate, after)}
    same = sample(args.candidate, METHOD)
    baseline_api = reduce_api(cells["manifest-method"]["incoming"]["rows"])
    current_api = reduce_api(cells["manifest-method"]["candidate"]["rows"])
    equality = baseline_api == current_api and baseline_api is not None and baseline_api["name"] == "commitMenuManifest"
    cells["manifest-method"]["legacyOnCandidate"] = same
    print(json.dumps({"schemaVersion": 1, "sampleCountEach": SAMPLES, "cases": cells,
                      "equivalentManifestContract": equality,
                      "peakChildRssKiB": resource.getrusage(resource.RUSAGE_CHILDREN).ru_maxrss,
                      "scope": "One CLI lookup per sample. Filesystem cache was not flushed. Cross-domain answers have different output scope."},
                     sort_keys=True, separators=(",", ":")))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
