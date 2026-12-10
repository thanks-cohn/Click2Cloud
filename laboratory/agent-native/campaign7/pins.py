"""Package parity profile for the Campaign VII identity checkpoint."""

from argparse import ArgumentParser
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from campaign6 import parity
from campaign7.conservation import INCOMING
import source_index as source

BASELINE = "60fadf284a690db606868045a1b62736b7fc0c55"
RUNTIME = "d0d2d3857811c4080af9c0c6f21cb447fb988f9c"
OPTIONS = {"handoff": INCOMING, "baseline": BASELINE, "from_version": 19, "to_version": 20}


def protected_identity(revision):
    if revision != RUNTIME:
        raise ValueError("Use the exact Campaign VII runtime")
    return parity.protected_identity(revision, **OPTIONS)


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    for argument in ("baseline", "candidate", "output"):
        parser.add_argument(argument, type=Path)
    args = parser.parse_args()
    if source.identity(args.candidate, "HEAD") != RUNTIME:
        raise SystemExit("Use the exact Campaign VII runtime checkout")
    result = parity.audit(args.baseline.resolve(), args.candidate.resolve(), args.output.resolve(),
                          handoff=INCOMING, baseline_pin=BASELINE, from_version=19, to_version=20)
    print(source.encode(result).decode(), end="")
