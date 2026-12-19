"""Join direct semantic review to pinned Git paths and Campaign IV structural candidates."""

from collections import Counter, defaultdict
from functools import lru_cache
import gzip
from hashlib import sha256
import json
from pathlib import Path, PurePosixPath
import re
import subprocess

from campaign2 import extract
from campaign3 import pins
from campaign4 import census, views
from campaign5 import relations
import source_index as source

RUNTIME = "298ebf1884a470ef66878a64fc8454c97cf7fffd"
HANDOFF = "b224124b4ea9f8323110f4b7d04344648559f412"
AUTHORITY = "bc3cda74a02ff36f31bc0a68f4032efb5ee05d44"
STORE = source.HERE / "evidence/campaign-v"
REVIEWS = Path(__file__).with_name("semantic-review.json")
LANGUAGES = census.LANGUAGES | {
    ".svg": "svg", ".xml": "xml", ".xhtml": "html", ".ini": "ini", ".cfg": "config",
    ".json5": "json5", ".ipynb": "notebook", ".reg": "registry", ".gitattributes": "git-attributes",
    ".gitignore": "git-ignore", ".txt": "text", ".tsv": "tsv", ".csv": "csv",
}
UNITS = {
    "function", "python-symbol", "event-listen", "event-remove", "timer", "entrypoint",
    "config-key", "declaration", "declaration-candidate", "workflow-key-candidate", "test-name",
    "selector", "resource", "dom-id", "dom-selector", "batch-command", "callback-binding",
}
STATUS = ("UNREVIEWED", "REVIEWED_WITH_OPEN_QUESTIONS", "SEMANTICALLY_REVIEWED",
          "BLOCKED", "STALE", "SCOPE_TRIAGE", "INVENTORIED")
CURRENT = ("src/", "extension/", "right2cloud-module/src/")
RISK = (
    "src/persistence/operational-recovery.mjs", "src/persistence/current-store.mjs",
    "extension/background.mjs", "src/chrome/registrar.mjs", "src/chrome/local-save-downloads.mjs",
    "src/screenshot/rules.mjs", "extension/screenshot-background.mjs", "src/chrome/cloudflare-save-continuity.mjs",
    "src/basic/lib/auth.js", "extension/basic-provider-cards.mjs", "extension/app.mjs",
    "src/basic/host.mjs", "src/basic/lib/api.js",
    "src/basic/lib/destinations.js", "src/basic/lib/screenshot.js", "src/manifest/service.mjs",
    "src/cloudflare/continuity.mjs", "src/cloudflare/connection.mjs",
)
MAX_BLOB = 4 * 1024**2


def revision_pin(revision):
    if not re.fullmatch(r"[a-f0-9]{40}", revision) or source.identity(source.ROOT, revision) != revision:
        raise ValueError("Supply a full immutable commit SHA")
    return revision


def blob_lines(rows):
    """Read bounded object bytes from Git, without resolving worktree files or links."""
    selected = sorted({(blob, size) for mode, kind, blob, size in rows.values()
                       if kind == "blob" and mode in {"100644", "100755"} and size <= MAX_BLOB})
    for start in range(0, len(selected), 128):
        batch = selected[start:start + 128]
        request = "".join(blob + "\n" for blob, _ in batch).encode()
        output = subprocess.run(["git", "cat-file", "--batch"], input=request, stdout=subprocess.PIPE,
                                cwd=source.ROOT, check=True, timeout=30).stdout
        pos = 0
        for blob, size in batch:
            end = output.index(b"\n", pos)
            if output[pos:end] != f"{blob} blob {size}".encode() or output[end + 1 + size:end + 2 + size] != b"\n":
                raise ValueError("Unexpected Git object identity or framing")
            data = output[end + 1:end + 1 + size]
            pos = end + 2 + size
            yield blob, (None if b"\0" in data else len(data.splitlines()), data.startswith(b"#!"))
        if pos != len(output):
            raise ValueError("Unexpected bytes after Git objects")


def role(path, mode, kind, size, line_info, package):
    parts = PurePosixPath(path)
    language = LANGUAGES.get(parts.suffix.lower()) or LANGUAGES.get(parts.name)
    if kind != "blob" or mode not in {"100644", "100755"}:
        return language, "git-metadata", "Git link or nonregular object. Inspect the integration path without following it."
    if path.startswith("src/explorer/vendor/pdfjs/") or path == "src/basic/vendor/fflate.js" or parts.name.startswith("noble-hashes-") or (
            "/vendor/" in path and parts.name == "sha256.mjs"):
        return language, "third-party", "Vendored PDF.js, fflate or noble-hashes. Review consumers, licenses and version/hash pins."
    if path.startswith(("11.26.2026/fixture-library/vendored/araduru/",
                        "11.26.2026/fixture-library/vendored/format-samples/")):
        return language, "third-party-fixture", "Upstream sample fixture. Provenance.md in the imported fixture set identifies the donor."
    if line_info[0] is None:
        if size > MAX_BLOB:
            return language, "scope-triage", "Large object. Inspect bounded ranges or archive manifest before deciding scope."
        return language, "binary-or-archive", "NUL-bearing blob. Inspect integration and archive provenance separately."
    if path.startswith(CURRENT) or path in package or path in {"package.json", "package-lock.json", "wrangler.toml"}:
        return language, "runtime-or-build", "Inspect product ownership and package integration."
    if path.startswith(("tests/", "right2cloud-module/tests/", "scripts/", ".github/")) or path in {".gitattributes", ".gitignore"}:
        return language, "test-build-workflow", "Inspect the fixture, build or workflow contract."
    if path.startswith("laboratory/agent-native/evidence/campaign-v/") and parts.name in {"handoff.json", "sweep-index.json"}:
        return language, "derived-evidence", "Campaign V generated handoff or sweep index. See CAMPAIGN-V.md."
    if language in {"markdown", "text", "tsv", "csv"} and not line_info[1] and mode != "100755":
        return language, "scope-triage", "Inspect for embedded executable or declarative material before excluding document/data."
    if language or line_info[1] or mode == "100755":
        role = "research" if path.startswith(("laboratory/", "reliability-lab/", "lab/")) else "historical-or-other"
        return language, role, "Check authorship, behavior, callers and any derived-data provenance."
    return language, "scope-triage", "Unclassified textual object. Inspect its format, authorship and consumer before excluding."


def ranges(lines, rows):
    start = 1
    for row in sorted(rows, key=lambda item: item["lines"]):
        first, last = row["lines"]
        if not start <= first <= last <= lines:
            raise ValueError("Overlapping or out-of-bounds direct review span: " + row["id"])
        if start < first:
            yield [start, first - 1]
        start = last + 1
    if start <= lines:
        yield [start, lines]


@lru_cache(maxsize=1)
def candidates():
    model = views.load_json("extraction.json.gz")
    files = {row["path"]: row["blob"] for row in model["files"]}
    by_path = defaultdict(list)
    seen = defaultdict(set)

    def add(path, blob, ident, kind, name, span, owner):
        key = (kind, name, tuple(span))
        location = (path, blob)
        if key not in seen[location]:
            by_path[location].append([ident, kind, name, span, owner])
            seen[location].add(key)

    for ident, path, kind, name, span, owner, *_ in model["facts"]:
        if kind in UNITS and span is not None and path in files:
            add(path, files[path], ident, kind, name, span, owner)
    for path in (census.STORE / "source-index.json.gz", STORE / "source-index.json.gz"):
        if not path.is_file():
            continue
        indexed = source.read_index(path)
        for ident, kind, name, file_index, span, owner, *_ in indexed["facts"]:
            file, _, _, _, blob, _ = indexed["files"][file_index]
            if blob and kind in UNITS and span is not None:
                add(file, blob, ident, kind, name, span, owner)
    return by_path


def records():
    data = json.loads(REVIEWS.read_bytes())
    by_path = defaultdict(list)
    ids = set()
    for row in data["records"]:
        if row["id"] in ids or not row["meaning"] or not row["links"] or not row["next"]:
            raise ValueError("Invalid direct review record")
        ids.add(row["id"])
        by_path[row["path"]].append(row | {"batch": row.get("batch", data["batch"]), "reviewerMethod": data["reviewerMethod"],
                                        "evidenceTier": "AGENT_STATIC"})
    for (revision, path), blob in {
        (row["revision"], row["path"]): row["blob"] for group in by_path.values() for row in group
    }.items():
        if extract.inventory(revision)[path][2] != blob:
            raise ValueError(f"Direct review blob disagrees with pinned source for {path}")
    return by_path


def inventory(revision):
    revision_pin(revision)
    tracked = extract.inventory(revision)
    independent = source.git("ls-tree", "-r", "--name-only", "-z", revision).decode().split("\0")[:-1]
    if sorted(tracked) != sorted(independent) or len(set(independent)) != len(independent):
        raise ValueError("Independent tracked-path census differs")
    texts = dict(blob_lines(tracked))
    reviewed = records()
    structural = candidates()
    package = {line.split("  ", 1)[1] for line in (census.STORE / "package-members.sha256").read_text().splitlines()}
    rows = []
    occurrences = Counter(row[2] for row in tracked.values())
    for path, (mode, kind, blob, size) in sorted(tracked.items()):
        line_info = texts.get(blob, (None, False))
        lines = line_info[0]
        language, purpose, reason = role(path, mode, kind, size, line_info, package)
        manual = reviewed.get(path, [])
        exact = [row for row in manual if row["blob"] == blob]
        missing = list(ranges(lines, exact)) if lines is not None else None
        units = [unit for unit in structural.get((path, blob), []) if lines and 1 <= unit[3][0] <= unit[3][2] <= lines]
        matched = sum(any(row["lines"][0] <= unit[3][0] <= unit[3][2] <= row["lines"][1] for row in exact)
                      for unit in units)
        if manual and not exact:
            status = "STALE"
        elif exact:
            status = "REVIEWED_WITH_OPEN_QUESTIONS" if missing or any(row["open"] for row in exact) else "SEMANTICALLY_REVIEWED"
        elif purpose == "scope-triage":
            status = "SCOPE_TRIAGE"
        elif purpose in {"git-metadata", "third-party", "third-party-fixture", "binary-or-archive", "derived-evidence"}:
            status = "INVENTORIED"
        else:
            status = "UNREVIEWED"
        rows.append({"path": path, "blob": blob, "mode": mode, "bytes": size, "language": language,
                     "role": purpose, "domain": census.domain(path), "status": status, "reason": reason,
                     "lines": lines, "reviewIds": [row["id"] for row in exact],
                     "staleIds": [row["id"] for row in manual if row["blob"] != blob],
                     "unreviewedLines": missing if status not in {"INVENTORIED"} else None,
                     "candidateUnits": len(units), "candidatesWithinReviewedSpans": matched,
                     "sameBlobOccurrences": occurrences[blob],
                     "next": ["git", "show", f"{revision}:{path}"] if missing or status in {"STALE", "SCOPE_TRIAGE"} else None})
    return {"schemaVersion": 1, "revision": revision, "tree": census.git_hash(revision), "paths": rows}


def coverage(model):
    rows = model["paths"]
    acquired = [row for row in rows if row["reviewIds"]]
    counted = [row for row in rows if row["status"] not in {"INVENTORIED", "SCOPE_TRIAGE"}]
    summary = {
        "trackedPaths": len(rows), "accountedGitPaths": len(rows),
        "authoredCandidates": len(counted), "authoredCandidateBlobs": len({row["blob"] for row in counted}),
        "scopeTriagePaths": sum(row["status"] == "SCOPE_TRIAGE" for row in rows),
        "reviewedPaths": len(acquired), "wholeFileReviewedPaths": sum(not row["unreviewedLines"] for row in acquired),
        "reviewedBlobs": len({row["blob"] for row in acquired}),
        "directReviewSpans": sum(len(row["reviewIds"]) for row in acquired),
        "directReviewLines": sum(row["lines"] - sum(end - start + 1 for start, end in row["unreviewedLines"])
                                 for row in acquired),
        "authoredCandidateLines": sum(row["lines"] or 0 for row in counted),
        "structuralCandidateUnits": sum(row["candidateUnits"] for row in counted),
        "structuralCandidatesInsideReviewedSpans": sum(row["candidatesWithinReviewedSpans"] for row in acquired),
    }
    for key in ("role", "domain", "language", "status"):
        by_status = defaultdict(Counter)
        for row in rows:
            by_status[row[key] or "unknown"][row["status"]] += 1
        summary[key] = by_status
    return {"revision": model["revision"], "tree": model["tree"], **summary}


def snapshot(revision, refresh=False):
    name = {RUNTIME: "runtime17", HANDOFF: "handoff17"}.get(revision)
    inputs = (Path(__file__), REVIEWS, census.STORE / "extraction.json.gz",
              census.STORE / "source-index.json.gz", STORE / "source-index.json.gz")
    fingerprint = sha256(source.encode([sha256(path.read_bytes()).hexdigest() if path.is_file() else None
                                        for path in inputs])).hexdigest()
    if name and not refresh and (path := STORE / (name + "-review.json.gz")).is_file():
        with gzip.open(path, "rt", encoding="utf-8") as handle:
            model = json.load(handle)
        if (revision_pin(revision), census.git_hash(revision)) != (model["revision"], model["tree"]):
            raise ValueError("Frozen semantic review inventory does not match the selected Git tree")
        if model.get("reviewInputSha256") == fingerprint:
            return model
    return inventory(revision) | {"reviewInputSha256": fingerprint}


def setup(parser):
    sub = parser.add_subparsers(dest="action", required=True)
    sub.add_parser("orient")
    catalog = sub.add_parser("catalog")
    catalog.add_argument("term", nargs="?")
    for name in ("units", "unresolved"):
        item = sub.add_parser(name)
        item.add_argument("term", nargs="?" if name == "unresolved" else None)
        item.add_argument("--revision", default=HANDOFF)
        item.add_argument("--limit", type=int, choices=range(1, 101), default=12, metavar="1..100")
        item.add_argument("--offset", type=int, default=0)
        if name == "unresolved":
            item.add_argument("--status", choices=("UNREVIEWED", "STALE", "SOURCE_RESOLVED"))
            item.add_argument("--kind")
    for name in ("coverage", "queue", "lookup", "inventory"):
        item = sub.add_parser(name)
        item.add_argument("--revision", default=HANDOFF)
        item.add_argument("--refresh", action="store_true")
        if name in {"queue", "lookup"}:
            if name == "lookup":
                item.add_argument("term")
            item.add_argument("--domain")
            item.add_argument("--role")
            item.add_argument("--status", choices=STATUS)
            item.add_argument("--limit", type=int, choices=range(1, 101), default=12, metavar="1..100")
            item.add_argument("--offset", type=int, default=0)
        if name == "inventory":
            item.add_argument("--output", type=Path, required=True)


def run(args):
    try:
        if args.action == "orient":
            return views.emit({"authority": AUTHORITY, "runtime": RUNTIME, "handoff": HANDOFF,
                               "guide": "laboratory/agent-native/CAMPAIGN-V.md",
                               "next": ["campaign5", "queue"], "researchAccess": ["campaign5", "catalog"],
                               "baselineTag": pins.BASE_TAG}, True)
        if args.action == "catalog":
            data = json.loads((STORE / "research-access.json").read_bytes())
            if args.term:
                data["routes"] = [row for row in data["routes"] if args.term.casefold() in json.dumps(row).casefold()]
            return views.emit(data, True)
        if args.action in {"units", "unresolved"}:
            if args.offset < 0:
                raise ValueError("Offset must be nonnegative")
            revision_pin(args.revision)
            if args.action == "unresolved":
                model = relations.queue(args.revision)
                rows = [row for row in model.pop("rows") if (not args.status or row["status"] == args.status)
                        and (not args.kind or row["kind"] == args.kind)
                        and (not args.term or args.term.casefold() in json.dumps(row).casefold())]
            else:
                model = snapshot(args.revision)
                row = next((item for item in model["paths"] if item["path"] == args.term), None)
                if row is None:
                    raise ValueError("Path is absent from the selected Git tree")
                direct = [item for item in records().get(args.term, []) if item["blob"] == row["blob"]]
                rows = []
                for ident, kind, name, span, owner in candidates().get((args.term, row["blob"]), []):
                    if row["lines"] and 1 <= span[0] <= span[2] <= row["lines"]:
                        claims = [item["id"] for item in direct if item["lines"][0] <= span[0] <= span[2] <= item["lines"][1]]
                        rows.append({"structuralId": ident, "kind": kind, "name": name, "span": span,
                                     "owner": owner, "coveringDirectSpans": claims,
                                     "status": "WITHIN_DIRECT_SPAN" if claims else "UNREVIEWED"})
                model = {"revision": model["revision"], "tree": model["tree"], "file": row}
            return views.emit(model | {"matched": len(rows), "offset": args.offset, "limit": args.limit,
                                       "rows": rows[args.offset:args.offset + args.limit]}, True)
        model = snapshot(args.revision, args.refresh)
        if args.action == "coverage":
            return views.emit(coverage(model), True)
        if args.action == "inventory":
            if source.ROOT in (args.output.resolve(), *args.output.resolve().parents):
                raise ValueError("Write generated inventory outside the checkout for review")
            with args.output.open("xb") as stream:
                stream.write(extract.pack(model))
            return views.emit(coverage(model), True)
        if args.offset < 0:
            raise ValueError("Offset must be nonnegative")
        by_path = records()
        rows = []
        for row in model["paths"]:
            direct = [item for item in by_path.get(row["path"], []) if item["id"] in row["reviewIds"]]
            if ((args.domain and row["domain"] != args.domain) or (args.role and row["role"] != args.role)
                    or (args.status and row["status"] != args.status)):
                continue
            if args.action == "queue":
                if not (row["next"] or any(item["open"] for item in direct)):
                    continue
                rows.append(row | {"open": [item["next"] for item in direct if item["open"]]})
            else:
                units = candidates().get((row["path"], row["blob"]), [])
                fields = [row["path"], row["blob"], row["domain"], row["role"], json.dumps(direct),
                          *(unit[2] for unit in units if isinstance(unit[2], str))]
                if args.term.casefold() not in " ".join(fields).casefold():
                    continue
                units = sorted(units, key=lambda unit: args.term.casefold() not in str(unit[2]).casefold())
                rows.append(row | {"directReview": direct,
                                   "candidateUnitSample": units[:15], "hasMoreCandidateUnits": len(units) > 15,
                                   "source": ["git", "show", f"{args.revision}:{row['path']}"]})
        def priority(row):
            risk = RISK.index(row["path"]) if row["path"] in RISK else len(RISK)
            return (not bool(row["reviewIds"]) if args.action == "lookup" else False, risk,
                    row["role"] != "runtime-or-build", row["role"] != "test-build-workflow",
                    row["domain"], row["path"])
        rows.sort(key=priority)
        return views.emit({"revision": model["revision"], "tree": model["tree"], "total": len(rows),
                           "offset": args.offset, "limit": args.limit, "rows": rows[args.offset:args.offset + args.limit]}, True)
    except (OSError, ValueError, KeyError, TypeError, subprocess.SubprocessError) as error:
        return views.emit({"status": "ERROR", "error": str(error)}, False, code=3)
