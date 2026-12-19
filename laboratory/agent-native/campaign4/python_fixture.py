"""Replay three named Python client checks in the pinned historical simulation."""

import argparse
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import time

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from campaign4 import protocol
from campaign2 import extract
from campaign3 import probe
import source_index as source

SCOPE = "11.25.2026/live-python-lab/streaming-reference"
CASES = (
    "test_client.ClientTests.test_identical_client_scenarios_across_adapters",
    "test_client.ClientTests.test_denial_limits_and_cli",
    "test_client.ClientTests.test_timeout_closes_without_replay",
)


def run(directory, *, transport=False):
    directory = protocol.external(directory)
    if any(directory.iterdir()):
        raise ValueError("Use an empty external evidence directory")
    node, bubblewrap = shutil.which("node"), shutil.which("bwrap")
    revision = protocol.RUNTIME
    start = time.monotonic()
    row = {"schemaVersion": 1, "scenario": "archived-python-client", "runtime": revision,
           "acquisition": "AGENT_CONTROLLED", "tier": "historical-controlled",
           "scope": SCOPE, "selectedTests": ("synthetic transport and readback",) if transport else CASES, "status": "BLOCKED",
           "limits": {"seconds": 35, "fixtureBytes": 16 * 1024**2, "outputBytes": 1024**2, "concurrency": 1}}
    try:
        if not node or not bubblewrap or shutil.disk_usage(directory).free < 128 * 1024**2:
            raise ValueError("Linux Bubblewrap, Node and 128 MiB external disk are required")
        files = {path: item for path, item in extract.inventory(revision).items() if path.startswith(SCOPE + "/")}
        if not files or any(item[:2] not in (("100644", "blob"), ("100755", "blob")) for item in files.values()):
            raise ValueError("Unexpected archived fixture scope")
        if sum(item[3] for item in files.values()) > row["limits"]["fixtureBytes"]:
            raise ValueError("Archive exceeds fixture input budget")
        with tempfile.TemporaryDirectory(prefix="python-fixture-", dir=directory) as temporary:
            root = Path(temporary)
            tar = root / "scope.tar"
            with tar.open("xb") as handle:
                subprocess.run(["git", "archive", revision, SCOPE], stdout=handle, cwd=source.ROOT, check=True, timeout=10)
            subprocess.run(["tar", "-xf", str(tar), "-C", temporary], check=True, timeout=10)
            tar.unlink()
            if transport:
                shutil.copyfile(Path(__file__).with_name("python_transport_fixture.py"), root / "observer.py")
            before = probe.tree_digest(root)
            staged = f"/fixture/{SCOPE}/clients/python"
            command = [bubblewrap, "--unshare-net", "--unshare-pid", "--die-with-parent",
                       "--ro-bind", "/usr", "/usr", "--symlink", "usr/lib", "/lib", "--symlink", "usr/lib64", "/lib64",
                       "--symlink", "usr/bin", "/bin", "--dir", "/tools", "--ro-bind", node, "/tools/node",
                       "--ro-bind", temporary, "/fixture", "--dev", "/dev", "--proc", "/proc", "--tmpfs", "/tmp",
                       "--clearenv", "--setenv", "PATH", "/tools:/usr/bin", "--setenv", "HOME", "/tmp",
                       "--setenv", "PYTHONPATH", staged + ":" + staged + "/tests", "--chdir", staged,
                       "--", "/usr/bin/python3", "-B"]
            command.extend(["/fixture/observer.py", "observe"] if transport else ["-m", "unittest", "-v", *CASES])
            raw_path = directory / "raw.txt"
            with raw_path.open("xb") as handle:
                completed = subprocess.run(command, stdin=subprocess.DEVNULL, stdout=handle, stderr=handle,
                                           preexec_fn=probe.limits, timeout=35)
            raw = protocol.bounded_read(directory, "raw.txt", row["limits"]["outputBytes"])
            after = probe.tree_digest(root)
            row.update({"artifact": "raw.txt", "rawSha256": protocol.hash_bytes(raw), "bytes": len(raw),
                        "inputsSha256": source.sha256(source.encode(files)).hexdigest(), "fixtureParity": before == after,
                        "exit": completed.returncode})
            observed = raw.decode().splitlines()
            verified = all(sum(line.startswith(test.rsplit(".", 1)[1] + " (") and line.endswith(" ... ok")
                               for line in observed) == 1 for test in CASES)
            row["passedHistoricalCells"] = [test for test in CASES if any(
                line.startswith(test.rsplit(".", 1)[1] + " (") and line.endswith(" ... ok") for line in observed)]
            if transport and completed.returncode == 0:
                expected = {"fixtureBytes": 64, "readbackSha256": protocol.hash_bytes(bytes(range(64))),
                            "upload": "AUTHORIZATION_DENIED", "wrongReadback": "VERIFICATION_DISAGREEMENT",
                            "mismatchCreatedFile": False}
                observed = json.loads(raw)
                verified = observed == expected
                row["observations"] = observed
                row["fixtureSha256"] = protocol.hash_bytes((root / "observer.py").read_bytes())
            row["status"] = "PASS" if completed.returncode == 0 and before == after and verified else "INCONCLUSIVE"
            row["oracle"] = "Independent persisted SHA-256/file readback, denied unsupported scope, closed timeout without replay"
        row["disposableResourcesRemoved"] = not root.exists()
    except (OSError, ValueError, subprocess.SubprocessError) as error:
        row["reason"] = type(error).__name__
    row["seconds"] = round(time.monotonic() - start, 4)
    (directory / "evidence.json").write_bytes(source.encode(row))
    return row


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--transport", action="store_true", help="Run the approved synthetic adapter")
    args = parser.parse_args()
    result = run(args.output, transport=args.transport)
    print(json.dumps(result, sort_keys=True))
    raise SystemExit(0 if result["status"] == "PASS" else 1)
