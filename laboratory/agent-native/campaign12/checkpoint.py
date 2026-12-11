"""Check XII lineage, conserved input paths and Regular package parity."""
from hashlib import sha256
import json
from pathlib import Path
import subprocess
import sys

AGENT = Path(__file__).resolve().parents[1]
ROOT = AGENT.parents[1]
sys.path.insert(0, str(AGENT))
from graft4_package import metadata, package_files

BASE = "46038a09d5e735bdaa091acede8f6c8fd688f0d0"
CARRIER = "ecaf0b7c53a5c65187c02e7d45bc2826068432b2"
REGULAR = "92e7c980afa7925f8c452aa9ef1b15cee567154e"
LOCAL_TAG = "b50d5ba0374a375b8b13d1027d210a7be4cf6034"
IMPORTS = {"AGENTS.md", "laboratory/CODEX_CAMPAIGN_XII_GOOGLE_ONLY.md"}
KNOWLEDGE = {"CURRENT-VERSION.md", "RECONSTRUCTION-REFERENCE.md", "Script_belongs_here.md", "campaign5/semantic-review.json"}


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT)


def records(revision):
    return {path: entry for row in git("ls-tree", "-r", "-z", revision).decode().split("\0") if row
            for entry, path in [row.split("\t", 1)]}


def diff(before, after):
    return {key for key in before.keys() | after.keys() if before.get(key) != after.get(key)}


def allowed(path):
    return (path in IMPORTS or path.startswith(("redown-mini/", "laboratory/agent-native/campaign12/",
                                               "laboratory/agent-native/evidence/campaign-xii/")) or
            path in {"laboratory/agent-native/" + name for name in KNOWLEDGE})


def verify():
    head = git("rev-parse", "HEAD").decode().strip()
    base, carrier, current = map(records, (BASE, CARRIER, head))
    commits = git("rev-list", "--reverse", BASE + ".." + head).decode().splitlines()
    assert commits and not git("rev-list", "--merges", BASE + ".." + head).strip()
    first = records(commits[0])
    assert git("rev-parse", commits[0] + "^").decode().strip() == BASE
    assert diff(base, first) == IMPORTS and all(first[key] == carrier[key] == current[key] for key in IMPORTS)
    assert git("rev-parse", "redown-mini-local-v2").decode().strip() == LOCAL_TAG
    assert git("rev-parse", "redown-mini-local-v2^{commit}").decode().strip() == BASE
    assert git("rev-parse", "redown-mini-local-v1^{commit}").decode().strip() == "7cdf31489e32d68596cc0c07a9f5d97077f5a97c"
    changed = diff(base, current)
    assert not base.keys() - current.keys()
    assert all(map(allowed, changed)), sorted(path for path in changed if not allowed(path))
    regular = records(REGULAR)
    protected = {path for path in regular if path.startswith(("src/", "extension/", "tests/", "scripts/", "right2cloud-module/", ".github/"))
                 or path in {"package.json", "package-lock.json", ".gitattributes"}}
    assert all(current.get(path) == regular[path] for path in protected)

    archived = AGENT / "evidence/campaign-viii/package-members.sha256"
    members = archived.read_bytes()
    archived_digest = sha256(members).hexdigest()
    assert archived_digest == "2ef1e64915fe7db32c472ca54d5684bd2c3cd4b87d6139751a800daca23c3f4a"
    expected = {path: digest for digest, path in (line.split("  ", 1) for line in members.decode().splitlines())}
    dist = ROOT / "dist/click2cloud"
    observed = package_files(dist)
    assert len(observed) == 363 and set(observed) == set(expected)
    differences = sorted(diff(expected, observed))
    assert differences in ([], ["src/build-info.mjs"])
    identity = metadata(dist)
    assert identity["extensionVersion"] == "3.35.21" and identity["productVersion"] == "1.0.21"
    assert identity["apiVersion"] == "3+1.1" and identity["remoteProtocol"] == "click2cloud-remote-2"
    assert identity["workerCodeDigest"] == "ZLDPfOh3NG2cKdejwA6W9gSEti4UsXg5Utaklvkw0aI"
    regular_evidence = json.loads((AGENT / "evidence/campaign-viii/package.json").read_bytes())
    workers = regular_evidence["workerModules"]
    for row in workers:
        assert sha256((ROOT / row["path"]).read_bytes()).hexdigest() == row["sha256"]
    assert len(workers) == 16
    return {"status": "PASS", "head": head, "immutableImport": commits[0], "protectedSourcePaths": len(protected),
            "inheritedPaths": len(base), "changedAndNewPaths": len(changed), "removedPaths": 0,
            "regular": {"members": len(observed), "archivedMembersSha256": archived_digest,
                        "buildMetadataDifference": differences, "workers": len(workers), "workerDigest": identity["workerCodeDigest"]}}


if __name__ == "__main__":
    print(json.dumps(verify(), indent=2))
