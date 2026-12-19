"""Audit exact .15 metadata bytes and emit an unpacked package receipt."""

from hashlib import sha256
import json
from pathlib import Path
import sys

# This tool lives under the existing non-shipping agent-native hierarchy.
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from graft4_package import metadata, package_files
import source_index as source

INCOMING = "987fe3d4c228443814f7a1f2206c15a64f14d1fe"
OLD = source.HERE / "evidence/graft-4-i2"
FIELDS = {
    "extension/manifest.json": (1, 1),
    "src/build-info.mjs": (1, 1),
    "tests/alpha1-build.test.mjs": (1, 1),
    "package.json": (1, 0),
    "package-lock.json": (2, 0),
}
SCOPE = (*source.PROTECTED, "right2cloud-module/tests", "docs/api")


def audit(revision, output):
    root = source.ROOT
    old = json.loads((OLD / "package.json").read_bytes())
    changed = source.changed_paths(root, revision, SCOPE)
    if changed:
        raise ValueError("Working tree differs from frozen protected bytes: " + ", ".join(changed))
    delta = set(source.git("diff", "--name-only", INCOMING, revision, "--", *SCOPE).decode().splitlines())
    if delta != set(FIELDS):
        raise ValueError("Unexpected protected paths")
    fields = []
    for path, counts in sorted(FIELDS.items()):
        before = source.git("show", INCOMING + ":" + path)
        after = source.git("show", revision + ":" + path)
        if (before.count(b"1.0.14"), before.count(b"3.35.14")) != counts:
            raise ValueError("Unexpected version field count: " + path)
        if before.replace(b"1.0.14", b"1.0.15").replace(b"3.35.14", b"3.35.15") != after:
            raise ValueError("Non-metadata bytes changed: " + path)
        fields.append({"path": path, "beforeSha256": sha256(before).hexdigest(),
                       "afterSha256": sha256(after).hexdigest(), "replacedOccurrences": sum(counts)})
    old_tree = source.tree(root, INCOMING)
    new_tree = source.tree(root, revision)
    if len(old["workerModules"]) != 16:
        raise ValueError("Missing protected Worker list")
    for worker in old["workerModules"]:
        path = worker["path"]
        if old_tree[path] != new_tree[path] or new_tree[path][2] != worker["blob"]:
            raise ValueError("Worker blob differs: " + path)
        if sha256((root / path).read_bytes()).hexdigest() != worker["sha256"]:
            raise ValueError("Worker bytes differ: " + path)
    dist = root / "dist/click2cloud"
    build = metadata(dist)
    expected = old["buildInfo"] | {key: build[key] for key in ("sourceDigest", "revision")} | {
        "productVersion": "1.0.15", "extensionVersion": "3.35.15"}
    if build != expected or build["revision"] != revision:
        raise ValueError("Package build metadata differs from exact .15 build")
    new_members = package_files(dist)
    prior = (OLD / "package-members.sha256").read_bytes()
    if sha256(prior).hexdigest() != old["memberListSha256"]:
        raise ValueError("Historical member manifest differs")
    old_members = {path: digest for digest, path in (line.split("  ", 1) for line in prior.decode().splitlines())}
    delta = sorted(path for path in old_members.keys() | new_members.keys() if old_members.get(path) != new_members.get(path))
    if old_members.keys() != new_members.keys() or delta != ["extension/manifest.json", "manifest.json", "src/build-info.mjs"]:
        raise ValueError("Unexpected unpacked package delta: " + ", ".join(delta))
    if any(path.startswith(("laboratory/", "codex/", "bugs-and-issues/")) or "Script_belongs_here" in path for path in new_members):
        raise ValueError("Research file ships in package")
    content = "".join(f"{digest}  {path}\n" for path, digest in sorted(new_members.items())).encode()
    receipt = {"buildInfo": build, "extensionId": old["extensionId"], "memberListSha256": sha256(content).hexdigest(),
               "packageMembers": len(new_members), "workerModules": old["workerModules"],
               "tree": source.git("rev-parse", revision + "^{tree}").decode().strip()}
    report = {"incoming": INCOMING, "runtime": revision, "metadataPaths": fields, "packageDifference": delta,
              "workerModulesVerified": len(old["workerModules"]), "workerDigest": build["workerCodeDigest"],
              "packageMembers": len(new_members), "researchPackageMembers": 0,
              "extensionId": old["extensionId"], "apiVersion": build["apiVersion"], "remoteProtocol": build["remoteProtocol"]}
    output.mkdir(parents=False, exist_ok=True)
    for file, data in {"package.json": source.encode(receipt), "package-members.sha256": content,
                       "protected-parity.json": source.encode(report)}.items():
        target = output / file
        if target.exists() and target.read_bytes() != data:
            raise ValueError("Retain the existing receipt and choose a new directory: " + file)
        target.write_bytes(data)
    return report


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit("Usage: parity.py <full-runtime-sha> <fresh-receipt-directory>")
    revision = source.identity(source.ROOT, sys.argv[1])
    if sys.argv[1] != revision:
        raise SystemExit("Supply a full immutable runtime SHA")
    print(json.dumps(audit(revision, Path(sys.argv[2])), indent=2, sort_keys=True))
