"""Validate an exact 1.0.10 package and extract a separate Campaign 006 source snapshot."""

import argparse
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import re
import runpy
import sys

import source_index as source

CHECKPOINT = "12cc4b7ab2d4d13dc65374a104fdb5752cd5ad7a"
BASELINE = "497b6669ea1571702d39ef8dcb5ad0019719233b"
VERSION_PATHS = {"package.json", "package-lock.json", "extension/manifest.json", "src/build-info.mjs"}
NOTICE = re.compile(r"notif|notice|popup|toast|screenshot-result|redown-basic-attempt|shelf-attention", re.I)
PACKAGE = runpy.run_path(str(source.HERE / "package-check.py"))


def exact_package(root, revision, product_version="1.0.10", chrome_version="3.35.10"):
    if source.identity(root, "HEAD") != revision or source.git("status", "--porcelain", "-uall", root=root):
        raise ValueError("Use the clean checkout at the expected exact commit")
    if source.changed_paths(root, revision):
        raise ValueError("Protected runtime inputs differ from the requested revision")
    tracked = PACKAGE["source_tree"](revision)
    # source_tree derives relative paths through the same Git history. Reconcile against this checkout too.
    tree = source.tree(root, revision)
    if tracked != {path: item[2] for path, item in tree.items() if path.startswith(source.COPIED)}:
        raise ValueError("Package source tree identities disagree")
    expected = tracked | {"manifest.json": tracked["extension/manifest.json"], "api-tools.json": None}
    directory = root / "dist/click2cloud"
    raw = {path.relative_to(directory).as_posix(): path.read_bytes()
           for path in directory.rglob("*") if path.is_file()}
    if problems := PACKAGE["preflight"](raw, expected):
        raise ValueError("; ".join(problems))
    build_match = re.fullmatch(rb"export const BUILD_INFO=Object.freeze\(([^\n]+)\);\n", raw["src/build-info.mjs"])
    if not build_match:
        raise ValueError("Unexpected built metadata")
    build = json.loads(build_match.group(1))
    digest = sha256()
    for path in sorted(set(tracked) - {"src/build-info.mjs"}):
        digest.update(path.encode())
        digest.update(raw[path])
    manifest = json.loads(raw["manifest.json"])
    api = json.loads(raw["api-tools.json"])
    if (build["revision"], build["productVersion"], build["extensionVersion"], build["releaseStage"],
            build["apiVersion"], build["remoteProtocol"], build["sourceDigest"],
            manifest["version"], manifest["version_name"], api["version"]) != (
            revision, product_version, chrome_version, "Alpha 1", "3+1.1", "click2cloud-remote-2", digest.hexdigest(),
            chrome_version, product_version, "3+1.1"):
        raise ValueError("Build identity or independently recomputed source digest differs")
    hashes = {name: sha256(data).hexdigest() for name, data in raw.items()}
    return raw, hashes, {"build": build, "members": len(raw), "bytes": sum(map(len, raw.values())),
                         "packageTreeSha256": PACKAGE["tree_digest"](raw)}


def build_snapshot(root, revision, hashes, index_path=None):
    model = source.index_model(root, revision, hashes)
    # index_model shares extraction with the historical query. The candidate owns a distinct hash ledger.
    model["packageHashListSha256"] = sha256(source.encode(hashes)).hexdigest()
    tracked = {row[0]: row[2:5] for row in model["files"] if row[4]}
    members = {row[0]: row[5] for row in model["files"] if row[5]}
    api_names = [row["name"] for row in model["apiRegistry"]]
    ids = [row[0] for row in model["facts"]]
    if tracked != source.tree(root, revision) or members != hashes or model["parseErrors"] or len(ids) != len(set(ids)):
        raise ValueError("AST snapshot is incomplete or differs from the source/package identities")
    if Counter(api_names) != Counter(row[2] for row in model["facts"] if row[1] == "api-definition"):
        raise ValueError("Independently parsed API definitions disagree with the packaged registry")
    if index_path:
        source.write_index(index_path, model)
        if source.read_index(index_path) != model:
            raise ValueError("Written snapshot differs from the validated input")
    syntax = [source.fact(model, row) for row in model["facts"]
              if NOTICE.search(row[2]) and model["files"][row[3]][0].startswith(source.COPIED)]
    literals = []
    for path in model["parserInputs"] + model["textInputs"]:
        for line, text in enumerate((root / path).read_text(encoding="utf-8").splitlines(), 1):
            if NOTICE.search(text):
                literals.append({"path": path, "line": line})
    syntax_paths = {row["source"]["path"] for row in syntax}
    literal_paths = {row["path"] for row in literals}
    return {"parsedFiles": len(model["parserInputs"]), "textInputs": len(model["textInputs"]),
            "facts": len(ids), "apiMethods": len(api_names), "extractorSha256": model["extractorSha256"],
            "syntaxCandidateCount": len(syntax), "literalCandidateCount": len(literals),
            "unresolvedSyntaxCount": sum(row["resolution"] == "unresolved" for row in syntax),
            "syntaxOnlyPaths": sorted(syntax_paths - literal_paths),
            "literalOnlyPaths": sorted(literal_paths - syntax_paths),
            "syntaxCandidates": syntax, "literalCandidates": literals}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("baseline", type=Path)
    parser.add_argument("candidate", type=Path)
    parser.add_argument("candidate_revision")
    parser.add_argument("--index", type=Path, help="Optional output for the separately validated full source snapshot")
    parser.add_argument("--census", type=Path, required=True, help="Output for the matched AST and literal candidates")
    args = parser.parse_args()
    baseline, candidate = args.baseline.resolve(), args.candidate.resolve()
    register = json.loads((source.HERE.parent / "P0-NOTIFICATION-BOUNDARY-REGISTER.json").read_text())
    allowed = {item["path"] for item in register["shippingChanges"]}
    approved = VERSION_PATHS | allowed
    commit = args.candidate_revision
    _, baseline_hashes, before = exact_package(baseline, BASELINE)
    _, candidate_hashes, after = exact_package(candidate, commit)
    changes = {path.decode() for path in source.git("diff", "--name-only", "-z", CHECKPOINT, commit, root=candidate).split(b"\0") if path}
    protected = {path for path in changes if path.startswith((*source.COPIED, "package", ".github/", "wrangler"))}
    if protected != approved:
        raise ValueError(f"Source allowlist differs: unexpected={sorted(protected-approved)}, absent={sorted(approved-protected)}")
    members = baseline_hashes.keys() | candidate_hashes.keys()
    package_changes = {name for name in members if baseline_hashes.get(name) != candidate_hashes.get(name)}
    expected_members_changed = allowed | {"src/build-info.mjs"}
    if package_changes != expected_members_changed:
        raise ValueError(f"Package allowlist differs: unexpected={sorted(package_changes-expected_members_changed)}, absent={sorted(expected_members_changed-package_changes)}")
    if before["build"]["workerCodeDigest"] != after["build"]["workerCodeDigest"]:
        raise ValueError("Worker digest changed")
    old_census = build_snapshot(baseline, BASELINE, baseline_hashes)
    new_census = build_snapshot(candidate, commit, candidate_hashes, args.index)
    census = {"schemaVersion": 1, "baselineRevision": BASELINE, "candidateRevision": commit,
              "searchPattern": NOTICE.pattern, "baseline": old_census, "candidate": new_census}
    with args.census.open("x", encoding="utf-8") as stream:
        json.dump(census, stream, separators=(",", ":"), sort_keys=True)
        stream.write("\n")
    print(json.dumps({"schemaVersion": 1, "status": "PASS", "historicalCheckpoint": CHECKPOINT,
                      "baseline": before, "candidate": after, "changedFiles": sorted(changes),
                      "changedPackageMembers": sorted(package_changes),
                      "packageMemberEvidence": {name: {"baseline": baseline_hashes.get(name), "candidate": candidate_hashes.get(name)}
                                                for name in sorted(package_changes)},
                      "census": {label: {key: value for key, value in run.items() if not isinstance(value, list)}
                                 for label, run in (("baseline", old_census), ("candidate", new_census))}}, indent=2))


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError) as error:
        print(json.dumps({"schemaVersion": 1, "status": "FAIL", "error": str(error)}))
        sys.exit(1)
