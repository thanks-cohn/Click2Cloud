"""Check XII lineage, conserved input paths and Regular package parity."""
from hashlib import sha256
import json
from pathlib import Path
import subprocess
import sys
from zipfile import ZipFile

AGENT = Path(__file__).resolve().parents[1]
ROOT = AGENT.parents[1]
sys.path.insert(0, str(AGENT))
from graft4_package import metadata, package_files

BASE = "46038a09d5e735bdaa091acede8f6c8fd688f0d0"
CARRIER = "ecaf0b7c53a5c65187c02e7d45bc2826068432b2"
REVISED_ORDER = "2e4fb994abe7c20925fe8347c891846793919e2e"
BEFORE = "ffbcf6145ebba66939a105621f535b8e31853115"
ORDER = "laboratory/CODEX_CAMPAIGN_XII_GOOGLE_ONLY.md"
REGULAR = "92e7c980afa7925f8c452aa9ef1b15cee567154e"
LOCAL_TAG = "b50d5ba0374a375b8b13d1027d210a7be4cf6034"
IMPORTS = {"AGENTS.md", "laboratory/CODEX_CAMPAIGN_XII_GOOGLE_ONLY.md"}
ADMISSION = "laboratory/agent-native/campaign12/admission.json"
DELIVERY = AGENT / "evidence/campaign-xii"
KNOWLEDGE = {"CURRENT-VERSION.md", "DOCUMENTATION.md", "RECONSTRUCTION-REFERENCE.md", "Script_belongs_here.md",
             "Script_belongs_here.index.json", "campaign2/refresh.py", "campaign5/semantic-review.json",
             "current_version.py", "graft4_knowledge.py"}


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


def require(condition, message):
    if not condition:
        raise ValueError(message)


def admission(tree):
    before, after = records(BASE), records(tree)
    changes = {}
    for path in sorted(diff(before, after) - {ADMISSION}):
        if path in IMPORTS:
            reason = "Exact owner-request carrier import"
        elif path.startswith("redown-mini/"):
            reason = "Independent Mini candidate source, packaging or user instructions"
        elif path.startswith("laboratory/agent-native/evidence/campaign-xii/"):
            reason = "Campaign XII package, reproducibility or qualification evidence"
        else:
            reason = "Campaign XII non-shipping knowledge or instrument"
        changes[path] = {"before": before.get(path), "after": after.get(path), "reason": reason,
                         "reference": "laboratory/agent-native/campaign12/README.md"}
    return {"schemaVersion": 1, "baseline": BASE, "carrier": CARRIER, "revisedWorkOrder": REVISED_ORDER,
            "candidateBefore": BEFORE, "paths": changes}


def verify_conservation(head):
    base, carrier, current = map(records, (BASE, CARRIER, head))
    commits = git("rev-list", "--reverse", BASE + ".." + head).decode().splitlines()
    require(commits and not git("rev-list", "--merges", BASE + ".." + head).strip(), "Expected linear Campaign XII lineage")
    first = records(commits[0])
    require(git("rev-parse", commits[0] + "^").decode().strip() == BASE, "Campaign XII must start at Local V2")
    require(diff(base, first) == IMPORTS and all(first[key] == carrier[key] for key in IMPORTS),
            "Original Campaign XII import differs from its immutable carrier")
    previous, revised = map(records, (BEFORE, REVISED_ORDER))
    subprocess.check_call(["git", "merge-base", "--is-ancestor", BEFORE, head], cwd=ROOT)
    require(current[ORDER] == revised[ORDER] and current["AGENTS.md"] == previous["AGENTS.md"],
            "Revised request or branch instructions differ")
    old_evidence = {path for path in previous if path.startswith("laboratory/agent-native/evidence/campaign-xii/")}
    require(all(current.get(path) == previous[path] for path in old_evidence), "0.1.7 evidence changed")
    require(len(old_evidence) > 0, "0.1.7 evidence unavailable")
    require(git("rev-parse", "redown-mini-local-v2").decode().strip() == LOCAL_TAG and
            git("rev-parse", "redown-mini-local-v2^{commit}").decode().strip() == BASE, "Local V2 tag changed")
    require(git("rev-parse", "redown-mini-local-v1^{commit}").decode().strip() ==
            "7cdf31489e32d68596cc0c07a9f5d97077f5a97c", "Local V1 tag changed")
    changed = diff(base, current)
    require(not base.keys() - current.keys(), "A Campaign XI path is missing")
    require(all(map(allowed, changed)), "Unexpected changes: " + ", ".join(sorted(path for path in changed if not allowed(path))))
    if ADMISSION in current:
        require(json.loads(git("show", head + ":" + ADMISSION)) == admission(head), "Campaign XII Git admission differs")
    regular = records(REGULAR)
    protected = {path for path in regular if path.startswith(("src/", "extension/", "tests/", "scripts/", "right2cloud-module/", ".github/"))
                 or path in {"package.json", "package-lock.json", ".gitattributes"}}
    require(all(current.get(path) == regular[path] for path in protected), "Protected Regular source differs")
    return {"status": "PASS", "head": head, "immutableImport": commits[0], "revisedWorkOrder": REVISED_ORDER,
            "candidateBefore": BEFORE, "historicalEvidenceFilesPreserved": len(old_evidence), "protectedSourcePaths": len(protected),
            "inheritedPaths": len(base), "changedAndNewPaths": len(changed), "removedPaths": 0}


def verify_archive(directory):
    build = json.loads((directory / "build-receipt.json").read_bytes())
    qualified = json.loads((directory / "qualification.json").read_bytes())["candidate"]
    archive = directory / qualified["zip"]
    require(build["git"]["dirty"] is False and qualified["runtimeRevision"] == build["git"]["revision"], "Candidate source receipt differs")
    require(sha256(archive.read_bytes()).hexdigest() == qualified["zipSha256"], "Candidate ZIP checksum differs")
    require(build["membersSha256"] == qualified["membersSha256"], "Candidate member digest differs")
    with ZipFile(archive) as package:
        require(package.namelist() == [item["path"] for item in build["members"]], "Candidate ZIP membership differs")
        for item in build["members"]:
            name = item["path"]
            content = package.read(name)
            require(sha256(content).hexdigest() == item["sha256"] and
                    git("show", qualified["runtimeRevision"] + ":redown-mini/src/" + name) == content and
                    package.getinfo(name).external_attr >> 16 == 0o100644, "Candidate file differs: " + name)
    return {"members": len(build["members"]), "zipSha256": qualified["zipSha256"], "membersSha256": build["membersSha256"]}


def verify():
    head = git("rev-parse", "HEAD").decode().strip()
    conservation = verify_conservation(head)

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
    return conservation | {"candidateBeforePackage": verify_archive(DELIVERY),
                            "candidate": verify_archive(DELIVERY / "completion"),
                            "regular": {"members": len(observed), "archivedMembersSha256": archived_digest,
                                       "buildMetadataDifference": differences, "workers": len(workers),
                                       "workerDigest": identity["workerCodeDigest"]}}


if __name__ == "__main__":
    if len(sys.argv) == 3 and sys.argv[1] == "--admit-tree":
        print(json.dumps(admission(sys.argv[2]), indent=2))
    else:
        print(json.dumps(verify(), indent=2))
