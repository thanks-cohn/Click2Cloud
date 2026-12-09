"""Recompute inherited coverage and the Base v4 net inventory without mutating historical evidence."""

import argparse
from collections import Counter
import gzip
from hashlib import sha256
import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from campaign2 import capabilities, extract
from campaign3 import delta, pins
from campaign4 import census, views
from campaign5 import review, relations
import source_index as source


def baseline():
    delta.assert_base()
    current = views.load_json("extraction.json.gz")
    counts = Counter(row[6] for row in relations.baseline()["facts"])
    canonical = capabilities.read(source.HERE / "Script_belongs_here.index.json")
    joins = views.load_json("joins.json")
    with gzip.open(census.STORE / "issue-intake.json.gz", "rt", encoding="utf-8") as stream:
        issues = json.load(stream)
    with gzip.open(census.STORE / "seams.json.gz", "rt", encoding="utf-8") as stream:
        seams = json.load(stream)
    with gzip.open(census.STORE / "ratchet.json.gz", "rt", encoding="utf-8") as stream:
        prior_delta = json.load(stream)
    deep = Counter(row["status"] for row in current["files"])
    return {"baseTree":pins.BASE_TREE,"baseTag":pins.BASE_TAG,"syntaxCheckpoint":current["summary"]["revision"],
            "syntaxFiles":len(current["files"]),"syntaxStatuses":dict(deep),"syntaxFacts":len(current["facts"]),
            "syntaxUnresolvedCalls":sum(row[2] == "calls" and row[6] == "unresolved" for row in current["facts"]),
            "legacyUnresolved":counts["unresolved"],"computedKeyRefinements":len(current["refined"]),
            "spellingJoins":len(current["links"]),"priorOperationSummaries":len(joins["operations"]),
            "priorMechanismTraces":len(prior_delta["mechanisms"]),"canonicalCapabilityIds":[r["id"] for r in canonical["records"]],
            "apiMethods":len(relations.baseline()["apiRegistry"]),"canonicalGaps":len(canonical["gaps"]),
            "seamCandidates":len(seams["facts"]),"issueStatuses":dict(Counter(row["status"] for row in issues["records"])),
            "runtime17Paths":len(extract.inventory(review.RUNTIME)),"handoff17Paths":len(extract.inventory(review.HANDOFF))}


def ratchet(delivery):
    delta.assert_base()
    review.revision_pin(delivery)
    families = capabilities.read(source.HERE / "change-families.json")["families"]
    pairs = {
        "baseToRuntime17": (pins.BASE, review.RUNTIME), "baseToHandoff17": (pins.BASE, review.HANDOFF),
        "baseToDelivery": (pins.BASE, delivery), "handoff17ToDelivery": (review.HANDOFF, delivery),
    }
    result = {"schemaVersion":1, "delivery":delivery, "summary":{}, "changes":{}}
    for name, (before, after) in pairs.items():
        rows = delta.inventory(before, after, families)
        result["changes"][name] = rows
        result["summary"][name] = delta.summary(before, after, rows)
    result["dispositions"] = delta.dispositions(result["changes"]["baseToHandoff17"], result["changes"]["baseToDelivery"])
    return result


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("action", choices=("baseline","ratchet"))
    cli.add_argument("--revision")
    cli.add_argument("--output", required=True, type=Path)
    args = cli.parse_args()
    if source.ROOT in (args.output.resolve(), *args.output.resolve().parents):
        raise SystemExit("Write generated output outside the checkout for review")
    payload = baseline() if args.action == "baseline" else ratchet(args.revision)
    data = extract.pack(payload) if args.output.suffix == ".gz" else source.encode(payload)
    with args.output.open("xb") as stream:
        stream.write(data)
    print(source.encode({"sha256":sha256(data).hexdigest(),"summary":payload.get("summary",payload)}).decode(),end="")
