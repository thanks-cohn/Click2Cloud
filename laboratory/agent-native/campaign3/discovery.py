"""Campaign III additions to the canonical capability index and query surface."""

from collections import Counter
from functools import lru_cache
import gzip
import json
from pathlib import Path
import re
import subprocess
import time

from campaign2 import capabilities as caps, extract, refresh
from campaign3 import delta, pins, probe, seams, witness
import source_index as source

HERE = Path(__file__).resolve().parent
STORE = source.HERE / "evidence/campaign-iii"
REVIEW = HERE / "review.json"
SCHEMA = HERE / "capability-schema-v2.json"
SEAMS = refresh.CURRENT_STORE / "seams.json.gz"
GUIDE = "laboratory/agent-native/CAMPAIGN-III.md"
SEVERITY = {"low": 1, "medium": 2, "high": 3, "critical": 4}
RANKING = "Direct dependency 4, exact subject 3, exact scoped alias 2, token match 1. Within the same match prefer a validated controlled instrument and wider downstream coverage, then use the reviewed gap severity."


def inputs():
    files = [REVIEW, SCHEMA, *sorted(HERE.glob("*.py")), *sorted(HERE.glob("*.mjs")),
             seams.PARSER, seams.PARSER.with_name("package-lock.json"), source.HERE / "change-families.json"]
    files.extend(STORE / "probes" / id / name for id in probe.INSTRUMENTS for name in ("receipt.json", "raw.txt"))
    return files


def build(model, seam_model):
    rev = model["runtimeRevision"]
    raw = caps.read(REVIEW)
    registry = caps.read(source.ROOT / "bugs-and-issues/registry.json")
    known = {row["id"] for row in model["records"]}
    issue_ids = {row["id"] for row in registry["records"]}
    if raw["schemaVersion"] != 1 or {"cap:" + key for key in raw["audit"]} - known:
        raise ValueError("Invalid discovery review schema or capability link")
    artifacts = {key: witness.verify(STORE / "probes" / key, key) for key in probe.INSTRUMENTS}
    model["evidence"].extend(artifacts.values())
    audits = {}
    for row in model["records"]:
        audit = raw["audit"].get(row["id"][4:])
        if not audit:
            continue
        instrument, next_action = audit
        evidence = artifacts.get(instrument)
        current = bool(evidence and evidence["revision"] == rev)
        audits[row["id"]] = {"instrument": instrument, "evidence": evidence["id"] if evidence else None,
                            "lifecycle": "independently-controlled" if current else "reviewed",
                            "next": next_action, "gap": row["gap"]}
    chains = []
    for chain in raw["chains"]:
        if set(chain["capabilities"]) - known or any(link[6:] not in issue_ids for link in chain["links"] if link.startswith("issue:")):
            raise ValueError("Discovery chain has an orphaned capability or issue")
        stages = []
        for instrument, finding, specs in chain["stages"]:
            record = artifacts[instrument]
            anchors = [caps.locator(rev, spec) for spec in specs]
            current = record["revision"] == rev
            stages.append({"instrument": instrument, "claim": finding, "evidence": record["id"], "anchors": anchors,
                           "requires": [stages[-1]["evidence"]] if stages else [], "lifecycle": "independently-controlled" if current else "stale"})
        if len(stages) != 2 or stages[0]["instrument"] == stages[1]["instrument"]:
            raise ValueError("Unbounded or cyclic discovery recipe")
        chains.append({key: value for key, value in chain.items() if key != "stages"} | {"stages": stages})
    for item in raw["proposals"].values():
        if set(item["evidence"]) - {row["id"] for row in artifacts.values()}:
            raise ValueError("Proposal evidence is orphaned")
    legacy_maturity = {row["id"] for row in model["records"] if row["status"] == "existing-verified"}
    direct_maturity = {key for key, audit in audits.items() if audit["lifecycle"] == "independently-controlled"}
    return {"schemaVersion": 2, "authorityRevision": pins.REQUEST, "audits": audits, "chains": chains, "proposals": raw["proposals"], "ranking": RANKING,
            "seamIndexSha256": extract.digest(extract.pack(seam_model)), "seamKindCounts": seam_model["kindCounts"],
            "astInputs": seam_model["pathCount"], "astParseErrors": seam_model["parseErrors"],
            "coverage": {"inheritedControlledRecords": len(legacy_maturity), "currentControlledAudits": len(direct_maturity),
                         "eitherTier": len(legacy_maturity | direct_maturity), "installedOrLiveQualified": 0,
                         "connectedRecipes": len(chains), "unverifiedBaselineAudited": len(audits)}}


def view(discovery):
    lines = ["", "## Campaign III discovery", "",
             "Use the planner and evidence chains from the [Campaign III guide](CAMPAIGN-III.md).",
             "", "| Capability | Offline lifecycle | Next step |", "| --- | --- | --- |"]
    for key, audit in sorted(discovery["audits"].items()):
        lines.append(f"| `{key}` | {audit['lifecycle']} | {audit['next']} |")
    if "campaignIV" in discovery:
        lines.extend(["", "## Campaign IV evidence production", "",
                      "The [Campaign IV guide](CAMPAIGN-IV.md) links the coverage, acquisition and qualification views."])
    if "campaignV" in discovery:
        lines.extend(["", "## Campaign V direct review", "",
                      "The [Campaign V guide](CAMPAIGN-V.md) links exact source reviews, unresolved relationships and reusable probes. Use `campaign5 catalog` for reviewed research entry points."])
    lines.extend(["", "| Discovery chain | Stages | Continuation |", "| --- | --- | --- |"])
    for row in discovery["chains"]:
        stages = " → ".join(f"`{stage['evidence']}`" for stage in row["stages"])
        lines.append(f"| `{row['id']}` | {stages} | {row['next']} |")
    return ("\n".join(lines) + "\n").encode()


def attach_delta(rows, revision):
    row = next((item for item in rows if item["newPath"] == "src/manifest/service.mjs"), None)
    path = "src/manifest/service.mjs"
    if not row or row["newBlob"] != extract.inventory(pins.RUNTIME)[path][2]:
        return []
    old = caps.locator(pins.BASE, ["src/manifest/service.mjs", "if(method==='previewMenuManifest'){"])
    new = caps.locator(revision, ["src/manifest/service.mjs", "async function releaseDraft(saved,actor)"])
    preimage = caps.locator(revision, [path, "saved.undo={draftId:"])
    def covering(anchor):
        line = anchor["span"][0]
        return [hunk["id"] for hunk in row["hunks"] if hunk["new"][0] <= line < sum(hunk["new"])]

    return [
        {"id": "mechanism:manifest-draft-release", "path": row["newPath"], "delta": row["id"], "oldSource": old,
         "newSource": new, "revisions": ["c8483ec8b671fd17e9204c8cc05cd401816ed118", "3aa7cc0361358d248e681803dc243ebffb3c7b8b"],
         "oldBehavior": "Preview rejects an active draft. Discard clears the matching draft.",
         "newBehavior": "Named replacement or discard requires account authority and a settled plan/preimage. Ambiguous creation or missing retry readback fences release.",
         "fence": "MANIFEST_DRAFT_RECONCILIATION_REQUIRED", "dependency": "current.findRetry",
         "hunks": covering(new),
         "links": ["MANIFEST-DRAFT", "cap:manifest-plan", "iii:manifest-plan", "issue:C2C-MANIFEST-PLAN", "II-B03-B04"],
         "status": "controlled-slice", "next": "Expand from the release fence to caller authorization and separate product/local preference state."},
        {"id": "mechanism:manifest-preimage-retry", "path": row["newPath"], "delta": row["id"],
         "oldSource": caps.locator(pins.BASE, ["src/manifest/service.mjs", "saved.undo={..."]),
         "newSource": preimage, "hunks": covering(preimage),
         "oldBehavior": "Apply staged a private preimage before committing CURRENT.",
         "newBehavior": "Preimage records draft ID. CURRENT owner is byte-identical to Base v4 and still publishes the retry row with the corresponding product transaction.",
         "revisions": ["c8483ec8b671fd17e9204c8cc05cd401816ed118", "3aa7cc0361358d248e681803dc243ebffb3c7b8b"],
         "links": ["MANIFEST-DRAFT", "chain:manifest-current", "cap:manifest-undo", "issue:C2C-MANIFEST-UNDO", "II-B02"],
         "status": "controlled-slice", "next": "Run the previous-successful-Apply and competing-draft cohort on both pins."},
    ]


def setup(parser):
    commands = parser.add_subparsers(dest="action", required=True)
    for action in ("orient", "plan", "seams", "chain", "impact", "delta", "gaps", "matrix", "scan"):
        command = commands.add_parser(action)
        if action in ("plan", "chain", "impact"):
            command.add_argument("term")
        elif action in ("seams", "delta", "gaps", "matrix"):
            command.add_argument("term", nargs="?")
        command.add_argument("--revision", default="current")
        command.add_argument("--limit", type=int, choices=range(1, 101), default=12, metavar="1..100")
        command.add_argument("--offset", type=int, default=0)
        if action == "delta":
            command.add_argument("--before", default="base-v4")
        if action == "scan":
            command.add_argument("--cache", type=Path)
            command.add_argument("--full", action="store_true")
        if action == "impact":
            command.add_argument("--after", help="full Git SHA or catalog ID to test source invalidation")


@lru_cache(maxsize=16384)
def exact_tokens(row):
    char = r"[A-Za-z0-9_.:/-]+"
    return frozenset(re.findall(char, row.casefold()))


def match(term, fields):
    query = term.casefold()
    fields = [str(item).casefold() for item in fields if item]
    if query in fields:
        return 3
    if any(query in field for field in fields):
        return 2
    tokens = exact_tokens(term)
    if not tokens:
        return 0
    overlap = tokens.intersection(set().union(*(exact_tokens(field) for field in fields)))
    return 1 if len(overlap) >= min(2, len(tokens)) else 0


def paged(rows, args, **extra):
    return {"status": "ok" if rows else "no-match-in-index", "total": len(rows),
            "records": rows[args.offset:args.offset + args.limit],
            "truncated": len(rows) > args.offset + args.limit, **extra}


def load_seams(model):
    raw = SEAMS.read_bytes()
    if extract.digest(raw) != model["discovery"]["seamIndexSha256"]:
        raise ValueError("Seam index differs from canonical receipt")
    return json.loads(gzip.decompress(raw))


def plan(args, model, versions):
    revision = model["runtimeRevision"]
    discovery = model["discovery"]
    term = args.term
    ast = load_seams(model)
    store = source.HERE / versions["current"]["store"]
    source_model = source.read_index(store / "source-index.json.gz")
    if source_model["runtimeRevision"] != revision:
        raise ValueError("Legacy source index revision differs")
    files = source_model["files"]
    related_sources = []
    unresolved = []
    path_hits = set()
    unresolved_counts = Counter()
    for fact in source_model["facts"]:
        id, kind, name, number, span, symbol, resolution, targets, reason = fact
        path, _, _, _, blob, _ = files[number]
        if resolution == "unresolved":
            unresolved_counts[kind] += 1
        weight = match(term, [id, name, path, symbol, *(targets if resolution == "definite" else [])])
        if not weight:
            continue
        row = {"id": id, "kind": kind, "name": name, "path": path, "span": span, "blob": blob,
               "symbol": symbol, "resolution": resolution, "targets": targets, "reason": reason}
        (unresolved if resolution == "unresolved" else related_sources).append((weight, row))
        if weight >= 2:
            path_hits.add(path)
    candidates = []
    gaps = {row["id"]: row for row in model["gaps"]}
    for row in model["records"]:
        key, entry = row["id"], row["entry"]
        fields = [key, row["purpose"], row["domain"], *row["links"], row["gap"], entry["symbol"], entry["path"]]
        fields.extend(stage["code"] for stage in row["stages"])
        chains = [item for item in discovery["chains"] if key in item["capabilities"]]
        weight = max(match(term, fields), 2 if entry["path"] in path_hits else 0)
        if term == entry["path"]:
            weight = 4
        if not weight:
            continue
        audit = discovery["audits"].get(key)
        proposal = next((item for item in discovery["proposals"].values() if key in item["capabilities"]), None)
        if proposal and any(stage["code"] == term for stage in row["stages"]):
            audit = {"instrument": proposal["instrument"], "lifecycle": "independently-controlled",
                     "evidence": proposal["evidence"][0], "next": proposal["next"]}
        instrument = audit["instrument"] if audit else row["instrument"]
        lifecycle = audit["lifecycle"] if audit else row["status"]
        evidence = [audit["evidence"]] if audit and audit["evidence"] else row["validatedEvidence"]
        candidates.append((weight, {"id": key, "owner": entry, "lifecycle": lifecycle, "instrument": instrument,
                                    "gap": row["gap"], "links": row["links"], "evidence": evidence,
                                    "chain": [item["id"] for item in chains], "decisions": [stage for stage in row["stages"] if stage["code"] == term],
                                    "next": audit["next"] if audit else gaps[row["gap"]]["nextAction"],
                                    "severity": gaps[row["gap"]]["severity"],
                                    "replayRevision": revision if instrument in probe.INSTRUMENTS else pins.RUNTIME if instrument else None,
                                    "cost": probe.BUDGET if instrument in probe.INSTRUMENTS else row["cost"],
                                    "prerequisites": "Exact revision, reviewed allowlist and local offline containment" if instrument else "Review missing evidence and instrument safety before execution",
                                    "runner": ("laboratory/agent-native/campaign3/probe.py" if instrument in probe.INSTRUMENTS else
                                               "laboratory/agent-native/campaign2/runner.py" if instrument else None)}))
    def top(rows):
        return [row for _, row in sorted(rows, key=lambda item: (-item[0], item[1]["id"]))]
    ranked = sorted(candidates, key=lambda item: (-item[0], -bool(item[1]["evidence"]), -len(item[1]["chain"]), -SEVERITY[item[1]["severity"]], item[1]["id"]))
    rows = [row for _, row in ranked]
    ast_hits = [(score, row) for row in candidates_at(ast) if (score := match(term, [row["name"], row["path"], row.get("symbol"), row["id"]]))]
    reply = paged(rows, args, revision=revision, sourceHits=top(related_sources)[:args.limit], sourceTotal=len(related_sources),
                  candidateSeams=top(ast_hits)[:args.limit], candidateTotal=len(ast_hits),
                  unresolved=top(unresolved)[:args.limit], unresolvedTotal=len(unresolved), unresolvedDenominatorByKind=dict(unresolved_counts), ranking=RANKING,
                  effects="read-only planning; no probe execution or automatic promotion")
    chain_hits = [row for row in discovery["chains"] if match(term, [row["id"], *row["paths"], *row["links"],
                                                                   *(stage["claim"] for stage in row["stages"])]) or
                  set(row["capabilities"]).intersection(record["id"] for record in reply["records"])]
    reply["chains"] = chain_hits[:args.limit]
    if not rows and (related_sources or ast_hits or unresolved or chain_hits):
        reply["status"] = "source-only"
    exact_paths = {row["path"] for score, row in unresolved + related_sources if score == 3 and term.casefold() in (str(row["name"]).casefold(), str(row["symbol"]).casefold())}
    if len(exact_paths) > 1 and not any(term in {stage["code"] for stage in row["decisions"]} for _, row in ranked) and not any(weight == 4 for weight, _ in ranked):
        reply["status"] = "ambiguous"
    return reply


def run(args):
    try:
        if args.offset < 0:
            raise ValueError("Offset must be nonnegative")
        versions = refresh.profiles()
        revision = refresh.revision_of(args.revision, versions)
        if args.action == "delta":
            before = refresh.revision_of(args.before, versions)
            return emit_delta(args, before, revision)
        if args.action == "scan":
            return scan(args, revision)
        if args.action == "orient":
            print(source.encode({"status": "ok", "guide": GUIDE, "runtime": revision,
                                 "request": pins.REQUEST, "base": pins.BASE, "source": "Script_belongs_here.index.json"}).decode(), end="")
            return 0
        model = caps.load()
        if revision != model["runtimeRevision"]:
            result = {"status": "unsupported", "reason": "Use campaign2 historical queries or an explicit comparison using campaign3 delta."}
        elif args.action == "plan":
            result = plan(args, model, versions)
        elif args.action == "impact":
            result = impact(args, model, versions)
        elif args.action == "matrix":
            result = matrix(args, model)
        elif args.action == "chain":
            term = args.term
            rows = [row for row in model["discovery"]["chains"] if match(term, [row["id"], row["proposal"],
                    *row["capabilities"], *row["links"], *row["paths"], *(stage["evidence"] for stage in row["stages"])])]
            result = paged(rows, args, coverage=model["discovery"]["coverage"])
        elif args.action == "gaps":
            rows = [row for row in model["gaps"] if not args.term or match(args.term, [row["id"], row["domain"], row["nextAction"]])]
            result = paged(rows, args, followUps=[{"id": row["id"], "next": row["next"]} for row in model["discovery"]["chains"]])
        else:
            result = seam_query(args, model)
        print(source.encode(result).decode(), end="")
        return {"no-match-in-index": 1, "unsupported": 1, "ambiguous": 2}.get(result["status"], 0)
    except (OSError, ValueError, KeyError, TypeError, subprocess.SubprocessError) as error:
        print(source.encode({"status": "stale-or-invalid", "error": str(error)}).decode(), end="")
        return 3


def candidates_at(stable):
    supplemental = json.loads(gzip.decompress(refresh.OUTPUTS["inventory"].read_bytes()))
    if supplemental["revision"] != stable["revision"]:
        raise ValueError("Structural facts differ from the AST revision")
    kinds = {"FunctionDef", "AsyncFunctionDef", "ClassDef", "import", "key-token", "binding-candidate",
             "selector-candidate", "configuration-key-candidate", "declaration-candidate", "workflow-key-candidate"}
    return stable["facts"] + [row for row in supplemental["facts"] if row["kind"] in kinds]


def matrix(args, model):
    audits = model["discovery"]["audits"]
    evidence = {row["id"]: row for row in model["evidence"]}
    families = caps.read(source.HERE / "change-families.json")["families"]
    rows = []
    for cap in model["records"]:
        id = cap["id"]
        audit = audits.get(id, {})
        checked = set(cap["evidence"])
        if audit.get("evidence"):
            checked.add(audit["evidence"])
        chains = [row for row in model["discovery"]["chains"] if id in row["capabilities"]]
        checked.update(stage["evidence"] for row in chains for stage in row["stages"])
        path = cap["entry"]["path"]
        differences = [family["id"] for family in families if not family.get("negative") and
                       (path in family["paths"] or any(path.startswith(prefix) for prefix in family["prefixes"]))]
        values = sorted({*cap["links"], *(text for row in chains for text in row["links"])})
        row = {"id": id, "seam": cap["entry"], "links": values, "test": cap["test"],
               "evidence": [{key: evidence[evidence_id][key] for key in ("id", "tier", "revision", "outcome")}
                            for evidence_id in sorted(checked)],
               "baseV4Families": differences, "chain": [row["id"] for row in chains], "nextGap": cap["gap"],
               "scope": "Reviewed shared capability and recipe links; inspect fixture granularity for each claim."}
        if not args.term or match(args.term, [id, path, *values, *checked, *differences, *row["chain"], cap["gap"]]):
            rows.append(row)
    return paged(rows, args)


def scan(args, revision):
    cache_path = args.cache.resolve() if args.cache else None
    if cache_path and source.ROOT in (cache_path, *cache_path.parents):
        raise ValueError("Use an external cache file")
    cache = seams.load_cache(cache_path, args.full)
    model, stats = seams.build(revision, cache)
    if cache_path:
        data = source.encode({"parserSha256": model["parserSha256"], "entries": cache})
        if len(data) > seams.MAX_CACHE:
            raise ValueError("Cache output exceeds its size budget")
        refresh.atomic(cache_path, data)
    print(source.encode({"status": "ok", "revision": revision, "semanticSha256": extract.digest(extract.pack(model)),
                         "counts": model["kindCounts"], "parseErrors": model["parseErrors"], "cache": stats}).decode(), end="")
    return 0


def seam_query(args, model):
    stable = load_seams(model)
    rows = candidates_at(stable)
    if args.term:
        rows = [row for row in rows if match(args.term, [row["id"], row["name"], row["path"], row.get("symbol"), row["kind"]])]
    records = []
    for row in rows[args.offset:args.offset + args.limit]:
        records.append(row | {"revision": stable["revision"], "lifecycle": "candidate",
                              "nextStep": "Locate independent readback, input fixture, and cancellation or failure case.",
                              "qualification": "Source syntax only; review callback, behavior and authority before replay.",
                              "candidateCapabilities": [cap["id"] for cap in model["records"] if cap["entry"]["path"] == row["path"]]})
    return {"status": "ok" if rows else "no-match-in-index", "total": len(rows), "records": records,
            "kindCounts": stable["kindCounts"], "parseErrors": stable["parseErrors"], "scope": "JS AST, test seams and supplemental structural candidates"}


def impact(args, model, versions):
    revision = model["runtimeRevision"]
    after = refresh.revision_of(args.after, versions) if args.after else None
    inventory = extract.inventory(revision)
    paths = {args.term} if args.term in inventory else set()
    if not paths and not after:
        return plan(args, model, versions)
    if after:
        updated = extract.inventory(after)
        changed = {path for path in inventory.keys() | updated.keys() if inventory.get(path) != updated.get(path)}
        paths = paths & changed if paths else changed
    rows = []
    for chain in model["discovery"]["chains"]:
        earlier = False
        for stage in chain["stages"]:
            dependencies = sorted({anchor["path"] for anchor in stage["anchors"]} | set(chain["paths"]))
            direct = set(dependencies) & paths
            if direct or earlier:
                rows.append({"id": stage["evidence"], "chain": chain["id"], "reasons": sorted(direct),
                             "upstream": earlier, "state": "stale" if after else "would-invalidate-on-byte-change",
                             "next": chain["next"]})
            earlier = earlier or bool(direct)
    return paged(rows, args, after=after, revision=revision, changedPaths=sorted(paths)[:100],
                 semantics="Source changes invalidate reviewed chain edges; historical observations stay at their tested revision.")


def emit_delta(args, before, revision):
    delta.assert_base()
    started = time.monotonic()
    families = caps.read(source.HERE / "change-families.json")["families"]
    rows = delta.inventory(before, revision, families)
    mechanisms = attach_delta(rows, revision) if before == pins.BASE else []
    statistics = delta.summary(before, revision, rows)
    if args.term:
        rows = [row for row in rows if match(args.term, [row["id"], row["newPath"], row["oldPath"], *row["families"]])]
        mechanisms = [row for row in mechanisms if row["delta"] in {item["id"] for item in rows}]
    result = paged(rows, args, comparison=statistics, mechanisms=mechanisms,
                   seconds=round(time.monotonic() - started, 4))
    print(source.encode(result).decode(), end="")
    return 0 if rows else 1
