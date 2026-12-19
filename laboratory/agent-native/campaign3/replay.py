"""Run one bounded, explicitly selected two-stage recipe."""

import argparse
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from campaign3 import probe, witness
import source_index as source

CHAINS = {
    "manifest": ("manifest-readback", "manifest-replay", "gui:manifest:fixture-apply"),
    "native": ("native-identity", "native-delivery", "fixture-remote"),
}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("chain", choices=CHAINS)
    parser.add_argument("--revision", required=True)
    parser.add_argument("--evidence-dir", required=True, type=Path)
    args = parser.parse_args()
    first, second, operation = CHAINS[args.chain]
    root = args.evidence_dir.resolve(strict=True)
    if source.ROOT in (root, *root.parents) or any(root.iterdir()):
        parser.error("Supply an empty external evidence directory")
    qualified = []
    for stage in (first, second):
        path = root / stage
        path.mkdir()
        probe.run(stage, args.revision, path)
        record = witness.verify(path, stage)
        if record["revision"] != args.revision or any(row["operation"] != operation for row in record["observations"]):
            raise ValueError("Fixture revision or scoped correlation does not match")
        qualified.append(record["id"])
    report = {"chain": args.chain, "revision": args.revision, "validated": qualified,
              "correlation": operation, "scope": "Scenario identity across runs; native operation identity is verified inside each run."}
    (root / "chain.json").write_bytes(source.encode(report))
    print(source.encode(report).decode(), end="")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
