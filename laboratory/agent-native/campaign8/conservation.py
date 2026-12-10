"""Conserve exact Campaign VIII incoming knowledge using the Campaign VII inventory primitives."""

from argparse import ArgumentParser
from collections import Counter
import gzip
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import sys
import zlib
import tarfile
import zipfile

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from campaign2 import extract
from campaign3 import delta
from campaign7 import conservation as frozen
from campaign8 import knowledge, pins
import source_index as source

HERE = Path(__file__).resolve().parent
STORE = source.HERE / "evidence/campaign-viii"
MANIFEST = STORE / "incoming-manifest.json.gz"
ADMISSION = HERE / "admission.json"
IMPORTS = {"AGENTS.md", "laboratory/CODEX_CAMPAIGN_VIII_VERSIONED_LOGIC_EXTRACTION.md"}
VII_AUDITED = "83742c666c1400c306968dff03200b79faa70b70"


def read(path):
    return json.loads(path.read_bytes())


def payload(entry):
    return source.git("cat-file", "blob", entry[2])


def freeze(*, incoming=pins.INCOMING):
    inventory = extract.inventory(incoming)
    rows = []
    for path, entry in sorted(inventory.items()):
        disposition, owner = frozen.placement(path, entry)
        structure = {"format": "opaque", "reason": "Git identity inventory"}
        if entry[1] == "blob" and path.endswith((".json", ".jsonl", ".tsv", ".csv", ".sha256", ".zip", ".gz", ".tar")):
            content = payload(entry)
            if path.endswith((".zip", ".gz", ".tar")):
                try:
                    structure = frozen.archive(path, content)
                except (ValueError, OSError, EOFError, zipfile.BadZipFile, tarfile.TarError, zlib.error):
                    structure = {"format": "opaque", "reason": "Archive directory could not be parsed"}
                structure["sha256"] = sha256(content).hexdigest()
            else:
                structure = frozen.records(path, content)
        rows.append([path, *entry, disposition, owner, structure])
    return {"schemaVersion": 1, "revision": incoming,
            "tree": source.git("rev-parse", incoming + "^{tree}").decode().strip(),
            "columns": ["path", "mode", "kind", "blob", "size", "disposition", "owner", "recordInventory"],
            "rows": rows}


def compare(before, after, entries, *, incoming=pins.INCOMING):
    changed = {p for p in before.keys() | after.keys() if before.get(p) != after.get(p)}
    admitted = {row["path"]: row for row in entries}
    if len(entries) != len(admitted):
        raise ValueError("Duplicate admission path")
    unmatched = [f"unauthorized:{p}" for p in sorted(changed - admitted.keys())]
    unmatched += [f"missing-or-unchanged:{p}" for p in sorted(admitted.keys() - changed)]
    for path in sorted(changed & admitted.keys()):
        row = admitted[path]
        prior, result = before.get(path), after.get(path)
        if (not result or (prior and prior[0] != result[0]) or not row["owner"] or not row["recordIds"] or
                row["oldLocator"] != (f"{incoming}:{path}" if prior else None) or row["newLocator"] != path):
            unmatched.append("disposition:" + path)
        if prior and sha256(payload(prior)).hexdigest() != row["retainedSha256"]:
            unmatched.append("retained-hash:" + path)
        if result and row.get("newSha256") and sha256(payload(result)).hexdigest() != row["newSha256"]:
            unmatched.append("admitted-hash:" + path)
    return unmatched


def frozen_meaning(revision, baseline, entries):
    """Check unchanged record semantics by stable keys and the declared exceptions."""
    preserved = 0
    for spec in entries:
        path = spec["path"]
        collections = spec.get("preserve", [])
        if not collections:
            continue
        old = json.loads(payload(baseline[path]))
        new = json.loads(source.git("show", f"{revision}:{path}"))
        for keys in collections:
            key_field, collection = keys["key"], keys["collection"]
            prior = {row[key_field]: row for row in old[collection]}
            future = {row[key_field]: row for row in new[collection]}
            aliases = keys.get("aliases", {})
            if (len(prior) != len(old[collection]) or len(future) != len(new[collection]) or
                    any(aliases.get(key, key) not in future for key in prior)):
                raise ValueError("Duplicate or missing conserved records in " + path)
            for key, old_row in prior.items():
                new_key = aliases.get(key, key)
                new_row = future[new_key]
                if new_key != key:
                    old_row = old_row | {key_field: new_key}
                changed_fields = {k for k in old_row.keys() | new_row.keys() if old_row.get(k) != new_row.get(k)}
                allowed = set(keys.get("allAllowedFields", ())) | set(keys.get("exceptions", {}).get(key, ()))
                if changed_fields - allowed:
                    raise ValueError(f"Unrecorded record meaning or applicability change in {path}#{key}")
                if collection == "families" and "owners" in changed_fields:
                    expected = []
                    for owner in old_row["owners"]:
                        entry = extract.inventory(pins.RUNTIME).get(owner["path"])
                        equivalent = entry and owner.get("revision") == pins.BASELINE and entry[2] == owner["blob"]
                        expected.append(owner | {"revision": pins.RUNTIME} if equivalent else owner)
                    if new_row["owners"] != expected:
                        raise ValueError("Family owner revalidation changed prior semantics: " + key)
                preserved += 1
    return preserved


def reconcile(revision):
    baseline = extract.inventory(pins.INCOMING)
    current = extract.inventory(revision)
    incoming = json.loads(gzip.decompress(MANIFEST.read_bytes()))
    expected = {row[0]: tuple(row[1:5]) for row in incoming["rows"]}
    if (incoming["revision"] != pins.INCOMING or expected != baseline or len(expected) != len(incoming["rows"]) or
            incoming["tree"] != source.git("rev-parse", pins.INCOMING + "^{tree}").decode().strip()):
        raise ValueError("Incoming manifest differs from the exact .20 delivery")
    admissions = read(ADMISSION)
    if admissions["incoming"] != pins.INCOMING or admissions["carrier"] != pins.AUTHORITY:
        raise ValueError("Admission authority differs")
    entries = admissions["entries"]
    carrier = extract.inventory(pins.AUTHORITY)
    if any(current.get(path) != carrier[path] for path in IMPORTS):
        raise ValueError("Imported authority differs from carrier")
    parent = source.git("rev-list", "--ancestry-path", "--merges", f"{pins.INCOMING}..{revision}").decode().split()
    if parent or source.git("merge-base", revision, pins.INCOMING).decode().strip() != pins.INCOMING:
        raise ValueError("Unexpected merge or incoming ancestry")
    retained = baseline["RELEASE-REGISTER.md"]
    if current.get("RELEASE-REGISTER.md") != retained:
        raise ValueError("Owner release standing changed")
    if frozen.reconcile(VII_AUDITED)["unmatched"]:
        raise ValueError("Historical Campaign VII audit failed at the original pin")
    _, identity_rows = pins.protected_identity(pins.RUNTIME)
    protected = ("src/", "extension/", "right2cloud-module/src/", "tests/", "scripts/", ".github/")
    root_protected = {"package.json", "package-lock.json", ".gitattributes", "wrangler.toml"}
    differences = {path for path in baseline.keys() | current.keys() if
                   (path.startswith(protected) or path in root_protected) and baseline.get(path) != current.get(path)}
    if differences != {row["path"] for row in identity_rows} or any(
            current[row["path"]][2] != row["afterBlob"] for row in identity_rows):
        raise ValueError("Non-identity protected delivery changes")
    for row in entries:
        if row["documentation"] not in current or set(row["recordIds"]) - admissions["subjects"].keys():
            raise ValueError("Missing admission documentation for " + row["path"])
    unmatched = compare(baseline, current, entries)
    preserved = frozen_meaning(revision, baseline, entries) if not unmatched else None
    proof = knowledge.inspect(knowledge.records(), pins.RUNTIME)
    receipt_path = str((STORE / "research-checks.json").relative_to(source.ROOT))
    if receipt_path in current:
        receipt = json.loads(payload(current[receipt_path]))
        archive = receipt["archive"]
        archive_path = str((STORE / "raw-research-logs.zip").relative_to(source.ROOT))
        data = payload(current[archive_path])
        if (receipt["runtime"] != pins.RUNTIME or receipt["conservation"]["unmatched"] or
                receipt["cleanRebuild"]["changedOutputs"] or
                receipt["historicalSuite"]["incoming"]["failures"] != receipt["historicalSuite"]["current"]["failures"] or
                archive["path"] != "raw-research-logs.zip" or len(data) != archive["bytes"] or
                sha256(data).hexdigest() != archive["sha256"]):
            raise ValueError("Invalid Campaign VIII qualification attestation")
        with zipfile.ZipFile(BytesIO(data)) as bundle:
            names = bundle.namelist()
            if len(set(names)) != len(names) or set(names) != archive["members"].keys():
                raise ValueError("Unexpected qualification archive membership")
            for name, expected in archive["members"].items():
                if bundle.getinfo(name).file_size != expected["bytes"] or expected["bytes"] > frozen.LIMIT:
                    raise ValueError("Unexpected qualification archive size")
                if sha256(bundle.read(name)).hexdigest() != expected["sha256"]:
                    raise ValueError("Qualification archive member differs: " + name)
    return {"schemaVersion": 1, "incoming": pins.INCOMING, "checkedRevision": revision,
            "carrier": pins.AUTHORITY, "incomingPaths": len(baseline), "finalPaths": len(current),
            "byteAndModeIdentical": sum(current.get(path) == entry for path, entry in baseline.items()),
            "baselineDispositions": dict(Counter(row[5] for row in incoming["rows"])),
            "opaqueArchives": sum(row[7]["format"] == "opaque" and "sha256" in row[7] for row in incoming["rows"]),
            "pathAdmissions": len(entries), "preservedStructuredRecords": preserved,
            "releaseRegisterSha256": sha256(payload(retained)).hexdigest(),
            "scope": "Exact changed-path admissions and named records; semantic scope bounded by the reviewed findings.",
            "unmatched": unmatched, "proof": proof}


def ratchet(revision):
    from campaign8.replay import PINS

    base = PINS["base-v4"][0]
    families = read(source.HERE / "change-families.json")["families"]
    pairs = {"incomingRuntime": (base, pins.BASELINE), "incomingDelivery": (base, pins.INCOMING),
             "identity": (base, pins.RUNTIME), "delivery": (base, revision), "increment": (pins.INCOMING, revision)}
    rows = {name: delta.inventory(*pair, families) for name, pair in pairs.items()}
    _, version_fields = pins.protected_identity(pins.RUNTIME)
    protected = {item["path"]: item for item in version_fields}
    documentation = {entry["path"]: entry["recordIds"] for entry in read(ADMISSION)["entries"]}
    for row in rows["increment"]:
        path = row["newPath"]
        identity = protected.get(path)
        if identity and (row["oldBlob"], row["newBlob"]) == (identity["beforeBlob"], identity["afterBlob"]):
            classification = "verified-identity-only"
        elif path in documentation:
            classification = "documented-campaign-change"
        else:
            continue
        row["dispositionIds"] = documentation.get(path, ["VIII-IDENTITY"])
        for hunk in row["hunks"]:
            hunk["classification"] = classification
    return {"schemaVersion": 1, "summaries": {k: delta.summary(*pair, rows[k]) for k, pair in pairs.items()},
            "dispositions": delta.dispositions(rows["incomingDelivery"], rows["delivery"]), "rows": rows}


def main():
    cli = ArgumentParser(description=__doc__)
    cli.add_argument("action", choices=("freeze", "check", "ratchet"))
    cli.add_argument("--revision", default="HEAD")
    cli.add_argument("--output", type=Path)
    args = cli.parse_args()
    if args.action == "freeze":
        view = freeze()
        brief = {"rows": len(view["rows"]), "revision": view["revision"]}
    else:
        revision = source.identity(source.ROOT, args.revision)
        view = (reconcile if args.action == "check" else ratchet)(revision)
        brief = view.get("summaries", view)
    if args.output:
        with args.output.open("xb") as file:
            file.write(extract.pack(view) if args.output.suffix == ".gz" else source.encode(view))
    print(source.encode(brief).decode(), end="")
    return int(bool(view.get("unmatched")))


if __name__ == "__main__":
    raise SystemExit(main())
