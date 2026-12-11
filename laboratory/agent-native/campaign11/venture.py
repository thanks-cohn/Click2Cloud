"""Read Campaign XI coverage and verify versioned claims against canonical authorities."""
import argparse
from collections import Counter, defaultdict
import csv
import json
from pathlib import Path
import subprocess

HERE = Path(__file__).resolve().parent
AGENT = HERE.parent
ROOT = HERE.parents[2]
V1 = "7cdf31489e32d68596cc0c07a9f5d97077f5a97c"
REGULAR = "92e7c980afa7925f8c452aa9ef1b15cee567154e"


def load(path):
    return json.loads(path.read_bytes())


def tsv(path):
    with path.open(encoding="utf8") as handle:
        return list(csv.DictReader(handle, delimiter="\t"))


def table(items, key):
    result = {item[key]: item for item in items}
    if len(result) != len(items):
        raise ValueError("Duplicate key " + key)
    return result


def catalog():
    venture = load(HERE / "catalog.json")
    abilities = table(tsv(HERE / "venture.tsv"), "ability_id")
    rules = table([json.loads(row) for row in (HERE / "rules.jsonl").read_text().splitlines()], "id")
    instruments = table(venture["instruments"], "id")
    return venture, abilities, rules, instruments


def split(value):
    return set(value.split(";")) - {""}


def anchor_counts(facts, revision):
    by_path = defaultdict(list)
    blob_cache = {}
    for row in facts:
        path = row["path"]
        if path not in blob_cache:
            blob_cache[path] = git("rev-parse", revision + ":" + path).decode().strip()
        if row["blob"] == blob_cache[path]:
            by_path[path].append(row["lines"])
    for spans in by_path.values():
        ordered = sorted(spans)
        if any(previous[1] >= current[0] for previous, current in zip(ordered, ordered[1:])):
            raise ValueError("Overlapping exact Regular review spans")
    return {"paths": len(by_path), "spans": sum(map(len, by_path.values())),
            "lines": sum(last - first + 1 for spans in by_path.values() for first, last in spans)}


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT, stderr=subprocess.PIPE, timeout=30)


def validate():
    index, abilities, rules, instruments = catalog()
    domains = table(tsv(AGENT / "campaign9/scope.tsv"), "id")
    if set(domains) != {row["domain_id"] for row in abilities.values()}:
        raise ValueError("Domain coverage differs from IX")
    by_domain = defaultdict(set)
    v1 = load(HERE / "v1-anchors.json")
    v2 = load(HERE / "v2-anchors.json")
    mechanisms = {row["id"] for row in v2["spans"]}
    prior = load(AGENT / "campaign10/catalog.json")
    prior_rules = {row["id"] for row in prior["records"]}
    for item in abilities.values():
        domain = domains[item["domain_id"]]
        if (not item["ability_id"].startswith(domain["id"] + ".") or item["regular_owner"] != domain["canonical_owner"] or
                not item["closure"] or split(item["instruments"]) - instruments.keys() or
                split(item["requirements"]) - (rules.keys() | prior_rules)):
            raise ValueError("Unresolved ability mapping " + item["ability_id"])
        if item["origin"] == "IX-scope-item":
            by_domain[domain["id"]].add(item["ability"])
    for key, value in domains.items():
        if {part.strip() for part in value["capabilities_or_surfaces"].split(";")} != by_domain[key]:
            raise ValueError("Lost an inherited ability under " + key)
    for rule in rules.values():
        if (rule["domain"] not in domains or rule["ownerDecision"] != "pending" or
                set(rule["miniMechanisms"]) - mechanisms or set(rule["instruments"]) - instruments.keys()):
            raise ValueError("Orphan or unexpectedly approved rule " + rule["id"])
    for row in instruments.values():
        if not (ROOT / row["path"]).is_file():
            raise ValueError("Missing instrument " + row["id"])
    if v2["revision"] != index["candidateSource"]:
        raise ValueError("Candidate census and catalog disagree")
    source = git("show", V1 + ":laboratory/agent-native/campaign5/semantic-review.json")
    earlier = table(json.loads(source)["records"], "id")
    current = table(load(AGENT / "campaign5/semantic-review.json")["records"], "id")
    if any(current.get(key) != value for key, value in earlier.items()):
        raise ValueError("An inherited direct review is missing or changed")
    originals = {label: anchor_counts(records, REGULAR) for label, records in
                 (("incoming", earlier.values()), ("current", current.values()))}
    return {"status": "PASS", "domains": len(domains), "abilities": len(abilities),
            "originalDirectReview": originals, "newRegularReviewRecords": len(current.keys() - earlier.keys()),
            "mini": {label: {key: data[key] for key in ("totalPaths", "totalSpans", "totalTextLines", "totalSyntaxWitnesses")}
                     for label, data in (("v1", v1), ("v2", v2))},
            "dispositions": Counter(row["disposition"] for row in abilities.values()), "proposals": len(rules),
            "instruments": len(instruments)}


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("action", choices=("orient", "get", "domain", "next", "related", "validate"))
    cli.add_argument("key", nargs="?", default="")
    args = cli.parse_args()
    index, abilities, rules, instruments = catalog()
    entries = abilities | rules | instruments
    if args.action == "orient":
        result = {key: value for key, value in index.items() if key != "instruments"} | {"abilityCount": len(abilities),
                 "instrumentCount": len(instruments), "proposedRuleCount": len(rules)}
    elif args.action == "get":
        result = entries.get(args.key)
    elif args.action == "domain":
        result = [row for row in abilities.values() if row["domain_id"] == args.key]
    elif args.action == "next":
        result = sorted(abilities.values(), key=lambda row: (int(row["order"]), row["ability_id"]))
    elif args.action == "related":
        result = [row for row in abilities.values() if args.key in (split(row["requirements"]) | split(row["instruments"])) or
                  args.key == row["regular_owner"]]
    else:
        result = validate()
    print(json.dumps(result, indent=2, ensure_ascii=False))
    return 1 if result is None or result == [] else 0


if __name__ == "__main__":
    raise SystemExit(main())
