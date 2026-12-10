"""Run the pinned appearance and Local save matrix in the existing offline Linux sandbox."""

import argparse
from hashlib import sha256
import json
import os
from pathlib import Path
import shutil
import signal
import subprocess
import sys
import tempfile

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from campaign3 import pins, probe
from campaign4 import protocol
from campaign5 import review
import source_index as source

HERE = Path(__file__).resolve().parent
BASE18 = "7a8ca6c6582b84f324e2f1751048a42cc224450e"
ANCHORS = ("extension/background.mjs", "src/persistence/operational-recovery.mjs",
           "src/persistence/current-store.mjs", "src/persistence/recovery-manifest.mjs",
           "src/aesthetic/host.mjs", "src/chrome/local-save-downloads.mjs", "src/api/service.mjs")
SCENARIOS = ("virgin", "missing", "corrupt", "ordered", "packaged-valid", "intact-valid", "intact-corrupt",
             "missing-handler", "read-error", "named-quota", "plain-quota", "dom-quota", "dropped", "write-race",
             "delayed", "deadline", "partial-save")
FOLLOW_UP = ("submitted-write",)


def snapshot(stage):
    modes = [(path.relative_to(stage).as_posix(), path.lstat().st_mode & 0o7777)
             for path in sorted(stage.rglob("*")) if path.is_file()]
    return {"treeSha256": probe.tree_digest(stage), "modesSha256": sha256(source.encode(modes)).hexdigest()}


def run(revision, output, cases):
    review.revision_pin(revision)
    if revision != pins.BASE and protocol.protected_delta(revision) not in {".17", ".18", ".19", ".20", ".21"}:
        raise ValueError("Select a reviewed recovery runtime")
    output = protocol.external(output)
    if any(output.iterdir()):
        raise ValueError("Select a fresh external evidence directory")
    node, bwrap = (shutil.which(name) for name in ("node", "bwrap"))
    script = HERE / "recovery.mjs"
    result = {
        "schemaVersion": 1, "instrument": "VI-P0-appearance",
        "revision": revision, "tree": source.git("rev-parse", revision + "^{tree}").decode().strip(),
        "status": "BLOCKED", "tier": "AGENT_CONTROLLED", "cases": cases, "runs": [],
        "network": "Private network namespace and seccomp socket denial. Only one synthetic source may return bytes.",
        "sourceBlobs": {path: source.git("rev-parse", f"{revision}:{path}").decode().strip() for path in ANCHORS},
        "instrumentHashes": {path.name: sha256(path.read_bytes()).hexdigest()
                             for path in (script, Path(__file__), Path(probe.__file__))},
        "ownerProfileUsed": False, "sourcePatches": [], "restoration": {},
    }
    if not node or not bwrap or shutil.disk_usage(output).free < 512 * 1024**2:
        result["reason"] = "Node, Bubblewrap and at least 512 MiB free are required"
    else:
        result["node"] = subprocess.check_output([node, "-v"], text=True, timeout=5).strip()
        with tempfile.TemporaryDirectory(prefix="p0-", dir=output) as path:
            stage = Path(path)
            try:
                result["fixture"] = probe.prepare(stage, "provider-proof", revision, [], tap=True)
                shutil.copyfile(script, stage / "tests/campaign-vi-recovery.mjs")
                result["restoration"]["before"] = snapshot(stage)
                for case in cases:
                    raw = output / (case + ".txt")
                    command = probe.sandbox_command(bwrap, node, stage, ["tests/campaign-vi-recovery.mjs", case])
                    row = {"id": case, "status": "FAIL"}
                    with raw.open("xb") as handle, subprocess.Popen(
                            command, stdin=subprocess.DEVNULL, stdout=handle, stderr=handle,
                            preexec_fn=probe.limits, start_new_session=True) as child:
                        try:
                            row["exit"] = child.wait(timeout=12)
                        except subprocess.TimeoutExpired:
                            row["status"] = "INCONCLUSIVE"
                            row["reason"] = "Timed out after 12 seconds"
                        finally:
                            if child.poll() is None:
                                os.killpg(child.pid, signal.SIGKILL)
                                child.wait()
                    data = raw.read_bytes()
                    row["rawSha256"] = sha256(data).hexdigest()
                    if row.get("exit") == 0 and len(data) <= 4096 and not protocol.SAFE_RAW.search(data):
                        observed = json.loads(data)
                        if observed["scenario"] != case or observed["unexpected"] != 0:
                            raise ValueError("Unexpected witness identity or effects")
                        row.update(status="PASS", observation=observed)
                    result["runs"].append(row)
                result["status"] = "PASS" if all(row["status"] == "PASS" for row in result["runs"]) else "FAIL"
            except (OSError, ValueError, KeyError, subprocess.SubprocessError, KeyboardInterrupt) as error:
                result["reason"] = f"{type(error).__name__}: {str(error)[:220]}"
            finally:
                result["restoration"]["after"] = snapshot(stage)
        result["restoration"]["removed"] = not stage.exists()
        if not result["restoration"].get("before") or result["restoration"]["before"] != result["restoration"]["after"] or stage.exists():
            result.update(status="BLOCKED", reason="Disposable fixture parity or removal could not be verified")
    (output / "evidence.json").write_bytes(source.encode(result))
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--revision", required=True)
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--case", choices=(*SCENARIOS, *FOLLOW_UP))
    args = parser.parse_args()
    result = run(args.revision, args.output, (args.case,) if args.case else SCENARIOS)
    print(source.encode(result).decode(), end="")
    return 0 if result["status"] == "PASS" else 1


if __name__ == "__main__":
    raise SystemExit(main())
