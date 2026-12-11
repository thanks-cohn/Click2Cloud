"""Verify the exact Campaign XI branch import, admitted paths and protected bytes."""
from pathlib import Path
import json
import sys

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from campaign11.venture import git, validate

BASE = "7cdf31489e32d68596cc0c07a9f5d97077f5a97c"
CARRIER = "006a5a3f155e1bbd2ff1fa3186fa9eb05a7ff451"
TAG = "3b5a37cd86536c8cf69e54f5f0f0d66cfcb9c686"
IMPORTS = {"AGENTS.md", "laboratory/CODEX_CAMPAIGN_XI_MINI_MANIFEST_API.md"}
PROTECTED = ("src/", "extension/", "right2cloud-module/", "tests/", "scripts/", ".github/")
PROTECTED_ROOT = {".gitattributes", "package.json", "package-lock.json", "wrangler.toml"}
MANIFEST = "laboratory/agent-native/campaign11/admission.json"


def records(revision):
    data = git("ls-tree", "-r", "-z", revision).decode()
    return dict((path, entry) for entry, path in [line.split("\t", 1) for line in data.split("\0") if line])


def switched(left, right):
    return {path for path in left.keys() | right.keys() if left.get(path) != right.get(path)}


def pin(name):
    return git("rev-parse", name).decode().strip()


def check(revision, row_index):
    base, carrier, current = map(records, (BASE, CARRIER, revision))
    if pin("redown-mini-local-v1") != TAG or pin("redown-mini-local-v1^{commit}") != BASE:
        raise ValueError("V1 reference changed")
    if switched(base, carrier) != IMPORTS or git("merge-base", revision, CARRIER).decode().strip() != BASE:
        raise ValueError("Unexpected carrier or lineage")
    commits = git("rev-list", "--reverse", BASE + ".." + revision).decode().splitlines()
    if not commits or git("rev-list", "--merges", BASE + ".." + revision):
        raise ValueError("Expected at least one linear Campaign XI commit")
    imported = records(commits[0])
    if pin(commits[0] + "^") != BASE or switched(base, imported) != IMPORTS or any(
            imported[path] != carrier[path] or current[path] != carrier[path] for path in IMPORTS):
        raise ValueError("First commit must contain the two exact files")
    changed = switched(base, current)
    frozen = {path for path in base if path.startswith(PROTECTED) or path in PROTECTED_ROOT
              or path.startswith("laboratory/agent-native/evidence/campaign-x/")}
    if frozen & changed or any(path.startswith(PROTECTED) for path in changed):
        raise ValueError("Protected original or frozen evidence changed")
    if base.keys() - current.keys():
        raise ValueError("An inherited path was lost")
    if changed != row_index.keys() | {MANIFEST}:
        raise ValueError("Admission differs from Git paths")
    for path, row in row_index.items():
        if base.get(path) != row["before"] or current[path] != row["after"] or not row["reason"]:
            raise ValueError("Unaccounted or incorrect before/after record " + path)
    return {"status": "PASS", "branchRevision": revision, "workOrderImport": commits[0], "originalPathsAndXReceiptsProtected": len(frozen),
            "incomingPaths": len(base), "admittedPaths": len(changed), "unchangedPaths": len(base) - len(base.keys() & changed),
            "protectedModesMatch": True, "merges": 0}


if __name__ == "__main__":
    revision = pin((sys.argv[1] if len(sys.argv) == 2 else "HEAD") + "^{commit}")
    index = json.loads((HERE / "admission.json").read_bytes())["paths"]
    result = check(revision, index)
    for key in index:
        modified = index.copy()
        modified.pop(key)
        try:
            check(revision, modified)
        except ValueError:
            break
        raise ValueError("Unadmitted path negative control passed")
    result["venture"] = validate()
    print(json.dumps(result, indent=2))
