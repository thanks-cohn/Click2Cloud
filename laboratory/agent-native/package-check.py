"""Compare two normal unpacked extension builds with the pinned Git input tree."""

import argparse
import base64
from hashlib import sha1, sha256
import json
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[2]
PIN = "deadeed78990e575a176eb30af06b02936d2f271"
SOURCE_ROOTS = ("src", "extension", "right2cloud-module/src")
GENERATED = "src/build-info.mjs"
EXPECTED_EXTRAS = {"manifest.json", "api-tools.json"}


def source_tree():
    output = subprocess.check_output(["git", "ls-tree", "-rz", PIN, "--", *SOURCE_ROOTS], cwd=ROOT)
    result = {}
    for raw in output.split(b"\0"):
        if raw:
            identity, path = raw.decode().split("\t", 1)
            result[path] = identity.split()[2]
    return result


def git_blob(data):
    return sha1(b"blob " + str(len(data)).encode() + b"\0" + data).hexdigest()


def tree_digest(files):
    digest = sha256()
    for path, data in sorted(files.items()):
        digest.update(path.encode() + b"\0" + sha256(data).digest())
    return digest.hexdigest()


def preflight(path, expected):
    mismatches = []
    for name in sorted(set(expected) | set(path)):
        if name not in expected:
            mismatches.append("unexpected package member " + name)
        elif name not in path:
            mismatches.append("missing package member " + name)
        elif name != GENERATED and expected[name] and git_blob(path[name]) != expected[name]:
            mismatches.append("package bytes differ from pinned blob " + name)
    return mismatches


def load_package(package, expected):
    files = {path.relative_to(package).as_posix(): path.read_bytes()
             for path in package.rglob("*") if path.is_file()}
    exact_hash = tree_digest(files)
    errors = preflight(files, expected)
    if errors:
        return {"errors": errors, "members": len(files), "packageTreeSha256": exact_hash}, files
    metadata = re.fullmatch(rb"export const BUILD_INFO=Object.freeze\(([^\n]+)\);\n",
                            files[GENERATED])
    if not metadata:
        raise ValueError("Unexpected generated build-info envelope")
    info = json.loads(metadata.group(1))
    manifest = json.loads(files["manifest.json"])
    api = json.loads(files["api-tools.json"])
    source_hash = sha256()
    for path in sorted(set(expected) - EXPECTED_EXTRAS - {GENERATED}):
        source_hash.update(path.encode())
        source_hash.update(files[path])
    if info.get("sourceDigest") != source_hash.hexdigest():
        errors.append("generated sourceDigest differs from independent package readback")
    extension_id_hex = sha256(base64.b64decode(manifest["key"])).hexdigest()[:32]
    extension_id = extension_id_hex.translate(str.maketrans("0123456789abcdef", "abcdefghijklmnop"))
    if (manifest.get("version_name"), manifest.get("version"), api.get("version"), len(api.get("tools", [])),
            info.get("releaseStage"), info.get("remoteProtocol"), extension_id) != (
            "1.0.9", "3.35.9", "3+1.1", 82, "Alpha 1", "click2cloud-remote-2",
            "ajppphdiamdobknpamcheohmdbdbeoal"):
        errors.append("artifact identity differs from frozen runtime")
    if not re.fullmatch("[0-9a-f]{40}", info.get("revision", "")):
        errors.append("invalid embedded build revision")
    precise_metadata = dict(info)
    del info["revision"]
    files[GENERATED] = json.dumps(info, sort_keys=True, separators=(",", ":")).encode()
    return {"errors": errors, "members": len(files), "packageTreeSha256": exact_hash,
            "normalizedTreeSha256": tree_digest(files), "build": precise_metadata,
            "manifest": {"version": manifest["version"], "version_name": manifest["version_name"],
                         "extensionId": extension_id},
            "apiRegistry": {"version": api["version"], "methods": len(api["tools"])}}, files


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("baseline", type=Path)
    parser.add_argument("candidate", type=Path)
    parser.add_argument("--candidate-revision", required=True)
    args = parser.parse_args()
    expected = source_tree()
    expected.update({"manifest.json": expected["extension/manifest.json"], "api-tools.json": None})
    report = {"schemaVersion": 1, "studiedRuntimeRevision": PIN, "expectedMembers": len(expected)}
    for label in ("baseline", "candidate"):
        report[label], files = load_package(getattr(args, label), expected)
        revision = PIN if label == "baseline" else args.candidate_revision
        if report[label].get("build", {}).get("revision") != revision:
            report[label]["errors"].append("embedded revision differs from requested Git identity")
        if label == "baseline":
            baseline = files
        else:
            report["normalizedByteDifferences"] = sorted(
                name for name in set(baseline) | set(files) if baseline.get(name) != files.get(name))
    report["status"] = ("FAIL" if report["baseline"]["errors"] or report["candidate"]["errors"]
                        or report["normalizedByteDifferences"] else "PASS")
    print(json.dumps(report, indent=2, sort_keys=True))
    return int(report["status"] != "PASS")


if __name__ == "__main__":
    sys.exit(main())
