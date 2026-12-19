"""Verify and browse the immutable ReDown Canonical Behavioral Standard v0.1 review input."""
import argparse
import csv
from hashlib import sha256
import io
import json
from pathlib import Path, PurePosixPath
import re
import subprocess
import sys
from xml.etree import ElementTree
from zipfile import ZipFile

HERE = Path(__file__).resolve().parent
AGENT = HERE.parent
ROOT = HERE.parents[2]
VERSION = HERE / "v0.1"
EVIDENCE = AGENT / "evidence/rcbs-v0.1"
ARCHIVE = EVIDENCE / "RCBS_v0.1_Canonical_Review_Import.zip"
WORKBOOK = "ReDown_Behavior_Standard_Review_v0.1.xlsx"
ARCHIVE_HASH = "6d84071ed76bc5ad1f6d7725868c197341b9dfe2726ea2cfeecdeffa51bbdadb"
WORKBOOK_HASH = "740434360cf5ba3d61c515837d72db2a929d649293aa622a571eeeea4483ccf8"
ORIGINAL = "e319f4fd1fa1de64006a4e50b2e90ce751fd33ab"
MINI = "7cdf31489e32d68596cc0c07a9f5d97077f5a97c"
ORDER = "f8058fde97e02ffcfffafb12a6889a589dfb3c7a"
ORDER_PATH = "laboratory/CODEX_RCBS_V0.1_INTEGRATION.md"
ORDER_BLOB = "46861651285d7c40c171db4a3ea05260cc2319ec"
EXPORTS = {
    "rule-review.jsonl": (132, "Rule Review", "Review ID", "276ef3934b475e7c83ef3a1ff4fccc956c0dc10c94634b8760d0744884197bbf"),
    "priority-collisions.jsonl": (18, "Priority and Collisions", "Priority ID",
                                  "f16f0ecfa7574fa1ed0067dda7542988ba9dcbc52302929fb5d26ec3d5499050"),
    "coverage-gaps.jsonl": (20, "Coverage Gaps", "Canonical scope ID",
                            "a6f6eeae6e36c46dc7ce173f2c1f563d5024b32ff6ac861209089f8b8e1a7fda"),
}
REVIEW_SOURCES = ("campaign8/logic.jsonl", "campaign9/contracts.jsonl")
SCOPE = "campaign9/scope.tsv"
NAMESPACES = {"x": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
WORKBOOK_REL = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id"


def checked(condition, message):
    if not condition:
        raise ValueError(message)


def digest(data):
    return sha256(data).hexdigest()


def pairs(items):
    obj = dict(items)
    checked(len(obj) == len(items), "Duplicate JSON key")
    return obj


def json_bytes(data):
    return json.loads(data, object_pairs_hook=pairs)


def jsonl(data):
    return [json_bytes(line) for line in data.splitlines()]


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT, stderr=subprocess.PIPE, timeout=30)


def xml(book, path):
    checked(path in book.namelist() and book.getinfo(path).file_size <= 512 * 1024, "Unbounded workbook component")
    raw = book.read(path)
    checked(not re.search(br"<!DOCTYPE|<!ENTITY", raw, re.IGNORECASE), "Unsupported XML declarations")
    return ElementTree.fromstring(raw)


def workbook_rows(raw, exports):
    result = {}
    with ZipFile(io.BytesIO(raw)) as book:
        names = book.namelist()
        checked(len(names) == len(set(names)) and len(names) <= 24 and
                all(not name.startswith(("/", "\\")) and ".." not in PurePosixPath(name).parts for name in names),
                "Unsafe workbook roster")
        relationships = {row["Id"]: row["Target"] for row in (item.attrib for item in xml(book, "xl/_rels/workbook.xml.rels"))
                         if row["Type"].endswith("/worksheet") and row.get("TargetMode") != "External"}
        sheets = {}
        for sheet in xml(book, "xl/workbook.xml").findall("x:sheets/x:sheet", NAMESPACES):
            sheets[sheet.attrib["name"]] = relationships[sheet.attrib[WORKBOOK_REL]].lstrip("/")
        checked(set(sheets) == {"Start Here", *(export["sourceSheet"] for export in exports.values())},
                "Worksheet roster differs")
        shared = ["".join(item.itertext()) for item in xml(book, "xl/sharedStrings.xml").findall("x:si", NAMESPACES)]
        for name, descriptor in exports.items():
            columns = descriptor["headers"]
            rows = []
            sheet = xml(book, sheets[descriptor["sourceSheet"]])
            for index, row in enumerate(sheet.findall("x:sheetData/x:row", NAMESPACES), 1):
                checked(row.attrib["r"] == str(index), "Unexpected worksheet row number")
                values = [None] * len(columns)
                used = set()
                for cell in row.findall("x:c", NAMESPACES):
                    coordinate = re.fullmatch(r"([A-Z])([1-9][0-9]*)", cell.attrib["r"])
                    checked(coordinate and int(coordinate[2]) == index, "Unexpected worksheet coordinate")
                    column = ord(coordinate[1]) - ord("A")
                    checked(column < len(values) and column not in used, "Worksheet cell outside header or repeated")
                    used.add(column)
                    checked(cell.find("x:f", NAMESPACES) is None, "Review export sheet contains a formula")
                    value = cell.findtext("x:v", default=None, namespaces=NAMESPACES)
                    kind = cell.get("t", "str")
                    checked(kind in {"s", "str", "inlineStr", "n"}, "Unrecognized review cell type")
                    if kind == "s":
                        value = shared[int(value)]
                    if kind == "inlineStr":
                        value = "".join(cell.find("x:is", NAMESPACES).itertext())
                    values[column] = value if value else None
                if index == 1:
                    checked(values == columns, "Worksheet header differs for " + name)
                else:
                    rows.append(dict(zip(columns, values, strict=True)))
            result[name] = rows
    return result


def verify_archive(path):
    checked(path.is_file() and path.stat().st_size == 42667, "Unexpected RCBS archive size")
    raw = path.read_bytes()
    checked(digest(raw) == ARCHIVE_HASH, "Unexpected RCBS archive SHA-256")
    with ZipFile(io.BytesIO(raw)) as archive:
        expected = {*EXPORTS, "import-manifest.json", "README.md", WORKBOOK}
        members = archive.infolist()
        checked(len(members) == len(expected) and {item.filename for item in members} == expected,
                "Unexpected RCBS archive member names")
        checked(sum(item.file_size for item in members) <= 256 * 1024 and
                all(not item.is_dir() and item.file_size <= 128 * 1024 for item in members), "RCBS archive limits exceeded")
        data = {name: archive.read(name) for name in expected}

    manifest = json_bytes(data["import-manifest.json"])
    checked(manifest["schemaVersion"] == 1 and manifest["reviewVersion"] == "0.1" and
            manifest["status"] == "UNAPPROVED_REVIEW_IMPORT", "Unexpected RCBS version or approval status")
    checked(manifest["reference"] == {"originalResearchDelivery": ORIGINAL, "miniDelivery": MINI},
            "Unexpected RCBS reference pin")
    checked(manifest["source"] == {"filename": WORKBOOK, "sha256": WORKBOOK_HASH, "bytes": 29922} and
            len(data[WORKBOOK]) == 29922 and digest(data[WORKBOOK]) == WORKBOOK_HASH, "Workbook identity differs")
    checked(manifest["exports"].keys() == EXPORTS.keys(), "Export manifest member roster differs")
    workbook = workbook_rows(data[WORKBOOK], manifest["exports"])
    all_ids = set()
    for name, (count, sheet, identity, checksum) in EXPORTS.items():
        descriptor = manifest["exports"][name]
        checked(descriptor["records"] == count and descriptor["sourceSheet"] == sheet and
                descriptor["sha256"] == digest(data[name]) == checksum, "Export manifest differs for " + name)
        rows = jsonl(data[name])
        checked(len(rows) == count and rows == workbook[name] and all(list(row) == descriptor["headers"] for row in rows),
                "Workbook cell values, row count or column order differ for " + name)
        for row in rows:
            checked(row[identity] and row[identity] not in all_ids, "Missing or duplicate review ID")
            all_ids.add(row[identity])
            if identity != "Canonical scope ID":
                checked(row["Owner decision"] == "Pending" and row["Qualification"] == "Not run" and
                        row["Owner changes / notes"] is None, "Unexpected review state")
                if identity == "Review ID":
                    checked(row["Evidence / run ID"] is None, "Unexpected review evidence")
    return raw, data, workbook


def record_references(row):
    field = "Original record ID(s)" if "Review ID" in row else "Source record ID(s)"
    if field in row:
        return [part.strip() for part in row[field].split(";")]
    return [row["Canonical scope ID"]]


def matches_text_checkout(raw, canonical):
    return raw == canonical or (b"\r" not in canonical and raw == canonical.replace(b"\n", b"\r\n"))


def canonical_references(rows, pinned=False):
    sources = {}
    for path in REVIEW_SOURCES:
        current = (AGENT / path).read_bytes()
        if pinned:
            original = git("show", ORIGINAL + ":laboratory/agent-native/" + path)
            checked(matches_text_checkout(current, original), "Canonical original record bytes changed: " + path)
        for index, item in enumerate(jsonl(current), 1):
            checked(item["id"] not in sources, "Duplicate original authority " + item["id"])
            sources[item["id"]] = {"path": path, "line": index, "original": ORIGINAL}

    path = AGENT / SCOPE
    if pinned:
        checked(matches_text_checkout(path.read_bytes(), git("show", ORIGINAL + ":laboratory/agent-native/" + SCOPE)),
                "Original scope file drifted")
    scopes = {row["id"]: number for number, row in enumerate(csv.DictReader(path.read_text().splitlines(), delimiter="\t"), 2)}
    checked({row["Canonical scope ID"] for row in rows["coverage-gaps.jsonl"]} == set(scopes),
            "Scope mismatch between RCBS and Campaign IX")
    sources.update({key: {"path": SCOPE, "line": value, "original": ORIGINAL} for key, value in scopes.items()})
    known = set()
    for filename, entries in rows.items():
        for row in entries:
            refs = record_references(row)
            checked(refs and all(ref in sources for ref in refs), "Missing canonical original link: " + str(refs))
            link = row.get("Source (pinned)", row.get("Source"))
            if link is not None:
                prefix = f"https://github.com/thanks-cohn/Click2Cloud/blob/{ORIGINAL}/laboratory/agent-native/"
                checked(link.startswith(prefix) and link.removeprefix(prefix) in {sources[ref]["path"] for ref in refs},
                        "Pinned source pointer differs from canonical original links")
            if filename != "coverage-gaps.jsonl":
                known.update(refs)
    return sources, known


def import_or_verify(path, admit=False):
    raw, data, rows = verify_archive(path)
    sources, authority = canonical_references(rows, pinned=True)
    proposals = {item["id"] for item in jsonl((AGENT / "campaign11/rules.jsonl").read_bytes())}
    links = json_bytes((HERE / "xi-related.json").read_bytes())
    checked(links.keys() <= authority and all(value and len(set(value)) == len(value) and set(value) <= proposals
                                              for value in links.values()), "Orphan XI proposal link")
    reviewed_domains = {ref for ref in sources if ref.startswith("IX-SCOPE-")}
    checked(len(reviewed_domains) == 20, "Incorrect original scope denominator")
    checked(git("rev-parse", ORDER + ":" + ORDER_PATH).decode().strip() == ORDER_BLOB, "Prior RCBS work order differs")
    targets = {ARCHIVE: raw, **{VERSION / name: data[name] for name in [*EXPORTS, "import-manifest.json"]}}
    for destination, payload in targets.items():
        if destination.is_file() or not admit:
            checked(destination.is_file() and destination.read_bytes() == payload,
                    "Canonical import copy differs or is absent: " + destination.name)
    if admit:
        for destination, payload in targets.items():
            destination.parent.mkdir(parents=True, exist_ok=True)
            if not destination.exists():
                with destination.open("xb") as handle:
                    handle.write(payload)
    return {"status": "PASS", "reviewVersion": "0.1", "archiveSha256": digest(raw), "workbookSha256": WORKBOOK_HASH,
            "manifestSha256": digest(data["import-manifest.json"]), "workbookBytes": 29922,
            "rows": {name: len(items) for name, items in rows.items()}, "originalRuleAndCollisionAnchors": len(authority),
            "xiLinkedOriginalAnchors": len(links),
            "ownerDecision": {"Pending": 150}, "qualification": {"Not run": 150},
            "scopeReadiness": {"Partial": 20}, "priorWorkOrder": ORDER, "priorWorkOrderBlob": ORDER_BLOB}


def saved_rows():
    return {name: jsonl((VERSION / name).read_bytes()) for name in EXPORTS}


def current_links(refs):
    x_catalog = json.loads((AGENT / "campaign10/catalog.json").read_bytes())
    historical = [row["id"] for row in x_catalog["records"] if any(link["id"] in refs for link in row["relations"])]
    review_paths = HERE / "xi-related.json"
    graph = json_bytes(review_paths.read_bytes())
    return {"localV1": historical, "xiRelatedProposals": sorted({key for ref in refs for key in graph.get(ref, [])})}


def owner_queue(rows, stream):
    writer = csv.writer(stream, delimiter="\t", lineterminator="\n")
    writer.writerow(["id", "priority", "group", "basis", "owner decision", "qualification", "original references"])
    queue = []
    for name in ("priority-collisions.jsonl", "rule-review.jsonl"):
        for row in rows[name]:
            collision = name.startswith("priority")
            group = row["Decision group"] if collision else row["Domain"]
            basis = row["Basis / gap"] if collision else row["Basis"]
            priority = 1 if collision else 2 if row["Basis"].startswith("Proposed") else 3
            queue.append([row[EXPORTS[name][2]], priority, group, basis,
                          row["Owner decision"], row["Qualification"], ";".join(record_references(row))])
    writer.writerows(sorted(queue, key=lambda row: (row[1], row[0])))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=("import", "validate", "get", "related", "queue", "workbook"))
    parser.add_argument("value", nargs="?")
    args = parser.parse_args()
    if args.command in {"import", "validate"}:
        path = Path(args.value) if args.value else ARCHIVE
        print(json.dumps(import_or_verify(path, admit=args.command == "import"), indent=2))
        return 0
    if args.command == "workbook":
        if not args.value:
            parser.error("Specify a new output XLSX path")
        _, data, _ = verify_archive(ARCHIVE)
        with Path(args.value).open("xb") as output:
            output.write(data[WORKBOOK])
        return 0
    rows = saved_rows()
    if args.command == "queue":
        owner_queue(rows, sys.stdout)
        return 0
    sources, _ = canonical_references(rows)
    selected = []
    for name, values in rows.items():
        for row in values:
            ident = row[EXPORTS[name][2]]
            refs = record_references(row)
            match = args.value == ident if args.command == "get" else args.value in refs
            if match:
                selected.append({"record": row, "sourceFile": name, "canonicalReferences": {ref: sources[ref] for ref in refs},
                                 **current_links(refs),
                                 **({"xiVentureDomain": row["Canonical scope ID"]} if name == "coverage-gaps.jsonl" else {})})
    print(json.dumps(selected, ensure_ascii=False, indent=2))
    return 0 if selected else 1


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (OSError, ValueError, KeyError, subprocess.CalledProcessError) as error:
        print(json.dumps({"status": "FAIL", "error": str(error)}), file=sys.stderr)
        raise SystemExit(2) from None
