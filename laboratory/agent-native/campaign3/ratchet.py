"""Report identical-scope Git divergence denominators and progress at explicit checkpoints."""

import argparse
from collections import Counter
import gzip
import json
from pathlib import Path
import re
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from campaign2 import capabilities as caps, refresh
from campaign3 import delta, discovery, pins
import source_index as source


def summarize(delivery):
    delta.assert_base()
    catalog = refresh.profiles()
    runtime = catalog["current"]["revision"]
    if not re.fullmatch(r"[0-9a-f]{40}", delivery) or source.identity(source.ROOT, delivery) != delivery:
        raise ValueError("Specify a full immutable delivery commit")
    pins.protected_delta(delivery)
    families = caps.read(source.HERE / "change-families.json")["families"]
    ranges = {
        "baseToIncomingRuntime": (pins.BASE, pins.RUNTIME),
        "baseToIncomingDelivery": (pins.BASE, pins.INCOMING),
        "baseToCandidateRuntime": (pins.BASE, runtime),
        "baseToCandidateDelivery": (pins.BASE, delivery),
        "incomingToCandidateRuntime": (pins.RUNTIME, runtime),
        "incomingToCandidateDelivery": (pins.INCOMING, delivery),
    }
    inventories = {}
    comparisons = {}
    for key, (before, after) in ranges.items():
        rows = delta.inventory(before, after, families)
        inventories[key] = rows
        comparisons[key] = delta.summary(before, after, rows)
    comparison_slice = inventories["baseToCandidateRuntime"]
    mechanisms = discovery.attach_delta(comparison_slice, runtime)
    reviewed_hunks = sorted({hunk for row in mechanisms for hunk in row.get("hunks", [])})
    store = source.HERE / catalog["current"]["store"]
    model = source.read_index(store / "source-index.json.gz")
    legacy = source.read_index(source.HERE / catalog["campaign-ii"]["store"] / "source-index.json.gz")
    unresolved = [row for row in model["facts"] if row[6] == "unresolved"]
    doc_model = source.read_index(store / "documentation.json.gz")
    docs = doc_model["documents"]
    intake = json.loads(gzip.decompress(refresh.OUTPUTS["intake"].read_bytes()))
    return {"schemaVersion": 1, "source": runtime, "delivery": delivery, "comparisons": comparisons,
            "runtimeDispositions": {key: len(value) for key, value in delta.dispositions(
                inventories["baseToIncomingRuntime"], comparison_slice).items()},
            "deliveryDispositions": {key: len(value) for key, value in delta.dispositions(
                inventories["baseToIncomingDelivery"], inventories["baseToCandidateDelivery"]).items()},
            "mechanisms": mechanisms, "campaignReviewCounts": {"sourceTraced": len(mechanisms),
                "independentlyControlledSlices": sum(row["status"] == "controlled-slice" for row in mechanisms),
                "explicitlyReviewedHunks": reviewed_hunks, "installedOrLive": 0},
            "legacySource": {"incomingFacts": len(legacy["facts"]), "candidateFacts": len(model["facts"]),
                "relationshipSites": sum(row[1] in source.RELATIONS for row in model["facts"]),
                "unresolvedSites": len(unresolved), "unresolvedByKind": dict(Counter(row[1] for row in unresolved))},
            "documentation": {"total": len(docs), "reviewed": sum(row["reviewDepth"] != "inventory only" for row in docs),
                "pendingIssueIntake": sum(row["status"] == "pending-claim-review" for row in intake["records"])},
            "limits": "Git path/hunk inventory is complete at the listed commits. Mechanism tracing is incremental. Copy detection is similarity-based and does not attest to semantic identity."}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--delivery", required=True)
    args = parser.parse_args()
    print(source.encode(summarize(args.delivery)).decode(), end="")
