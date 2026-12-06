"""Measure fixed historical retrieval prompts against active exact alias lookup."""

from collections import defaultdict
import importlib.util
import json
from pathlib import Path
import random
import statistics
import subprocess
import sys
from time import perf_counter_ns

import query

sys.dont_write_bytecode = True
HISTORY = query.ROOT / "1.0.9/sti"
spec = importlib.util.spec_from_file_location("history_benchmark", HISTORY / "benchmark.py")
history = importlib.util.module_from_spec(spec)
spec.loader.exec_module(history)


def exact_gather(task, records, aliases, cache):
    start = perf_counter_ns()
    excerpts, seen = [], set()
    size = steps = repeats = reused = 0
    for term in task["lookup"].split("|"):
        if steps >= history.LIMIT_STEPS or size >= history.LIMIT_BYTES or perf_counter_ns() - start >= 5_000_000_000:
            break
        if term in cache:
            hits = cache[term]
            reused += 1
        else:
            steps += 1
            hits = query.resolve_alias(records, term, aliases)
            cache[term] = hits
        for row in hits:
            serialized = json.dumps({key: value for key, value in row.items() if value},
                                    ensure_ascii=False, sort_keys=True)
            if serialized in seen:
                repeats += 1
                continue
            delta = len(serialized.encode("utf-8")) + 1
            if delta + size <= history.LIMIT_BYTES:
                excerpts.append(serialized)
                seen.add(serialized)
                size += delta
    return excerpts, steps, repeats, reused, size


def main(output):
    tasks = history.read_tsv(HISTORY / "tasks.tsv")
    oracle = {row["id"]: row for row in history.read_tsv(HISTORY / "oracle.tsv")}
    if len(tasks) != 16 or {row["id"] for row in tasks} != set(oracle):
        raise ValueError("Frozen task/oracle mismatch")
    start = perf_counter_ns()
    historical = history.load()
    historical_load_ms = (perf_counter_ns() - start) / 1e6
    start = perf_counter_ns()
    records = {query.qualified(row): row for row in query.load_records()}
    alias_index = query.aliases()
    active_load_ms = (perf_counter_ns() - start) / 1e6

    def gather(task, mode, cache):
        if mode == "exact":
            return exact_gather(task, records, alias_index, cache)
        return history.gather(task, mode, historical, cache)

    observations = []
    rng = random.Random(history.SEED)
    modes = ("baseline", "index", "exact")
    for repeat in range(2):
        order = rng.sample(tasks, len(tasks))
        for number, task in enumerate(order):
            for warm in (False, True):
                rotate = (number + repeat) % len(modes)
                trial_order = modes[rotate:] + modes[:rotate]
                if repeat % 2:
                    trial_order = tuple(reversed(trial_order))
                for mode in trial_order:
                    cache = {}
                    work = {"task": task["id"], "repeat": repeat + 1, "mode": mode,
                            "warm": warm, "order": len(observations) + 1}
                    try:
                        if warm:
                            start = perf_counter_ns()
                            gather({"lookup": task["lookup"].split("|")[0], "stratum": "prior context"}, mode, cache)
                            work["warmupMs"] = (perf_counter_ns() - start) / 1e6
                        start = perf_counter_ns()
                        excerpts, steps, repeats, reused, size = gather(task, mode, cache)
                        work["timeout"] = False
                    except subprocess.TimeoutExpired:
                        excerpts, steps, repeats, reused, size = [], 1, 0, 0, 0
                        work["timeout"] = True
                    elapsed = (perf_counter_ns() - start) / 1e6
                    matched, leads = history.score(excerpts, oracle[task["id"]])
                    work.update(ms=elapsed, steps=steps, duplicates=repeats, reused=reused,
                                contextBytes=size, falseLeads=leads, matched=matched, excerpts=excerpts,
                                correct=len(matched) == 3 and not work["timeout"] and elapsed < 5000)
                    observations.append(work)

    groups = defaultdict(list)
    for row in observations:
        groups[row["mode"] + ("-warm" if row["warm"] else "-cold")].append(row)
    summary = {**query.envelope(), "historicalSearchSource": history.PIN,
               "taskCount": len(tasks), "historicalLoadMs": historical_load_ms,
               "activeLoadMs": active_load_ms, "seed": history.SEED, "conditions": {}, "pairedVsIndex": {}}
    for mode, rows in sorted(groups.items()):
        completed = sum(row["correct"] for row in rows)
        duration = sum(row["ms"] for row in rows)
        summary["conditions"][mode] = {
            "correct": completed, "attempted": len(rows), "totalMs": duration,
            "medianMs": statistics.median(row["ms"] for row in rows),
            "totalMsPerCorrect": duration / completed if completed else None,
            "misses": sorted({row["task"] for row in rows if not row["correct"]}),
            **{key: sum(row.get(key, 0) for row in rows)
               for key in ("steps", "duplicates", "contextBytes", "falseLeads", "timeout", "warmupMs")},
        }
    for warmth in ("cold", "warm"):
        index = {(row["repeat"], row["task"]): row["correct"] for row in groups["index-" + warmth]}
        pairs = [(row["correct"], index[(row["repeat"], row["task"])]) for row in groups["exact-" + warmth]]
        summary["pairedVsIndex"][warmth] = {
            "exactOnly": pairs.count((True, False)), "indexOnly": pairs.count((False, True)),
            "both": pairs.count((True, True)), "neither": pairs.count((False, False)),
        }
    output.mkdir(parents=True, exist_ok=False)
    with (output / "observations.jsonl").open("w", encoding="utf-8") as stream:
        for row in observations:
            print(json.dumps(row, ensure_ascii=False), file=stream)
    (output / "summary.json").write_text(json.dumps(summary, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main(Path(sys.argv[1]))
