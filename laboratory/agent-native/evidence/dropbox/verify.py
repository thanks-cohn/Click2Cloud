"""Read the published ZIPs and cross-check their contents and controlled receipts."""
from hashlib import sha256
from pathlib import Path
from zipfile import ZipFile
import json

here = Path(__file__).resolve().parent
for line in (here / "SHA256SUMS").read_text().splitlines():
    checksum, name = line.split()
    assert sha256((here / name).read_bytes()).hexdigest() == checksum, name
manifest = json.loads((here / "manifest.json").read_bytes())
with ZipFile(here / manifest["artifacts"][0]["file"]) as mini, ZipFile(here / manifest["artifacts"][1]["file"]) as kit:
    for archive in (mini, kit):
        assert archive.testzip() is None
        assert len(set(archive.namelist())) == len(archive.namelist())
    receipt = json.loads(kit.read("build-receipt.json"))
    assert kit.read("build-receipt.json") == (here / "build-receipt.json").read_bytes()
    assert {m["path"] for m in receipt["members"]} == set(mini.namelist())
    for m in receipt["members"]:
        data = mini.read(m["path"])
        assert sha256(data).hexdigest() == m["sha256"]
        assert kit.read("redown-mini/src/" + m["path"]) == data
    index = json.loads(kit.read("kit.json"))
    assert index["source"] == manifest["source"]
    assert set(index["files"]) | {"kit.json"} == set(kit.namelist())
    for name, digest in index["files"].items():
        assert sha256(kit.read(name)).hexdigest() == digest, name
    print(len(receipt["members"]), "Mini files and", len(index["files"]), "indexed kit files match")
    sample = kit.read("tests/fixtures/images/picture.png")
    icon = mini.read("icon.png")
run = json.loads((here / "runs/physical.json").read_bytes())
assert len(run["journal"]) == len(run["uploads"]) == 4
for row, upload, source, kind, destination in zip(run["journal"], run["uploads"],
        [sample, sample, None, icon], ["native", "native", "screenshot", "native"],
        ["dropbox-root"] + ["dropbox-folder"] * 3):
    output, = row["outputs"]
    file = upload["file"]
    assert row["kind"] == kind and output["state"] == "complete"
    assert output["provider"] == "dropbox" and output["position"] == destination
    assert output["objectId"] == file["id"] and output["rev"] == file["rev"]
    assert output["observedPath"] == file["path_display"] == ("/" if destination == "dropbox-root" else "/redown/") + output["filename"]
    assert output["bytes"] == file["size"] and output["sha256"] == upload["sha256"]
    if source is not None:
        assert len(source) == output["bytes"] and sha256(source).hexdigest() == output["sha256"]
    assert output["bytes"] <= 4194304
    assert sha256(bytes.fromhex(upload["sha256"])).hexdigest() == output["dropboxContentHash"] == file["content_hash"]
print("Three native saves and one screenshot match controlled upload observations")
