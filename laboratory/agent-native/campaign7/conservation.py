"""Freeze and reconcile the incoming Campaign VII knowledge inventory."""

import argparse
from collections import Counter
from hashlib import sha256
import gzip
import io
import json
from pathlib import Path
import re
import sys
import tarfile
from urllib.parse import unquote
import zipfile
import zlib

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from campaign2 import extract
from campaign4 import census
import source_index as source

INCOMING = "84c0d24816f868ac3eec281539f891b9f772fc0e"
AUTHORITY = "e6e30aa6c7bc72bfe1b7ea3ae12c706c469453d3"
IMPORTS = ("AGENTS.md", "laboratory/CODEX_CAMPAIGN_VII_SYSTEM_UNDERSTANDING.md")
HERE = source.HERE / "evidence/campaign-vii"
LIMIT = 48 * 1024**2
CANONICAL = {
    "AGENTS.md": "owner authority",
    "README.md": "repository orientation",
    "bugs-and-issues/registry.json": "issues",
    "bugs-and-issues/schema.json": "issue schema",
    "bugs-and-issues/evidence/manifest.json": "issue evidence",
    "self-sustaining-and-understanding-aspect/README.md": "standing charter",
    **{"laboratory/agent-native/" + name: owner for name, owner in {
        "current-version.json": "current claims and citations",
        "version-catalog.json": "version and runtime identities",
        "Script_belongs_here.index.json": "research instruments",
        "campaign5/semantic-review.json": "semantic review",
        "topology.json": "typed topology",
        "access-map.json": "operations and authority",
        "state.tsv": "state orientation",
        "journey-groups.tsv": "journey group orientation",
        "change-families.json": "Base v4 change families",
        "documentation-review.json": "documentation dispositions",
        "campaign4/routes.json": "safe research routes",
    }.items()},
}
MUTABLE = {
    **{path: owner for path, owner in CANONICAL.items()},
    "bugs-and-issues/history/aliases-and-transitions.json": "generated issue alias and transition view",
    "11.2026/workings/right-click-workings.json": "current workings hashes",
    "docs/evidence/reliability-ratchet/system-map.json": "generated current reliability identity",
    "laboratory/agent-native/README.md": "current engineering orientation",
    "laboratory/agent-native/CURRENT-VERSION.md": "rendered Current Version claims and continuation",
    "laboratory/agent-native/current-version.schema.json": "Current Version schema",
    "laboratory/agent-native/CHANGE-FAMILIES.md": "generated change-family view",
    "laboratory/agent-native/DOCUMENTATION.md": "generated document catalog",
    "laboratory/agent-native/Script_belongs_here.md": "generated capability view",
    **{"laboratory/agent-native/" + name: "knowledge query, fixture or verification" for name in (
        "query.py", "graft4_knowledge.py", "current_version.py", "current_reference.py", "campaign2/refresh.py",
        "campaign2/capabilities.py", "campaign4/owner_collect.py", "campaign4/protocol.py",
        "campaign6/parity.py", "campaign6/recovery.py")},
    **{path: "isolated identity-only byte substitutions" for path in (
        "extension/manifest.json", "package.json", "package-lock.json", "src/build-info.mjs",
        "tests/alpha1-build.test.mjs")},
}
ADMITTED = {
    "RELEASE-REGISTER.md": "owner release-standing register from a9dbc31e9a6b63355f8cbffd3f6a1a6c78bb6622",
    "laboratory/agent-native/CAMPAIGN-VII.md": "triage and conservation handoff",
    **{"laboratory/agent-native/campaign7/" + name: "reproducible Campaign VII research" for name in (
        "benchmark.py", "conservation.py", "owner_status.py", "pins.py")},
    **{"laboratory/agent-native/evidence/campaign-vii/" + name: "pinned or derived Campaign VII evidence" for name in (
        "incoming-manifest.json.gz", "availability-lineage.json", "fixture.diff", "real-shelf-receipt.json",
        "partial-save-replay.json", "partial-save-replay.txt", "protected-parity.json", "package.json",
        "package-members.sha256", "raw-runtime-gates.zip", "runtime-gates.json", "comparisons.json",
        "documentation.json.gz", "inventory.json.gz", "issue-intake.json.gz", "output-manifest.json",
        "seams.json.gz", "source-index.json.gz", "review-incoming.json.gz", "review-runtime.json.gz",
        "conservation.json", "historical-locators.json.gz", "base-v4-delta.json.gz", "navigation.json",
        "research-gates.json", "raw-research-gates.zip", "restoration.json", "handoff.json",
        "package-collector.json")},
}
PIN_LINK = re.compile(
    rb"https://github\.com/thanks-cohn/Click2Cloud/(blob|tree|commit)/([0-9a-f]{40})(?:/([^\s)#>\x22]+))?",
    re.IGNORECASE)


def records(path, data):
    """Summarize record collections without interpreting observations."""
    if path.endswith(".json"):
        try:
            model = json.loads(data)
        except (UnicodeError, ValueError):
            return {"format": "opaque", "reason": "JSON parse unavailable"}
        groups = {"/": model} if isinstance(model, list) else (
            {"/" + key: rows for key, rows in model.items() if isinstance(rows, list)}
            if isinstance(model, dict) else {})
        if isinstance(model, dict) and (path in CANONICAL or path.endswith(
                ("/handoff.json", "/artifact-manifest.json", "/output-manifest.json"))):
            groups.update({key + "/" + subkey: rows for key, part in model.items() if isinstance(part, dict)
                           for subkey, rows in part.items() if isinstance(rows, list)})
        return {"format": "json", "collections": {
            key: {"count": len(rows), **({"ids": ids} if (ids := [
                row["id"] for row in rows if isinstance(row, dict) and isinstance(row.get("id"), str)]) else {})}
            for key, rows in sorted(groups.items())},
            "schemaVersion": model.get("schemaVersion") if isinstance(model, dict) else None}
    if path.endswith((".jsonl", ".tsv", ".csv", ".sha256")):
        return {"format": path.rsplit(".", 1)[-1], "nonblankLines": sum(bool(line.strip()) for line in data.splitlines())}
    return {"format": "opaque", "reason": "Byte-preserved without record extraction"}


def archive(path, data):
    if path.endswith(".gz"):
        with gzip.GzipFile(fileobj=io.BytesIO(data)) as stream:
            expanded = stream.read(LIMIT + 1)
        if len(expanded) > LIMIT:
            return {"format": "opaque", "reason": "Gzip payload exceeds 48 MiB bound"}
        return {"format": "gzip", "members": [
            [Path(path).name[:-3], len(expanded), sha256(expanded).hexdigest(), records(path[:-3], expanded)]],
            "nested": archive(path[:-3], expanded) if path.endswith((".zip.gz", ".tar.gz")) else None}
    if path.endswith(".zip"):
        with zipfile.ZipFile(io.BytesIO(data)) as stream:
            return {"format": "zip", "members": [[row.filename, row.file_size, f"{row.CRC:08x}",
                                                   row.external_attr >> 16] for row in stream.infolist()]}
    with tarfile.open(fileobj=io.BytesIO(data), mode="r:") as stream:
        return {"format": "tar", "members": [[row.name, row.size, row.mode, row.type.decode("ascii")]
                                             for row in stream]}


def placement(path, entry):
    if path in CANONICAL:
        return "retained-canonical", CANONICAL[path]
    if path == "laboratory/agent-native/continuation.json":
        return "historical", "Campaign 001 queue"
    if "/evidence/" in path:
        return "historical", "immutable evidence at original path"
    if "/views/" in path or path.endswith(("CURRENT-VERSION.md", "Script_belongs_here.md", "DOCUMENTATION.md")):
        return "derived", "existing generated view or maintained catalog"
    group = census.eligibility(path, entry)[1]
    if path.startswith(("src/", "extension/", "right2cloud-module/src/", "scripts/", "tests/",
                        ".github/", "laboratory/agent-native/")):
        return "retained-canonical", census.domain(path) + " source, fixture or research tooling"
    if path.startswith(("codex/postponed/", "bugs-and-issues/history/", "laboratory/CODEX_")):
        return "historical", "retained work order, issue source or deferred scope"
    return "triage-required", group + " retained at original locator; record-level precedence unreviewed"


def freeze():
    inventory = extract.inventory(INCOMING)
    selected = {entry[2] for path, entry in inventory.items() if entry[1] == "blob"
                and path.endswith((".json", ".jsonl", ".tsv", ".csv", ".sha256", ".gz", ".zip", ".tar"))}
    by_blob = source.blobs(source.ROOT, sorted(selected))
    rows = []
    for path, entry in sorted(inventory.items()):
        mode, kind, blob, size = entry
        disposition, owner = placement(path, entry)
        content = by_blob.get(blob)
        structure = records(path, content) if content is not None else {"format": "opaque", "reason": "Git identity inventory"}
        if content is not None and path.endswith((".gz", ".zip", ".tar")):
            try:
                structure = archive(path, content)
            except (ValueError, OSError, EOFError, zipfile.BadZipFile, tarfile.TarError, zlib.error):
                structure = {"format": "opaque", "reason": "Archive directory could not be parsed"}
            structure["sha256"] = sha256(content).hexdigest()
        rows.append([path, mode, kind, blob, size, disposition, owner, structure])
    return {"schemaVersion": 1, "revision": INCOMING,
            "tree": source.git("rev-parse", INCOMING + "^{tree}").decode().strip(),
            "commitTimestamp": source.git("show", "-s", "--format=%cI", INCOMING).decode().strip(),
            "columns": ["path", "mode", "gitKind", "blob", "size", "disposition", "ownerOrReason", "recordInventory"],
            "rows": rows}


def lookup_objects(keys):
    if any("\n" in key or "\r" in key for key in keys):
        raise ValueError("Unexpected newline in object locator")
    data = ("\n".join(keys) + "\n").encode()
    return source.git("cat-file", "--batch-check=%(objectname) %(objecttype)", data=data).decode().splitlines()


def historical_locators():
    tree = extract.inventory(INCOMING)
    files = {path: row[2] for path, row in tree.items() if path.endswith((".md", ".rst")) and row[1] == "blob"}
    contents = source.blobs(source.ROOT, files.values())
    hits = {}
    for path, blob in files.items():
        for kind, sha, target in PIN_LINK.findall(contents[blob]):
            pin = sha.decode().lower()
            locator = pin + ":" + unquote(target.decode()).rstrip(".") if target and kind.lower() != b"commit" else pin + "^{commit}"
            hits.setdefault(locator, set()).add(path)
    keys = sorted(hits)
    return {"schemaVersion": 1, "revision": INCOMING, "rows": [
        {"locator": key, "referencedBy": sorted(hits[key]),
         "status": "blocked" if result.endswith(" missing") else "retained",
         "reason": "Object unavailable at exact local Git locator" if result.endswith(" missing") else None}
        for key, result in zip(keys, lookup_objects(keys), strict=True)]}


def reconcile(revision):
    manifest = json.loads(gzip.decompress((HERE / "incoming-manifest.json.gz").read_bytes()))
    baseline = extract.inventory(INCOMING)
    if ({row[0]: tuple(row[1:5]) for row in manifest["rows"]} != baseline or
            len(manifest["rows"]) != len(baseline) or manifest["revision"] != INCOMING or
            manifest["tree"] != census.git_hash(INCOMING)):
        raise ValueError("Frozen incoming manifest differs from the exact Git tree")
    current = extract.inventory(revision)
    carrier = extract.inventory(AUTHORITY)
    imported = {path for path in baseline.keys() | carrier.keys() if baseline.get(path) != carrier.get(path)}
    if imported != set(IMPORTS):
        raise ValueError("Carrier differs from the two authorized imports")
    changed, unmatched = {}, []
    for row in manifest["rows"]:
        path = row[0]
        if current.get(path) == baseline[path]:
            continue
        owner = MUTABLE.get(path) or ("generated issue view" if path.startswith("bugs-and-issues/views/") else None)
        if owner is None or path not in current or current[path][0] != baseline[path][0]:
            unmatched.append(path)
            continue
        changed[path] = {"owner": owner, "before": row[3], "after": current[path][2],
                         "original": f"{INCOMING}:{path}", "recordDisposition": "retained-historical-and-current-successor"}
        if row[7]["format"] == "json":
            data = source.git("cat-file", "blob", current[path][2])
            old_groups = row[7]["collections"]
            new_groups = records(path, data).get("collections", {})
            for key, group in old_groups.items():
                expected = set(group.get("ids", []))
                present = set(new_groups.get(key, {}).get("ids", []))
                if expected - present:
                    unmatched.extend(f"{path}{key}#{item}" for item in sorted(expected - present))
    additions = sorted(current.keys() - baseline.keys())
    unmatched.extend(path for path in additions if path not in ADMITTED and path not in IMPORTS
                     and not path.startswith("bugs-and-issues/views/"))
    if current.get(IMPORTS[1]) != carrier[IMPORTS[1]]:
        unmatched.append(IMPORTS[1])
    return {"schemaVersion": 1, "baseline": INCOMING, "checkedRevision": revision,
            "importCarrier": AUTHORITY, "importBlobs": {path: carrier[path][2] for path in IMPORTS},
            "incomingPaths": len(baseline), "byteAndModeIdentical": len(baseline) - len(changed) - len(
                [path for path in baseline if current.get(path) != baseline[path] and path not in changed]),
            "baselineDispositions": dict(Counter(row[5] for row in manifest["rows"])),
            "structuredInventory": dict(Counter(row[7]["format"] for row in manifest["rows"])),
            "archiveMembersListed": sum(len(row[7].get("members", [])) + len((row[7].get("nested") or {}).get("members", []))
                                        for row in manifest["rows"]),
            "distinctBlobs": len({row[3] for row in manifest["rows"]}), "changed": changed,
            "additions": {path: ADMITTED.get(path, "authorized import or generated issue view") for path in additions},
            "unmatched": sorted(set(unmatched))}


def base_v4(revision):
    from campaign3 import delta, pins as campaign_iii
    from campaign7 import pins

    delta.assert_base()
    _, version_rows = pins.protected_identity(pins.RUNTIME)
    families = json.loads((source.HERE / "change-families.json").read_bytes())["families"]
    base = campaign_iii.BASE
    pairs = {
        "baseToIncomingRuntime": (base, pins.BASELINE),
        "baseToIncomingDelivery": (base, INCOMING),
        "baseToCurrentRuntime": (base, pins.RUNTIME),
        "baseToAuditedKnowledge": (base, revision),
        "incomingDeliveryToRuntime": (INCOMING, pins.RUNTIME),
        "incomingDeliveryToAuditedKnowledge": (INCOMING, revision),
    }
    rows = {name: delta.inventory(*pair, families) for name, pair in pairs.items()}
    version_paths = {row["path"]: row for row in version_rows}
    explained = []
    for row in rows["incomingDeliveryToRuntime"]:
        identity = version_paths.get(row["newPath"])
        if identity and (row["oldBlob"], row["newBlob"]) == (identity["beforeBlob"], identity["afterBlob"]):
            explained.extend(hunk["id"] for hunk in row["hunks"])
    return {"schemaVersion": 1, "auditedKnowledge": revision, "runtime": pins.RUNTIME,
            "summaries": {name: delta.summary(*pair, rows[name]) for name, pair in pairs.items()},
            "rows": rows, "explainedIdentityHunks": explained,
            "dispositions": delta.dispositions(rows["baseToIncomingDelivery"], rows["baseToAuditedKnowledge"]),
            "scope": "Exact path, mode, blob and hunk accounting. Family links are locators for mechanism review."}


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("action", choices=("freeze", "history", "check", "ratchet"))
    cli.add_argument("--output", type=Path)
    cli.add_argument("--revision", default="HEAD")
    args = cli.parse_args()
    if args.action != "check" and args.output is None:
        cli.error("Specify an output path for the frozen artifact")
    if args.action == "check":
        model = reconcile(source.identity(source.ROOT, args.revision))
    elif args.action == "ratchet":
        model = base_v4(source.identity(source.ROOT, args.revision))
    else:
        model = freeze() if args.action == "freeze" else historical_locators()
    if args.output is not None:
        with args.output.open("xb") as handle:
            handle.write(extract.pack(model) if args.output.suffix == ".gz" else source.encode(model))
    if args.action in {"freeze", "history"}:
        print(source.encode({"rows": len(model["rows"]), "output": str(args.output)}).decode(), end="")
    elif args.action == "ratchet":
        print(source.encode(model["summaries"]).decode(), end="")
    else:
        print(source.encode({key: value for key, value in model.items() if key not in {"changed", "additions"}}).decode(), end="")
    return int(bool(model.get("unmatched")))


if __name__ == "__main__":
    raise SystemExit(main())
