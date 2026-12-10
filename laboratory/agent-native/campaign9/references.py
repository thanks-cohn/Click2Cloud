"""Generate the pinned IX golden-reference and Base v4 comparisons."""

from argparse import ArgumentParser
from hashlib import sha256
import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from campaign2 import extract
from campaign3 import delta
from campaign9 import pins
import source_index as source

COMMON = ("src/", "extension/", "right2cloud-module/src/", "scripts/build-extension.mjs")
SUPPORT = ("scripts/", "tests/", "right2cloud-module/", ".github/", "package.json", "package-lock.json",
           ".gitattributes", ".gitignore", "wrangler.toml")


def compare(base, head, selected):
    left, right = ({p: e for p, e in extract.inventory(revision).items() if p.startswith(selected)}
                   for revision in (base, head))
    changed = {p: [left.get(p), right.get(p)] for p in sorted(left.keys() | right.keys())
               if left.get(p) != right.get(p)}
    return {"leftCount": len(left), "rightCount": len(right), "exactCommon": len(left) - len(changed.keys() & left.keys()),
            "changed": changed}


def review():
    delta.assert_base()
    for revision, tree in pins.TREES.items():
        if source.git("rev-parse", revision + "^{tree}").decode().strip() != tree:
            raise ValueError("Tree differs for " + revision)
    ancestry = {}
    for before, after in [(pins.BASE, pins.GOLDEN_UX), (pins.GOLDEN_UX, pins.GOLDEN_ENGINEERING),
                          (pins.GOLDEN_ENGINEERING, pins.QUALIFICATION), (pins.QUALIFICATION, pins.AUDITED_KNOWLEDGE),
                          (pins.AUDITED_KNOWLEDGE, pins.INCOMING), (pins.INCOMING, pins.AUTHORITY)]:
        ancestry[before + ".." + after] = source.git("merge-base", before, after).decode().strip() == before
    if not all(ancestry.values()):
        raise ValueError("Unexpected golden-reference ancestry")
    carrier = compare(pins.INCOMING, pins.AUTHORITY, ("",))
    if set(carrier["changed"]) != set(pins.IMPORTS):
        raise ValueError("Unexpected carrier files")
    common = compare(pins.GOLDEN_UX, pins.GOLDEN_ENGINEERING, COMMON)
    if (common["leftCount"], common["rightCount"], common["exactCommon"], set(common["changed"])) != (
            360, 360, 358, {"extension/manifest.json", "src/build-info.mjs"}):
        raise ValueError("Unexpected common golden tree scope")
    support = compare(pins.GOLDEN_UX, pins.GOLDEN_ENGINEERING, SUPPORT)
    locks = [json.loads(source.git("show", rev + ":package-lock.json"))
             for rev in (pins.GOLDEN_UX, pins.GOLDEN_ENGINEERING)]
    for lock in locks:
        del lock["version"], lock["packages"][""]["version"]
    if locks[0] != locks[1]:
        raise ValueError("Golden lockfiles differ beyond root product identity")
    negative_tree = source.git("rev-parse", pins.REJECTED + "^{tree}").decode().strip()
    design_data = {path: sha256(source.git("show", pins.ENDURANCE_DESIGN + ":" + path)).hexdigest()
                   for path in ("laboratory/automation-7-day-certified/README.md",
                                "laboratory/automation-7-day-certified/plan.json")}
    return {"schemaVersion": 1, "trees": pins.TREES, "ancestry": ancestry, "authorityDelta": carrier["changed"],
            "goldenRuntimeTree": common, "goldenBuildTestAndRepositoryInputs": support,
            "goldenLockOnlyRootVersionsDiffer": True,
            "negativeReference": {"revision": pins.REJECTED, "tree": negative_tree},
            "enduranceDesign": {"revision": pins.ENDURANCE_DESIGN, "sha256": design_data}}


def ratchet(revision):
    families = json.loads((source.HERE / "change-families.json").read_bytes())["families"]
    pairs = {"baseToGoldenUX": (pins.BASE, pins.GOLDEN_UX),
             "baseToGoldenEngineering": (pins.BASE, pins.GOLDEN_ENGINEERING),
             "baseToIncoming": (pins.BASE, pins.INCOMING),
             "baseToAuditedCheckpoint": (pins.BASE, revision),
             "incomingToAuditedCheckpoint": (pins.INCOMING, revision),
             "baseToRejected": (pins.BASE, pins.REJECTED)}
    rows = {name: delta.inventory(*pair, families) for name, pair in pairs.items()}
    return {"schemaVersion": 1, "summaries": {key: delta.summary(*pair, rows[key]) for key, pair in pairs.items()},
            "dispositions": delta.dispositions(rows["baseToIncoming"], rows["baseToAuditedCheckpoint"]),
            "rows": rows}


def main():
    cli = ArgumentParser(description=__doc__)
    cli.add_argument("action", choices=("compare", "ratchet"))
    cli.add_argument("output", type=Path)
    cli.add_argument("--revision", default="HEAD")
    args = cli.parse_args()
    value = review() if args.action == "compare" else ratchet(source.identity(source.ROOT, args.revision))
    with args.output.open("xb") as handle:
        handle.write(extract.pack(value) if args.output.suffix == ".gz" else source.encode(value))
    print(source.encode(value.get("summaries", value)).decode(), end="")


if __name__ == "__main__":
    main()
