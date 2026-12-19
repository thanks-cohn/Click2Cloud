"""Deterministic, read-only access to active ReDown research and inherited records."""

import argparse
from collections import Counter, defaultdict
import csv
import hashlib
import json
from pathlib import Path
import re
import runpy
import subprocess
import sys

import topology

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
PIN = "deadeed78990e575a176eb30af06b02936d2f271"
HISTORICAL_TRACE = ROOT / "1.0.9/trace.py"
WORKINGS = ROOT / "11.2026/workings/right-click-workings.json"
JOURNEYS = ROOT / "scaffold/gui/TEST_JOURNEYS.md"
TYPES = {
    "decision-rows": "rule", "api-methods": "method", "transfers": "transfer",
    "conflicts": "conflict", "provenance": "provenance", "milestones": "milestone",
}
DIRECT_EVIDENCE = "evidence/trusted-api-attempt2.json"
NEW_INPUTS = ("query.py", "atlas.tsv", "journey-groups.tsv", "state.tsv", "aliases.tsv", "diagnostic-anchors.tsv", "access-map.json", DIRECT_EVIDENCE,
              "topology.py", "topology.json", "claims.py", "package-check.py", "run-controlled.py",
              "evidence/package-checkpoint.json")
API_CONTRACT = "src/api/service.d.ts"
RUNTIME_ROOTS = ("src", "extension", "right2cloud-module/src")
MAX_LIMIT = 50
JOURNEY_ROW = re.compile(
    r"^\| ((?:IC|CHROME|OAUTH|GUI|MODE|MANAGE|REC|WHOLE|RESTORE|AGENT|PROVIDER|TRUST)-[\w-]+)"
    r" \| ([^|]+) \|", re.M,
)


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT, text=True, encoding="utf-8")


def tsv(path):
    with path.open(encoding="utf-8", newline="") as stream:
        return list(csv.DictReader(stream, delimiter="\t"))


def qualified(record):
    return record["type"], record["id"]


def load_records():
    historical = runpy.run_path(str(HISTORICAL_TRACE))
    tables = historical["load"]()
    direct = json.loads((HERE / DIRECT_EVIDENCE).read_text(encoding="utf-8"))
    access_map = json.loads((HERE / "access-map.json").read_text(encoding="utf-8"))["entries"]
    method_proofs = defaultdict(list)
    for operation in access_map:
        for method, proof in operation.get("methodProofs", {}).items():
            method_proofs[method].append({"operation": operation["id"], **proof})
    invoked = {row["method"] for row in direct["methods"] if row["outcome"] == "PASS"}
    if direct["status"] != "PASS" or direct["build"]["revision"] != PIN:
        invoked.clear()
    for table, entries in tables.items():
        for row in entries:
            item = {"type": TYPES[table], **row}
            if table == "api-methods":
                item.update(contract=API_CONTRACT, registry="src/api/service.mjs",
                            entrypoint="createEngineApi().invoke", transport="trusted-local",
                            python=row["scoped_lab_analogue"])
                if row["id"] in method_proofs:
                    item["campaignProofs"] = method_proofs[row["id"]]
                if row["id"] in invoked:
                    item.update(status="direct-dispatcher-fixture", baselineStatus=row["status"],
                                test="laboratory/agent-native/trusted-api-probe.mjs",
                                evidence="laboratory/agent-native/" + DIRECT_EVIDENCE)
            yield item

    yield from ({"type": "domain", "status": "orientation", **row}
                for row in tsv(HERE / "atlas.tsv"))
    yield from ({"type": "state", "status": "source-anchor", **row}
                for row in tsv(HERE / "state.tsv"))
    groups = {row["prefix"]: row for row in tsv(HERE / "journey-groups.tsv")}
    for match in JOURNEY_ROW.finditer(JOURNEYS.read_text(encoding="utf-8")):
        key, action = match.groups()
        group = groups[key.partition("-")[0]]
        yield {"type": "journey", "id": key, "status": "group-level-candidate",
               "action": action.strip(), **group, "authority": JOURNEYS.relative_to(ROOT).as_posix()}

    for row in access_map:
        yield {"type": "operation", **row}

    diagnostics = defaultdict(list)
    workings = json.loads(WORKINGS.read_text(encoding="utf-8"))
    for path, codes in workings["currentImplementation"]["sourceErrorInventory"].items():
        for code in codes:
            diagnostics[code].append(path)
    anchored = {row["id"]: row for row in tsv(HERE / "diagnostic-anchors.tsv")}
    for code in sorted(diagnostics.keys() | anchored.keys()):
        row = {"type": "diagnostic", "id": code, "status": "historical-lexical-candidate",
               "candidatePaths": sorted(diagnostics[code]), "authority": WORKINGS.relative_to(ROOT).as_posix()}
        if code in anchored:
            row.update(anchored[code], status="source-and-controlled-case",
                       authority="laboratory/agent-native/diagnostic-anchors.tsv")
        yield row


def file_edges(row, include_candidates=False):
    fields = ("owner", "authority", "test", "evidence", "entrypoint", "testCandidate",
              "contract", "registry", "inputsAndResultsRef")
    for field in fields:
        value = row.get(field)
        if field == "owner" and isinstance(value, dict):
            value = value["path"]
        if value and "/" in value and not any(char.isspace() for char in value):
            if not value.endswith("().invoke"):
                yield value
    for caller in row.get("callers", []):
        yield caller["path"]
    for test in row.get("tests", []):
        if test.get("evidenceRef"):
            yield test["evidenceRef"]
        parts = (test.get("command") or "").split()
        if len(parts) >= 2 and parts[0] in ("node", "python3") and "/" in parts[1]:
            yield parts[1]
    if include_candidates:
        yield from row.get("candidatePaths", [])


def entity_edges(row):
    kind = row["type"]
    for key in (row.get("related") or "").split(","):
        if key:
            yield ("conflict" if key.startswith("C-") else "rule"), key
    for rule in (row.get("rules") or "").split(","):
        if rule:
            yield "rule", rule
    if kind == "rule" and row.get("diagnostic_or_receipt"):
        yield "diagnostic", row["diagnostic_or_receipt"]
    if kind == "operation":
        yield from (("method", method) for method in row.get("methods", []))
    if kind in ("journey", "state"):
        yield "domain", row["domain"]
    if kind == "provenance":
        yield row["entity"], row["id"]
    for field, value in row.items():
        if (field.startswith(("first_", "last_")) or field == "accepted_lineage_observed") and value:
            yield "milestone", value


def matching(records, key, kind):
    return [row for row in records if row["id"].casefold() == key.casefold()
            and (kind is None or row["type"] == kind)]


def aliases():
    return {row["phrase"].casefold(): [tuple(ref.split("/", 1)) for ref in row["entities"].split(",")]
            for row in tsv(HERE / "aliases.tsv")}


def resolve_alias(records_by_key, key, index):
    return [records_by_key[ref] for ref in index.get(key.casefold(), [])]


def envelope():
    from claims import PROBES

    inputs = [HERE / file for file in NEW_INPUTS]
    inputs.extend(ROOT / probe["script"] for probe in PROBES.values())
    inputs.extend(ROOT / "1.0.9" / (table + ".tsv") for table in TYPES)
    inputs.extend((HISTORICAL_TRACE, WORKINGS, JOURNEYS))
    fingerprint = hashlib.sha256()
    for path in inputs:
        fingerprint.update(path.relative_to(ROOT).as_posix().encode())
        fingerprint.update(b"\x00" + path.read_bytes() + b"\x00")
    applicable = not git("diff", "--name-only", PIN, "--", *RUNTIME_ROOTS).strip()
    return {"schemaVersion": 1, "studiedRuntimeRevision": PIN,
            "runtimeApplicability": "matching" if applicable else "historical-only; use query.py current for Graft-4 or query.py graft3 for Campaign 005",
            "knowledgeRevision": git("rev-parse", "HEAD").strip(),
            "knowledgeInputSha256": fingerprint.hexdigest()}


def validate(records, graph=None):
    errors = []
    graph = topology.load() if graph is None else graph
    obligations = {claim["id"]: claim["subject"] for claim in graph["claims"]}
    from claims import retained_passes

    receipt_claims = defaultdict(set)
    counts = Counter(qualified(row) for row in records)
    errors.extend(f"duplicate entity {kind}/{key}" for (kind, key), count in counts.items() if count != 1)
    if git("diff", "--name-only", PIN, "--", *RUNTIME_ROOTS).strip():
        errors.append("Working-tree runtime files differ from studied revision")
    if git("ls-files", "--others", "--", *RUNTIME_ROOTS).strip():
        errors.append("Untracked or ignored files under recursively copied runtime roots")
    for row in records:
        if row["type"] not in ("domain", "operation", "journey", "state") and row.get("status") != "source-and-controlled-case":
            continue
        anchors = list(file_edges(row))
        for path in anchors:
            if not (ROOT / path).is_file():
                errors.append(f'{row["id"]}: missing {path}')
        if row["type"] in ("journey", "state") and ("domain", row["domain"]) not in counts:
            errors.append(f'{row["id"]}: missing domain {row["domain"]}')
        if row["type"] == "journey":
            continue
        owner = row["owner"]
        symbols = [(owner, row["symbol"])] if isinstance(owner, str) else [
            (anchor["path"], anchor["symbol"]) for anchor in [owner] + row["callers"]
        ]
        for path, symbol in symbols:
            source = ROOT / path
            if source.is_file() and not re.search(r"(?<![\w$])" + re.escape(symbol) + r"(?![\w$])",
                                                   source.read_text(encoding="utf-8")):
                errors.append(f'{row["id"]}: missing source anchor {path}#{symbol}')
        for method in row.get("methods", []):
            if ("method", method) not in counts:
                errors.append(f'{row["id"]}: unknown method {method}')
        for method, proof in row.get("methodProofs", {}).items():
            key = proof["claim"]
            path = proof["evidence"]
            if method not in row.get("methods", []) or obligations.get(key) != "operation:" + row["id"]:
                errors.append(f'{row["id"]}: invalid method proof binding {method}/{key}')
            receipt_claims[path].add(key)
        for route in row.get("routes", []):
            if route["kind"] == "proposed" and route["after"] != "unimplemented":
                errors.append(f'{row["id"]}: proposed route claimed executable')
    for path, expected_claims in receipt_claims.items():
        try:
            receipt = json.loads((ROOT / path).read_text(encoding="utf-8"))
            passed = retained_passes(graph, receipt, expected_claims)
        except (OSError, ValueError, KeyError, TypeError):
            passed = set()
        errors.extend(f"{path}: no applicable retained PASS for {key}" for key in sorted(expected_claims - passed))
    inherited_journeys = json.loads((ROOT / "1.0.9/evidence/inventory.json").read_text(encoding="utf-8"))
    for kind, expected in (("journey", inherited_journeys["historicalGuiJourneyIds"]), ("method", 82)):
        if sum(row["type"] == kind for row in records) != expected:
            errors.append(f"{kind}: frozen denominator changed, expected {expected}")
    for row in records:
        if row.get("status") == "direct-dispatcher-fixture":
            if row["baselineStatus"] != "source/schema":
                errors.append(f'{row["id"]}: evidence gain overlaps inherited execution links')
            for path in (row["test"], row["evidence"]):
                if not (ROOT / path).is_file():
                    errors.append(f'{row["id"]}: missing direct test or evidence {path}')
    alias_rows = tsv(HERE / "aliases.tsv")
    if len(aliases()) != len(alias_rows):
        errors.append("Duplicate case-insensitive alias")
    for alias, refs in aliases().items():
        for ref in refs:
            if ref not in counts:
                errors.append(f"Alias {alias}: unknown entity {ref}")
    return errors


def inventory(records, prefix, offset, limit):
    refs = {path for row in records if row["type"] != "journey" for path in file_edges(row)}
    files = []
    for item in git("ls-tree", "-rz", PIN, "--", *RUNTIME_ROOTS).split("\x00"):
        if not item:
            continue
        identity, path = item.split("\t", 1)
        if not path.startswith(prefix):
            continue
        suffix = Path(path).suffix.lower()
        flags = ("vendor" if "/vendor/" in path else "runtime-code" if suffix in (".mjs", ".js")
                 else "asset" if suffix in (".png", ".svg", ".gif", ".woff2", ".ttf", ".webp")
                 else "runtime-resource")
        files.append({"path": path, "gitBlob": identity.split()[-1], "disposition": flags,
                      "hasDirectIndexedPath": path in refs})
    return {"prefix": prefix, "offset": offset, "total": len(files),
            "truncated": offset + limit < len(files), "files": files[offset:offset + limit],
            "subtotals": Counter(row["disposition"] for row in files)}


def coverage(records):
    groups = defaultdict(Counter)
    for row in records:
        groups[row["type"]][row.get("status", "inherited-record")] += 1
    graph = topology.load()
    runtime_files = {endpoint for edge in graph["edges"] for endpoint in (edge["actor"], edge["object"])
                     if topology.is_source(endpoint)}
    operations = {edge["actor"] for edge in graph["edges"] if edge["kind"] == "participates"}
    evidence = Counter(claim["tier"] for claim in graph["claims"])
    methods = [row for row in records if row["type"] == "method"]
    mapped_methods = {method for row in records if row["type"] == "operation" for method in row.get("methods", [])}
    unknowns = sum(edge["kind"] == "unknown" for edge in graph["edges"])
    return {
        "countsByRecordTypeAndStatus": groups,
        "scopeCoverage": {
            "pinnedRuntimeFiles": inventory(records, "", 0, 0)["total"],
            "relationshipReviewedFiles": len(runtime_files),
            "sourceRelationshipEdges": len(graph["edges"]) - unknowns,
            "explicitUnknownEdges": unknowns,
            "reviewedOperations": len(operations),
            "operationMappedMethods": len(mapped_methods),
            "methodsWithCampaignControlledReceipts": sum(bool(row.get("campaignProofs")) for row in methods),
            "remainingSourceSchemaOnlyMethods": sum(row.get("status") == "source/schema"
                                                    and not row.get("campaignProofs") for row in methods),
            "obligationsByTier": evidence,
            "proofStatus": "use verify for fresh controlled outcomes and the campaign checkpoint for retained evidence",
        },
    }


def commit_identity(revision):
    return git("rev-parse", "--verify", "--end-of-options", revision + "^{commit}").strip()


def topology_impact(args, value, graph):
    before, after = map(commit_identity, (args.before, args.after))
    applicable = not git("diff", "--name-only", PIN, before, "--", *RUNTIME_ROOTS).strip()
    changes = topology.changes_from_git(git("diff", "--name-status", "-z", "--find-renames", before, after))
    page = changes[args.offset:args.offset + args.limit]
    records = list(topology.project_changes(graph if applicable else None, page, args.depth))
    return (value | {"status": "ok" if applicable else "inapplicable",
                     "before": before, "after": after, "depth": args.depth, "offset": args.offset,
                     "topologyApplicable": applicable, "total": len(changes),
                     "truncated": args.offset + args.limit < len(changes), "records": records},
            0 if applicable else 3)


def topology_query(args, value):
    try:
        graph = topology.load()
        if args.command == "verify":
            from claims import verify

            result = verify(graph, args.runtime, args.claim)
            return value | result, {"PASS": 0, "invalid": 3}.get(result["status"], 1)
        errors = topology.validate(graph)
    except (ValueError, OSError) as error:
        return value | {"status": "invalid", "errors": [str(error)]}, 3
    if errors:
        return value | {"status": "invalid", "errors": errors}, 3
    if args.command == "impact":
        return topology_impact(args, value, graph)
    if args.command == "get":
        from claims import OBLIGATIONS, PROBES

        found = []
        for row in graph["claims"]:
            if row["id"].casefold() == args.id.casefold():
                test_id = OBLIGATIONS[row["id"]][2]
                found.append({"type": "claim", "testId": test_id, "probe": PROBES[test_id]["script"], **row})
        return value | {"status": "ok" if found else "no-match", "records": found,
                        "total": len(found), "truncated": False}, 0 if found else 1

    result = topology.describe(graph, args.id, args.direction, args.depth, args.offset, args.limit)
    if result is None:
        return value | {"status": "no-match", "origin": args.id, "scope": "reviewed source relationships"}, 1
    return value | result | {"status": "ok", "scope": "reviewed source relationships"}, 0


def emit(value, code):
    print(json.dumps(value, ensure_ascii=False, separators=(",", ":"), sort_keys=True))
    return code


def main():
    import sys
    if sys.argv[1:2] == ["xiii"]:
        import runpy, pathlib
        del sys.argv[1]
        runpy.run_path(str(pathlib.Path(__file__).parent / "campaign13/knowledge.py"), run_name="__main__")
        return 0
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    import current_reference
    import current_version
    from campaign2 import refresh
    from campaign3 import discovery
    from campaign4 import views
    from campaign5 import review

    refresh.setup(sub.add_parser("campaign2", help="query and refresh Campaign II research"))
    discovery.setup(sub.add_parser("campaign3", help="discover research seams and trace evidence"))
    views.setup(sub.add_parser("campaign4", help="investigate whole-project knowledge and qualification"))
    review.setup(sub.add_parser("campaign5", help="inspect or resume direct semantic source review"))
    current = sub.add_parser("current", help="query or rebuild the current pinned reference")
    current_reference.setup(current, graft4=True, current=True)
    for name in ("base-v4", "campaign-i", "campaign-i2", "campaign-iii", "campaign-iv", "campaign-v", "campaign-vi", "campaign-vii", "graft4"):
        current_reference.setup(sub.add_parser(name, help="query the exact historical profile"), graft4=True)
    current_reference.setup(sub.add_parser("graft3", help="legacy Campaign 005 profile for the Graft-3 checkout"))
    sub.add_parser("orient").add_argument("--brief", action="store_true", help="show only domain identifiers and labels")
    for name in ("coverage", "validate"):
        sub.add_parser(name)
    for name in ("get", "related"):
        cmd = sub.add_parser(name)
        cmd.add_argument("id")
        kinds = set(TYPES.values()) | {"domain", "journey", "diagnostic", "operation", "state"}
        cmd.add_argument("--type", choices=sorted(kinds | ({"claim"} if name == "get" else set())))
        cmd.add_argument("--limit", type=int, choices=range(1, MAX_LIMIT + 1), default=8, metavar="1..50")
        if name == "related":
            cmd.add_argument("--topology", action="store_true", help="walk the reviewed dependency slice")
            cmd.add_argument("--direction", choices=("both", "dependencies", "dependents"), default="both")
            cmd.add_argument("--depth", type=int, choices=range(1, 5), default=1)
            cmd.add_argument("--offset", type=int, default=0)
    verification = sub.add_parser("verify", help="explicitly run registered controlled proof")
    verification.add_argument("--claim", help="run only the probe for one exact claim ID")
    verification.add_argument("--runtime", type=Path, required=True)
    census = sub.add_parser("inventory")
    census.add_argument("--prefix", default="")
    census.add_argument("--offset", type=int, default=0)
    census.add_argument("--limit", type=int, choices=range(1, MAX_LIMIT + 1), default=20, metavar="1..50")
    alias_lookup = sub.add_parser("resolve")
    alias_lookup.add_argument("phrase")
    alias_lookup.add_argument("--limit", type=int, choices=range(1, MAX_LIMIT + 1), default=8, metavar="1..50")
    anchor = sub.add_parser("anchor")
    anchor.add_argument("path_or_symbol")
    anchor.add_argument("--limit", type=int, choices=range(1, MAX_LIMIT + 1), default=8, metavar="1..50")
    impact = sub.add_parser("impact")
    impact.add_argument("before")
    impact.add_argument("after")
    impact.add_argument("--limit", type=int, choices=range(1, MAX_LIMIT + 1), default=8, metavar="1..50")
    impact.add_argument("--topology", action="store_true", help="project possible reach from reviewed before paths")
    impact.add_argument("--depth", type=int, choices=range(1, 5), default=1)
    impact.add_argument("--offset", type=int, default=0)
    args = parser.parse_args()
    if args.command == "campaign4":
        return views.run(args)
    if args.command == "campaign5":
        return review.run(args)
    if args.command == "campaign3":
        return discovery.run(args)
    if args.command == "campaign2":
        return refresh.run(args)
    if args.command == "current" and args.action == "orient" and args.file_only:
        return current_version.file_orientation()
    if args.command == "current" and args.action in {"reference", "refs", "reference-render", "navigate"}:
        return current_version.dispatch(args)
    if args.command in {"current", "graft3", "base-v4", "campaign-i", "campaign-i2", "campaign-iii", "campaign-iv", "campaign-v", "campaign-vi", "campaign-vii", "graft4"}:
        if getattr(args, "offset", 0) < 0:
            parser.error("--offset must be nonnegative")
        if args.command == "graft3":
            return current_reference.run(args)
        import graft4_knowledge

        if args.command != "current":
            return graft4_knowledge.run_historical(args)
        return graft4_knowledge.run(args)
    if args.command in {"inventory", "related", "impact"} and args.offset < 0:
        parser.error("--offset must be nonnegative")
    if args.command == "related":
        if args.topology and args.type:
            parser.error("--topology uses an exact graph ID without --type")
        if not args.topology and (args.direction != "both" or args.depth != 1 or args.offset):
            parser.error("--direction, --depth and --offset require --topology")
    if args.command == "impact" and not args.topology and (args.depth != 1 or args.offset):
        parser.error("--depth and --offset require --topology")

    value = envelope()
    if args.command == "orient" and args.brief:
        return emit(value | {"status": "ok", "entrypoint": "laboratory/agent-native/README.md",
                             "domains": {row["id"]: row["domain"] for row in tsv(HERE / "atlas.tsv")}}, 0)
    if (args.command == "verify" or args.command == "get" and args.type == "claim"
            or args.command in {"related", "impact"} and args.topology):
        return emit(*topology_query(args, value))
    records = sorted(load_records(), key=qualified)
    status, code = "ok", 0
    if args.command == "orient":
        value["entrypoint"] = "laboratory/agent-native/README.md"
        value["domains"] = [{k: row[k] for k in ("id", "domain", "purpose")} for row in records if row["type"] == "domain"]
    elif args.command == "coverage":
        value.update(coverage(records))
    elif args.command == "inventory":
        value.update(inventory(records, args.prefix, args.offset, args.limit))
    elif args.command == "validate":
        try:
            graph = topology.load()
            errors = topology.validate(graph)
            if not errors:
                errors = validate(records, graph)
        except (ValueError, OSError) as error:
            errors = [str(error)]
        value["errors"] = errors
        value["records"] = len(records)
        if errors:
            status, code = "invalid", 3
    else:
        found = []
        if args.command in ("get", "related"):
            found = matching(records, args.id, args.type)
            if len(found) > 1:
                status, code = "ambiguous", 2
                found = [{"type": row["type"], "id": row["id"]} for row in found]
            elif found and args.command == "related":
                key = qualified(found[0])
                outward = set(entity_edges(found[0]))
                value["entity"] = {"type": key[0], "id": key[1]}
                found = [{"type": row["type"], "id": row["id"],
                          "direction": ("both" if qualified(row) in outward and key in entity_edges(row)
                                        else "outbound" if qualified(row) in outward else "inbound")}
                         for row in records if qualified(row) in outward or key in entity_edges(row)]
        elif args.command == "resolve":
            found = resolve_alias({qualified(row): row for row in records}, args.phrase, aliases())
        elif args.command == "anchor":
            term = args.path_or_symbol
            found = [row for row in records if row.get("symbol") == term
                     or any(a["symbol"] == term for a in row.get("callers", []))
                     or isinstance(row.get("owner"), dict) and row["owner"]["symbol"] == term
                     or term in file_edges(row, include_candidates=True)]
        else:
            before, after = map(commit_identity, (args.before, args.after))
            paths = set(git("diff", "--name-only", "--no-renames", before, after).splitlines())
            value.update(before=before, after=after, changedPathCount=len(paths),
                         limitation="Direct file references only; dynamic and transitive dependencies need review")
            for row in records:
                changed = sorted(paths.intersection(file_edges(row)))
                if changed:
                    found.append({"type": row["type"], "id": row["id"], "changedReferences": changed,
                                  "disposition": "review-required"})
        if not found and status == "ok" and args.command in ("get", "anchor", "resolve"):
            status, code = "no-match", 1
        value.update(total=len(found), truncated=len(found) > args.limit, records=found[:args.limit])

    value["status"] = status
    return emit(value, code)


if __name__ == "__main__":
    sys.exit(main())
