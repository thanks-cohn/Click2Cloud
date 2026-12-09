"""Verify rebuilt .16 and an isolated version-only .17 Git and package checkpoint."""

import argparse
from pathlib import Path
import json
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from campaign3 import pins
from campaign4 import protocol
from graft4_package import package_files, metadata
import source_index as source

INCOMING = source.HERE / "evidence/campaign-iii"
EXPECTED = ["extension/manifest.json", "manifest.json", "src/build-info.mjs"]


def package_record(build, members, old, revision):
    listing = "".join(f"{digest}  {path}\n" for path, digest in sorted(members.items())).encode()
    receipt = {"buildInfo": build, "extensionId": old["extensionId"], "memberListSha256": protocol.hash_bytes(listing),
               "packageMembers": len(members), "workerModules": old["workerModules"],
               "tree": source.git("rev-parse", revision + "^{tree}").decode().strip()}
    return receipt, listing


def compare(baseline, candidate, output):
    old = json.loads((INCOMING / "package.json").read_bytes())
    archive = (INCOMING / "package-members.sha256").read_bytes()
    if protocol.hash_bytes(archive) != old["memberListSha256"]:
        raise ValueError("Incoming .16 reference manifest has changed")
    revision = source.identity(candidate, "HEAD")
    if source.identity(baseline, "HEAD") != protocol.RUNTIME or protocol.protected_delta(revision) != ".17":
        raise ValueError("Use the frozen .16 and exact version-only .17 checkouts")
    paths = source.git("diff-tree", "--no-commit-id", "--name-only", "-r", "-z", revision, root=candidate)
    if paths.decode().split("\0")[:-1] != sorted(pins.FIELDS):
        raise ValueError("Candidate commit is not isolated to the five identity owners")
    for root, pin in ((baseline, protocol.RUNTIME), (candidate, revision)):
        if source.changed_paths(root, pin, pins.SCOPE):
            raise ValueError("Protected working checkout differs from its pin")
        for worker in old["workerModules"]:
            if protocol.hash_bytes((root / worker["path"]).read_bytes()) != worker["sha256"]:
                raise ValueError("Protected Worker file changed")
    if len(old["workerModules"]) != 16:
        raise ValueError("Expected disjoint list of 16 protected Worker modules")
    left, right = (root / "dist/click2cloud" for root in (baseline, candidate))
    original_members = package_files(left)
    original_listing = "".join(f"{digest}  {path}\n" for path, digest in sorted(original_members.items())).encode()
    if original_listing != archive or metadata(left) != old["buildInfo"]:
        raise ValueError("Fresh frozen .16 package bytes differ from the prior receipt")
    new_members = package_files(right)
    if new_members.keys() != original_members.keys() or len(new_members) != 363:
        raise ValueError("Unpacked member set changed")
    differences = [name for name in sorted(new_members) if new_members[name] != original_members[name]]
    if differences != EXPECTED:
        raise ValueError("Package changed beyond exact expected members")
    build = metadata(right)
    if build != old["buildInfo"] | {"productVersion": "1.0.17", "extensionVersion": "3.35.17", "revision": revision,
                                   "sourceDigest": build["sourceDigest"]} or build["sourceDigest"] == old["buildInfo"]["sourceDigest"]:
        raise ValueError("Unexpected build metadata delta")
    before_manifest = protocol.git_blob(protocol.RUNTIME, "extension/manifest.json")
    for name in EXPECTED[:2]:
        if (right / name).read_bytes() != protocol.new_identity(before_manifest, "extension/manifest.json"):
            raise ValueError("Generated manifest does not match pinned source after version-only replacement")
    receipt, listing = package_record(build, new_members, old, revision)
    report = {"baseline": protocol.RUNTIME, "candidate": revision, "paths": sorted(pins.FIELDS), "identityLiteralCount": 8,
              "changedMembers": differences, "verifiedPackageMembers": 363, "verifiedWorkerModules": 16,
              "baselineReceiptSha256": protocol.hash_bytes(original_listing), "candidateReceiptSha256": receipt["memberListSha256"],
              "extensionId": receipt["extensionId"], "workerDigest": build["workerCodeDigest"]}
    for name, data in (("package.json", source.encode(receipt)), ("protected-parity.json", source.encode(report)),
                       ("package-members.sha256", listing)):
        with (output / name).open("xb") as handle:
            handle.write(data)
    return report


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("baseline", "candidate", "output"):
        parser.add_argument(name, type=Path)
    args = parser.parse_args()
    print(source.encode(compare(args.baseline.resolve(), args.candidate.resolve(), args.output.resolve())).decode(), end="")
