"""Verify the archived Campaign X packages against their own source revisions."""
from hashlib import sha256
import json
from pathlib import Path
import sys

AGENT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(AGENT))
import source_index as source

EVIDENCE = AGENT / "evidence/campaign-x"


def sha(data):
    return sha256(data).hexdigest()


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
            build["git"]["tree"] != release["tree"] or build["version"] != release["version"]):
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


if __name__ == "__main__":
    check_archived_evidence()
    print("Campaign X archived package and receipt checks passed")
