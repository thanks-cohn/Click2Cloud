"""Graft-3 profile of the existing engineering query."""

from collections import Counter, defaultdict
from hashlib import sha256
import json
from pathlib import Path
import subprocess

import source_index as source
import topology

REFERENCE = "laboratory/agent-native/README.md"
FILE_CLASSES = ("any", "shipping-code", "shipping-contract", "shipping-asset", "shipping-vendor",
                "shipping-reference", "generated-package-member", "verification", "documentation",
                "research", "build-or-verification-tool", "retained-evidence", "python-laboratory",
                "deployment-or-lab-config", "outside-extension-scope")
FACT_TYPES = {
    "symbol": {"symbol", "declaration", "function", "export"},
    "error": {"error", "throws"}, "state": {"state-read", "state-write", "state-delete"},
    "event": {"event-listen", "event-remove", "event-emit"}, "channel": {"channel-field", "channel-test", "channel-send"},
    "method": {"method-send", "method-test"}, "call": {"calls", "constructs"},
    "resource": {"resource", "entrypoint"}, "permission": {"permission"}, "shortcut": {"shortcut"},
    "timer": {"timer"}, "browser-api": {"browser-api"},
}


def feature_profile():
    import csv

    with (source.HERE / "atlas.tsv").open(encoding="utf-8", newline="") as stream:
        historical = {row["id"]: row | {"revisionApplicability": "orientation from historical atlas",
                                       "historicalRevision": topology.PIN}
                      for row in csv.DictReader(stream, delimiter="\t")}
    return historical | owned().get("featureAdditions", {})


def owned():
    data = json.loads((source.HERE / "access-map.json").read_text(encoding="utf-8"))
    return data.get("graft3", {"runtimeRevision": source.PIN, "entries": [], "requirements": [], "aliases": {}})


def reviewed():
    graph = json.loads(topology.DATA.read_text(encoding="utf-8"))
    return graph.get("graft3", {"runtimeRevision": source.PIN, "edges": []})


def known_operations(model, access):
    fixtures = defaultdict(list)
    for entry in access["entries"]:
        for method in entry.get("methods", []):
            fixtures[method].extend(row | {"linkedOperation": entry["id"]} for row in entry.get("fixtures", []))
    invoked = set(access.get("apiInvokedByCurrentProofs", []))
    return {entry["id"]: entry for entry in access["entries"]} | {
        row["name"]: {"id": row["name"], "evidenceClass": "static-contract",
                      "owner": {"path": "src/api/service.mjs", "symbol": "createEngineApi"},
                      "access": "trusted-local-with-authority", "schema": row,
                      "contract": "src/api/service.d.ts",
                      "invocation": "await api.invoke({version: '3+1.1', method, params}, actor)",
                      "prerequisites": "Canonical host with method scope and applicable target/sender authority",
                      "fixtures": fixtures.get(row["name"], []),
                      "evidenceStatus": ("invoked in registered controlled proofs" if row["name"] in invoked
                                         else "NOT RUN in the registered method-specific proof set")}
        for row in model["apiRegistry"]
    }


def source_record(entry):
    path, kind, mode, git_kind, blob, package_hash = entry
    return {"path": path, "class": kind, "mode": mode, "gitKind": git_kind, "blob": blob, "packageSha256": package_hash}


def paged(rows, args, **extra):
    return {"total": len(rows), "offset": args.offset, "limit": args.limit,
            "truncated": args.offset + args.limit < len(rows), "records": rows[args.offset:args.offset + args.limit],
            **extra}


def exact(model, access, operations, args):
    term, kind = args.id, args.type
    existing = []
    if not kind or kind == "path":
        existing.extend(source_record(row) | {"type": "path"} for row in model["files"] if row[0] == term)
    if not kind or kind == "feature":
        profile = feature_profile().get(term)
        if profile:
            existing.append({"type": "feature", **profile,
                             "currentOperations": [row["id"] for row in access["entries"] if term in row["features"]]})
    if not kind or kind in {"operation", "api"}:
        operation = operations.get(term)
        if operation and (kind != "api" or "schema" in operation):
            existing.append({"type": "api" if "schema" in operation else "operation", **operation,
                             "relatedOperations": [row["id"] for row in access["entries"] if term in row.get("methods", [])],
                             "source": next((source.fact(model, fact)["source"] for fact in model["facts"]
                                             if fact[1] == "api-definition" and fact[2] == term), None)})
    if not kind or kind == "requirement":
        existing.extend({"type": "requirement", **row} for row in access["requirements"] if row["id"] == term)
    if not kind or kind in FACT_TYPES or kind == "fact":
        allowed = FACT_TYPES.get(kind)
        by_name = [row for row in model["facts"] if (row[0] == term or row[2] == term)
                   and (allowed is None or row[1] in allowed)
                   and (not args.path or model["files"][row[3]][0] == args.path)]
        facts = [{"type": "fact", **source.fact(model, row)} for row in by_name]
        if kind == "state":
            import csv

            with (source.HERE / "state.tsv").open(encoding="utf-8", newline="") as stream:
                ownership = next((row for row in csv.DictReader(stream, delimiter="\t") if row["id"] == term), None)
            if ownership:
                candidate = {"type": "state-owner", **ownership, "historicalRevision": topology.PIN,
                             "revisionApplicability": "curated ownership orientation"}
                if not args.path or args.path == ownership["owner"]:
                    existing.append(candidate)
        existing.extend(facts)
    if not existing and not kind and not args.path and term.casefold() in access["aliases"]:
        return [{"type": "alias", "id": term, "targets": access["aliases"][term.casefold()]}], "alias"
    kinds = {row["type"] for row in existing}
    ambiguous = (not kind and len(kinds) > 1) or kind == "symbol" and len(existing) > 1
    return existing, "ambiguous" if ambiguous else "ok"


def graph(model, manual=None, extra_edges=()):
    edges = {}
    unresolved = Counter()
    paths = {row[0] for row in model["files"]}
    known = {target for row in model["facts"] for target in row[7]}

    for row in model["facts"]:
        key, kind, name, file, span, _, resolution, targets, _ = row
        actor = model["files"][file][0]
        if resolution == "unresolved":
            unresolved[actor] += 1
        if kind not in source.GRAPH_KINDS:
            continue
        for endpoint in targets:
            if actor == endpoint:
                continue
            edge_kind = source.GRAPH_KINDS[kind]
            edge_key = actor, edge_kind, endpoint, resolution
            edge = edges.setdefault(edge_key, {"actor": actor, "kind": edge_kind, "object": endpoint,
                                                "resolution": resolution, "evidenceClass": "static-source", "siteCount": 0,
                                                "witness": {"id": key, "name": name,
                                                            **source.location(model["files"][file], span)}})
            edge["siteCount"] += 1

    if manual is None:
        manual = reviewed()
    if manual["runtimeRevision"] != model["runtimeRevision"]:
        raise ValueError("Reviewed topology uses a different runtime")
    files = {record[0]: record for record in model["files"]}
    for row in manual["edges"]:
        actor, kind, endpoint = topology.edge_key(row)
        locators = [{"path": path, "line": line, "blob": files[path][4], "literal": literal}
                    for path, line, literal in row["witnesses"]]
        edges[(actor, kind, endpoint, row["resolution"])] = row | {
            "evidenceClass": "source-reviewed", "sourceLocators": locators}
        known.update((actor, endpoint))
    for actor, count in unresolved.items():
        edges[(actor, "unknown", "unresolved syntax sites", "unresolved")] = {
            "actor": actor, "kind": "unknown", "object": "unresolved syntax sites",
            "resolution": "unresolved", "siteCount": count,
            "locate": "query.py current unresolved --path " + actor,
        }
    for row in extra_edges:
        actor, kind, endpoint = topology.edge_key(row)
        edges[(actor, kind, endpoint, row["resolution"])] = row
        known.update((actor, endpoint))
    return {"edges": list(edges.values()), "nodeIds": paths | known}


def validate_access(model, access, operations, root=source.ROOT):
    errors = []
    if access["runtimeRevision"] != source.PIN:
        errors.append("access map uses a different runtime")
    paths = {row[0]: row for row in model["files"]}
    subjects = set(operations)
    requirements = {row["id"] for row in access["requirements"]}
    ids = [row["id"] for row in access["entries"] + access["requirements"]]
    if len(ids) != len(set(ids)) or len(subjects) != len(model["apiRegistry"]) + len(access["entries"]):
        errors.append("duplicate access, requirement or API IDs")
    features = set(feature_profile())
    api_names = {row["name"] for row in model["apiRegistry"]}
    if set(access.get("apiInvokedByCurrentProofs", [])) - api_names:
        errors.append("invoked API method missing from the current registry")
    for entry in access["entries"]:
        for key, allowed in (("features", features), ("requirements", requirements), ("methods", subjects)):
            if set(entry.get(key, [])) - allowed:
                errors.append(f"{entry['id']}: dangling {key}")
        for fixture in entry.get("fixtures", []):
            if not (root / fixture["path"]).is_file():
                errors.append(f"{entry['id']}: missing fixture {fixture['path']}")
        for anchor in [entry["owner"], *entry.get("relatedOwners", [])]:
            record = paths.get(anchor["path"])
            if not record:
                errors.append(f"{entry['id']}: missing source {anchor['path']}")
            elif anchor.get("line") and not check_line(root, anchor["path"], anchor["line"], anchor["symbol"]):
                errors.append(f"{entry['id']}: missing locator {anchor}")
    for entry in access["requirements"]:
        backrefs = {operation["id"] for operation in access["entries"] if entry["id"] in operation["requirements"]}
        if (not (root / entry["authority"]).is_file() or set(entry["operations"]) != backrefs
                or any(not (root / path).is_file() for path in entry.get("tests", []))):
            errors.append(f"{entry['id']}: dangling requirement authority, test or operation")
    for alias, targets in access["aliases"].items():
        if not targets or any(key not in subjects | requirements | features for key in targets):
            errors.append("dangling alias " + alias)
    manual = reviewed()
    if manual["runtimeRevision"] != source.PIN:
        errors.append("reviewed topology uses a different runtime")
    keys = [topology.edge_key(row) for row in manual["edges"]]
    if len(keys) != len(set(keys)):
        errors.append("duplicate reviewed edges")
    for row in manual["edges"]:
        actor, _, obj = topology.edge_key(row)
        if not row["witnesses"] or row["resolution"] not in {"definite", "possible", "unresolved"}:
            errors.append(f"reviewed edge lacks evidence class: {actor} -> {obj}")
        for path, line, literal in row["witnesses"]:
            if path not in paths or not check_line(root, path, line, literal):
                errors.append(f"reviewed edge witness missing: {path}:{line}")
        for endpoint in (actor, obj):
            if endpoint not in paths and not (
                    endpoint.startswith("operation:") and endpoint[10:] in subjects or
                    endpoint.startswith(("state:", "event:", "channel:", "external:"))):
                errors.append(f"dangling reviewed endpoint: {endpoint}")
    return errors


def check_line(root, path, line, literal):
    lines = (root / path).read_text(encoding="utf-8").splitlines()
    return 1 <= line <= len(lines) and literal in lines[line - 1]


def revised_source_impact(model, args, build_graph=graph):
    before = source.identity(source.ROOT, args.before)
    after = source.identity(source.ROOT, args.after)
    comparable = not source.git("diff", "--name-only", model["runtimeRevision"], before, "--", *source.PROTECTED)
    change = source.git("diff", "--name-status", "-z", "--find-renames", before, after)
    changes = topology.changes_from_git(change.decode())
    network = build_graph(model) if comparable else None
    records = []
    for row in changes[args.offset:args.offset + args.limit]:
        old = row.get("oldPath")
        reach = topology.describe(network, old, "dependents", args.depth, 0, 8) if network and old else None
        records.append(row | {"reach": reach, "disposition": ("review-required" if reach else
                                                        "unindexed" if comparable else "inapplicable")})
    return {"before": before, "after": after, "topologyApplicable": comparable, "depth": args.depth,
            "total": len(changes), "offset": args.offset, "limit": args.limit,
            "truncated": args.offset + args.limit < len(changes), "records": records}, 0 if comparable else 3


def text_result(result):
    if "beforeRuntimeRevision" in result:
        print(f"{result['status']} · explicit snapshots · "
              f"{result['beforeRuntimeRevision']} → {result['afterRuntimeRevision']}")
        print(json.dumps(result["changes"], sort_keys=True))
    else:
        print(f"{result['status']} · {result['studiedRuntimeRevision']}")
    if "total" in result:
        print(f"{len(result['records'])}/{result['total']} at offset {result['offset']}"
              + (" · more results" if result["truncated"] else ""))
    if "unknownCount" in result:
        print(f"{result['unknownCount']} unresolved sites in visited nodes")
    for error in result.get("errors", []):
        print(error)
    for row in result.get("records", []):
        if "source" in row and row["source"]:
            location = row["source"]
            print(f"{row.get('kind', row.get('type'))} {row.get('name', row.get('id'))} "
                  f"{location['path']}:{location['span'][0]}")
            if "schema" in row:
                required = ", ".join(row["schema"]["inputSchema"].get("required", [])) or "none"
                print(f"  {row['schema']['scope']} scope · required parameters {required}")
        elif "invocation" in row:
            owner = row["owner"]
            locator = owner["path"] + (":" + str(owner["line"]) if owner.get("line") else "")
            print(f"{row['id']} · {row['access']} · {locator}")
            print(f"  {row['invocation']}")
            if row.get("prerequisites"):
                print(f"  {row['prerequisites']}")
        elif "requirement" in row:
            print(f"{row['id']} · {row['evidenceStatus']} · {row['authority']}")
            print(f"  {row['requirement']}")
        elif "command" in row and "operation" in row:
            print(f"{row['operation']} · {row['evidenceClass']}")
            print(f"  {row['command']}")
        elif "edge" in row:
            edge = row["edge"]
            print(f"{row['direction']} {edge['actor']} {edge['kind']} {edge['object']} "
                  f"[{edge.get('resolution', 'unknown')}]")
        elif row.get("resolution") == "unresolved" and row.get("nextStep"):
            print(f"{row['actor']} → {row['object']}")
            print(f"  {row['nextStep']}")
        elif "path" in row and row.get("class"):
            print(f"{row['class']} {row['path']}")
        else:
            print(json.dumps(row, ensure_ascii=False, sort_keys=True))
    if "records" not in result:
        for key, value in result.items():
            if key not in {"schemaVersion", "status", "studiedRuntimeRevision", "errors"}:
                print(f"{key} {json.dumps(value, ensure_ascii=False, sort_keys=True)}")


def setup(parser, *, graft4=False, current=False):
    parser.add_argument("--format", choices=("json", "text"), default="json")
    commands = parser.add_subparsers(dest="action", required=True)
    if current:
        from current_version import setup as version_setup
        version_setup(commands)
    for action in ("orient", "coverage", "validate", "rebuild"):
        commands.add_parser(action)
    if current:
        commands.choices["orient"].add_argument("--file-only", action="store_true",
                                                help="read orientation without verifying Git objects")
    verification = commands.add_parser("verify", help="run profile-specific verification against an exact build")
    verification.add_argument("--runtime", required=True, type=Path)
    verification.add_argument("--claim", help="select one exact claim ID")
    actions = ("get", "callers", "related", "access", "fixtures", "conformance", "inventory", "unresolved", "impact", "id-diff")
    if graft4:
        rebuild = commands.choices["rebuild"]
        rebuild.add_argument("--check", action="store_true", help="compare a clean rebuild with committed outputs")
        actions += ("issues", "documents", "evidence", "versions", "changes")
    for action in actions:
        command = commands.add_parser(action)
        command.add_argument("--limit", type=int, choices=range(1, 51), default=12, metavar="1..50")
        command.add_argument("--offset", type=int, default=0)
        if action in {"get", "callers", "related"}:
            command.add_argument("id")
        if action in {"access", "fixtures", "conformance", "issues", "documents", "evidence", "versions", "changes"}:
            command.add_argument("id", nargs="?")
        if action == "changes":
            command.add_argument("--snapshot", choices=("incoming", "final", "delivery", "rejected"))
            command.add_argument("--summary", action="store_true", help="omit full stats and commit lists from a paged reply")
        if action in {"get", "callers", "unresolved"}:
            command.add_argument("--path", help="filter by exact source path")
        if action == "get":
            types = set(FACT_TYPES) | {"path", "api", "operation", "feature", "requirement", "fact"}
            if graft4:
                types.update({"issue", "document", "evidence", "change"})
            command.add_argument("--type", choices=sorted(types))
        if action == "inventory":
            command.add_argument("--prefix", default="")
            command.add_argument("--class", dest="file_class", choices=FILE_CLASSES, default="any")
        if action == "unresolved":
            command.add_argument("--kind", choices=sorted(source.RELATIONS | {"unknown"}))
            command.add_argument("--reviewed", action="store_true", help="show manually reviewed external boundaries")
        if action == "related":
            command.add_argument("--direction", choices=("both", "dependencies", "dependents"), default="both")
        if action in {"related", "impact"}:
            command.add_argument("--depth", type=int, choices=range(1, 5), default=1)
        if action in {"impact", "id-diff"}:
            command.add_argument("before", type=Path if action == "id-diff" else str)
            command.add_argument("after", type=Path if action == "id-diff" else str)


def run(args):
    result = {"schemaVersion": 1, "studiedRuntimeRevision": source.PIN, "status": "ok"}
    action = args.action
    code = 0
    try:
        if action == "orient":
            result.update(entrypoint=REFERENCE, requestRevision=source.RUN, synchronizedRevision=source.SYNC,
                          historicalRuntimeRevision=topology.PIN, domains=sorted(feature_profile()),
                          examples=["get getHistoryPreferences --type api", "get history --type feature",
                                    "related extension/history-preview-unavailable.mjs --direction dependents",
                                    "unresolved --path extension/background.mjs", "unresolved --reviewed",
                                    "access", "fixtures", "coverage"])
        elif action == "id-diff":
            before, after = map(source.read_index, (args.before, args.after))
            changes = source.compare_ids(before, after)
            result.update(paged(changes, args, scope="explicit snapshot comparison", currentApplicability=False,
                                beforeRuntimeRevision=before["runtimeRevision"], afterRuntimeRevision=after["runtimeRevision"],
                                changes=dict(Counter(row["change"] for row in changes))))
        else:
            model = source.rebuild() if action == "rebuild" else source.read_index()
            stale = source.freshness(model)
            if stale:
                result.update(status="stale", errors=stale[:12], changedCount=len(stale),
                              errorsTruncated=len(stale) > 12)
                code = 3
            else:
                knowledge = sha256()
                for path in (source.INDEX, topology.DATA, source.HERE / "access-map.json", source.HERE / "atlas.tsv",
                             source.HERE / "state.tsv", source.HERE / "query.py", source.HERE / "topology.py",
                             source.HERE / "current_reference.py", source.HERE / "claims.py"):
                    knowledge.update(path.name.encode() + b"\0" + path.read_bytes() + b"\0")
                result.update(extractorSha256=model["extractorSha256"],
                              knowledgeRevision=source.identity(source.ROOT, "HEAD"),
                              knowledgeInputSha256=knowledge.hexdigest())
                code = resolve(args, result, model)
    except subprocess.CalledProcessError as error:
        detail = error.stderr.decode("utf-8", errors="replace").strip() if error.stderr else str(error)
        result.update(status="invalid", errors=[detail])
        code = 3
    except (ValueError, OSError, KeyError, TypeError) as error:
        result.update(status="invalid", errors=[str(error)])
        code = 3
    if args.format == "text":
        text_result(result)
    else:
        print(json.dumps(result, ensure_ascii=False, sort_keys=True, separators=(",", ":")))
    return code


def resolve(args, result, model, *, access=None, build_graph=graph):
    action = args.action
    if access is None:
        access = owned()
    operations = known_operations(model, access)
    if action in {"rebuild", "validate"}:
        errors = source.validate(model) + validate_access(model, access, operations)
        result.update(errors=errors, indexBytes=source.INDEX.stat().st_size,
                      parsedFiles=len(model["parserInputs"]), facts=len(model["facts"]))
        if errors:
            result["status"] = "invalid"
            return 3
        return 0
    if action == "verify":
        from claims import verify

        outcome = verify(topology.load(), args.runtime, args.claim, graft3=True)
        result.update(outcome)
        return {"PASS": 0, "invalid": 3}.get(outcome["status"], 1)
    if action == "coverage":
        result.update(source.coverage(model))
        entries = access["entries"]
        result["reviewedRelationships"] = dict(Counter(row["resolution"] for row in reviewed()["edges"]))
        result["access"] = {
            "registryAndReviewedRoutes": len(operations),
            "trustedRegistryCallableByContract": len(model["apiRegistry"]),
            "trustedRegistryInvokedInRegisteredControlledProofs": len(access.get("apiInvokedByCurrentProofs", [])),
            "installedOrLiveProofs": 0,
            "routeClasses": dict(Counter(entry["access"] for entry in entries)),
            "reviewedNonregistryOrCrossCutting": len(entries),
            "withFixtureRecipe": sum(bool(entry.get("fixtures")) for entry in entries),
            "withVerifiedControlledEffect": sum(entry.get("evidenceStatus") == "PASS controlled" for entry in entries),
            "wholeProductDenominator": None,
        }
        return 0
    if action == "impact":
        value, code = revised_source_impact(model, args, build_graph)
        result.update(value, status="ok" if code == 0 else "inapplicable")
        return code
    if action == "related":
        network = build_graph(model)
        value = topology.describe(network, args.id, args.direction, args.depth, args.offset, args.limit)
        if value is None:
            result.update(paged([], args), status="no-match")
            return 1
        result.update(value, limit=args.limit, scope="bounded static and reviewed path projection")
        return 0
    status = "ok"
    if action == "inventory":
        rows = [source_record(row) for row in model["files"] if row[0].startswith(args.prefix)
                and args.file_class in {"any", row[1]}]
    elif action == "get":
        rows, status = exact(model, access, operations, args)
    elif action == "unresolved" and args.reviewed:
        selected = [edge for edge in build_graph(model)["edges"] if edge.get("evidenceClass") == "source-reviewed"
                    and edge["resolution"] == "unresolved" and (not args.path or args.path == edge["actor"])
                    and (not args.kind or args.kind == edge["kind"])]
        result.update(paged(selected, args, unknownCount=len(selected), scope="reviewed external boundaries"))
        return 0
    elif action in {"unresolved", "callers"}:
        picked = []
        for row in model["facts"]:
            _, kind, name, file, _, _, resolution, _, _ = row
            if args.path and model["files"][file][0] != args.path:
                continue
            if action == "unresolved" and (resolution != "unresolved" or args.kind and kind != args.kind):
                continue
            if action == "callers" and (kind not in FACT_TYPES["call"] or name != args.id):
                continue
            picked.append(row)
        result["unknownCount"] = sum(row[6] == "unresolved" for row in picked)
        result.update(total=len(picked), offset=args.offset, limit=args.limit,
                      records=[source.fact(model, row) for row in picked[args.offset:args.offset + args.limit]],
                      truncated=args.offset + args.limit < len(picked),
                      scope="candidate call expressions" if action == "callers" else "unresolved syntax sites")
        if not picked and action == "callers":
            result["status"] = "no-match"
            return 1
        return 0
    elif action == "conformance":
        rows = [row for row in access["requirements"] if not args.id or row["id"] == args.id or args.id in row["operations"]]
    else:
        entries = [operations[key] for key in sorted(operations) if not args.id or key == args.id]
        rows = (entries if action == "access" else
                [fixture | {"operation": entry["id"]} for entry in entries for fixture in entry.get("fixtures", [])])
    if not rows and (action == "get" or getattr(args, "id", None)):
        status = "no-match"
    result.update(paged(rows, args), status=status)
    return {"no-match": 1, "ambiguous": 2}.get(status, 0)
