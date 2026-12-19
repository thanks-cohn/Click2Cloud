"""Bounded, blob-keyed AST mining for production injection and test reuse."""

from collections import Counter
import json
from pathlib import Path
import subprocess

from campaign2 import extract
from campaign3 import delta
import source_index as source

PARSER = source.HERE / "parser/seams.mjs"
PREFIXES = (*source.COPIED, "tests/", "scripts/", "right2cloud-module/tests/")
MAX_INPUT = 16 * 1024**2
MAX_CACHE = 48 * 1024**2


def build(revision, cache):
    parser_hash = extract.digest(PARSER.read_bytes() + PARSER.with_name("package-lock.json").read_bytes())
    rows = {path: row for path, row in extract.inventory(revision).items()
            if path.startswith(PREFIXES) and Path(path).suffix in source.JS and "/vendor/" not in path
            and row[1] == "blob" and row[3] <= extract.MAX_BLOB and row[0] in {"100644", "100755"}}
    missing = {path: row for path, row in rows.items() if row[2] not in cache}
    if sum(row[3] for row in missing.values()) > MAX_INPUT:
        raise ValueError("JS seam extraction exceeds bounded input size")
    for paths in (list(missing)[i:i + 32] for i in range(0, len(missing), 32)):
        blobs = source.blobs(source.ROOT, [rows[path][2] for path in paths])
        request = {path: blobs[rows[path][2]].decode("utf-8") for path in paths}
        process = subprocess.run(["node", "--max-old-space-size=384", str(PARSER)], input=source.encode(request),
                                 stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=15, check=True)
        result = json.loads(process.stdout)
        if set(result) != set(paths):
            raise ValueError("JS parser response differs from requested paths")
        for path, data in result.items():
            cache[rows[path][2]] = {"payload": data, "sha256": extract.digest(source.encode(data))}
    facts = []
    errors = {}
    counts = Counter()
    for path, row in sorted(rows.items()):
        data = extract.restore_cache(cache, row[2])
        if "error" in data:
            errors[path] = data["error"]
            continue
        occurrences = Counter()
        for kind, name, span, symbol in data["facts"]:
            identity = delta.short_id([path, kind, name, symbol])
            occurrences[identity] += 1
            facts.append({"id": f"seam:{identity}:{occurrences[identity]}", "kind": kind, "name": name,
                          "path": path, "blob": row[2], "span": span, "symbol": symbol,
                          "domain": extract.domain_for(path), "tier": "ast-candidate"})
            counts[kind] += 1
    return {"schemaVersion": 1, "revision": revision, "parserSha256": parser_hash, "pathCount": len(rows),
            "parseErrors": errors, "kindCounts": dict(counts), "facts": facts}, {
                "parsedPaths": len(missing), "reusedPaths": len(rows) - len(missing),
                "inputBytes": sum(row[3] for row in missing.values())}


def load_cache(path, full):
    if path is None or full or not path.exists():
        return {}
    if path.stat().st_size > MAX_CACHE:
        raise ValueError("JS seam cache exceeds its byte budget")
    value = json.loads(path.read_bytes())
    key = extract.digest(PARSER.read_bytes() + PARSER.with_name("package-lock.json").read_bytes())
    return value["entries"] if value["parserSha256"] == key else {}
