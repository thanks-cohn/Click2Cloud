"""Reconcile Campaign VI net Git changes with exact Base v4 and .18 identities."""

from argparse import ArgumentParser
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from campaign2 import capabilities, extract
from campaign3 import delta, pins
from campaign5 import review
from campaign6 import parity
import source_index as source


def audit(runtime, audited_knowledge):
    delta.assert_base()
    _, metadata = parity.protected_identity(runtime)
    review.revision_pin(audited_knowledge)
    if source.git("merge-base", runtime, audited_knowledge).decode().strip() != runtime:
        raise ValueError("The audited knowledge checkpoint must descend from the runtime")
    families = capabilities.read(source.HERE / "change-families.json")["families"]
    pins_to_compare = {
        "baseToIncomingRuntime": (pins.BASE, parity.BASELINE),
        "baseToIncomingHandoff": (pins.BASE, parity.HANDOFF),
        "baseToRuntime": (pins.BASE, runtime),
        "baseToAuditedKnowledge": (pins.BASE, audited_knowledge),
        "incomingHandoffToAuditedKnowledge": (parity.HANDOFF, audited_knowledge),
        "incomingRuntimeToVersionCommit": (parity.BASELINE, runtime),
    }
    rows = {key: delta.inventory(before, after, families) for key, (before, after) in pins_to_compare.items()}
    summaries = {key: delta.summary(before, after, rows[key]) for key, (before, after) in pins_to_compare.items()}
    # Compare exact parent and child blobs in the incoming-to-current candidate inventory.
    identity_paths = {item["path"]: item for item in metadata}
    version_hunks = []
    for row in rows["incomingRuntimeToVersionCommit"]:
        item = identity_paths.get(row["newPath"])
        if item and (row["oldBlob"], row["newBlob"]) == (item["beforeBlob"], item["afterBlob"]):
            version_hunks.extend(hunk["id"] for hunk in row["hunks"])
    linked = {}
    for path in ("extension/background.mjs", "src/persistence/operational-recovery.mjs",
                 "src/persistence/current-store.mjs", "src/persistence/recovery-manifest.mjs",
                 "src/aesthetic/host.mjs", "src/chrome/local-save-downloads.mjs"):
        before, after = (source.git("rev-parse", f"{rev}:{path}").decode().strip() for rev in (pins.BASE, runtime))
        if before != after:
            raise ValueError("Appearance lineage needs renewed source comparison: " + path)
        linked[path] = before
    return {"schemaVersion": 1, "auditedKnowledge": audited_knowledge, "runtime": runtime,
            "summary": summaries, "rows": rows,
            "dispositions": delta.dispositions(rows["baseToIncomingHandoff"], rows["baseToAuditedKnowledge"]),
            "explainedIdentityHunks": version_hunks,
            "appearanceInvariantBlobs": linked,
            "appearanceFirstIntroduction": "26f73e4e22df0e5ab973439629ac0ff40f831f02",
            "scope": "Git accounting is exhaustive for the six exact pairs. Hunk inventories and overlap with a family do not establish mechanism understanding."}


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--runtime", required=True)
    parser.add_argument("--knowledge", required=True)
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()
    payload = audit(args.runtime, args.knowledge)
    with args.output.open("xb") as output:
        output.write(extract.pack(payload))
    print(source.encode({"summary": payload["summary"], "explainedIdentityHunks": payload["explainedIdentityHunks"]}).decode(), end="")
