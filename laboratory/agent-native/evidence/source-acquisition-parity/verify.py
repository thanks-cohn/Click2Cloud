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

from collections import Counter

if not __debug__:
    raise RuntimeError("Run without -O to enable verification")
for line in (here / "EVIDENCE-SHA256SUMS").read_text().splitlines():
    checksum, name = line.split()
    assert sha256((here / name).read_bytes()).hexdigest() == checksum, name
for artifact in manifest["artifacts"]:
    data = (here / artifact["file"]).read_bytes()
    assert len(data) == artifact["bytes"] and sha256(data).hexdigest() == artifact["sha256"]
assert manifest["buildHash"] == sha256((here / "build-receipt.json").read_bytes()).hexdigest()
assert manifest["extension"] == receipt["version"] == index["extension"] == "0.1.17"
assert manifest["kit"] == index["version"] == "0.1.20"
assert receipt["extensionId"] == manifest["extensionId"] == "ajppphdiamdobknpamcheohmdbdbeoal"
assert not receipt["git"]["dirty"]
assert set(receipt["hostPermissions"]) >= {"https://*/*", "http://*/*"}
assert "webRequest" in receipt["permissions"]


def read(name):
    return json.loads((here / "runs" / (name + ".json")).read_bytes())


def checked(name):
    report = read(name)
    assert report["installedVerified"] and report["source"] == receipt["git"]["revision"]
    assert report["kitSource"] == manifest["source"] and report["buildHash"] == manifest["buildHash"]
    rows = report["lanes"]
    attempts = [a for row in rows for a in row["attempts"]]
    slots = [s for row in rows for s in row["slots"]]
    t = report["totals"]
    assert t["attempted"] == len(attempts)
    assert t["planned"] == len(slots)
    assert t["verified"] == sum(s["state"] == "verified" for s in slots)
    if attempts:
        events = read(name + "-events")
        ledger = {}
        for line in (here / "runs" / (name + "-attempts.jsonl")).read_text().splitlines():
            entry = json.loads(line)
            entry.pop("lane")
            ledger[entry["id"]] = entry
        assert list(ledger.values()) == attempts
        assert report["recorder"]["complete"] and not report["recorder"]["gaps"]
        for a in attempts:
            assert a["recorder"] == "matched"
            assert any(r.get("gestureId") == a["gestureId"] and r["phase"] == "input" for r in events)
            assert any(r.get("operationId") == a["operationId"] and r["phase"] == "attempt" for r in events)
            if a["action"] == "right-click":
                assert any(r["phase"] == "acquisition" and r["operationId"] == a["operationId"]
                           and r["provenance"] == a["provenance"] for r in events)
    return report, attempts


nine, a = checked("nine")
assert [r["campaign"] for r in nine["lanes"]] == ["C%02d" % i for i in range(1, 10)]
assert not a and nine["totals"]["skipped"] == nine["totals"]["planned"] == 36
assert all(Counter(s["action"] for s in r["slots"]) == {"right-click": 2, "screenshot": 2} for r in nine["lanes"])
deny, a = checked("withheld")
assert len(a) == 1 and a[0]["code"] == "SOURCE_PERMISSION_REQUIRED" and a[0]["sourceRejected"]
assert deny["lanes"][0]["limitReached"]
local, a = checked("local")
t = local["totals"]
assert (t["verified"], t["attempted"], t["independent"], t["rejectedSources"]) == (8, 9, 8, 1)
assert t["rightClickAll"]["delivery"] == 5/6 and t["rightClickFirst"]["delivery"] == 4/5
assert local["restoration"] == "verified"
comparison = read("comparison")
expected = comparison["fixtureSha256"]
assert comparison["base"]["nativeLocalDirect"]["sha256"] == expected["picture.png"]
for entry in a:
    if entry["state"] == "failed":
        assert entry["http"] == 403 and entry["stage"] == "headers" and entry["sourceRejected"]
        continue
    assert entry["independent"] and entry["bytes"] > 0
    if entry["action"] == "screenshot":
        assert min(entry["dimensions"]) > 0
        continue
    url = entry["provenance"]["finalUrl"]["url"]
    if url == comparison["external"]["url"]:
        assert entry["sha256"] == comparison["external"]["sha256"]
    else:
        assert entry["sha256"] == expected[url.split("/")[-1]]
        assert entry["provenance"]["sourceUrl"]["url"] != entry["provenance"]["hostUrl"]["url"]
first, second, video = comparison["miniManual"]["rows"]
assert min(first["durationMs"], second["durationMs"]) >= 32000
for row in (first, second, video, comparison["upgrade"]["after"][0]):
    digest = expected["loading.mp4" if row == video else "picture.png"]
    assert row["outputs"][0]["sha256"] == row["outputs"][0]["diskSha256"] == digest
print("Validated release identity, reports, attempt revisions, recorder joins and comparison digests")
