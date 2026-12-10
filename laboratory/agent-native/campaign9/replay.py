"""Replay the frozen Local and Google schedules against an exact golden pin."""

from argparse import ArgumentParser
from datetime import datetime, UTC
from hashlib import sha256
import json
from pathlib import Path
import platform
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from campaign3 import probe
from campaign4 import protocol
from campaign9 import pins
import source_index as source

HERE = Path(__file__).resolve().parent
PROFILES = {"golden-ux": pins.GOLDEN_UX, "golden-engineering": pins.GOLDEN_ENGINEERING}
FILES = {"probe.mjs": "tests/campaign-ix-probe.mjs", "vectors.json": "tests/campaign-ix-vectors.json"}


def run(profile, output):
    node, bwrap = (shutil.which(name) for name in ("node", "bwrap"))
    if platform.system() != "Linux" or not node or not bwrap:
        raise ValueError("Replay requires Linux, Node, Bubblewrap and system Python")
    output = protocol.external(output)
    if any(output.iterdir()) or shutil.disk_usage(output).free < 512 * 1024**2:
        raise ValueError("Use a fresh external directory with at least 512 MiB free")
    revision = PROFILES[profile]
    tree = source.git("rev-parse", revision + "^{tree}").decode().strip()
    if tree != pins.TREES[revision]:
        raise ValueError("Golden replay tree differs")
    log = output / "raw.jsonl"
    instruments = {name: (HERE / name).read_bytes() for name in FILES}
    with TemporaryDirectory(prefix="redown-ix-", dir=output) as disposable:
        stage = Path(disposable)
        dependency = probe.prepare(stage, "campaign-ix", revision, [], tap=True)
        for name, path in FILES.items():
            with (stage / path).open("xb") as handle:
                handle.write(instruments[name])
        before = probe.tree_digest(stage)
        try:
            with log.open("xb") as handle:
                result = subprocess.run(probe.sandbox_command(bwrap, node, stage, [FILES["probe.mjs"]]),
                                        stdin=subprocess.DEVNULL, stdout=handle, stderr=subprocess.STDOUT,
                                        timeout=probe.BUDGET["seconds"], preexec_fn=probe.limits)
            exit_code = result.returncode
        except subprocess.TimeoutExpired:
            exit_code = 124
        after = probe.tree_digest(stage)
    raw = log.read_bytes()
    try:
        rows = json.loads(raw)
    except (UnicodeError, ValueError):
        rows = None
    return {
        "schemaVersion": 1, "profile": profile, "revision": revision, "tree": tree,
        "observedAtUtc": datetime.now(UTC).isoformat(timespec="seconds"),
        "environment": {"platform": platform.platform(), "node": subprocess.check_output([node, "--version"],
                        text=True, timeout=5).strip(), "network": "private PID/network and seccomp socket denial"},
        "status": "PASS" if exit_code == 0 and before == after and not stage.exists() else "FAIL",
        "exit": exit_code, "limits": probe.BUDGET, "fixtureInputs": dependency,
        "instrumentSha256": {name: sha256(data).hexdigest() for name, data in instruments.items()},
        "rawSha256": sha256(raw).hexdigest(), "observations": rows,
        "restoration": {"before": before, "after": after, "removed": not stage.exists()},
    }


def main():
    cli = ArgumentParser(description=__doc__)
    cli.add_argument("profile", choices=PROFILES)
    cli.add_argument("output", type=Path)
    args = cli.parse_args()
    try:
        receipt = run(args.profile, args.output)
        (args.output / "receipt.json").write_bytes(source.encode(receipt))
    except (ValueError, OSError, subprocess.SubprocessError) as error:
        receipt = {"status": "BLOCKED", "error": str(error)}
    print(source.encode(receipt).decode(), end="")
    return 0 if receipt["status"] == "PASS" else 3


if __name__ == "__main__":
    raise SystemExit(main())
