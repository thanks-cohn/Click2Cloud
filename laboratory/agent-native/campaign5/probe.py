"""Execute Campaign V's allowlisted synthetic scenarios through the established Linux containment."""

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
from campaign3 import probe
from campaign4 import protocol
from campaign5 import parity, review
import source_index as source

HERE = Path(__file__).resolve().parent
SCENARIOS = {
    "google-lifetime": ("same-owner", "same-owner-camera", "replacement-missing", "replacement-missing-camera",
                        "replacement-available", "expired-401", "forbidden-403", "probe-network",
                        "account-change", "explicit-logout"),
    "manifest-undo-displacement": ("undo-control", "second-failure", "second-success", "preference-control"),
    "transfer-outcomes": ("verified-precedes-throttle", "uncertain-precedes-retry", "throttled-respects-server",
                          "transient-caps-before-jitter", "revoked-precedes-auth", "unknown-partial"),
}
ANCHORS = {
    "google-lifetime": ("src/basic/lib/auth.js", "src/screenshot/connections.mjs", "extension/basic-provider-cards.mjs"),
    "manifest-undo-displacement": ("src/manifest/service.mjs", "src/persistence/current-store.mjs",
                                  "tests/fixtures/menu-manifest.mjs"),
    "transfer-outcomes": ("src/chrome/transfer-outcome.mjs", "src/chrome/local-download-service.mjs",
                          "src/chrome/local-upload-batch.mjs"),
}


def read_witnesses(raw, scenario):
    if any(len(line) > 1024 for line in raw.splitlines()) or protocol.SAFE_RAW.search(raw):
        raise ValueError("Witness bytes exceed scope")
    rows = [json.loads(line) for line in raw.splitlines()]
    if tuple(row["scenario"] for row in rows) != SCENARIOS[scenario]:
        raise ValueError("Witness membership differs from the reviewed scenario")
    allowed_fields = {
        "google-lifetime": ("scenario", "restart", "camera", "reason", "phase", "connected",
                            "preferenceChanged", "passiveCalls", "identityProbes", "tokenEvictions",
                            "savedBytesVerified"),
        "manifest-undo-displacement": ("scenario", "firstReceiptRetained", "secondState", "restarted",
                                       "beforeUndoRevision", "afterUndoRevision", "undo", "nativeCalls",
                                       "preferenceRestored"),
        "transfer-outcomes": ("scenario", "outcome", "allowsRetry", "delayMs"),
    }
    if any(set(row) != set(allowed_fields[scenario]) or any(not isinstance(value, (str, bool, int)) for value in row.values())
           for row in rows):
        raise ValueError("Witness shape differs from the reviewed scenario")
    return rows


def run(scenario, revision, output):
    if scenario not in SCENARIOS:
        raise ValueError("Select an allowlisted scenario")
    review.revision_pin(revision)
    receipt = review.STORE / "package.json"
    candidate = json.loads(receipt.read_bytes())["buildInfo"]["revision"] if receipt.is_file() else None
    if revision == candidate:
        parity.protected_identity(revision)
    elif protocol.protected_delta(revision) not in {".16", ".17"}:
        raise ValueError("Select a supported protected runtime version")
    output = protocol.external(output)
    if any(output.iterdir()):
        raise ValueError("Select a fresh external evidence directory")
    node, bwrap = (shutil.which(name) for name in ("node", "bwrap"))
    if not node or not bwrap or shutil.disk_usage(output).free < 512 * 1024**2:
        raise ValueError("Node, Bubblewrap and at least 512 MiB free are required")
    result = {"schemaVersion": 1, "scenario": scenario, "revision": revision, "tree": source.git(
        "rev-parse", revision + "^{tree}").decode().strip(),
        "status": "BLOCKED", "evidenceTier": "AGENT_CONTROLLED", "checks": SCENARIOS[scenario],
        "sourceBlobs": {path: source.git("rev-parse", revision + ":" + path).decode().strip() for path in ANCHORS[scenario]},
        "inputHashes": {}, "observations": [], "restoration": {"before": None, "after": None, "removed": False}}
    raw_path = output / "raw.txt"
    with tempfile.TemporaryDirectory(prefix="fixture-", dir=output) as work:
        stage = Path(work)
        try:
            result["provenance"] = probe.prepare(stage, "provider-proof", revision, [], tap=True)
            for src, name in ((HERE / "observe.mjs", "campaign-v-observe.mjs"),
                              (probe.HERE / "fixture.mjs", "campaign-v-current.mjs")):
                data = src.read_bytes()
                result["inputHashes"][name] = sha256(data).hexdigest()
                (stage / "tests" / name).write_bytes(data)
            result["inputHashes"]["runner"] = sha256(Path(__file__).read_bytes()).hexdigest()
            result["restoration"]["before"] = probe.tree_digest(stage)
            args = [bwrap, "--unshare-net", "--unshare-pid", "--die-with-parent", "--ro-bind", "/usr", "/usr",
                    "--symlink", "usr/lib", "/lib", "--symlink", "usr/lib64", "/lib64", "--symlink", "usr/bin", "/bin",
                    "--ro-bind", str(Path(node).resolve()), "/node", "--ro-bind", work, "/fixture", "--dev", "/dev",
                    "--proc", "/proc", "--dir", "/tmp", "--clearenv", "--setenv", "HOME", "/tmp", "--chdir", "/fixture",
                    "--", "/usr/bin/python3", "-I", "-c", probe.PAYLOAD, "--permission", "--allow-fs-read=/fixture",
                    "--max-old-space-size=384", "--disallow-code-generation-from-strings", "tests/campaign-v-observe.mjs", scenario]
            with raw_path.open("xb") as handle, subprocess.Popen(
                    args, stdin=subprocess.DEVNULL, stdout=handle, stderr=handle,
                    preexec_fn=probe.limits, start_new_session=True) as child:
                try:
                    result["exit"] = child.wait(timeout=probe.BUDGET["seconds"])
                finally:
                    if child.poll() is None:
                        os.killpg(child.pid, signal.SIGKILL)
                        child.wait()
            if result["exit"] == 0:
                result["observations"] = read_witnesses(raw_path.read_bytes(), scenario)
                result["status"] = "PASS"
            else:
                result["status"] = "INCONCLUSIVE"
                result["reason"] = "Fixture assertions or isolation failed. Inspect bounded raw evidence."
        except (OSError, ValueError, KeyError, subprocess.SubprocessError, KeyboardInterrupt) as error:
            result["reason"] = type(error).__name__ + ": " + str(error)[:240]
        finally:
            result["restoration"]["after"] = probe.tree_digest(stage)
    result["restoration"]["removed"] = not stage.exists()
    if result["restoration"]["before"] != result["restoration"]["after"] or not result["restoration"]["removed"]:
        result["status"] = "BLOCKED"
        result["reason"] = "Restoration could not be verified"
    if raw_path.is_file():
        result["rawSha256"] = sha256(raw_path.read_bytes()).hexdigest()
    (output / "evidence.json").write_bytes(source.encode(result))
    return result


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("scenario", choices=SCENARIOS)
    cli.add_argument("--revision", required=True)
    cli.add_argument("--output", required=True, type=Path)
    args = cli.parse_args()
    result = run(args.scenario, args.revision, args.output)
    print(source.encode(result).decode(), end="")
    return 0 if result["status"] == "PASS" else 1


if __name__ == "__main__":
    raise SystemExit(main())
