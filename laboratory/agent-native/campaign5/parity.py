"""Qualify the isolated .18 identity commit and all 363 rebuilt package members."""

import argparse
import base64
from hashlib import sha256
import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from campaign2 import extract
from campaign3 import pins
from campaign4 import owner_collect, package_parity
from campaign5.review import RUNTIME
from graft4_package import metadata, package_files
import source_index as source

RECEIPT_ATTRIBUTES = b"""
# Published package receipts and member lists are fingerprinted as LF text.
/laboratory/agent-native/evidence/campaign-iii/package.json text eol=lf
/laboratory/agent-native/evidence/campaign-iii/package-members.sha256 text eol=lf
/laboratory/agent-native/evidence/campaign-iv/package.json text eol=lf
/laboratory/agent-native/evidence/campaign-iv/package-members.sha256 text eol=lf
"""


def advance(data, path):
    if (data.count(b"1.0.17"), data.count(b"3.35.17")) != pins.FIELDS[path]:
        raise ValueError("Unexpected .17 literal count: " + path)
    return data.replace(b"1.0.17", b"1.0.18").replace(b"3.35.17", b"3.35.18")


def digest_tree(root, rows):
    digest = sha256()
    paths = [path for path in rows if path.startswith(("src/", "extension/", "right2cloud-module/src/"))
             and path != "src/build-info.mjs"]
    for path in sorted(paths):
        digest.update(path.encode())
        digest.update((root / path).read_bytes())
    return digest.hexdigest()


def protected_identity(revision):
    if source.identity(source.ROOT, revision) != revision:
        raise ValueError("Provide the full immutable version commit")
    left, right = (extract.inventory(pin) for pin in (RUNTIME, revision))
    prefixes = tuple(item.rstrip("/") + "/" for item in pins.SCOPE)
    protected = {path for path in left.keys() | right.keys()
                 if path in pins.SCOPE or path.startswith(prefixes)}
    changed = {path for path in protected if left.get(path) != right.get(path)}
    attributes = ".gitattributes"
    if attributes in changed:
        before = source.git("show", RUNTIME + ":" + attributes)
        after = source.git("show", revision + ":" + attributes)
        if after != before + RECEIPT_ATTRIBUTES or left[attributes][:2] != right[attributes][:2]:
            raise ValueError("Unexpected checkout attribute change")
        changed.remove(attributes)
    if changed != pins.FIELDS.keys():
        raise ValueError("Unexpected protected paths for version-only .18: " + ", ".join(sorted(changed)))
    versions = []
    for path in sorted(changed):
        before = source.git("show", RUNTIME + ":" + path)
        after = source.git("show", revision + ":" + path)
        if left[path][:2] != right[path][:2] or advance(before, path) != after:
            raise ValueError("Non-version bytes or mode changed: " + path)
        versions.append({"path":path,"mode":left[path][0],"beforeBlob":left[path][2],"afterBlob":right[path][2],
                         "literals":sum(pins.FIELDS[path])})
    return left, right, versions


def audit(baseline, candidate, output):
    revision = source.identity(candidate, "HEAD")
    parent = source.git("rev-parse", revision + "^", root=candidate).decode().strip()
    left, right, versions = protected_identity(revision)
    commit_paths = set(source.git("diff-tree", "--no-commit-id", "--name-only", "-r", "-z",
                                  parent, revision, root=candidate).decode().split("\0")[:-1])
    if source.identity(baseline, "HEAD") != RUNTIME or commit_paths != pins.FIELDS.keys():
        raise ValueError("Expected the frozen .17 package and a standalone version-only .18 commit")
    receipt, original = owner_collect.expected(owner_collect.REFERENCES["17"])
    workers = receipt["workerModules"]
    if len(workers) != 16 or len({row["path"] for row in workers}) != 16:
        raise ValueError("Review requires 16 exact Worker modules")
    for root, pin in ((baseline, RUNTIME), (candidate, revision)):
        if source.changed_paths(root, pin, pins.SCOPE):
            raise ValueError("Protected worktree inputs differ from the Git pin")
        for row in workers:
            path = row["path"]
            if left[path] != right[path] or right[path][2] != row["blob"] or (
                    sha256((root / path).read_bytes()).hexdigest() != row["sha256"]):
                raise ValueError("Worker source bytes or mode differ: " + path)
    old, new = (root / "dist/click2cloud" for root in (baseline,candidate))
    original_build, new_build = metadata(old), metadata(new)
    members = package_files(new)
    if package_files(old) != original or original_build != receipt["buildInfo"]:
        raise ValueError("Frozen .17 build differs from the independently pinned receipt")
    if original.keys() != members.keys() or len(members) != 363:
        raise ValueError("Package membership changed")
    changed_members = sorted(path for path in members if members[path] != original[path])
    if changed_members != package_parity.EXPECTED:
        raise ValueError("Unexpected unpacked package member changes")
    for path in changed_members[:2]:
        if advance((old / path).read_bytes(), "extension/manifest.json") != (new / path).read_bytes():
            raise ValueError("Unexpected packaged manifest bytes")
    expected = original_build | {"productVersion":"1.0.18","extensionVersion":"3.35.18","revision":revision,
                                "sourceDigest":digest_tree(candidate, right)}
    if new_build != expected or new_build["sourceDigest"] == original_build["sourceDigest"]:
        raise ValueError("Generated build identity disagrees with pinned actual input bytes")
    key = base64.b64decode(json.loads((new / "manifest.json").read_bytes())["key"], validate=True)
    extension_id = sha256(key).hexdigest()[:32].translate(str.maketrans("0123456789abcdef","abcdefghijklmnop"))
    if extension_id != receipt["extensionId"]:
        raise ValueError("Extension key/ID changed")
    new_receipt, listing = package_parity.package_record(new_build, members, receipt, revision)
    report = {"baseline":RUNTIME,"candidate":revision,"candidateParent":parent,"tree":new_receipt["tree"],
              "changedProtectedPaths":versions,"identityLiterals":sum(row["literals"] for row in versions),
              "changedMembers":changed_members,"packageMembers":len(members),"workerModules":len(workers),
              "workerCodeDigest":new_build["workerCodeDigest"], "extensionId":extension_id,
              "baselinePackageListSha256":receipt["memberListSha256"],
              "candidatePackageListSha256":new_receipt["memberListSha256"],
              "receiptOnlyAttributesChanged":left[".gitattributes"] != right[".gitattributes"]}
    for name, data in (("protected-parity.json",source.encode(report)), ("package.json",source.encode(new_receipt)),
                       ("package-members.sha256",listing)):
        with (output / name).open("xb") as stream:
            stream.write(data)
    return report


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    for name in ("baseline", "candidate", "output"):
        cli.add_argument(name, type=Path)
    args = cli.parse_args()
    print(source.encode(audit(args.baseline.resolve(), args.candidate.resolve(), args.output.resolve())).decode(), end="")
