"""Run the two exact Campaign VIII characterization profiles in the existing containment."""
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
import source_index as source

HERE = Path(__file__).resolve().parent
PINS = {
    "base-v4": ("fd22de6fd0573eeca6cdcff5d2dfd4112d146cc4", "e7d0098c263f8e10e93a6cf444acfb5a1fa1f1c7"),
    "1.0.20": ("d0d2d3857811c4080af9c0c6f21cb447fb988f9c", "1c5db42cb8473e5096b4754efb012dcfa467e409"),
}
SUITES = {
    "logic": ("probe.mjs", {"probe.mjs": "tests/campaign-viii-probe.mjs",
                            "scenarios.json": "tests/campaign-viii-scenarios.json"}),
    "profiles": ("profiles.mjs", {"profiles.mjs": "tests/campaign-viii-profiles.mjs",
                                  "profiles.json": "tests/campaign-viii-profiles.json"}),
}


def run(profile, output, suite="logic"):
    if platform.system() != "Linux":
        raise probe.legacy.UnsupportedPlatform("Replay requires Linux containment")
    node, bwrap = (shutil.which(name) for name in ("node", "bwrap"))
    if not node or not bwrap or not Path("/usr/bin/python3").is_file():
        raise ValueError("Replay requires Node, Bubblewrap and system Python")
    output = protocol.external(output)
    if any(output.iterdir()) or shutil.disk_usage(output).free < 512 * 1024**2:
        raise ValueError("Use a fresh external output directory with at least 512 MiB free")
    revision, tree = PINS[profile]
    if source.git("rev-parse", revision + "^{tree}").decode().strip() != tree:
        raise ValueError("Unexpected runtime tree")
    raw = output / "raw.json"
    entry, copies = SUITES[suite]
    scripts = {name: sha256((HERE / name).read_bytes()).hexdigest() for name in copies}
    with TemporaryDirectory(prefix="redown-viii-", dir=output) as disposable:
        stage = Path(disposable)
        dependency = probe.prepare(stage, "campaign-viii", revision, [], tap=True)
        for name, target in copies.items():
            path = stage / target
            with path.open("xb") as newly_staged:
                newly_staged.write((HERE / name).read_bytes())
        before = probe.tree_digest(stage)
        try:
            invocation = [copies[entry], profile]
            with raw.open("xb") as log:
                executed = subprocess.run(probe.sandbox_command(bwrap, node, stage, invocation), stdin=subprocess.DEVNULL,
                                          stdout=log, stderr=subprocess.STDOUT, preexec_fn=probe.limits,
                                          timeout=probe.BUDGET["seconds"])
            exit_code = executed.returncode
        except subprocess.TimeoutExpired:
            exit_code = 124
        after = probe.tree_digest(stage)
    digest = sha256(raw.read_bytes()).hexdigest()
    result = {
        "schemaVersion": 1, "profile": profile, "revision": revision, "tree": tree,
        "status": "PASS" if exit_code == 0 and before == after and not stage.exists() else "FAIL",
        "exit": exit_code, "observedAtUtc": datetime.now(UTC).isoformat(timespec="seconds"),
        "node": subprocess.check_output([node, "--version"], text=True, timeout=5).strip(),
        "platform": platform.system(), "fixtureInputs": dependency, "instrumentSha256": scripts,
        "rawSha256": digest, "network": "Linux private namespace and seccomp socket denial",
        "limits": probe.BUDGET, "invocation": invocation, "restoration": {"before": before, "after": after, "removed": not stage.exists()},
    }
    if result["status"] == "PASS":
        result["observations"] = json.loads(raw.read_bytes())
    (output / "receipt.json").write_bytes(source.encode(result))
    return result


def main():
    cli = ArgumentParser(description=__doc__)
    cli.add_argument("profile", choices=PINS)
    cli.add_argument("output", type=Path)
    cli.add_argument("--suite", choices=SUITES, default="logic")
    args = cli.parse_args()
    try:
        result = run(args.profile, args.output, args.suite)
    except (OSError, ValueError, subprocess.SubprocessError) as error:
        result = {"status": getattr(error, "code", "BLOCKED"), "error": str(error)}
    print(source.encode(result).decode(), end="")
    return 0 if result["status"] == "PASS" else 3


if __name__ == "__main__":
    raise SystemExit(main())
