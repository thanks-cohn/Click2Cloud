"""Read-only Campaign IV queries over canonical capabilities and their generated views."""

from collections import Counter
import gzip
import json
from pathlib import Path

from campaign2 import capabilities
from campaign3 import discovery
from campaign4 import census, protocol
import source_index as source

STORE = census.STORE
GUIDE = "laboratory/agent-native/CAMPAIGN-IV.md"
CHARTER = "self-sustaining-and-understanding-aspect/README.md"
ROUTES = Path(__file__).with_name("routes.json")
DATASETS = ("coverage", "extraction", "trees", "ratchet", "acquisition", "sweep", "joins", "qualification")


def load_json(name):
    path = STORE / name
    with (gzip.open(path, "rt", encoding="utf-8") if path.suffix == ".gz" else path.open(encoding="utf-8")) as handle:
        return json.load(handle)


def matrix(canonical, suite):
    routes = json.loads(ROUTES.read_bytes())
    gaps = {row["id"]: row for row in canonical["gaps"]}
    if routes.keys() != gaps.keys():
        raise ValueError("Canonical gap coverage differs from acquisition routes")
    registered = {row["instrument"]: row for row in suite["results"]}
    result = []
    for gap, alternatives in routes.items():
        caps = [row for row in canonical["records"] if row["gap"] == gap]
        for mode, evidence, instrument in alternatives:
            found = registered.get(instrument, {})
            invocation = ["campaign4", "plan", instrument] if instrument in protocol.INSTRUMENTS else None
            if instrument == "package-preflight":
                invocation = ["owner_collect.py", "collect"]
            elif instrument == "archived-python-client":
                invocation = ["python_fixture.py", "--output", "<empty-external-dir>"]
            result.append({"gap": gap, "mode": mode, "domain": gaps[gap]["domain"], "evidenceWanted": evidence,
                           "evidenceId": found.get("runId"), "availableTier": "controlled" if found.get("status") == "PASS" else
                            "source-or-prior-witness", "instrument": instrument,
                           "next": invocation or gaps[gap]["nextAction"], "exitCondition": evidence,
                           "capabilities": [row["id"] for row in caps],
                           "anchors": [row["entry"] for row in caps],
                           "privacy": "Source or synthetic inputs only; owner/live evidence requires the stated route.",
                           "ingestion": ["campaign4", "verify", instrument] if instrument in protocol.INSTRUMENTS else None})
    postponed = {"B02": "II-B02", "B01": "II-B01", "B03": "II-B03-B04", "B04": "II-B03-B04", "B05": "II-B05"}
    for row in result:
        row["postponed"] = [key for key, value in postponed.items() if value == row["gap"]]
    return {"schemaVersion": 1, "runtime": canonical["runtimeRevision"], "routes": result,
            "coverage": {"canonicalGaps": len(gaps), "postponed": list(postponed), "routeModes": dict(Counter(row["mode"] for row in result))}}


def setup(parser):
    commands = parser.add_subparsers(dest="action", required=True)
    commands.add_parser("orient")
    commands.add_parser("coverage")
    for name in ("lookup", "matrix", "delta"):
        item = commands.add_parser(name)
        item.add_argument("term", nargs=None if name == "lookup" else "?")
        item.add_argument("--kind", choices=("file", "source", "relation", "test", "api", "issue", "gap", "mechanism"))
        item.add_argument("--limit", type=int, choices=range(1, 101), default=14, metavar="1..100")
        item.add_argument("--offset", type=int, default=0)
    for name in ("plan", "collect", "verify", "candidate", "sweep", "chain"):
        item = commands.add_parser(name)
        item.add_argument("instrument", choices=(*protocol.INSTRUMENTS, "all", "new", "manifest"))
        item.add_argument("--revision", default=protocol.RUNTIME)
        item.add_argument("--output", type=Path)


def score(term, fields):
    term = term.casefold()
    names = [str(field).casefold() for field in fields if field is not None]
    if term in names:
        return 3
    return 2 if any(term in name for name in names) else 0


def lookup(term, kind):
    rows = []

    def add(candidate, item, *fields):
        if kind and candidate != kind:
            return
        weight = score(term, fields)
        if weight:
            rows.append((-weight, candidate, item))

    if kind in (None, "source"):
        canonical = capabilities.read(source.HERE / "Script_belongs_here.index.json")
        for row in canonical["records"]:
            add("source", row, row["id"], row["purpose"], row["entry"]["path"], row["entry"]["symbol"], *row["links"])
    if kind in (None, "gap"):
        for row in load_json("acquisition.json")["routes"]:
            add("gap", row, row["gap"], row["mode"], row["domain"], row["evidenceWanted"], *row["capabilities"], *row["postponed"])
    if kind in (None, "issue"):
        registry = capabilities.read(source.ROOT / "bugs-and-issues/registry.json")
        for row in registry["records"]:
            add("issue", row, row["id"], row["title"])
    if kind in (None, "file", "source", "test", "relation"):
        structured = load_json("extraction.json.gz")
        for row in structured["files"]:
            add("file", row, row["path"], row["domain"])
    if kind in (None, "source", "test", "relation"):
        for fact in structured["facts"]:
            ident, path, role, name, span, owner, confidence, targets = fact
            if score(term, [name, ident, owner, path]):
                add("test" if role == "test-name" else "source",
                    dict(zip(structured["factColumns"], fact)), name, ident, owner, path)
        for row in structured["links"]:
            add("relation", row, row["name"], row["id"])
    if kind in (None, "mechanism"):
        for row in load_json("joins.json")["operations"]:
            add("mechanism", row, row["id"], row["capability"], *row["stages"], row["owner"]["path"])
        for row in load_json("ratchet.json.gz")["mechanisms"]:
            add("mechanism", row, row["id"], row["path"], row["oldBehavior"], row["newBehavior"], *row["links"])
    if kind in (None, "api", "source"):
        version = next(row for row in capabilities.read(capabilities.VERSIONS)["versions"] if row["id"] == "current")
        legacy = source.read_index(source.HERE / version["store"] / "source-index.json.gz")
        for method in legacy["apiRegistry"]:
            add("api", method, method["name"])
        for row in legacy["facts"] if kind != "api" else ():
            ident, role, name, index, span, owner, confidence, targets, reason = row
            path, _, _, _, blob, _ = legacy["files"][index]
            if score(term, (ident, name, owner, path)):
                add("source", {"id": ident, "kind": role, "name": name, "path": path, "blob": blob, "span": span,
                               "owner": owner, "confidence": confidence, "targets": targets, "reason": reason},
                    ident, name, owner, path)
    rows.sort(key=lambda hit: (hit[0], hit[1], hit[2].get("id", hit[2].get("path", hit[2].get("name", "")))))
    return [row | {"queryKind": candidate} for _, candidate, row in rows]


def run(args):
    try:
        if args.action in {"plan", "collect", "verify", "candidate", "sweep", "chain"}:
            if args.action == "plan":
                return emit(protocol.plan(args.instrument, args.revision), True)
            if args.output is None:
                raise ValueError("Supply an external evidence directory via --output")
            if args.action == "chain" and args.instrument == "manifest":
                result = protocol.follow_manifest(args.revision, args.output)
            elif args.action == "sweep" and args.instrument in {"all", "new"}:
                instruments = protocol.INSTRUMENTS if args.instrument == "all" else tuple(protocol.COHORTS)
                result = protocol.sweep(args.revision, args.output, instruments)
                return emit(result, all(row["status"] == "PASS" for row in result["results"]))
            elif args.action == "candidate" and args.instrument in protocol.INSTRUMENTS:
                checked = protocol.verify(args.instrument, args.revision, args.output)
                return emit({"status": "review-required", "id": checked["runId"], "runtime": checked["runtime"],
                             "observations": checked["observations"], "oracle": checked["oracle"],
                             "fixture": checked["provenance"]["fixtureSha256"], "artifacts": checked["artifacts"],
                             "next": ["campaign4", "matrix", args.instrument],
                             "promotion": "Candidate data only. Canonical status changes need reviewed linkage."}, True)
            elif args.action in {"collect", "verify"} and args.instrument in protocol.INSTRUMENTS:
                result = {"collect": protocol.collect, "verify": protocol.verify}[args.action](
                    args.instrument, args.revision, args.output)
            else:
                raise ValueError("Unsupported operation and instrument combination")
            return emit(result, result["status"] == "PASS")
        if args.action == "orient":
            canonical = capabilities.read(source.HERE / "Script_belongs_here.index.json")
            return emit({"status": "ok", "guide": GUIDE, "charter": CHARTER, "authority": protocol.AUTHORITY,
                         "runtime": canonical["runtimeRevision"], "incomingRuntime": protocol.RUNTIME,
                         "canonicalIndex": "laboratory/agent-native/Script_belongs_here.index.json",
                         "datasets": DATASETS}, True)
        if args.action == "coverage":
            return emit(load_json("coverage.json"), True)
        if args.offset < 0:
            raise ValueError("Offset must be nonnegative")
        if args.action == "matrix":
            rows = load_json("acquisition.json")["routes"]
            if args.term:
                rows = [row for row in rows if score(args.term, [row["gap"], row["mode"], row["domain"], row["instrument"],
                        row["evidenceWanted"], *row["capabilities"], *row["postponed"]])]
        elif args.action == "delta":
            model = load_json("ratchet.json.gz")
            rows = model["mechanisms"] if args.kind == "mechanism" else model["changes"]["baseToDelivery"]
            if args.term:
                rows = [row for row in rows if score(args.term, [row["id"], row.get("path"), row.get("newPath"),
                        row.get("oldPath"), *row.get("links", []), *row.get("families", [])])]
        else:
            rows = lookup(args.term, args.kind)
        return emit(discovery.paged(rows, args), bool(rows))
    except (OSError, ValueError, KeyError, TypeError) as error:
        return emit({"status": "ERROR", "error": str(error)}, False, code=3)


def emit(data, ok, code=1):
    print(source.encode(data).decode(), end="")
    return 0 if ok else code
