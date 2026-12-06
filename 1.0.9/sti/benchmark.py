"""Run bounded paired retrieval trials and score against a separate oracle."""

from collections import defaultdict
import csv
import json
from pathlib import Path
import random
import re
import statistics
import subprocess
import sys
from time import perf_counter_ns

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from trace import PIN, ROOT, load, search  # noqa: E402

INDEX = "80b6f4171f489fb1eace9722a2a52dc0db0b520a"
LIMIT_SECONDS = 5
LIMIT_BYTES = 8192
LIMIT_STEPS = 6
SEED = 109
SEARCH_PATHS = (
    "src", "extension", "right2cloud-module/src", "tests", "scripts", "laboratory",
    "11.2026/workings/right-click-workings.json", "11.25.2026/live-python-lab/python",
    "1.0.7/scouting/phase-2", "1.0.8/decision-rows.tsv", "docs/api", "scaffold/gui", "reasons"
)


def read_tsv(file):
    with file.open(encoding="utf-8", newline="") as source:
        return list(csv.DictReader(source, delimiter="\t"))


def conventional(term):
    command = ["git", "grep", "-nIiF", "--threads=1", "-m", "2", "-e", term, PIN, "--", *SEARCH_PATHS]
    result = subprocess.run(command, cwd=ROOT, capture_output=True, text=True,
                            encoding="utf-8", timeout=1.0, check=False)
    if result.returncode not in (0, 1):
        raise RuntimeError(result.stderr)
    hits = [line.removeprefix(PIN + ":") for line in result.stdout.splitlines()]
    # Quoted lexical hits in old navigation may be numerous. Keep a bounded
    # number of actual results, including negatives, in order of retrieval.
    return hits[:6]


def indexed(records, term):
    return [json.dumps(row, ensure_ascii=False, sort_keys=True)
            for row in search(records, term, limit=6)]


def history(term):
    return subprocess.check_output(
        ["git", "log", "-4", "--fixed-strings", "--regexp-ignore-case", f"--grep={term}",
         "--format=%h %s", PIN], cwd=ROOT, text=True, encoding="utf-8", timeout=1.0).splitlines()


def gather(task, mode, records, cache):
    seen, excerpts, steps, repeats, reused = set(), [], 0, 0, 0
    size = 0
    deadline = perf_counter_ns() + LIMIT_SECONDS * 1_000_000_000
    terms = task["lookup"].split("|")
    for term_index, term in enumerate(terms):
        channels = ("index", "git", "history") if mode == "index" else ("git", "history")
        for channel in channels:
            if steps >= LIMIT_STEPS or size >= LIMIT_BYTES or perf_counter_ns() >= deadline:
                break
            # History search is a useful existing navigation aid for both
            # conditions on the explicitly historical task.
            if channel == "history" and (task["stratum"] != "provenance" or term_index != 0):
                continue
            key = (channel, term)
            if key in cache:
                hits = cache[key]
                reused += 1
            else:
                steps += 1
                hits = indexed(records, term) if channel == "index" else conventional(term) if channel == "git" else history(term)
                cache[key] = hits
            for hit in hits:
                hit = re.sub(r"[\x00-\x08\x0b-\x1f\x7f]", "", hit)
                if hit in seen:
                    repeats += 1
                    continue
                # Store and score exactly the bounded navigation excerpts.
                encoded = hit.encode("utf-8")
                if size + len(encoded) + 1 > LIMIT_BYTES:
                    continue
                seen.add(hit)
                excerpts.append(hit)
                size += len(encoded) + 1
    return excerpts, steps, repeats, reused, size


def score(excerpts, oracle):
    def includes(haystack, field):
        return any(value.casefold() in haystack.casefold() for value in oracle[field].split("|"))

    transcript = "\n".join(excerpts)
    dimensions = ("owner", "contract", "evidence")
    matched = [field for field in dimensions if includes(transcript, field)]
    irrelevant = sum(not any(includes(line, field) for field in dimensions) for line in excerpts)
    return matched, irrelevant


def main():
    tasks = read_tsv(HERE / "tasks.tsv")
    oracle = {row["id"]: row for row in read_tsv(HERE / "oracle.tsv")}
    if len(tasks) != 16 or {row["id"] for row in tasks} != set(oracle):
        raise ValueError("Benchmark task/oracle mismatch")
    records = load()
    rng = random.Random(SEED)
    results = []
    for repetition in range(2):
        order = list(tasks)
        rng.shuffle(order)
        for number, task in enumerate(order):
            for warmth in ("cold", "warm"):
                modes = ("baseline", "index") if (repetition + number) % 2 == 0 else ("index", "baseline")
                for mode in modes:
                    cache = {}
                    if warmth == "warm":
                        # Identical earlier related questions in both conditions.
                        # A shared first cue may be reused from the prior answer.
                        gather({"lookup": task["lookup"].split("|")[0],
                                "stratum": "prior context"}, mode, records, cache)
                    start = perf_counter_ns()
                    timed_out = False
                    try:
                        excerpts, steps, repeats, reused, size = gather(task, mode, records, cache)
                    except subprocess.TimeoutExpired:
                        timed_out = True
                        excerpts, steps, repeats, reused, size = [], 1, 0, 0, 0
                    duration_ms = (perf_counter_ns() - start) / 1_000_000
                    matched, false_leads = score(excerpts, oracle[task["id"]])
                    ok = len(matched) == 3 and not timed_out and duration_ms < LIMIT_SECONDS * 1000
                    result = {"task": task["id"], "repetition": repetition + 1, "mode": mode,
                              "warmth": warmth, "order": len(results) + 1, "correct": ok,
                              "matched": matched, "ms": round(duration_ms, 3), "steps": steps,
                              "priorContextLookupsReused": reused, "duplicateExcerpts": repeats,
                              "falseLeads": false_leads, "timeout": timed_out, "contextBytes": size,
                              "evidence": excerpts}
                    results.append(result)
    output = Path(sys.argv[1]) if len(sys.argv) > 1 else HERE
    output.mkdir(parents=True, exist_ok=True)
    with (output / "observations.jsonl").open("w", encoding="utf-8") as raw:
        for row in results:
            print(json.dumps(row, ensure_ascii=False), file=raw)
    groups = defaultdict(list)
    for row in results:
        groups[row["mode"] + "-" + row["warmth"]].append(row)
    summary = {"sourceRevision": PIN, "initialIndexRevision": INDEX, "seed": SEED, "tasks": len(tasks),
               "repetitions": 2, "totals": {}}
    for key, entries in sorted(groups.items()):
        correct = [row["ms"] for row in entries if row["correct"]]
        misses = [row["ms"] for row in entries if not row["correct"]]
        summary["totals"][key] = {
            "correct": len(correct), "attempted": len(entries),
            "correctMedianMs": statistics.median(correct) if correct else None,
            "correctRangeMs": [min(correct), max(correct)] if correct else None,
            "missMedianMs": statistics.median(misses) if misses else None,
            "missRangeMs": [min(misses), max(misses)] if misses else None,
            "steps": sum(row["steps"] for row in entries),
            "falseLeads": sum(row["falseLeads"] for row in entries),
            "duplicateExcerpts": sum(row["duplicateExcerpts"] for row in entries),
            "contextBytes": sum(row["contextBytes"] for row in entries),
            "timeouts": sum(row["timeout"] for row in entries),
            "misses": sorted({row["task"] for row in entries if not row["correct"]})
        }
    (output / "summary.json").write_text(json.dumps(summary, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
