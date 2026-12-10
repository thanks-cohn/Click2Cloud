"""Check finite Campaign IX admissions against the exact completed .21 delivery."""

from argparse import ArgumentParser
from collections import Counter
import gzip
import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from campaign2 import extract
from campaign8 import conservation as inherited
from campaign9 import knowledge, pins
import source_index as source

HERE = Path(__file__).resolve().parent
ADMISSION = HERE / "admission.json"
MANIFEST = knowledge.EVIDENCE / "incoming-manifest.json.gz"
PROTECTED = ("src/", "extension/", "right2cloud-module/", "tests/", "scripts/", ".github/")
ROOT_PROTECTED = {"package.json", "package-lock.json", ".gitattributes", "wrangler.toml"}


def check_admissions(revision, baseline, final, data):
    if (data["schemaVersion"], data["incoming"], data["carrier"], data["runtime"]) != (
            1, pins.INCOMING, pins.AUTHORITY, pins.GOLDEN_ENGINEERING):
        raise ValueError("Wrong IX authority or retained runtime")
    entries = data["entries"]
    for row in entries:
        path = row["path"]
        if (row["documentation"] not in final or not row["reason"]
                or set(row["recordIds"]) - data["subjects"].keys()
                or row["applicability"] != pins.GOLDEN_ENGINEERING or not row["format"]
                or row["newSha256"] is None and path != ADMISSION.relative_to(source.ROOT).as_posix()):
            raise ValueError("Missing documentation, expected evidence or applicability for " + path)
    if source.git("merge-base", revision, pins.INCOMING).decode().strip() != pins.INCOMING:
        raise ValueError("Unexpected incoming ancestry")
    if source.git("rev-list", "--merges", f"{pins.INCOMING}..{revision}").strip():
        raise ValueError("Unexpected merge")
    changed = {path for path in baseline.keys() | final.keys() if baseline.get(path) != final.get(path)}
    if any(path.startswith(PROTECTED) or path in ROOT_PROTECTED for path in changed):
        raise ValueError("Protected bytes or modes changed from .21 delivery")
    carrier = extract.inventory(pins.AUTHORITY)
    if compare_paths(baseline, carrier) != set(pins.IMPORTS) or any(final.get(p) != carrier[p] for p in pins.IMPORTS):
        raise ValueError("Unexpected carrier delta or import bytes")
    if source.git("merge-base", revision, pins.AUTHORITY).decode().strip() != pins.INCOMING:
        raise ValueError("Carrier history entered delivery")
    return inherited.compare(baseline, final, entries, incoming=pins.INCOMING)


def compare_paths(left, right):
    return {path for path in left.keys() | right.keys() if left.get(path) != right.get(path)}


def reconcile(revision):
    baseline, current = map(extract.inventory, (pins.INCOMING, revision))
    frozen = json.loads(gzip.decompress(MANIFEST.read_bytes()))
    expected = {row[0]: tuple(row[1:5]) for row in frozen["rows"]}
    if (frozen["tree"], frozen["revision"], len(frozen["rows"]), expected) != (
            pins.TREES[pins.INCOMING], pins.INCOMING, len(baseline), baseline):
        raise ValueError("Frozen incoming .21 inventory changed")
    path = ADMISSION.relative_to(source.ROOT).as_posix()
    if ADMISSION.read_bytes() != source.git("show", revision + ":" + path):
        raise ValueError("IX admissions require a committed review tree")
    data = json.loads(ADMISSION.read_bytes())
    unmatched = check_admissions(revision, baseline, current, data)
    historical = inherited.reconcile(pins.INCOMING)
    if historical["unmatched"]:
        raise ValueError("Frozen VIII conservation no longer passes")
    return {"schemaVersion": 1, "incoming": pins.INCOMING, "checkedRevision": revision,
            "carrier": pins.AUTHORITY, "incomingPaths": len(baseline), "finalPaths": len(current),
            "byteAndModeIdentical": len(baseline.keys() - compare_paths(baseline, current)),
            "baselineDispositions": dict(Counter(row[5] for row in frozen["rows"])),
            "opaqueArchives": sum(row[7]["format"] == "opaque" and "sha256" in row[7] for row in frozen["rows"]),
            "pathAdmissions": len(data["entries"]), "unmatched": unmatched,
            "historicalVIII": {"revision": pins.INCOMING, "unmatched": historical["unmatched"]},
            "proof": knowledge.inspect()}


def main():
    cli = ArgumentParser(description=__doc__)
    cli.add_argument("action", choices=("freeze", "check"))
    cli.add_argument("--revision", default="HEAD")
    cli.add_argument("--output", type=Path)
    args = cli.parse_args()
    if args.action == "freeze":
        result = inherited.freeze(incoming=pins.INCOMING)
        brief = {key: result[key] for key in ("revision", "tree")}
        brief["paths"] = len(result["rows"])
    else:
        result = brief = reconcile(source.identity(source.ROOT, args.revision))
    if args.output:
        with args.output.open("xb") as handle:
            handle.write(extract.pack(result) if args.output.suffix == ".gz" else source.encode(result))
    print(source.encode(brief).decode(), end="")
    return int(bool(brief.get("unmatched")))


if __name__ == "__main__":
    raise SystemExit(main())
