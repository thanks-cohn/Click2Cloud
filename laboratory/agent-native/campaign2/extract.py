"""Supplement the original member-aware syntax index with Git census and bounded structural facts."""

import ast
from collections import Counter, defaultdict
from functools import lru_cache
import gzip
from hashlib import sha256
import json
from pathlib import Path, PurePosixPath
import re

import source_index as source

ROOT = source.ROOT
MAX_BLOB = 1024 * 1024
MAX_BATCH = 48 * 1024 * 1024
INVENTORY_PREFIX = "laboratory/agent-native/"
ACTIVE = ("src/", "extension/", "right2cloud-module/", "tests/", "scripts/", ".github/", "docs/api/")
PYTHON = ("11.25.2026/live-python-lab/python/", "11.25.2026/live-python-lab/streaming-reference/clients/python/")
KEY = r"[A-Za-z_$][\w$.-]{0,95}"
PATTERNS = {
    "json": (("key-token", rf'^\s*"({KEY})"\s*:'),),
    "yaml": (("workflow-key-candidate", rf"^\s*(?:-\s+)?({KEY})\s*:"),),
    "toml": (("configuration-key-candidate", rf'^\s*({KEY})\s*='),),
    "typescript": (("declaration-candidate", rf"^\s*(?:export\s+)?(?:declare\s+)?(?:interface|type|class|function|const|enum)\s+({KEY})"),),
    "css": (("custom-property-candidate", r"(--[\w-]{1,80})\s*:"),
            ("selector-candidate", r"^\s*([.#][\w-]+[^{};]{0,120})\s*\{")),
    "html": (("binding-candidate", r"""\b(?:id|for|data-action|aria-controls)=["']([\w.:-]{1,100})["']"""),),
    "test": (("test-declaration-candidate", r"""\b(?:test|it|describe)\(\s*['"]([^\n'"]{1,180})['"]"""),),
    "javascript": (("declaration-candidate", rf"^\s*(?:export\s+)?(?:async\s+)?(?:function|class|const)\s+({KEY})"),),
    "markdown": (("heading", r"^#{1,4}\s+([^\n]{1,180})$"),),
}


def digest(data):
    return sha256(data).hexdigest()


@lru_cache(maxsize=1)
def fingerprint():
    return digest(Path(__file__).read_bytes() + source.encode([MAX_BLOB, MAX_BATCH]))


@lru_cache(maxsize=8)
def inventory(revision, root=None):
    data = source.git("ls-tree", "-rlz", revision, root=root or ROOT)
    result = {}
    for row in data.split(b"\0"):
        if row:
            fields, raw = row.split(b"\t", 1)
            mode, kind, blob, size = fields.decode().split()
            result[raw.decode()] = (mode, kind, blob, int(size) if size.isdecimal() else None)
    return result


def classify(path, mode, size, package):
    suffix = PurePosixPath(path).suffix.lower()
    role = "shipped" if path in package else "protected" if path.startswith(ACTIVE) else "non-shipping"
    if mode not in {"100644", "100755"}:
        return role, "git-metadata", None, "Git link or non-regular object, target never followed"
    if ("/evidence/" in path or "/views/" in path or path.startswith(("dist/", "bugs-and-issues/history/"))
            or path.startswith(INVENTORY_PREFIX + "Script_belongs_here")):
        return role, "derived-or-evidence", None, "Inventory only, separate artifact or evidence authority"
    if path.startswith(INVENTORY_PREFIX) or path.startswith("codex/postponed/"):
        return role, "research", None, "Inventory only, explicitly listed research inputs are tracked separately"
    if suffix in {".png", ".webp", ".jpg", ".gif", ".svg", ".ico", ".mp4", ".webm", ".ttf", ".woff2",
                  ".pdf", ".zip", ".gz", ".docx", ".xlsx", ".pptx", ".tgz", ".jar"}:
        return role, "media-or-archive", None, "Git blob and size only; format contents not expanded"
    if "/vendor/" in path:
        return role, "vendored", None, "Upstream implementation outside the first-party parser boundary"
    if path.startswith(source.COPIED) and suffix in source.JS:
        return role, "first-party", None, "Existing JavaScript AST index"
    if size is None or size > MAX_BLOB:
        return role, "inventory-only", None, "Per-blob extraction budget"
    if path in {"AGENTS.md", "README.md", "laboratory/CODEX_1_0_15_KNOWLEDGE_EXTRACTION.md"}:
        return role, "authority-or-orientation", "markdown", "Heading inventory; authority requires review"
    if not path.startswith((*ACTIVE, *PYTHON)) and path not in {"package.json", "package-lock.json", "wrangler.toml"}:
        return role, "historical-or-unreviewed", None, "Inventory only pending path-specific applicability review"
    language = {".py": "python", ".json": "json", ".yml": "yaml", ".yaml": "yaml", ".toml": "toml",
                ".ts": "typescript", ".css": "css", ".html": "html", ".md": "markdown"}.get(suffix)
    if suffix in source.JS:
        language = "test" if "/test" in "/" + path else "javascript"
    return role, "structural-source", language, "Selected structural names only" if language else "Unsupported source type"


def parse(data, language):
    facts = []
    try:
        text = data.decode("utf-8")
        if language == "python":
            nodes = ast.walk(ast.parse(text))
            for node in nodes:
                if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
                    col = node.col_offset + 1
                    facts.append([type(node).__name__, node.name, node.lineno, col, node.lineno, col + 1])
                if isinstance(node, (ast.Import, ast.ImportFrom)):
                    col = node.col_offset + 1
                    for alias in node.names:
                        name = alias.name if isinstance(node, ast.Import) else "." * node.level + (node.module or "") + ":" + alias.name
                        facts.append(["import", name, node.lineno, col, node.end_lineno, node.end_col_offset + 1])
                if isinstance(node, ast.FunctionDef) and node.name.startswith("test_"):
                    col = node.col_offset + 1
                    facts.append(["test-declaration", node.name, node.lineno, col, node.lineno, col + 1])
        else:
            if language == "json":
                json.loads(text)
            for number, line in enumerate(text.splitlines(), 1):
                for kind, pattern in PATTERNS[language]:
                    for match in re.finditer(pattern, line):
                        start, end = match.span(1)
                        facts.append([kind, match[1].strip(), number, start + 1, number, end + 1])
    except (SyntaxError, ValueError, RecursionError) as error:
        return {"facts": [], "error": type(error).__name__}
    return {"facts": sorted(facts)}


def domain_for(path):
    name = path.casefold()
    for domain, keys in (
        ("manifest", ("manifest",)), ("current", ("persist", "recovery", "current", "journal")),
        ("screenshot", ("screenshot", "capture")), ("basic", ("basic", "onedrive", "dropbox", "google")),
        ("authorization", ("oauth", "auth", "login", "session")), ("cloudflare", ("cloudflare", "worker", "wrangler", "r2")),
        ("native", ("native", "right2cloud", "registrar", "/menus", "/modes", "menu-")),
        ("transfers", ("receipt", "transfer", "queue", "download", "upload", "history", "preview")),
        ("explorer", ("explorer", "search", "directory")), ("notifications", ("notice", "cluddy", "notification", "recorder")),
        ("settings", ("settings", "shortcut", "theme", "aesthetic")), ("api", ("/api/", "python", "relay")),
        ("packaging", ("build", "package", ".github", "alpha1", "manifest.json")),
    ):
        if any(key in name for key in keys):
            return domain
    return "general"


def plan(revision, package, selected=None):
    result = []
    for path, (mode, kind, blob, size) in sorted(inventory(revision, ROOT).items()):
        role, disposition, language, disposition_reason = classify(path, mode, size, package)
        domain = domain_for(path)
        if selected and selected != domain:
            continue
        result.append({"path": path, "mode": mode, "objectType": kind, "blob": blob, "size": size,
                       "shipping": role, "disposition": disposition, "parser": language,
                       "reason": disposition_reason, "domain": domain})
    return result


def cache_key(entry):
    return digest(source.encode([entry["blob"], entry["parser"], fingerprint()]))


def restore_cache(cache, key):
    item = cache.get(key)
    if item is not None:
        if item.get("sha256") != digest(source.encode(item.get("payload"))):
            raise ValueError("Corrupt extraction cache entry: " + key)
        return item["payload"]
    return None


def build(revision, package, selected=None, cache=None):
    rows = plan(revision, package, selected)
    cache = cache if cache is not None else {}
    needs = {}
    for entry in rows:
        if entry["parser"]:
            key = cache_key(entry)
            if key not in needs:
                needs[key] = entry
    cached = {key: restore_cache(cache, key) for key in needs}
    missing = [entry for key, entry in needs.items() if cached[key] is None]
    if sum(entry["size"] for entry in missing) > MAX_BATCH:
        raise ValueError("Extraction batch exceeds the bounded input budget")
    raw = source.blobs(ROOT, [entry["blob"] for entry in missing]) if missing else {}
    for entry in missing:
        key = cache_key(entry)
        parsed = parse(raw[entry["blob"]], entry["parser"])
        cached[key] = parsed
        cache[key] = {"sha256": digest(source.encode(parsed)), "payload": parsed}
    coverage = defaultdict(Counter)
    facts = []
    identities = Counter()
    for entry in rows:
        counts = coverage[entry["domain"]]
        counts["tracked"] += 1
        counts["eligible"] += bool(entry["parser"])
        counts[entry["disposition"]] += 1
        if not entry["parser"]:
            continue
        data = cached[cache_key(entry)]
        if data.get("error"):
            entry["parseError"] = data["error"]
            counts["parseErrors"] += 1
            continue
        counts["parsed"] += 1
        counts["facts"] += len(data["facts"])
        for kind, name, *span in data["facts"]:
            # Duplicate lexical names are explicitly local and ordinal. Rename lineage is separate.
            base = [entry["path"], kind, name]
            natural = digest(source.encode(base))[:24]
            identities[natural] += 1
            stable = "structure:" + natural + ":" + str(identities[natural])
            occurrence = digest(source.encode([stable, revision, entry["blob"], span]))
            tier = "lexical-candidate" if kind.endswith("-candidate") or kind == "key-token" else "syntax"
            facts.append({"id": stable, "occurrence": occurrence, "kind": kind, "name": name, "span": span,
                          "path": entry["path"], "blob": entry["blob"], "domain": entry["domain"], "tier": tier})
    model = {"schemaVersion": 1, "revision": revision, "extractorSha256": fingerprint(),
             "domainSelection": selected, "files": rows, "facts": facts,
             "coverage": {domain: dict(value) for domain, value in sorted(coverage.items())}}
    return model, {"parsedBlobs": len(missing), "reusedBlobs": len(cached) - len(missing), "newInputBytes": sum(map(len, raw.values()))}


def pack(value):
    return gzip.compress(source.encode(value), compresslevel=6, mtime=0)


def file_diff(before, after):
    left, right = inventory(before, ROOT), inventory(after, ROOT)
    deleted, added = set(left) - set(right), set(right) - set(left)
    removed_blobs = defaultdict(list)
    added_blobs = defaultdict(list)
    for path in sorted(deleted):
        removed_blobs[left[path]].append(path)
    for path in sorted(added):
        added_blobs[right[path]].append(path)
    rows = []
    for identity in sorted(removed_blobs.keys() & added_blobs.keys()):
        old, new = removed_blobs[identity], added_blobs[identity]
        if len(old) != 1 or len(new) != 1:
            continue
        before_path, after_path = old[0], new[0]
        deleted.remove(before_path)
        added.remove(after_path)
        rows.append({"kind": "same-bytes-move-candidate", "beforePath": before_path, "path": after_path,
                     "beforeBlob": identity[2], "afterBlob": identity[2], "confidence": "static-inference"})
    for path in sorted(left.keys() | right.keys()):
        if path in added or path in deleted or path in left and path in right and left[path] != right[path]:
            kind = "added" if path in added else "removed" if path in deleted else "modified"
            rows.append({"kind": kind, "path": path, "confidence": "git-object",
                         "beforeBlob": left[path][2] if path in left else None,
                         "afterBlob": right[path][2] if path in right else None})
    return sorted(rows, key=lambda row: row["path"])
