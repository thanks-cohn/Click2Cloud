"""Check the .19 identity commit and rebuild parity against the frozen .18 package."""

from argparse import ArgumentParser
from hashlib import sha256
from pathlib import Path
import json
import stat
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from campaign2 import extract
from campaign3 import pins
from campaign4 import owner_collect, package_parity
from campaign5 import parity as previous, review
from graft4_package import metadata, package_files
import source_index as source

HANDOFF = "664350c464d4d73dadc7f68d9736427c1101abad"
BASELINE = "7a8ca6c6582b84f324e2f1751048a42cc224450e"
CARRIER = "c64e06be0576d2ef70cee64eab29dc9d04a77bec"


def changed(before, after, path, *, from_version=18, to_version=19):
    old_product, old_chrome = (f"{prefix}.{from_version}".encode() for prefix in ("1.0", "3.35"))
    if (before.count(old_product), before.count(old_chrome)) != pins.FIELDS[path]:
        raise ValueError("Unexpected version literal count in " + path)
    expected = before.replace(old_product, f"1.0.{to_version}".encode()).replace(
        old_chrome, f"3.35.{to_version}".encode())
    if after != expected:
        raise ValueError("Unexpected byte delta in " + path)
    return sum(a != b for a, b in zip(before.splitlines(), after.splitlines(), strict=True))


def protected_identity(revision, *, handoff=HANDOFF, baseline=BASELINE, from_version=18, to_version=19):
    review.revision_pin(revision)
    parent = source.git("rev-parse", revision + "^").decode().strip()
    if source.git("merge-base", handoff, parent).decode().strip() != handoff:
        raise ValueError("Candidate does not descend from the completed incoming handoff")
    if source.git("rev-list", "--parents", "-n", "1", revision).decode().split() != [revision, parent]:
        raise ValueError("Identity commit must have exactly one parent")
    left, right, prior = map(extract.inventory, (baseline, revision, parent))
    change = {path for path in right.keys() | prior.keys() if right.get(path) != prior.get(path)}
    if change != pins.FIELDS.keys():
        raise ValueError("Identity commit scope differs from the five established paths")
    protected = tuple(item.rstrip("/") + "/" for item in pins.SCOPE)
    protected_changes = {path for path in left.keys() | right.keys()
                         if (path in pins.SCOPE or path.startswith(protected)) and left.get(path) != right.get(path)}
    if protected_changes != change:
        raise ValueError("Candidate differs from the prior protected inputs beyond version fields")
    rows = []
    for path in sorted(change):
        if prior[path] != left[path] or left[path][:2] != right[path][:2]:
            raise ValueError("Unexpected parent bytes or mode " + path)
        lines = changed(source.git("show", f"{baseline}:{path}"), source.git("show", f"{revision}:{path}"),
                        path, from_version=from_version, to_version=to_version)
        rows.append({"path": path, "mode": left[path][0], "beforeBlob": left[path][2],
                     "afterBlob": right[path][2], "lines": lines, "literals": sum(pins.FIELDS[path])})
    if sum(row["lines"] for row in rows) != 8 or sum(row["literals"] for row in rows) != 9:
        raise ValueError("Expected nine literal replacements on eight lines")
    return right, rows


def file_modes(root, members):
    return {name: stat.S_IMODE((root / name).stat().st_mode) for name in members}


def audit(baseline, candidate, output, *, handoff=HANDOFF, baseline_pin=BASELINE, from_version=18, to_version=19):
    revision = source.identity(candidate, "HEAD")
    source_rows, version_rows = protected_identity(revision, handoff=handoff, baseline=baseline_pin,
                                                  from_version=from_version, to_version=to_version)
    if source.identity(baseline, "HEAD") != baseline_pin:
        raise ValueError("Rebuild the exact incoming runtime checkout")
    old_receipt, old_members = owner_collect.expected(owner_collect.REFERENCES[str(from_version)])
    old_root, new_root = (worktree / "dist/click2cloud" for worktree in (baseline, candidate))
    if old_members != package_files(old_root) or metadata(old_root) != old_receipt["buildInfo"]:
        raise ValueError("Rebuilt incoming package disagrees with its preserved reference")
    for worktree, pin in ((baseline, baseline_pin), (candidate, revision)):
        if source.changed_paths(worktree, pin, pins.SCOPE):
            raise ValueError("Protected checkout files differ from the Git pin")
    workers = old_receipt["workerModules"]
    if len({row["path"] for row in workers}) != len(workers) or len(workers) != 16:
        raise ValueError("Expected 16 independently pinned Worker modules")
    for row in workers:
        if source_rows[row["path"]][2] != row["blob"]:
            raise ValueError("Worker blob changed")
        for root in (baseline, candidate, old_root, new_root):
            if sha256((root / row["path"]).read_bytes()).hexdigest() != row["sha256"]:
                raise ValueError("Worker bytes changed " + row["path"])
    members = package_files(new_root)
    if old_members.keys() != members.keys() or len(members) != 363:
        raise ValueError("Unpacked package member set changed")
    if file_modes(old_root, old_members) != file_modes(new_root, members):
        raise ValueError("Unpacked package modes changed")
    differences = sorted(name for name in members if members[name] != old_members[name])
    if differences != package_parity.EXPECTED:
        raise ValueError("Unexpected unpacked package payload changed")
    for name in differences[:2]:
        changed((old_root / name).read_bytes(), (new_root / name).read_bytes(), "extension/manifest.json",
                from_version=from_version, to_version=to_version)
    build = metadata(new_root)
    expected = old_receipt["buildInfo"] | {"productVersion": f"1.0.{to_version}", "extensionVersion": f"3.35.{to_version}",
                                         "revision": revision, "sourceDigest": previous.digest_tree(candidate, source_rows)}
    if build != expected or build["sourceDigest"] == old_receipt["buildInfo"]["sourceDigest"]:
        raise ValueError("Generated build identity differs from exact source inputs")
    receipt, listing = package_parity.package_record(build, members, old_receipt, revision)
    report = {"schemaVersion": 1, "baseline": baseline_pin, "incomingHandoff": handoff, "runtime": revision,
              "runtimeTree": receipt["tree"], "versionFields": version_rows, "packageModesMatch": True,
              "changedMembers": differences, "members": len(members), "workerDigest": build["workerCodeDigest"],
              "workerModules": len(workers), "extensionId": receipt["extensionId"], "apiVersion": build["apiVersion"],
              "protocol": build["remoteProtocol"], "baselineMembershipSha256": old_receipt["memberListSha256"],
              "candidateMembershipSha256": receipt["memberListSha256"]}
    for name, data in (("protected-parity.json", source.encode(report)), ("package.json", source.encode(receipt)),
                       ("package-members.sha256", listing)):
        with (output / name).open("xb") as handle:
            handle.write(data)
    return report


if __name__ == "__main__":
    cli = ArgumentParser(description=__doc__)
    for name in ("baseline", "candidate", "output"):
        cli.add_argument(name, type=Path)
    args = cli.parse_args()
    print(source.encode(audit(args.baseline.resolve(), args.candidate.resolve(), args.output.resolve())).decode(), end="")
