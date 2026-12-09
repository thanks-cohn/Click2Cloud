"""Verify normalized source and unpacked package parity at the .16 checkpoint."""

import argparse
from base64 import b64decode
from hashlib import sha256
import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from campaign3 import pins
from graft4_package import metadata, package_files
import source_index as source


def verify(checkout, out):
    revision = source.identity(checkout, "HEAD")
    changed = pins.protected_delta(revision)
    if changed != sorted(pins.FIELDS) or source.changed_paths(checkout, revision, pins.SCOPE):
        raise ValueError("Candidate is not an exact version-only protected checkout")
    if source.git("diff-tree", "--no-commit-id", "--name-only", "-r", "-z", revision).decode().split("\0")[:-1] != changed:
        raise ValueError("Checkpoint must be an isolated five-path commit")
    reference = source.HERE / "evidence/campaign-ii"
    old = json.loads((reference / "package.json").read_bytes())
    manifest = (reference / "package-members.sha256").read_bytes()
    if sha256(manifest).hexdigest() != old["memberListSha256"]:
        raise ValueError("Historical package manifest hash differs")
    before = {path: checksum for checksum, path in (line.split("  ", 1) for line in manifest.decode().splitlines())}
    unpacked = checkout / "dist/click2cloud"
    after = package_files(unpacked)
    expected = ["extension/manifest.json", "manifest.json", "src/build-info.mjs"]
    if before.keys() != after.keys() or sorted(path for path in before if before[path] != after[path]) != expected:
        raise ValueError("Unpacked package member delta is outside the checkpoint")
    identity = metadata(unpacked)
    if identity != old["buildInfo"] | {"revision": revision, "sourceDigest": identity["sourceDigest"],
                                       "productVersion": "1.0.16", "extensionVersion": "3.35.16"}:
        raise ValueError("Unexpected built manifest, protocol, release stage or Worker identity")
    if identity["sourceDigest"] == old["buildInfo"]["sourceDigest"]:
        raise ValueError("Built source digest did not track changed source")
    if len(old["workerModules"]) != 16:
        raise ValueError("Expected exactly 16 Worker modules")
    tree = source.tree(source.ROOT, revision)
    for row in old["workerModules"]:
        if row["blob"] != tree[row["path"]][2] or sha256((checkout / row["path"]).read_bytes()).hexdigest() != row["sha256"]:
            raise ValueError("Unexpected Worker change: " + row["path"])
    raw_expected = source.git("show", revision + ":extension/manifest.json")
    if any((unpacked / path).read_bytes() != raw_expected for path in expected[:2]):
        raise ValueError("Built manifests differ from the verified version-only source")
    public_key = json.loads(raw_expected)["key"]
    extension_id = "".join("abcdefghijklmnop"[int(char, 16)] for char in sha256(b64decode(public_key, validate=True)).hexdigest()[:32])
    if extension_id != old["extensionId"]:
        raise ValueError("Unexpected Chrome extension ID")
    content = "".join(f"{checksum}  {path}\n" for path, checksum in sorted(after.items())).encode()
    receipt = {"buildInfo": identity, "extensionId": extension_id, "memberListSha256": sha256(content).hexdigest(),
               "packageMembers": len(after), "workerModules": old["workerModules"],
               "tree": source.git("rev-parse", revision + "^{tree}").decode().strip()}
    report = {"baseline": pins.RUNTIME, "runtime": revision, "metadataPaths": changed, "packageDifference": expected,
              "workerModulesVerified": len(old["workerModules"]), "workerDigest": identity["workerCodeDigest"],
              "packageMembers": len(after), "extensionId": extension_id,
              "apiVersion": identity["apiVersion"], "remoteProtocol": identity["remoteProtocol"]}
    for file, data in {"package.json": source.encode(receipt), "package-members.sha256": content,
                       "protected-parity.json": source.encode(report)}.items():
        path = out / file
        if path.exists() and path.read_bytes() != data:
            raise ValueError("Preserve the original receipt: " + file)
        path.write_bytes(data)
    return report


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("checkout", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    print(source.encode(verify(args.checkout.resolve(), args.output.resolve())).decode(), end="")
