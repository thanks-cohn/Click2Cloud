"""Build and read the graft-3 source inventory used by query.py."""

from collections import Counter, defaultdict
import gzip
from hashlib import sha256
from html.parser import HTMLParser
import json
from pathlib import Path, PurePosixPath
import posixpath
import re
import subprocess
from tempfile import NamedTemporaryFile

import topology

HERE, ROOT = topology.HERE, topology.ROOT
PIN = "6107d8e55616c37c2c842c9dc07ffff0812cddba"
SYNC = "d2dda49245b12fad1a15a895c4709c3c2907d163"
RUN = "34652a60d96dec0b77e664c60f30bc523171906c"
INDEX = HERE / "evidence/campaign-005/source-index.json.gz"
EXTRACTOR = HERE / "parser/extract.mjs"
PACKAGE_LIST = INDEX.with_name("package-members.sha256")
COPIED = ("src/", "extension/", "right2cloud-module/src/")
PROTECTED = (*COPIED, "scripts", "tests", "package.json", "package-lock.json", "wrangler.toml", ".github", ".gitattributes")
ASSETS = {".css", ".html", ".png", ".svg", ".ttf", ".woff2", ".json"}
JS = {".js", ".mjs"}
FACT_COLUMNS = ("id", "kind", "name", "file", "span", "symbol", "resolution", "targets", "reason")
RELATIONS = {
    "imports", "re-exports", "dynamic-import", "calls", "constructs", "computed-member",
    "resource", "channel-send", "channel-test", "channel-field", "method-send", "method-test", "event-listen",
    "event-remove", "event-emit", "state-read", "state-write", "state-delete", "browser-api",
    "timer", "permission", "entrypoint", "shortcut", "throws",
}
GRAPH_KINDS = {
    "imports": "imports", "re-exports": "imports", "dynamic-import": "imports", "calls": "invokes",
    "constructs": "constructs", "resource": "uses-resource", "entrypoint": "loads", "channel-send": "emits",
    "channel-test": "checks", "event-listen": "listens", "event-emit": "emits", "state-read": "reads",
    "state-write": "writes", "state-delete": "deletes",
}
CSS_URL = re.compile(r"""url\(\s*(?:"([^"]+)"|'([^']+)'|([^\s)]+))\s*\)|@import\s*["']([^"']+)["']""", re.I)
CSS_COMMENT = re.compile(r"/\*.*?\*/", re.S)


def git(*args, root=ROOT, data=None):
    return subprocess.run(["git", *args], cwd=root, input=data, stdout=subprocess.PIPE,
                          stderr=subprocess.PIPE, check=True).stdout


def identity(root, revision):
    return git("rev-parse", "--verify", "--end-of-options", revision + "^{commit}", root=root).decode().strip()


def tree(root, revision):
    rows = {}
    for entry in git("ls-tree", "-rz", revision, root=root).split(b"\0"):
        if entry:
            identity_fields, path = entry.decode().split("\t", 1)
            mode, kind, blob = identity_fields.split(" ")
            rows[path] = [mode, kind, blob]
    return rows


def blobs(root, requests):
    keys = dict.fromkeys(requests)
    output = git("cat-file", "--batch", root=root, data="".join(key + "\n" for key in keys).encode())
    index = 0
    result = {}
    for key in keys:
        end = output.index(b"\n", index)
        fields = output[index:end].split()
        if len(fields) != 3 or fields[:2] != [key.encode(), b"blob"]:
            raise ValueError("Git blob missing or unexpected: " + key)
        size = int(fields[2])
        result[key] = output[end + 1:end + 1 + size]
        index = end + 2 + size
    return result


def classify(path):
    suffix = PurePosixPath(path).suffix.lower()
    if path.startswith(("src/basic/vendor/", "src/chrome/python-lab/vendor/", "src/explorer/vendor/")):
        return "shipping-vendor"
    if path.startswith(COPIED):
        return ("shipping-code" if suffix in JS else "shipping-contract" if suffix == ".ts" else
                "shipping-asset" if suffix in ASSETS else "shipping-reference")
    if path.startswith(("tests/", "right2cloud-module/test/", "right2cloud-module/tests/")):
        return "verification"
    if path.startswith(("scripts/", ".github/")) or path in {"package.json", "package-lock.json", ".gitattributes", ".gitignore"}:
        return "build-or-verification-tool"
    if path == "wrangler.toml":
        return "deployment-or-lab-config"
    if path.startswith(("laboratory/", "lab/", "reliability-lab/", "experimental/", "tinyfish/")):
        return "research"
    if path.startswith("docs/evidence/") or "/evidence/" in path:
        return "retained-evidence"
    if suffix in {".md", ".rst"} or path.startswith(("docs/", "architecture/", "scaffold/")):
        return "documentation"
    if path.startswith("11.25.2026/live-python-lab/python/"):
        return "python-laboratory"
    return "outside-extension-scope"


def fingerprint():
    h = sha256()
    for path in (Path(__file__), EXTRACTOR, EXTRACTOR.with_name("package.json"),
                 EXTRACTOR.with_name("package-lock.json")):
        h.update(path.name.encode() + b"\0" + path.read_bytes() + b"\0")
    return h.hexdigest()


def changed_paths(root, revision, scope=PROTECTED):
    commands = (("diff", "--name-only", "--no-renames", "-z", revision, "--", *scope),
                ("diff", "--cached", "--name-only", "--no-renames", "-z", revision, "--", *scope),
                ("ls-files", "--others", "-z", "--", *scope))
    changed = {name.decode() for command in commands
               for name in git(*command, root=root).split(b"\0") if name}
    # Git stat caching and assume-unchanged/skip-worktree flags can conceal changed bytes.
    index = git("ls-files", "-v", "-z", "--", *scope, root=root)
    changed.update(item[2:].decode() for item in index.split(b"\0")
                   if item and (item[:1] == b"S" or item[:1].islower()))
    return sorted(changed)


def read_index(path=INDEX):
    with gzip.open(path, "rt", encoding="utf-8") as stream:
        model = json.load(stream)
    checksum = model.pop("payloadSha256", None)
    if checksum != sha256(encode(model)).hexdigest():
        raise ValueError("index payload integrity differs; run rebuild")
    return model


def encode(data):
    return (json.dumps(data, ensure_ascii=False, separators=(",", ":"), sort_keys=True) + "\n").encode("utf-8")


def write_index(path, data):
    payload = encode(data | {"payloadSha256": sha256(encode(data)).hexdigest()})
    # Omit filename and timestamp for deterministic bytes, and use a private staging path.
    with NamedTemporaryFile(dir=path.parent, delete=False) as stream:
        staged = Path(stream.name)
        try:
            with gzip.GzipFile(filename="", mode="wb", fileobj=stream, mtime=0, compresslevel=6) as zipped:
                zipped.write(payload)
        except BaseException:
            stream.close()
            staged.unlink(missing_ok=True)
            raise
    try:
        staged.replace(path)
    finally:
        staged.unlink(missing_ok=True)


class Page(HTMLParser):
    """Collect local src/href/poster attributes with parser-provided line and column."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.references = []

    def handle_starttag(self, tag, attributes):
        for key, target in attributes:
            if key in {"src", "href", "poster"} and target:
                self.references.append((tag, key, target, self.getpos(), self.get_starttag_text()))


def resource(path, url, inventory):
    if url.startswith(("#", "data:")):
        return "embedded", [], "document fragment or embedded data"
    if ":" in url.partition("/")[0] or url.startswith("//"):
        return "unresolved", [], "external URL or browser boundary"
    relative = url.partition("#")[0].partition("?")[0]
    target = (posixpath.normpath(posixpath.join(posixpath.dirname(path), relative))
              if not relative.startswith("/") else relative.lstrip("/"))
    return ("definite", [target], "literal local resource") if target in inventory else (
        "unresolved", [], "relative resource absent from package")


def text_facts(path, source, inventory):
    def row(kind, name, line, column, raw, owner, state, targets, reason):
        lines = raw.split("\n")
        end_col = column + len(lines[-1]) if len(lines) == 1 else 1 + len(lines[-1])
        return [kind, name, [line, column, line + len(lines) - 1, end_col], owner, state,
                targets, reason, sha256(raw.encode()).hexdigest()[:20]]

    if path.endswith(".html"):
        parser = Page()
        parser.feed(source)
        for tag, key, target, (line, column), raw in parser.references:
            state, targets, reason = resource(path, target, inventory)
            kind = "entrypoint" if tag == "script" else "resource"
            yield row(kind, target, line, column + 1, raw, f"{tag}[{key}]", state, targets, reason)
    elif path.endswith(".css"):
        # Mask comments while preserving original source positions.
        clean = CSS_COMMENT.sub(lambda match: re.sub(r"[^\n]", " ", match[0]), source)
        for match in CSS_URL.finditer(clean):
            target = next(group for group in match.groups() if group is not None)
            if target.startswith("data:"):
                target = "(inline data)"
                state, targets, reason = "embedded", [], "CSS inline data"
            else:
                state, targets, reason = resource(path, target, inventory)
            line = source.count("\n", 0, match.start()) + 1
            column = match.start() - source.rfind("\n", 0, match.start())
            yield row("resource", target, line, column, match[0], "CSS", state, targets, reason)
    elif path == "extension/manifest.json":
        manifest = json.loads(source)
        entries = [
            *(("entrypoint", "background.service_worker", target)
              for target in [manifest.get("background", {}).get("service_worker")] if target),
            *(("entrypoint", "side_panel.default_path", target)
              for target in [manifest.get("side_panel", {}).get("default_path")] if target),
            *(("entrypoint", "content_scripts." + key, target) for item in manifest.get("content_scripts", [])
              for key in ("js", "css") for target in item.get(key, [])),
            *(("resource", field, target) for field, items in (
                ("icons", manifest.get("icons", {})),
                ("action.default_icon", manifest.get("action", {}).get("default_icon", {})),
            ) for target in items.values()),
            *(("resource", "web_accessible_resources", target)
              for item in manifest.get("web_accessible_resources", []) for target in item["resources"]),
            *(("permission", field, value) for field in ("permissions", "optional_permissions", "host_permissions")
              for value in manifest.get(field, [])),
            *(("shortcut", "commands", name) for name in manifest.get("commands", {})),
        ]
        seen = defaultdict(int)
        for kind, owner, name in entries:
            raw = json.dumps(name, ensure_ascii=False)
            match = list(re.finditer(re.escape(raw), source))[seen[name]]
            seen[name] += 1
            line, column = source.count("\n", 0, match.start()) + 1, match.start() - source.rfind("\n", 0, match.start())
            if kind in {"resource", "entrypoint"}:
                state, targets, reason = (("definite", [name], "literal manifest path") if name in inventory else
                                          ("unresolved", [], "manifest resource missing from shipping inventory"))
            else:
                state, targets, reason = "possible", [kind + ":" + name], "declared; actual Chrome grant or binding varies"
            yield row(kind, name, line, column, raw, owner, state, targets, reason)


def index_model(root, revision, package, source_roots=COPIED):
    files = tree(root, revision)
    paths = sorted(files)
    copied = {path for path in paths if path.startswith(source_roots)}
    metadata = [[path, classify(path), *files[path], package.get(path)] for path in paths]
    metadata.extend([path, "generated-package-member", None, None, None, package[path]]
                    for path in sorted(package.keys() - files.keys()))
    parseable = {path for path in copied if classify(path) != "shipping-vendor" and PurePosixPath(path).suffix in JS}
    text_paths = {path for path in copied if path.endswith((".html", ".css", "/manifest.json"))}
    content = blobs(root, [files[path][2] for path in sorted(parseable | text_paths)])
    sources = {path: content[files[path][2]].decode("utf-8") for path in sorted(parseable | text_paths)}
    manifest = json.loads(sources["extension/manifest.json"]) if "extension/manifest.json" in sources else {}
    classic = sorted({path for script in manifest.get("content_scripts", []) for path in script.get("js", [])})
    request = {"paths": sorted(copied), "classic": classic,
               "sources": {path: sources[path] for path in sorted(parseable)}}
    answer = subprocess.run(["node", str(EXTRACTOR)], input=encode(request), stdout=subprocess.PIPE,
                            stderr=subprocess.PIPE, cwd=root, check=True)
    extraction = json.loads(answer.stdout)
    if set(extraction) != parseable:
        raise ValueError("Parser result does not match the requested file census")
    parse_errors = {path: row["error"] for path, row in extraction.items() if "error" in row}
    raw = {path: extraction[path].get("facts", []) for path in extraction}
    raw.update({path: list(text_facts(path, sources[path], copied)) for path in sorted(text_paths)})
    metadata.sort()
    file_ids = {item[0]: index for index, item in enumerate(metadata)}
    facts = []
    duplicates = Counter()
    for path, items in sorted(raw.items()):
        for kind, name, span, symbol, resolution, targets, reason, source_hash in items:
            natural = sha256(encode([kind, name, symbol, source_hash])).hexdigest()[:20]
            duplicates[natural] += 1
            fact_id = natural if duplicates[natural] == 1 else f"{natural}.{duplicates[natural]}"
            facts.append([fact_id, kind, name, file_ids[path], span, symbol, resolution, targets, reason])
    return {"schemaVersion": 1, "runtimeRevision": revision, "extractorSha256": fingerprint(),
            "packageHashListSha256": sha256(PACKAGE_LIST.read_bytes()).hexdigest() if package else None,
            "copiedRoots": list(source_roots), "files": metadata, "facts": facts,
            "parserInputs": sorted(parseable), "textInputs": sorted(text_paths), "parseErrors": parse_errors,
            "apiRegistry": registry(root, package["api-tools.json"]) if package else []}


def registry(root, checksum):
    # Read the same exported metadata as the production build. No dispatcher or host is started.
    uri = (root / "src/api/service.mjs").as_uri()
    script = r"""
      const { toolRegistry } = await import(process.argv[1]);
      process.stdout.write(JSON.stringify({version:'3+1.1',tools:toolRegistry}, null, 2) + '\n');
    """
    raw = subprocess.run(["node", "--input-type=module", "-e", script, uri], cwd=root,
                         stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=True).stdout
    if sha256(raw).hexdigest() != checksum:
        raise ValueError("Registry export differs from verified api-tools.json package member")
    return json.loads(raw)["tools"]


def package_inputs():
    return {path: checksum for checksum, path in (
        line.split("  ", 1) for line in PACKAGE_LIST.read_text(encoding="utf-8").splitlines())}


def rebuild(root=ROOT, path=INDEX):
    changed = changed_paths(root, PIN)
    if changed:
        raise ValueError("Protected paths differ from pinned graft-3: " + ", ".join(changed))
    model = index_model(root, PIN, package_inputs())
    errors = validate(model, root)
    if errors:
        raise ValueError("; ".join(errors))
    write_index(path, model)
    return model


def validate(model, root=ROOT):
    errors = []
    runtime = model["runtimeRevision"]
    if runtime != PIN or model["copiedRoots"] != list(COPIED):
        return ["index runtime or copied roots differ from pinned graft-3"]
    if model["extractorSha256"] != fingerprint():
        errors.append("extractor inputs changed; rebuild")
    package = package_inputs()
    if model["packageHashListSha256"] != sha256(PACKAGE_LIST.read_bytes()).hexdigest():
        errors.append("package member fingerprint changed; rebuild")
    if changed_paths(root, runtime):
        errors.append("protected working tree differs from graft-3")
    files = model["files"]
    paths = [item[0] for item in files]
    if len(set(paths)) != len(paths):
        errors.append("duplicate file paths")
    expected = tree(root, runtime)
    tracked = {path: [mode, kind, blob] for path, _, mode, kind, blob, _ in files if blob}
    if tracked != expected:
        errors.append("index files or blobs differ from pinned Git tree")
    if {item[0]: item[-1] for item in files if item[-1]} != package:
        errors.append("index package members differ from verified build")
    expected_parsers = {path for path in expected if classify(path) == "shipping-code"}
    if set(model["parserInputs"]) != expected_parsers or set(model["parseErrors"]) - expected_parsers:
        errors.append("source parser inventory does not match first-party JavaScript")
    api_names = [row[2] for row in model["facts"] if row[1] == "api-definition"]
    registry_names = [row["name"] for row in model["apiRegistry"]]
    if len(registry_names) != 82 or Counter(api_names) != Counter(registry_names) or len(set(registry_names)) != 82:
        errors.append("registry names and independently parsed definitions disagree")
    ids = set()
    for row in model["facts"]:
        key, kind, _, file, span, _, status, targets, _ = row
        if key in ids:
            errors.append("duplicate fact ID " + key)
        ids.add(key)
        if not 0 <= file < len(paths) or len(span) != 4 or min(span) < 1 or span[:2] > span[2:]:
            errors.append("invalid source span for " + key)
        if status not in {"definite", "possible", "unresolved", "embedded"}:
            errors.append("invalid resolution for " + key)
        if status == "unresolved" and targets or status == "definite" and kind in RELATIONS and not targets:
            errors.append("resolution and targets disagree for " + key)
        if any(":" not in target and target not in expected and target not in package for target in targets):
            errors.append("dangling target for " + key)
    return errors


def freshness(model, root=ROOT):
    if model["runtimeRevision"] != PIN or model["extractorSha256"] != fingerprint():
        return ["index is stale or built for another runtime; run rebuild"]
    if model["packageHashListSha256"] != sha256(PACKAGE_LIST.read_bytes()).hexdigest():
        return ["index package hashes are stale; run rebuild"]
    return changed_paths(root, PIN)


def location(file, span):
    path, _, _, _, blob, _ = file
    return {"path": path, "blob": blob, "span": span}


def fact(model, row):
    value = dict(zip(FACT_COLUMNS, row, strict=True))
    value["source"] = location(model["files"][value.pop("file")], value.pop("span"))
    value["evidenceClass"] = "static-source"
    if value["resolution"] == "unresolved":
        kind = value["kind"]
        if kind.startswith(("channel", "method", "event")):
            impact, step = ("Producer/consumer or dispatch reach is incomplete.",
                            "Inspect receiver registration and scoped message or event producers.")
        elif kind.startswith("state-"):
            impact, step = ("State ownership or write/read impact is incomplete.",
                            "Trace the receiver and key through its storage adapter or transaction.")
        elif kind in {"imports", "dynamic-import", "resource", "re-exports"}:
            impact, step = ("Load-time or asset dependencies may be missing.",
                            "Resolve the specifier through the owner, manifest or controlled loader trace.")
        else:
            impact, step = ("Call, control or error propagation can extend beyond the graph.",
                            "Inspect lexical binding, injected receiver and caller; verify with a controlled trace if needed.")
        value.update(impact=impact, nextStep=step)
    return value



def compare_ids(before, after):
    """Compare two named snapshots, including unique stable IDs that moved."""
    def references(model):
        if model["schemaVersion"] != 1:
            raise ValueError("unsupported source index schema")
        refs = {row[0]: row for row in model["facts"]}
        if len(refs) != len(model["facts"]):
            raise ValueError("duplicate IDs in source index snapshot")
        families = Counter(key.split(".", 1)[0] for key in refs)
        return refs, families

    old, old_families = references(before)
    new, new_families = references(after)
    changes = []
    for key in sorted(old.keys() | new.keys()):
        left, right = old.get(key), new.get(key)
        precise = max(old_families[key.split(".", 1)[0]], new_families[key.split(".", 1)[0]]) == 1
        first = location(before["files"][left[3]], left[4]) if left else None
        second = location(after["files"][right[3]], right[4]) if right else None
        if left and right:
            if first == second:
                continue
            change = ("moved" if first["path"] != second["path"] else "reanchored") if precise else "review-ordinal"
        else:
            change = "invalidated" if left else "introduced"
        item = left or right
        changes.append({"id": key, "kind": item[1], "name": item[2], "change": change,
                        "before": first, "after": second, "uniqueFingerprint": precise})
    return changes

def coverage(model):
    states = Counter()
    kinds = defaultdict(Counter)
    for _, kind, _, _, _, _, state, _, _ in model["facts"]:
        kinds[kind][state] += 1
        if kind in RELATIONS:
            states[state] += 1
    sections = Counter(row[1] for row in model["files"] if row[4] is not None)
    return {"apiMethods": {"indexed": len(model["apiRegistry"]), "denominator": len(model["apiRegistry"])},
            "trackedPaths": {"inventoried": sum(sections.values()), "denominator": sum(sections.values()),
                             "classification": dict(sections)},
            "copiedGitPaths": sum(row[0].startswith(COPIED) and row[4] is not None for row in model["files"]),
            "packageMembers": {"inventoried": sum(row[-1] is not None for row in model["files"]),
                               "denominator": len(package_inputs())},
            "parserFiles": {"parsed": len(model["parserInputs"]) - len(model["parseErrors"]),
                            "denominator": len(model["parserInputs"]), "errors": model["parseErrors"]},
            "textResourceFiles": len(model["textInputs"]),
            "sourceFacts": len(model["facts"]),
            "syntaxRelationshipSites": {"total": sum(states.values()), **states},
            "countsByKind": dict(kinds),
            "behavioralRelationshipDenominator": None,
            "behavioralDenominatorReason": "Runtime receivers, injected callbacks, computed values, browser and provider behavior require independent resolution."}
