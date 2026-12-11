"""Plan, rebuild, check, or query the non-shipping Campaign II research index."""

import argparse
import gzip
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile
import time

import source_index as source
from campaign2 import capabilities as caps, extract

ROOT = source.ROOT
HERE = caps.HERE
CURRENT_STORE = source.HERE / next(row["store"] for row in caps.read(caps.VERSIONS)["versions"] if row["id"] == "current")
MINI_CATALOG = source.HERE / "campaign10/catalog.json"
XI_CATALOG = source.HERE / "campaign11/catalog.json"
XII_REFERENCE = source.HERE / "campaign12/README.md"
XII1_QUALIFICATION = source.HERE / "evidence/campaign-xii-1/qualification.json"
CHECKPOINT_STORE = CURRENT_STORE
if XII1_QUALIFICATION.is_file():
    CHECKPOINT_STORE = XII1_QUALIFICATION.parent
elif XII_REFERENCE.is_file():
    CHECKPOINT_STORE = source.HERE / "evidence/campaign-xii"
elif XI_CATALOG.is_file():
    CHECKPOINT_STORE = source.HERE / "evidence/campaign-xi"
elif MINI_CATALOG.is_file():
    CHECKPOINT_STORE = source.HERE / "evidence/campaign-x"
elif (source.HERE / "RECONSTRUCTION-REFERENCE.md").is_file():
    CHECKPOINT_STORE = source.HERE / "evidence/campaign-ix"
OUTPUTS = {
    "inventory": CURRENT_STORE / "inventory.json.gz",
    "checkpoint": CHECKPOINT_STORE / "output-manifest.json",
    "index": caps.INDEX,
    "reference": caps.DOCUMENT,
    "routes": caps.ROUTES,
    "intake": CURRENT_STORE / "issue-intake.json.gz",
}
ACTIONS = ("orient", "capabilities", "instrument", "recipes", "routes", "decisions", "errors", "state",
           "claims", "proposals", "gaps", "evidence", "intake", "inventory", "facts", "diff", "impact", "history", "plan", "refresh", "check")


def setup(parser):
    parser.add_argument("--format", choices=("json", "text"), default="json")
    commands = parser.add_subparsers(dest="action", required=True)
    for action in ACTIONS:
        command = commands.add_parser(action)
        command.add_argument("--revision", help="immutable commit or catalog version ID")
        command.add_argument("--domain", help="limit to the named research domain")
        command.add_argument("--offset", type=int, default=0)
        command.add_argument("--limit", type=int, choices=range(1, 101), default=20, metavar="1..100")
        if action in {"plan", "refresh", "check"}:
            command.add_argument("--cache", type=Path, help="optional external cache for per-blob extraction")
            command.add_argument("--full", action="store_true", help="ignore prior per-blob cache entries")
            command.add_argument("--dry-run", action="store_true", help="report input counts without writing")
            command.add_argument("--legacy", action="store_true", help="also regenerate or check the original index")
        elif action in {"diff", "impact"}:
            command.add_argument("before")
            command.add_argument("--level", choices=("path", "structure", "api", "operation", "state", "rule", "issue"), default="path")
        elif action == "history":
            command.add_argument("term")
        elif action != "orient":
            command.add_argument("term", nargs="?")
            command.add_argument("--exact", action="store_true")


def profiles():
    return {row["id"]: row for row in caps.read(caps.VERSIONS)["versions"]}


def revision_of(selection, versions):
    if selection in versions:
        return versions[selection]["revision"]
    if re.fullmatch(r"[a-f0-9]{40}", selection) and source.identity(ROOT, selection) == selection:
        return selection
    raise ValueError("Select a full Git commit or a version catalog ID")


def package_members(revision, versions):
    row = next((row for row in versions.values() if row["revision"] == revision and row.get("store")), None)
    if not row:
        current = versions["current"]
        if source.git("diff", "--name-only", current["revision"], revision, "--", *source.PROTECTED):
            return set()
        row = current
    path = source.HERE / row["store"] / "package-members.sha256"
    return {line.split("  ", 1)[1] for line in path.read_text().splitlines()}


def atomic(path, data):
    if path.exists() and path.read_bytes() == data:
        return False
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as handle:
        handle.write(data)
        staged = Path(handle.name)
    try:
        os.chmod(staged, 0o644)
        staged.replace(path)
    finally:
        staged.unlink(missing_ok=True)
    return True


def manifest(outputs, revision, model, inventory):
    return {"schemaVersion": 1, "runtimeRevision": revision, "runtimeTree": model["runtimeTree"],
            "canonicalKnowledgeInputSha256": model["inputsSha256"], "inventoryRevision": inventory["revision"],
            "extractorSha256": inventory["extractorSha256"],
            "generationOrder": ["census", "structural extraction", "reviewed capabilities", "views", "output manifest"],
            "outputs": {path.relative_to(ROOT).as_posix(): extract.digest(data) for path, data in outputs.items()}}


def verify_outputs(result):
    path = OUTPUTS["checkpoint"]
    checkpoint = caps.read(path)
    if (checkpoint["schemaVersion"] != 1 or checkpoint["runtimeRevision"] != result["runtimeRevision"]
            or checkpoint["canonicalKnowledgeInputSha256"] != result["inputsSha256"]):
        raise ValueError("Output manifest and capability index differ")
    expected = set(OUTPUTS.values()) - {path}
    if result["schemaVersion"] == 2:
        from campaign3 import discovery

        expected.add(discovery.SEAMS)
    if set(checkpoint["outputs"]) != {item.relative_to(ROOT).as_posix() for item in expected}:
        raise ValueError("Unexpected output manifest membership")
    for item in expected:
        key = item.relative_to(ROOT).as_posix()
        if checkpoint["outputs"][key] != extract.digest(item.read_bytes()):
            raise ValueError("Generated output changed: " + key)
    return checkpoint


def issue_intake():
    path = source.HERE / "evidence/graft-4/issue-source-intake.json"
    original = caps.read(path)
    issue_ids = {row["id"] for row in caps.read(ROOT / "bugs-and-issues/registry.json")["records"]}
    paths = extract.inventory(original["runtimeRevision"])
    data = []
    profiles_by_id = profiles()
    revision = profiles_by_id["current"]["revision"]
    reviews = {}
    if "campaign-ii" in profiles_by_id:
        from campaign3 import discovery

        reviews = caps.read(discovery.REVIEW).get("intakeReviews", {})
    seen = set()
    for row in original["items"]:
        if paths[row["path"]][2] != row["blob"] or set(row["mappedRecords"]) - issue_ids:
            raise ValueError("Issue intake witness or mapping changed: " + row["path"])
        review = reviews.get(row["path"])
        if review:
            if row["mappedRecords"] or review["canonicalIssue"] not in issue_ids:
                raise ValueError("Invalid reviewed issue intake mapping: " + row["path"])
            seen.add(row["path"])
            row = row | {"mappedRecords": [review["canonicalIssue"]],
                         "review": {"document": caps.locator(original["runtimeRevision"], [row["path"], review["claim"]]),
                                    "owner": caps.locator(revision, review["owner"]), "disposition": review["disposition"]}}
            continuation = {"id": "II-DOC-" + extract.digest(row["path"].encode())[:16],
                            "domain": extract.domain_for(row["path"]), "status": "claim-reviewed",
                            "scope": "II-DOC-INTAKE", "nextAction": "Follow the canonical issue for additional evidence."}
        elif not row["mappedRecords"]:
            stable = extract.digest(row["path"].encode())[:16]
            continuation = {"id": "II-DOC-" + stable, "domain": extract.domain_for(row["path"]),
                            "status": "pending-claim-review", "scope": "II-DOC-INTAKE",
                            "nextAction": "Review the matched source headings and establish a canonical issue mapping or disposition."}
        else:
            continuation = {"id": None, "domain": extract.domain_for(row["path"]),
                            "status": "mapped-in-historical-intake"}
        data.append(row | continuation | {"revision": original["runtimeRevision"]})
    if seen != reviews.keys():
        raise ValueError("Unmatched reviewed issue intake record")
    return {"schemaVersion": 1, "sourceSha256": extract.digest(path.read_bytes()),
            "markdownDenominator": original["markdownDenominator"], "records": data}


def process(args, revision, versions):
    start = time.perf_counter()
    package = package_members(revision, versions)
    if args.action == "plan" or args.dry_run:
        rows = extract.plan(revision, package, args.domain)
        candidates = [row for row in rows if row["parser"]]
        return {"status": "ok", "effect": "read-only plan", "tracked": len(rows), "eligible": len(candidates),
                "candidateBytes": sum(row["size"] for row in candidates), "domain": args.domain}, 0
    cache_path = args.cache.resolve() if args.cache else None
    if cache_path and (cache_path == ROOT or ROOT in cache_path.parents):
        raise ValueError("Use an external cache path")
    if cache_path and cache_path.exists() and cache_path.stat().st_size > 100 * 1024 * 1024:
        raise ValueError("Extraction cache exceeds its size budget")
    cache = caps.read(cache_path) if cache_path and cache_path.exists() and not args.full else {}
    inventory, stats = extract.build(revision, package, args.domain, cache)
    coverage = {"tracked": len(inventory["files"]), "structuralFacts": len(inventory["facts"]), "domains": inventory["coverage"]}
    if args.domain or revision != versions["current"]["revision"]:
        if args.action == "check":
            return {"status": "unsupported", "reason": "No promoted output for a partial or unregistered snapshot",
                    "coverage": coverage}, 1
        if cache_path:
            atomic(cache_path, source.encode(cache))
        return {"status": "ok", "effect": "bounded preview", "coverage": coverage, "cache": stats,
                "semanticSha256": extract.digest(source.encode(inventory)),
                "seconds": round(time.perf_counter() - start, 4)}, 0
    authority = caps.read(HERE / "pins.json")["authorityRevision"]
    model = caps.build(revision, authority)
    document, routes = caps.views(model)
    outputs = {OUTPUTS["inventory"]: extract.pack(inventory), OUTPUTS["index"]: source.encode(model),
               OUTPUTS["reference"]: document, OUTPUTS["routes"]: routes,
               OUTPUTS["intake"]: extract.pack(issue_intake())}
    seam_stats = None
    seam_cache = None
    if model["knowledgeVersion"] in {"graft-4.knowledge.4", "graft-4.knowledge.5", "graft-4.knowledge.6",
                                      "graft-4.knowledge.7"}:
        from campaign3 import discovery, seams

        seam_cache = cache_path.with_suffix(cache_path.suffix + ".seams") if cache_path else None
        prior = seams.load_cache(seam_cache, args.full)
        seam_model, seam_stats = seams.build(revision, prior)
        model.pop("payloadSha256")
        model["schemaVersion"] = 2
        model["discovery"] = discovery.build(model, seam_model)
        if CURRENT_STORE.name in {"campaign-iv", "campaign-v", "campaign-vi", "campaign-vii", "campaign-viii"}:
            from campaign4 import protocol, views

            model["discovery"]["campaignIV"] = {
                "authority": protocol.AUTHORITY, "guide": views.GUIDE, "charter": views.CHARTER,
                "datasets": list(views.DATASETS), "evidenceWorkflow": "campaign4 orient",
                "controlledHistory": protocol.RUNTIME,
            }
        if CURRENT_STORE.name in {"campaign-v", "campaign-vi", "campaign-vii", "campaign-viii"}:
            from campaign5 import review

            model["discovery"]["campaignV"] = {
                "authority": review.AUTHORITY, "guide": "laboratory/agent-native/CAMPAIGN-V.md",
                "directReview": "campaign5 lookup", "queue": "campaign5 queue",
                "researchAccess": "campaign5 catalog", "handoff": review.HANDOFF,
            }
        if CURRENT_STORE.name == "campaign-viii":
            model["discovery"]["campaignVIII"] = {
                "guide": "laboratory/agent-native/CAMPAIGN-VIII.md",
                "lookup": "current navigate --kind logic",
                "replayer": "laboratory/agent-native/campaign8/replay.py",
                "conservation": "laboratory/agent-native/campaign8/conservation.py",
            }
            outputs[OUTPUTS["reference"]] += (
                "\n## Campaign VIII differential behavior\n\n"
                "The [versioned behavior reference](CAMPAIGN-VIII.md) inventories the exact Base v4 and 1.0.20 "
                "logic, formats and source-to-evidence links. Use `current navigate --kind logic` to find "
                "forward and reverse relationships. The [replayer](campaign8/replay.py) verifies the two "
                "pinned profiles against one independently defined Local byte and storage oracle.\n").encode("utf-8")
        if MINI_CATALOG.is_file():
            mini = caps.read(MINI_CATALOG)
            model["discovery"]["campaignX"] = {
                "guide": mini["orientation"]["readme"],
                "catalog": MINI_CATALOG.relative_to(ROOT).as_posix(),
                "records": [row["id"] for row in mini["records"] if row["kind"] == "instrument"],
                "lookup": "python3 -B laboratory/agent-native/campaign10/records.py orient",
            }
            anchor = b"[Current Version](CURRENT-VERSION.md) links current evidence and research continuation.\n"
            first, found, remainder = outputs[OUTPUTS["reference"]].partition(anchor)
            if not found:
                raise ValueError("Missing Script_belongs_here orientation anchor")
            mini_link = ("\n[Campaign X · ReDown-Mini](campaign10/README.md) adds the pinned Local replay, "
                         "independent byte checks and installed Chromium gate. [Instrument records](campaign10/catalog.json)\n")
            if XI_CATALOG.is_file():
                model["discovery"]["campaignXI"] = {
                    "catalog": XI_CATALOG.relative_to(ROOT).as_posix(),
                    "lookup": "python3 -B laboratory/agent-native/campaign11/venture.py orient",
                    "records": [row["id"] for row in caps.read(XI_CATALOG)["instruments"]],
                }
                mini_link += ("\n[Campaign XI instruments](campaign11/INSTRUMENTS.md) extend the profile and byte oracles "
                              "with Manifest/API, Local evidence, clean checkout and a calibrated "
                              "[physical pilot](campaign11/PILOT.md). [Instrument records](campaign11/catalog.json)\n")
            if XII_REFERENCE.is_file():
                model["discovery"]["campaignXII"] = {
                    "guide": XII_REFERENCE.relative_to(ROOT).as_posix(),
                    "rules": "laboratory/agent-native/campaign12/rules.jsonl",
                    "instruments": "laboratory/agent-native/campaign12/README.md#reproduction-and-gates",
                    "qualification": "laboratory/agent-native/evidence/campaign-xii/qualification.json",
                }
                mini_link += ("\n[Campaign XII instruments](campaign12/README.md#reproduction-and-gates) cover "
                              "browser history prefixes, provider isolation, portable Manifests and bounded saves. "
                              "[Windows pilot](campaign12/PILOT.md)\n")
            if XII1_QUALIFICATION.is_file():
                model["discovery"]["campaignXII1"] = {
                    "guide": "laboratory/agent-native/campaign12/README.md#repeat-and-retrieve",
                    "layout": "laboratory/agent-native/campaign12/xii1-layout.mjs",
                    "conservation": "laboratory/agent-native/campaign12/polish.py",
                    "qualification": XII1_QUALIFICATION.relative_to(ROOT).as_posix(),
                }
                mini_link += ("\n[Campaign XII.1 instruments](campaign12/README.md#repeat-and-retrieve) cover measured layout, "
                              "Screenshot limits and browser observation, OAuth profile replacement and conservation. "
                              "[Qualification](evidence/campaign-xii-1/qualification.json)\n")
            outputs[OUTPUTS["reference"]] = first + found + mini_link.encode() + remainder
        model["payloadSha256"] = extract.digest(source.encode(model))
        outputs[OUTPUTS["index"]] = source.encode(model)
        outputs[OUTPUTS["reference"]] += discovery.view(model["discovery"])
        outputs[discovery.SEAMS] = extract.pack(seam_model)
    checkpoint = manifest(outputs, revision, model, inventory)
    outputs[OUTPUTS["checkpoint"]] = source.encode(checkpoint)
    changed = [path for path, data in outputs.items() if not path.exists() or path.read_bytes() != data]
    if args.action == "check" and changed:
        raise ValueError("Generated outputs differ: " + ", ".join(path.name for path in changed))
    if args.action == "refresh":
        for path in changed:
            atomic(path, outputs[path])
        if cache_path:
            atomic(cache_path, source.encode(cache))
        if seam_cache:
            atomic(seam_cache, source.encode({"parserSha256": seam_model["parserSha256"], "entries": prior}))
    legacy = None
    if args.legacy:
        invocation = ["python3", "-B", str(source.HERE / "query.py"), "current", "rebuild"]
        if args.action == "check":
            invocation.append("--check")
        called = subprocess.run(invocation, cwd=ROOT, capture_output=True, timeout=90, check=False)
        legacy = json.loads(called.stdout)
        if called.returncode:
            raise ValueError("Original index failed: " + "; ".join(legacy.get("errors", [])))
    return {"status": "ok", "legacy": legacy, "changed": [path.relative_to(ROOT).as_posix() for path in changed],
            "coverage": coverage, "cache": stats, "seamCache": seam_stats, "capabilities": len(model["records"]), "gaps": len(model["gaps"]),
            "semanticSha256": extract.digest(source.encode(inventory)),
            "seconds": round(time.perf_counter() - start, 4)}, 0


def exact_fields(row):
    return [str(row.get(key) or "") for key in ("id", "instrument", "domain", "path", "code", "name")] + [
        *row.get("links", []), row.get("entry", {}).get("symbol", ""), row.get("entry", {}).get("path", "")]


def select(rows, args):
    term = getattr(args, "term", None)
    if args.domain:
        rows = [row for row in rows if row.get("domain") == args.domain]
    if term:
        lowered = term.casefold()
        if args.exact:
            rows = [row for row in rows if lowered in (key.casefold() for key in exact_fields(row))]
        else:
            rows = [row for row in rows if lowered in source.encode(row).decode().casefold()]
    return rows


def results(rows, args, *, select_rows=True, **metadata):
    rows = select(rows, args) if select_rows else rows
    offset, limit = args.offset, args.limit
    status = "ok" if rows else "no-match"
    if getattr(args, "exact", False) and len(rows) > 1 and args.action == "capabilities":
        status = "ambiguous"
    return ({"status": status, "records": rows[offset:offset + limit], "total": len(rows), "offset": offset,
             "truncated": offset + limit < len(rows), "absence": "No match in this indexed scope", **metadata},
            {"ok": 0, "no-match": 1, "ambiguous": 2}[status])


def semantic_compare(level, before, after, versions, model):
    cache = {}
    result = []
    for revision in (before, after):
        choice = next((row for row in versions.values() if row["revision"] == revision), {})
        if level == "structure":
            inventory, _ = extract.build(revision, package_members(revision, versions), cache=cache)
            rows = {row["id"]: {key: row[key] for key in ("id", "kind", "name", "path", "span", "blob")}
                    for row in inventory["facts"]}
        elif level == "api" and choice.get("store"):
            profile = source.read_index(source.HERE / choice["store"] / "source-index.json.gz")
            rows = {row["name"]: row for row in profile["apiRegistry"]}
        elif level == "issue" and choice.get("store"):
            known = caps.read(ROOT / "bugs-and-issues/registry.json")["records"]
            rows = {}
            for item in known:
                version = next((row for row in item.get("applicableVersions", []) if row["revision"] == revision), None)
                if revision == model["runtimeRevision"] and item["applicability"] == revision:
                    rows[item["id"]] = {"status": item["status"], "scope": "current registry applicability",
                                        "lastReviewedRevision": item["lastReviewedRevision"]}
                elif version:
                    rows[item["id"]] = {key: version[key] for key in ("status", "detail")}
        elif level in {"operation", "state", "rule"} and choice:
            if level == "state":
                rows = {row["object"] + "/" + row["kind"]: row for row in model["relations"]
                        if all(caps.same_blob(witness, revision) for witness in row["sourceLocators"])}
            else:
                rows = {row["id"]: {"owner": row["entry"], "conditions": row["stages"]} for row in model["records"]
                        if choice["id"] in row["applicability"]["sourceEquivalentVersions"]}
        else:
            return None
        result.append(rows)
    left, right = result
    return [{"id": key, "before": left.get(key), "after": right.get(key),
             "kind": "changed" if key in left and key in right else "only-indexed-before" if key in left else "only-indexed-after"}
            for key in sorted(set(left) | set(right)) if left.get(key) != right.get(key)]


def query(args, revision, versions):
    model = caps.load()
    checkpoint = verify_outputs(model)
    meta = {"extractorSha256": checkpoint["extractorSha256"], "knowledgeInputSha256": model["inputsSha256"],
            "evidenceManifestSha256": extract.digest(caps.ATTEMPTS.read_bytes()), "capabilityIndexSha256": model["payloadSha256"]}
    if args.action == "orient":
        return meta | {"status": "ok", "orientation": "laboratory/agent-native/CAMPAIGN-II.md",
                       "commands": ["capabilities --domain manifest", "recipes", "gaps", "plan", "check --full"]}, 0
    if args.action == "inventory":
        # Inventory of an exact checkout revision can include the generated output blobs.
        rows = extract.plan(revision, package_members(revision, versions))
        reply, status = results(rows, args)
        return meta | reply, status
    if args.action == "history":
        hits = [row for row in model["records"] if args.term in exact_fields(row)]
        timeline = [{"id": row["id"], "sourceEquivalentVersions": row["applicability"]["sourceEquivalentVersions"],
                     "testedRevisions": row["applicability"]["testedRevisions"], "evidence": row["validatedEvidence"]}
                    for row in hits]
        matches = [row for row in caps.read(ROOT / "bugs-and-issues/registry.json")["records"]
                   if args.term in (row["id"], *row["aliases"])]
        for row in matches:
            timeline.append({"id": row["id"], "source": row["owners"], "versions": row["versions"],
                             "recordedReproductions": row.get("applicableVersions", []), "evidence": row["evidence"]})
        reply, status = results(timeline, args, select_rows=False)
        return meta | reply, status
    if args.action in {"diff", "impact"}:
        before = revision_of(args.before, versions)
        if args.level != "path":
            rows = semantic_compare(args.level, before, revision, versions, model)
            if rows is None:
                return meta | {"status": "unsupported", "reason": "One revision lacks this indexed snapshot"}, 1
            reply, status = results(rows, args)
            reply.update(beforeRevision=before, level=args.level,
                         scope="Indexed observations only. Unindexed records cannot establish absence or removal.")
            return meta | reply, status
        rows = extract.file_diff(before, revision)
        for row in rows:
            row["domain"] = extract.domain_for(row["path"])
        reply, status = results(rows, args)
        reply.update(beforeRevision=before, scope="Git object changes and same-byte move candidates")
        if args.action == "impact":
            changed = {row["path"] for row in select(rows, args)}
            candidates = [row for row in model["records"] if row["entry"]["path"] in changed
                          or any(stage["source"]["path"] in changed for stage in row["stages"])]
            reply.update(reach="direct reviewed source anchors only",
                         candidateTests=sorted({row["test"]["path"] for row in candidates if row["test"]}),
                         unresolved=sorted({row["gap"] for row in candidates}), retainFullSuite=True)
        return meta | reply, status
    if args.action == "intake":
        data = json.loads(gzip.decompress(OUTPUTS["intake"].read_bytes()))
        reply, status = results(data["records"], args)
        return meta | reply, status
    if args.action == "facts":
        if revision != model["runtimeRevision"]:
            return meta | {"status": "unsupported", "reason": "Use refresh --revision for a historical extraction preview"}, 1
        data = json.loads(gzip.decompress(OUTPUTS["inventory"].read_bytes()))
        reply, status = results(data["facts"], args)
        return meta | reply, status
    version_ids = {row["id"] for row in versions.values() if row["revision"] == revision}
    rows = model["records"]
    if revision != model["runtimeRevision"]:
        if not version_ids:
            return meta | {"status": "unsupported", "reason": "No reviewed snapshot has this revision"}, 1
        rows = [row for row in rows if version_ids.intersection(row["applicability"]["sourceEquivalentVersions"])]
    tables = {
        "capabilities": rows, "instrument": [row for row in rows if row["instrument"]],
        "routes": rows, "recipes": model["recipes"] if revision == model["runtimeRevision"] else [],
        "claims": model["claims"] if revision == model["runtimeRevision"] else [],
        "proposals": model["proposals"] if revision == model["runtimeRevision"] else [],
        "gaps": model["gaps"] if revision == model["runtimeRevision"] else [],
        "evidence": [row for row in model["evidence"] if row["revision"] == revision or revision == model["runtimeRevision"]],
        "state": [{"id": row["object"], "path": row["actor"], "domain": "manifest", **row} for row in model["relations"]
                  if caps.same_blob(row["sourceLocators"][0], revision)],
        "decisions": [{"id": row["id"], "domain": row["domain"], "path": stage["source"]["path"], **stage}
                      for row in rows for stage in row["stages"]],
        "errors": [{"id": row["id"], "domain": row["domain"], **stage} for row in rows for stage in row["stages"] if stage["code"]],
    }
    reply, status = results(tables[args.action], args)
    return meta | reply, status


def run(args):
    result = {"schemaVersion": 1}
    try:
        versions = profiles()
        revision = revision_of(args.revision or "current", versions)
        result.update(runtimeRevision=revision, knowledgeVersion=caps.read(caps.VERSIONS)["knowledgeVersion"],
                      runtimeTree=source.git("rev-parse", revision + "^{tree}").decode().strip())
        if args.offset < 0:
            raise ValueError("Offset must be nonnegative")
        if args.action in {"plan", "refresh", "check"}:
            data, status = process(args, revision, versions)
        else:
            data, status = query(args, revision, versions)
        result.update(data)
    except (OSError, ValueError, KeyError, TypeError, subprocess.SubprocessError) as error:
        result.update(status="stale-or-invalid", errors=[str(error)])
        status = 3
    if args.format == "text":
        print(f"{result['status']} · {result.get('runtimeRevision', 'unresolved revision')}")
        for row in result.get("records", []):
            print(f"{row.get('id', row.get('path', ''))}  {row.get('purpose', row.get('effect', row.get('status', '')))}")
        if "records" not in result:
            print(json.dumps(result, indent=2, sort_keys=True))
    else:
        print(source.encode(result).decode(), end="")
    return status


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    setup(parser)
    raise SystemExit(run(parser.parse_args()))
