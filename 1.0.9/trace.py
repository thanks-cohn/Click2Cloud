"""Read, inventory and validate the ReDown traceability records offline."""

import argparse
from collections import Counter, defaultdict
import csv
import heapq
import json
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parents[1]
HERE = Path(__file__).resolve().parent
PIN = "be70f58ff281bd06b69f342f80fae965db506c0d"
TABLES = ("decision-rows", "transfers", "api-methods", "conflicts", "provenance", "milestones")
SOURCE = ("src/", "extension/", "right2cloud-module/src/")
WORKINGS = "11.2026/workings/right-click-workings.json"
LAB = "11.25.2026/live-python-lab/python/"


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT, text=True, encoding="utf-8")


def rows(table):
    with (HERE / (table + ".tsv")).open(encoding="utf-8", newline="") as source:
        return list(csv.DictReader(source, delimiter="\t"))


def load():
    return {table: rows(table) for table in TABLES}


def search(records, term, limit=12):
    key = term.casefold()
    result = []
    related = set()
    for table, entries in records.items():
        for row in entries:
            values = [v for v in row.values() if v]
            score = (3 if row["id"].casefold() == key else
                     2 if any(key == value.casefold() for value in values) else
                     1 if any(key in value.casefold() for value in values) else 0)
            if score:
                result.append((score, table, row))
                related.add(row["id"])
    direct = {(table, row["id"]) for _, table, row in result}
    milestone_ids = set()
    for table, entries in records.items():
        for row in entries:
            refs = set(row.get("rules", "").split(","))
            refs.update(v for k, v in row.items() if k.startswith(("first_", "last_")))
            if (row["id"] in related or refs & related) and (table, row["id"]) not in direct:
                result.append((0, table, row))
            if row["id"] in related and table == "provenance":
                milestone_ids.update(refs)
    result.extend((0, "milestones", row) for row in records["milestones"]
                  if row["id"] in milestone_ids and ("milestones", row["id"]) not in direct)
    result.sort(key=lambda item: -item[0])
    return [{"table": table, **row} for _, table, row in result[:limit]]


def chronology(milestones):
    by_sha = {row["sha"]: row for row in milestones}
    if len(by_sha) != len(milestones):
        raise ValueError("Duplicate milestone commit")
    graph, children = {}, defaultdict(list)
    log = git("log", "--format=%H%x09%P%x09%ct%x09%cI", *by_sha)
    for line in log.splitlines():
        sha, parents, seconds, stamp = line.split("\t")
        if sha in by_sha and (parents, stamp) != (by_sha[sha]["parents"], by_sha[sha]["commit_date"]):
            raise ValueError(f"Git date or parents differ for {sha}")
        graph[sha] = (int(seconds), len(parents.split()))
        for parent in parents.split():
            children[parent].append(sha)
    ready = [(seconds, sha) for sha, (seconds, indegree) in graph.items() if indegree == 0]
    heapq.heapify(ready)
    ordered = []
    while ready:
        _, sha = heapq.heappop(ready)
        if sha in by_sha:
            ordered.append(sha)
        for child in children[sha]:
            seconds, indegree = graph[child]
            graph[child] = (seconds, indegree - 1)
            if indegree == 1:
                heapq.heappush(ready, (seconds, child))
    if ordered != [row["sha"] for row in milestones]:
        raise ValueError("Milestone order differs from verified Git chronology")
    versions = [tuple(map(int, row["nrv"].split("."))) for row in milestones]
    if versions != sorted(set(versions)):
        raise ValueError("Duplicate or out-of-order numeric reference")
    if any(not re.fullmatch(r"(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)", row["nrv"]) for row in milestones):
        raise ValueError("Malformed normalized version")
    aliases = [tag for row in milestones for tag in row["git_aliases"].split(",") if tag]
    if len(set(aliases)) != len(aliases):
        raise ValueError("Git alias assigned more than once")
    ancestry = set(git("rev-list", PIN).splitlines())
    for row in milestones:
        if (row["lineage"] == "ancestor") != (row["sha"] in ancestry):
            raise ValueError(f"Incorrect lineage for {row['id']}")
    return {"milestones": len(milestones), "aliases": len(aliases),
            "parallel": sum(row["lineage"] == "parallel" for row in milestones)}


def inventory():
    tracked = git("ls-tree", "-r", "--name-only", PIN).splitlines()
    production = [path for path in tracked if path.startswith(SOURCE)]
    code = [path for path in production if path.endswith((".js", ".mjs")) and "/vendor/" not in path]
    pattern = re.compile(
        r"^\s*(?:export\s+(?:default\s+)?)?(?:async\s+)?(?:function\*?\s+|class\s+)([\w$]+)"
        r"|^\s*export\s+(?:const|let|var)\s+([\w$]+)"
        r"|^\s*(?:const|let)\s+([\w$]+)\s*=\s*(?:async\s*)?(?:\([^;]*?\)|[\w$]+)\s*=>"
    )
    symbols = set()
    for path in code:
        for line in (ROOT / path).read_text(encoding="utf-8").splitlines():
            if match := pattern.match(line):
                symbols.add((path, next(value for value in match.groups() if value)))
    workings = json.loads((ROOT / WORKINGS).read_text())["currentImplementation"]
    codes = workings["sourceErrorInventory"]
    mapped = {(row["owner"], row["symbol"]) for table in ("decision-rows", "api-methods", "transfers")
              for row in rows(table)}
    mapped.update((ref["path"], ref["symbol"].split()[-1])
                  for rule in workings["behaviors"] for ref in rule["sourceRefs"])
    paths = {path for path, _ in mapped}
    diagnostic_tokens = set().union(*map(set, codes.values()))
    linked_tokens = {row["diagnostic_or_receipt"] for row in rows("decision-rows")} & diagnostic_tokens
    cases = (ROOT / "scaffold/gui/TEST_JOURNEYS.md").read_text(encoding="utf-8")
    return {
        "sourceRevision": PIN,
        "productionFiles": len(production),
        "productionPathsByRoot": dict(Counter(next(prefix for prefix in SOURCE if path.startswith(prefix)) for path in production)),
        "ownJavaScriptFiles": len(code),
        "namedSymbols": len(symbols),
        "namedSymbolsLinkedExactly": len(symbols & mapped),
        "namedSymbolsOnMappedFiles": sum(path in paths for path, _ in symbols),
        "linkedProductionPaths": len(paths.intersection(production)),
        "workingsFingerprints": len(workings["sourceFiles"]),
        "workingsBehaviors": len(workings["behaviors"]),
        "workingsTransitions": len(workings["stateTransitions"]),
        "workingsEntrypoints": len(workings["entrypoints"]),
        "diagnosticTokens": len(diagnostic_tokens),
        "diagnosticTokensLinkedFromCurrentRules": len(linked_tokens),
        "diagnosticPathTokenPairs": sum(map(len, codes.values())),
        "historicalGuiJourneyIds": len(set(re.findall(r"^\| ((?:IC|CHROME|OAUTH|GUI|MODE|MANAGE|REC|WHOLE|RESTORE|AGENT|PROVIDER|TRUST)-[\w-]+) \|", cases, re.M))),
        "trackedTests": sum(path.startswith("tests/") and path.endswith(".test.mjs") for path in tracked),
        "trackedScripts": sum(path.startswith("scripts/") and path.endswith((".mjs", ".cmd", ".py")) for path in tracked),
        "pythonPackageAndTests": sum(path.startswith(LAB) and path.endswith(".py") for path in tracked),
        "pythonLaunchers": sum(path.endswith(".cmd") and path.startswith("11.25.2026/") for path in tracked),
    }


def validate(records):
    refs = {}
    linked_paths = set()
    for table, entries in records.items():
        listing = {row["id"]: row for row in entries}
        if len(listing) != len(entries):
            raise ValueError(f"Duplicate ID in {table}")
        refs[table] = listing
        for row in entries:
            for key in ("owner", "authority", "test", "evidence"):
                path = row.get(key)
                if path:
                    linked_paths.add(path)
                    if not (ROOT / path).is_file():
                        raise ValueError(f"{row['id']}: missing {path}")
            if row.get("symbol") and row["symbol"] not in (ROOT / row["owner"]).read_text(encoding="utf-8"):
                raise ValueError(f"{row['id']}: unresolved symbol {row['symbol']}")
    rules = refs["decision-rows"]
    for table in ("api-methods", "conflicts"):
        for row in records[table]:
            if set(filter(None, row["rules"].split(","))) - rules.keys():
                raise ValueError(f"Unresolved rule reference in {row['id']}")
    if set(refs["provenance"]) != set(rules) | set(refs["transfers"]):
        raise ValueError("Missing rule or transfer provenance")
    milestone_fields = {
        "provenance": ("first_observed", "accepted_lineage_observed", "first_publication_observed",
                       "last_confirmed_implementation", "last_confirmed_contract", "last_verified"),
        "api-methods": ("first_observed_registry", "first_parent_integration", "first_publication_observed",
                        "last_registry_declaration_delta", "last_implementation_confirmed", "last_contract_confirmed")
    }
    for table, fields in milestone_fields.items():
        for row in records[table]:
            for field in fields:
                if row[field] != "unknown" and row[field] not in refs["milestones"]:
                    raise ValueError(f"Unresolved milestone {row[field]}")
    script = (
        "import {toolRegistry} from './src/api/service.mjs'; "
        "console.log(JSON.stringify(Object.fromEntries(toolRegistry.map(t=>[t.name,t.scope]))));"
    )
    registry = json.loads(subprocess.check_output(["node", "--input-type=module", "-e", script], cwd=ROOT))
    if registry != {name: row["scope"] for name, row in refs["api-methods"].items()}:
        raise ValueError("Method or scope differs from runtime registry")
    api_reference = (ROOT / "docs/api/API-COMMAND-REFERENCE.md").read_text(encoding="utf-8")
    for method in registry:
        if f"### {method}\n" not in api_reference:
            raise ValueError(f"Missing API reference for {method}")
    changed = set(git("diff", "--name-only", PIN, "--", *SOURCE).splitlines())
    if changed:
        impacted = sorted({r["id"] for rows_ in records.values() for r in rows_ if r.get("owner") in changed})
        raise ValueError(f"Pinned runtime changed: {sorted(changed)}, affected record IDs: {impacted}")
    return {"tables": {table: len(content) for table, content in records.items()},
            "linkedPaths": len(linked_paths),
            "decisionStatus": dict(Counter(row["status"] for row in records["decision-rows"])),
            "transferStatus": dict(Counter(row["status"] for row in records["transfers"])),
            "methodStatus": dict(Counter(row["status"] for row in records["api-methods"]))}



def impact(before, after):
    paths = git("diff", "--name-only", "--no-renames", before, after).splitlines()
    records = load()
    fields = ("owner", "test", "evidence", "authority")
    owners = {(row["id"], table) for table, entries in records.items() for row in entries
              if any(row.get(field) in paths for field in fields)}
    return {"from": before, "to": after, "changedPaths": paths,
            "directRecordsRequiringReview": [{"id": key, "table": table} for key, table in sorted(owners)]}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    lookup = commands.add_parser("lookup")
    lookup.add_argument("term")
    lookup.add_argument("--limit", type=int, default=12)
    for name in ("inventory", "validate", "chronology"):
        commands.add_parser(name)
    affected = commands.add_parser("impact")
    affected.add_argument("before")
    affected.add_argument("after")
    args = parser.parse_args()
    if args.command == "lookup":
        value = search(load(), args.term, args.limit)
    elif args.command == "inventory":
        value = inventory()
    elif args.command == "validate":
        value = validate(load())
    elif args.command == "impact":
        value = impact(args.before, args.after)
    else:
        value = chronology(rows("milestones"))
    print(json.dumps(value, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
