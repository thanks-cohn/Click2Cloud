"""Check a published Mini ZIP against its own receipt, independent of the working tree."""
from hashlib import sha256
import json
from pathlib import Path
from zipfile import ZipFile


def verify(path):
    release = json.loads(path.read_bytes())
    receipt = json.loads(path.with_name(release["buildReceipt"]).read_bytes())
    package = path.with_name(release["artifact"])
    if sha256(package.read_bytes()).hexdigest() != release["zipSha256"]:
        raise ValueError("Published Mini ZIP has changed")
    if receipt["git"]["revision"] != release["runtimeRevision"] or receipt["version"] != release["version"]:
        raise ValueError("Mini receipt and release differ")
    with ZipFile(package) as archive:
        if archive.namelist() != [row["path"] for row in receipt["members"]]:
            raise ValueError("ZIP contents differ from this release's receipt")
        for row in receipt["members"]:
            data = archive.read(row["path"])
            if len(data) != row["bytes"] or sha256(data).hexdigest() != row["sha256"]:
                raise ValueError("Unexpected bytes for " + row["path"])
    return {key: release[key] for key in ("version", "runtimeRevision", "status", "zipSha256")}


if __name__ == "__main__":
    print(json.dumps(verify(Path(__file__).resolve().parents[1] / "evidence/campaign-xii/0.1.9/qualification.json")))
