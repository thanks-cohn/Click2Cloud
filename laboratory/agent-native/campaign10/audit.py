"""Validate exact Campaign X admissions, origin ancestry and package conservation."""

import argparse
from collections import Counter
import gzip
from hashlib import sha256
import json
from pathlib import Path
import subprocess
import sys

HERE = Path(__file__).resolve().parent
AGENT = HERE.parent
sys.path.insert(0, str(AGENT))
from campaign2 import extract
from campaign8 import conservation
import source_index as source
from campaign10 import records

INCOMING = "e319f4fd1fa1de64006a4e50b2e90ce751fd33ab"
CARRIER = "0b7ec3566e6715288331a5151f9b2d6d5a94f9f2"
IMPORT = ("AGENTS.md", "laboratory/CODEX_CAMPAIGN_X_REDOWN_MINI.md")
EVIDENCE = AGENT / "evidence/campaign-x"
OWN_MANIFEST = HERE.relative_to(source.ROOT).as_posix() + "/admission.json"
PROTECTED = ("src/", "extension/", "right2cloud-module/", "tests/", "scripts/", ".github/")
ROOT_PROTECTED = {"package.json", "package-lock.json", "wrangler.toml", ".gitattributes"}
WORKER = "ZLDPfOh3NG2cKdejwA6W9gSEti4UsXg5Utaklvkw0aI"


def sha(data):
    return sha256(data).hexdigest()


def git(*args):
    return source.git(*args).decode().strip()


def differs(old, new):
    return {path for path in old.keys() | new.keys() if old.get(path) != new.get(path)}


def check_paths(before, after, admission):
    catalog = records.build_index(json.loads((HERE / "catalog.json").read_bytes()))
    changed = differs(before, after)
    if any(path.startswith(PROTECTED) or path in ROOT_PROTECTED for path in changed):
        raise ValueError("Protected original bytes or modes differ")
    for entry in admission:
        path = entry["path"]
        if entry["documentation"] not in after or not entry["reason"] or set(entry["recordIds"]) - catalog.keys():
            raise ValueError("Missing documentation, ownership or relationship for " + path)
        if not entry["newSha256"] and path != OWN_MANIFEST:
            raise ValueError("Missing admitted file hash for " + path)
    errors = conservation.compare(before, after, admission, incoming=INCOMING)
    if errors:
        raise ValueError("Unaccounted path or blob: " + ", ".join(errors))


def check_archive(metadata):
    from zipfile import ZipFile

    name = metadata["name"]
    if Path(name).name != name or not name.endswith(".zip"):
        raise ValueError("Invalid evidence archive locator")
    path = EVIDENCE / name
    if sha(path.read_bytes()) != metadata["sha256"]:
        raise ValueError("Evidence archive digest mismatch")
    with ZipFile(path) as archive:
        if len(archive.namelist()) != len(metadata["members"]) or set(archive.namelist()) != set(metadata["members"]):
            raise ValueError("Evidence member set mismatch")
        for member, expected in metadata["members"].items():
            raw = archive.read(member)
            if len(raw) != expected["bytes"] or sha(raw) != expected["sha256"]:
                raise ValueError("Evidence member readback failed: " + member)
    return path


def check_mini_build(path, release):
    from zipfile import ZipFile

    with ZipFile(path) as archive:
        build = json.loads(archive.read(release["receipt"]))
    members = build["members"]
    encoded = (json.dumps(members, ensure_ascii=False, indent=2) + "\n").encode()
    if sha(encoded) != build["membersSha256"] or build["membersSha256"] != release["membersSha256"]:
        raise ValueError("Mini member manifest mismatch")
    if (build["git"]["dirty"] or build["git"]["revision"] != release["runtimeRevision"] or
            build["git"]["tree"] != release["tree"] or build["version"] != release["version"] or build["dependencies"]):
        raise ValueError("Mini build provenance differs")
    for row in members:
        path = "redown-mini/src/" + row["path"]
        raw = source.git("show", build["git"]["revision"] + ":" + path)
        if sha(raw) != row["sha256"] or len(raw) != row["bytes"] or row["mode"] != "0644":
            raise ValueError("Mini member differs from source: " + path)



def check_archived_evidence():
    qualification = json.loads((EVIDENCE / "qualification.json").read_bytes())
    check_mini_build(check_archive(qualification["archive"]), qualification["mini"])
    if follow := qualification.get("followThrough"):
        check_mini_build(check_archive(follow["archive"]), follow["currentMini"])
    return qualification


def audit(revision):
    before, carrier, after = (extract.inventory(pin) for pin in (INCOMING, CARRIER, revision))
    if gzip.decompress((EVIDENCE / "incoming-git-tree.tsv.gz").read_bytes()) != source.git("ls-tree", "-rlz", INCOMING):
        raise ValueError("Frozen IX Git inventory mismatch")
    if differs(before, carrier) != set(IMPORT) or any(after[path] != carrier[path] for path in IMPORT):
        raise ValueError("Carrier import differs")
    if git("merge-base", revision, CARRIER) != INCOMING or git("rev-list", "--merges", INCOMING + ".." + revision):
        raise ValueError("Unexpected carrier ancestry or merge")
    first = git("rev-list", "--reverse", INCOMING + ".." + revision).splitlines()[0]
    imported = extract.inventory(first)
    if git("rev-parse", first + "^") != INCOMING or differs(before, imported) != set(IMPORT):
        raise ValueError("First commit is not the exact two-file import")
    if any(imported[path] != carrier[path] for path in IMPORT):
        raise ValueError("First commit or carrier blob mismatch")
    data = json.loads(source.git("show", revision + ":" + OWN_MANIFEST))
    if (data["schemaVersion"], data["incoming"], data["carrier"]) != (1, INCOMING, CARRIER):
        raise ValueError("Wrong admission schema or authority")
    check_paths(before, after, data["entries"])
    protected_count = sum(path.startswith(PROTECTED) or path in ROOT_PROTECTED for path in before)
    versions = json.loads((AGENT / "current-version.json").read_bytes())["identity"]
    if (versions["product"], versions["chrome"], versions["runtime"]) != (
        "1.0.21 Alpha 1", "3.35.21", "92e7c980afa7925f8c452aa9ef1b15cee567154e"
    ):
        raise ValueError("Unexpected original product release")
    qualification = check_archived_evidence()
    if qualification["protectedWorker"]["digest"] != WORKER or qualification["protectedWorker"]["members"] != 16:
        raise ValueError("Protected Worker proof differs")
    result = records.validate(json.loads(records.CATALOG.read_bytes()))
    changes = differs(before, after)
    return {"status": "PASS", "revision": revision, "incoming": INCOMING, "carrier": CARRIER,
            "importCommit": first, "baselinePaths": len(before), "candidatePaths": len(after),
            "admittedPaths": len(changes), "retainedPaths": len(before.keys() - changes),
            "protectedPaths": protected_count, "pathDispositions": dict(Counter(
                "added" if path not in before else "updated" for path in changes)), "records": result}


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--revision", default="HEAD")
    args = cli.parse_args()
    try:
        revision = git("rev-parse", "--verify", "--end-of-options", args.revision + "^{commit}")
        result = audit(revision)
    except (ValueError, KeyError, OSError, subprocess.SubprocessError) as error:
        result = {"status": "FAIL", "error": str(error)}
    print(source.encode(result).decode(), end="")
    return 0 if result["status"] == "PASS" else 3


if __name__ == "__main__":
    raise SystemExit(main())
