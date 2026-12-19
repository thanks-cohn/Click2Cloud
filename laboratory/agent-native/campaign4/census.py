"""Join whole-tree Git provenance with canonical source and bounded structural extraction."""

import argparse
from collections import Counter, defaultdict
from hashlib import sha256
from html.parser import HTMLParser
import ast
import gzip
import json
from pathlib import Path, PurePosixPath
import re
import subprocess
import sys
import tomllib

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from campaign2 import capabilities, extract
from campaign3 import delta, discovery, pins
from campaign4 import protocol
import source_index as source

STORE = source.HERE / "evidence/campaign-iv"
INCOMING = source.HERE / "evidence/campaign-iii"
MAX_FILE = 768 * 1024
MAX_INPUT = 48 * 1024**2
MAX_PARSE_BATCH = 2 * 1024**2
NEW_KINDS = {"computed-key-value", "callback-binding", "callback-port", "dom-selector", "storage-address", "test-name"}
PATH_ROOTS = ("src/", "extension/", "right2cloud-module/src/", "tests/", "right2cloud-module/tests/", "scripts/",
              ".github/", "laboratory/", "reliability-lab/", "lab/", "tinyfish/", "experimental/")
LANGUAGES = {".mjs": "javascript", ".js": "javascript", ".cjs": "javascript",
             ".py": "python", ".html": "html", ".css": "css", ".json": "json",
             ".toml": "toml", ".yml": "yaml", ".yaml": "yaml", ".ts": "typescript",
             ".ps1": "powershell", ".cmd": "cmd", ".bat": "cmd", ".sh": "shell",
             ".rs": "rust", ".cpp": "cpp", ".cs": "csharp", ".c": "c", ".h": "c",
             ".md": "markdown", ".rst": "markdown", ".jsonl": "json-lines", ".sql": "sql"}
DOMAIN_ROOTS = {
    "src/api/": "api", "src/auth/": "authorization", "src/basic/": "basic", "src/chrome/": "native",
    "src/cloudflare/": "cloudflare", "src/core/": "menu-engine", "src/explorer/": "explorer",
    "src/history/": "transfers", "src/manifest/": "manifest", "src/persistence/": "current",
    "src/queue/": "transfers", "src/recorder/": "notifications", "src/screenshot/": "screenshot",
    "right2cloud-module/src/": "native", "extension/": "ui", "scripts/": "packaging",
    ".github/": "packaging",
}
SAFE_TOKEN = re.compile(r"^[A-Za-z0-9_.:-]{1,100}$")


def domain(path):
    if "saved-media" in path or "image-gallery" in path:
        return "media"
    if "python" in path or "relay" in path:
        return "api"
    if path.endswith("manifest.json") or path in {"package.json", "package-lock.json", "wrangler.toml"}:
        return "packaging"
    if path.startswith("laboratory/agent-native/"):
        return "research"
    return next((group for prefix, group in DOMAIN_ROOTS.items() if path.startswith(prefix)), extract.domain_for(path))


def eligibility(path, record):
    mode, kind, _, size = record
    suffix = PurePosixPath(path).suffix.lower()
    language = LANGUAGES.get(suffix)
    if kind != "blob" or mode not in {"100644", "100755"}:
        return language, "git-object-only", "Nonregular Git object. No target followed."
    if ("/evidence/" in path or "/views/" in path or path.endswith((".index.json", "/observations.jsonl"))
            or path.startswith("dist/")):
        return language, "derived-or-evidence", "Canonical artifact retained by identity; excluded from source ingestion."
    if "/vendor/" in path or "/node_modules/" in path or path.endswith(".min.js"):
        return language, "vendored", "Third-party or bundled bytes; inspect import surface only."
    if not language:
        return None, "asset-or-unsupported", "Only Git metadata and linked package membership collected."
    if language == "markdown":
        return language, "document", "Documentation catalog and issue intake provide review status."
    origin = "first-party-current" if path.startswith(PATH_ROOTS) or path in {
        "package.json", "package-lock.json", "wrangler.toml"} else "historical-candidate"
    if size is None or size > MAX_FILE:
        return language, origin, "Exceeds bounded per-blob extraction. Record incremental or format-specific parser task."
    if language in {"javascript", "python", "html", "css", "json", "toml", "yaml", "typescript", "cmd"}:
        return language, origin, None
    return language, origin, "No supported parser for this language in the repository research instruments."


class Page(source.Page):
    def __init__(self):
        super().__init__()
        self.bindings = []

    def handle_starttag(self, tag, attributes):
        super().handle_starttag(tag, attributes)
        line, col = self.getpos()
        for name, value in attributes:
            if name in {"id", "for", "aria-controls", "data-action", "role", "type"} and SAFE_TOKEN.fullmatch(value or ""):
                self.bindings.append((f"dom-{name}", "#" + value if name in {"id", "for", "aria-controls"} else value,
                                      [line, col + 1, line, col + 1], tag, "syntax", []))


def structured(path, text, language, inventory):
    if language == "html":
        page = Page()
        page.feed(text)
        facts = page.bindings
        facts.extend((kind, name, span, owner, confidence, targets)
                     for kind, name, span, owner, confidence, targets, _, _ in source.text_facts(path, text, inventory))
        return facts
    if language == "css":
        return [(kind, name, span, owner, confidence, targets) for
                kind, name, span, owner, confidence, targets, _, _ in source.text_facts(path, text, inventory)]
    if language in {"json", "toml"}:
        document = json.loads(text) if language == "json" else tomllib.loads(text)
        if not isinstance(document, dict):
            return []
        names = sorted(key for key in document if SAFE_TOKEN.fullmatch(key))
        return [("config-key", key, None, "top-level", "syntax", []) for key in names]
    if language == "cmd":
        return [
            ("batch-command", match[1].casefold(), [line, match.start(1) + 1, line, match.end(1) + 1],
             "Windows CMD", "lexical-candidate", [])
            for line, text_row in enumerate(text.splitlines(), 1)
            if (match := re.match(r"^\s*@?(?:call\s+)?(git|node|npm|py|python|powershell|if|for|exit|setlocal|endlocal)\b",
                                  text_row, flags=re.IGNORECASE))
        ]
    if language == "python":
        tree = ast.parse(text)
        facts = []
        for node in ast.walk(tree):
            if isinstance(node, (ast.Import, ast.ImportFrom)):
                for item in node.names:
                    module = "." * node.level + (node.module or "") if isinstance(node, ast.ImportFrom) else ""
                    facts.append(("python-import", module + ":" + item.name if module else item.name,
                                  [node.lineno, node.col_offset + 1, node.end_lineno, node.end_col_offset + 1],
                                  None, "syntax", []))
            elif isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
                facts.append(("python-symbol", node.name,
                              [node.lineno, node.col_offset + 1, node.end_lineno, node.end_col_offset + 1],
                              type(node).__name__, "syntax", []))
        return facts
    payload = extract.parse(text.encode(), language)
    if payload.get("error"):
        raise ValueError(payload["error"])
    return [(kind, name, span, None, "lexical-candidate", []) for kind, name, *span in payload["facts"]]


def git_hash(revision):
    return source.git("rev-parse", revision + "^{tree}").decode().strip()


def active_profile():
    return next(row for row in capabilities.read(capabilities.VERSIONS)["versions"] if row["id"] == "current")


def snapshots(delivery):
    revisions = {"incomingRuntime": protocol.RUNTIME, "incoming": protocol.HANDOFF, "delivery": delivery,
                 "activeRuntime": active_profile()["revision"]}
    catalog = sorted({path for revision in revisions.values() for path in extract.inventory(revision)})
    files = {}
    for label, revision in revisions.items():
        inventory = extract.inventory(revision)
        files[label] = {"revision": revision, "tree": git_hash(revision),
                        "entries": [[index, *inventory[path]] for index, path in enumerate(catalog) if path in inventory]}
    return {"paths": catalog, "snapshots": files, "columns": ["pathIndex", "mode", "objectType", "blob", "bytes"]}


def ranks(path):
    group = domain(path)
    if path.startswith(("src/", "extension/", "right2cloud-module/src/")):
        return (0, group, path)
    if path.startswith(("tests/", "scripts/", ".github/")):
        return (1, group, path)
    return (2, group, path)


def batches(paths, sizes):
    batch, total = [], 0
    for path in paths:
        size = sizes[path]
        if batch and size + total > MAX_PARSE_BATCH:
            yield batch
            batch, total = [], 0
        batch.append(path)
        total += size
    if batch:
        yield batch


def parser_rows(paths, contents, inventory, classic):
    request = {"paths": sorted(inventory), "classic": classic, "enrich": True,
               "sources": {path: contents[path] for path in paths}}
    completed = subprocess.run(["node", str(source.EXTRACTOR)], input=source.encode(request),
                               capture_output=True, check=True, timeout=40)
    if len(completed.stdout) > 80 * 1024**2:
        raise ValueError("Parser output exceeds batch budget")
    reply = json.loads(completed.stdout)
    if set(reply) != set(paths):
        raise ValueError("Parser response does not match requested paths")
    return reply


def extract_all(delivery, suite_root):
    incoming_source = source.read_index(INCOMING / "source-index.json.gz")
    canonical = capabilities.read(source.HERE / "Script_belongs_here.index.json")
    eligible = extract.inventory(delivery)
    sizes = {path: row[3] or 0 for path, row in eligible.items()}
    prior = {row[0]: row for row in incoming_source["files"]}
    source_by_path = defaultdict(list)
    candidate_sites = {}
    for row in incoming_source["facts"]:
        path = incoming_source["files"][row[3]][0]
        source_by_path[path].append(row)
        if row[1] == "computed-member" and row[6] == "unresolved":
            candidate_sites[(path, tuple(row[4]))] = row[0]
    prior_structural = json.loads(gzip.decompress((INCOMING / "inventory.json.gz").read_bytes()))
    prior_parsed = {row["path"] for row in prior_structural["files"] if row["parser"] and not row.get("parseError")}
    legacy_parsed = (set(incoming_source["parserInputs"]) - incoming_source["parseErrors"].keys()) | set(
        incoming_source["textInputs"]) | prior_parsed
    manifest = json.loads(protocol.git_blob(delivery, "extension/manifest.json"))
    classic = [path for row in manifest["content_scripts"] for path in row.get("js", [])]
    classic.extend(path for path in eligible if path.endswith(".cjs"))
    release = active_profile()
    package_receipt = source.HERE / release["store"] / "package-members.sha256"
    package = {path: digest for digest, path in (line.split("  ", 1) for line in package_receipt.read_text().splitlines())}
    rows = {}
    selected = []
    count_bytes = 0
    for path in sorted(eligible, key=ranks):
        language, origin, reason = eligibility(path, eligible[path])
        if not reason and count_bytes + sizes[path] > MAX_INPUT:
            reason = "Total extraction input budget reached."
        if not reason:
            selected.append(path)
            count_bytes += sizes[path]
        rows[path] = {"path": path, "blob": eligible[path][2], "domain": domain(path),
                      "language": language, "origin": origin, "packageSha256": package.get(path),
                      "packagePin": release["revision"] if path in package else None, "status": "inventory-only",
                      "reason": reason, "outgoing": 0, "incoming": 0, "entryFacts": 0,
                      "acquisition": "AGENT_STATIC", "legacyStructurallyExtracted": path in legacy_parsed}
    facts, refined, links = [], [], []
    by_entity = defaultdict(list)
    statuses = Counter()
    omitted_vocabulary = Counter()
    for batch in batches(selected, sizes):
        bodies = source.blobs(source.ROOT, [eligible[path][2] for path in batch])
        contents = {}
        for path in batch:
            try:
                contents[path] = bodies[eligible[path][2]].decode("utf-8-sig")
            except UnicodeError:
                rows[path].update(status="parse-error", reason="Unsupported source encoding.")
        javascript = [path for path in contents if rows[path]["language"] == "javascript"]
        parsed = parser_rows(javascript, contents, eligible, classic) if javascript else {}
        for path, content in contents.items():
            record = rows[path]
            existing = path in source_by_path and prior[path][4] == record["blob"]
            try:
                if path in parsed:
                    if "error" in parsed[path]:
                        raise ValueError(parsed[path]["error"])
                    extracted = [(kind, name, span, owner, confidence, targets) for
                                 kind, name, span, owner, confidence, targets, _, _ in parsed[path]["facts"]
                                 if not existing or kind in NEW_KINDS]
                else:
                    extracted = structured(path, content, record["language"], eligible)
            except (SyntaxError, ValueError, RecursionError) as error:
                record.update(status="parse-error", reason=str(error).splitlines()[0][:120])
                continue
            record["status"] = "structurally-extracted"
            if record["language"] in {"yaml", "typescript", "cmd"}:
                record.update(status="lexically-extracted", reason="Token extractor; complete grammar or semantics unavailable.")
            for kind, name, span, owner, confidence, targets in extracted:
                if len(name) > 240 or any(marker in name for marker in ("\n", "\r", "-----BEGIN ")):
                    omitted_vocabulary[kind] += 1
                    continue
                fid = "iv:fact:" + delta.short_id([path, record["blob"], kind, name, span, owner])
                facts.append([fid, path, kind, name, span, owner, confidence, targets])
                record["outgoing"] += sum(target in rows for target in targets)
                record["entryFacts"] += kind in {"entrypoint", "test-name", "python-symbol", "export"}
                for target in targets:
                    if target in rows:
                        rows[target]["incoming"] += 1
                if kind in NEW_KINDS or kind.startswith("dom-"):
                    by_entity[(kind, name)].append([fid, path])
                if kind == "computed-key-value" and (path, tuple(span)) in candidate_sites:
                    refined.append([candidate_sites[(path, tuple(span))], fid, name, "exact-property-only"])
                statuses[(kind, confidence)] += 1
    for path, relations in source_by_path.items():
        if path not in rows or rows[path]["blob"] != prior[path][4]:
            continue
        for ident, kind, name, _, span, owner, confidence, targets, _ in relations:
            rows[path]["entryFacts"] += kind in {"entrypoint", "export", "api-definition"}
            if confidence == "definite":
                for target in targets:
                    if target in rows:
                        rows[path]["outgoing"] += 1
                        rows[target]["incoming"] += 1
            if kind in {"channel-send", "channel-test", "method-send", "method-test", "event-emit", "event-listen",
                        "state-read", "state-write", "state-delete", "api-definition"} and name != "(dynamic)":
                by_entity[(kind, name)].append([ident, path])
    paired = (("dom-selector", "dom-id"), ("channel-send", "channel-test"), ("method-send", "method-test"),
              ("event-emit", "event-listen"), ("state-read", "state-write"), ("storage-address", "state-read"))
    for ((kind, name), left) in sorted(by_entity.items()):
        for origin, destination in paired:
            right = by_entity.get((destination, name))
            if kind == origin and right:
                links.append({"id": "iv:join:" + delta.short_id([origin, destination, name]), "name": name,
                              "kinds": [origin, destination], "from": left, "to": right,
                              "confidence": "possible-spelling-join",
                              "open": "Confirm receiver, scope, authority and execution order."})
    evidence = []
    if suite_root:
        for instrument in protocol.INSTRUMENTS:
            directory = suite_root / instrument
            if not (directory / "evidence.json").exists():
                continue
            record = json.loads((directory / "evidence.json").read_bytes())
            cohort = protocol.COHORTS.get(instrument)
            legacy = protocol.probe.SLICES.get(instrument)
            path = f"tests/{cohort[1] if cohort else legacy[0]}.test.mjs" if (cohort or legacy) else None
            if path is not None:
                rows[path].setdefault("controlledFixtures", []).append([record["runId"], record["status"]])
            evidence.append({"id": record["runId"], "instrument": instrument, "path": path,
                             "status": record["status"], "artifact": f"probes/{instrument}/evidence.json",
                             "observations": len(record["observations"])})
    coverage = defaultdict(Counter)
    for row in rows.values():
        counts = coverage[row["domain"]]
        counts["tracked"] += 1
        counts["incomingStructurallyExtractedAtSamePath"] += row["legacyStructurallyExtracted"]
        counts[row["status"]] += 1
        counts[row["origin"]] += 1
        counts["linkedByFileRelation"] += bool(row["incoming"] or row["outgoing"])
        counts["controlledFixturePaths"] += any(status == "PASS" for _, status in row.get("controlledFixtures", []))
        if row["reason"]:
            row["next"] = "Inspect the anchored blob or use a format-specific bounded parser."
    for ident, group in ((row["id"], row["domain"]) for row in canonical["records"]):
        coverage[group]["canonicalCapabilities"] += 1
    before_unresolved = Counter(row[1] for row in incoming_source["facts"] if row[6] == "unresolved")
    summary = {"revision": delivery, "tree": git_hash(delivery), "domains": dict(coverage), "inputBytes": count_bytes,
               "paths": len(rows), "facts": len(facts), "factKinds": {f"{kind}:{tier}": n for (kind, tier), n in statuses.items()},
               "omittedFactText": dict(omitted_vocabulary), "spellingJoins": len(links), "computedPropertiesRefined": len(refined),
               "incomingUnresolved": dict(before_unresolved), "incomingUnresolvedTotal": sum(before_unresolved.values()),
               "unresolvedOperationOrReceiverClaimsClosed": 0, "capabilityIds": [row["id"] for row in canonical["records"]],
               "canonicalGaps": len(canonical["gaps"]), "apiMethods": len(incoming_source["apiRegistry"]),
               "seamCandidates": sum(canonical["discovery"]["seamKindCounts"].values()), "controlledInstruments": len(
                   [row for row in evidence if row["status"] == "PASS"]), "installedNative": 0, "live": 0}
    return {"schemaVersion": 1, "summary": summary, "files": list(rows.values()), "links": links, "refined": refined,
            "factColumns": ["id", "path", "kind", "name", "span", "owner", "confidence", "targets"], "facts": facts,
            "evidence": evidence, "authority": protocol.AUTHORITY,
            "canonicalSource": {"revision": protocol.RUNTIME, "file": "../campaign-iii/source-index.json.gz"}}


def ratchet(delivery):
    delta.assert_base()
    protocol.protected_delta(delivery)
    families = capabilities.read(source.HERE / "change-families.json")["families"]
    current = active_profile()["revision"]
    pairs = {"baseToActiveRuntime": (pins.BASE, current), "incomingToActiveRuntime": (protocol.RUNTIME, current),
             "baseToRuntime": (pins.BASE, protocol.RUNTIME), "baseToIncoming": (pins.BASE, protocol.HANDOFF),
             "baseToDelivery": (pins.BASE, delivery), "incomingToDelivery": (protocol.HANDOFF, delivery),
             "runtimeToDelivery": (protocol.RUNTIME, delivery)}
    changes, summary = {}, {}
    for key, (before, after) in pairs.items():
        changes[key] = delta.inventory(before, after, families)
        summary[key] = delta.summary(before, after, changes[key])
    mechanisms = discovery.attach_delta(changes["baseToRuntime"], protocol.RUNTIME)
    for reviewed in json.loads(Path(__file__).with_name("review.json").read_bytes())["mechanisms"]:
        path = reviewed["path"]
        lo = capabilities.locator(pins.BASE, [path, reviewed["oldSymbol"]])
        hi = capabilities.locator(protocol.RUNTIME, [path, reviewed["newSymbol"]])
        item = next(row for row in changes["baseToRuntime"] if row["newPath"] == path)
        hunk_ids = [hunk["id"] for hunk in item["hunks"] if hunk["new"][0] <= hi["span"][0] < sum(hunk["new"])]
        if not hunk_ids:
            raise ValueError("Mechanism anchor has no corroborating patch hunk: " + path)
        ancestry = source.git("log", "--format=%H", "--reverse", pins.BASE + ".." + protocol.RUNTIME, "--", path).decode().splitlines()
        mechanisms.append({key: value for key, value in reviewed.items() if key not in {"oldSymbol", "newSymbol"}} |
                          {"oldSource": lo, "newSource": hi, "hunks": hunk_ids, "delta": item["id"],
                           "changesToOwnerPath": ancestry, "status": "source-traced",
                           "evidenceScope": "Current fixtures and Base v4 source anchors; no paired installed behavior."})
    return {"schemaVersion": 1, "delivery": delivery, "summary": summary, "changes": changes,
            "mechanisms": mechanisms, "dispositions": delta.dispositions(changes["baseToIncoming"], changes["baseToDelivery"])}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("trees", "extract", "ratchet"))
    parser.add_argument("--revision", required=True)
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--sweep", type=Path)
    args = parser.parse_args()
    protocol.protected_delta(args.revision)
    path = args.output
    if source.ROOT in path.resolve().parents:
        raise ValueError("Generate in scratch storage before reviewing a tracked checkpoint")
    if args.action == "extract":
        data = extract_all(args.revision, args.sweep)
    else:
        data = {"trees": snapshots, "ratchet": ratchet}[args.action](args.revision)
    with path.open("xb") as stream:
        stream.write(extract.pack(data) if path.suffix == ".gz" else source.encode(data))
    print(source.encode({"status": "ok", "path": str(path),
                         "sha256": sha256(path.read_bytes()).hexdigest(), "summary": data.get("summary")}).decode(), end="")


if __name__ == "__main__":
    main()
