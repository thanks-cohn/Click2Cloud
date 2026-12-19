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
physical = json.loads((here / "runs/physical.json").read_bytes())
kinds = {"all": ["original", "thumbnail", "screenshot"], "screenshot": ["screenshot"],
         "right-click": ["original", "thumbnail"]}
destinations = {"onedrive-root": ("General Cloud", "drive!root", "/"),
                "onedrive-folder": ("ReDown Folder", "drive!folder", "/redown/")}
operations, objects = set(), set()
assert [r["plan"]["action"] for r in physical["runs"]] == list(kinds)
for run in physical["runs"]:
    plan, totals = run["plan"], run["actionTotals"]
    assert plan["provider"] == "onedrive" and plan["campaigns"] == 1
    assert run["installedKit"]["source"] == manifest["source"]
    assert run["restoration"] == "VERIFIED" and not run["blocker"] and not run["unresolvedOperations"]
    for domain in ("native", "screenshot"):
        status = run["domains"][domain]
        assert status["restoration"] in ("VERIFIED", "UNCHANGED") and status["pending"] is None
    actions = run["actions"]
    assert len(actions) == totals["intended"] == totals["attempted"] == totals["receiptComplete"] == totals["reviewPending"]
    assert not any(totals[key] for key in ("independentlyVerified", "pending", "failed", "skipped", "notRun", "predispatchBlocked"))
    fixtures = {a["fixture"] for a in actions}
    assert len(fixtures) == plan["count"]
    expected = Counter((f, k, d) for f in fixtures for k in kinds[plan["action"]] for d in destinations)
    assert Counter((a["fixture"], a["kind"], a["history"]["destination"]) for a in actions) == expected
    paths, keys = [], []
    for a in actions:
        h, j, u = a["history"], a["journal"], a["upload"]
        label, parent, prefix = destinations[h["destination"]]
        assert h["destination"] == j["position"] and h["driveId"] == "drive"
        assert h["provider"] == j["provider"] == "onedrive"
        assert h["state"] == j["state"] == "complete" and j["targetMatches"]
        assert h["proof"] == j["evidence"] == "provider-content-readback"
        assert a["verdict"] == h["verification"] == "REVIEW_PENDING"
        assert h["outputId"] == j["id"] == a["operationId"] + "-1"
        assert h["objectId"] == j["objectId"] == u["id"]
        assert h["rev"] == j["rev"] and h["parentId"] == u["parentId"] == parent
        assert h["name"] == j["filename"] == u["name"]
        assert h["observedPath"] == j["observedPath"] == prefix + u["name"]
        assert h["bytes"] == j["bytes"] == u["bytes"] > 0
        assert h["sourceSha256"] == j["sha256"] == u["sha256"]
        if a["kind"] == "screenshot":
            keys.append("alt+q")
        else:
            paths.append(["ReDown", "OneDrive", label])
            assert a["catalogSha256"] == u["sha256"] and a["catalogBytes"] == u["bytes"]
        operations.add(a["operationId"])
        objects.add(u["id"])
    inputs = run["inputs"]
    assert paths == [e["path"] for e in inputs if e["phase"] == "menu-path"]
    assert len(paths) == sum(e.get("button") == "right" for e in inputs) == sum(e.get("kind") == "native" for e in inputs)
    assert keys == [e["keys"] for e in inputs if e.get("kind") == "screenshot"]
assert len(operations) == len(objects) == 16
print("12 native and 4 Alt+Q receipts match recorded controlled uploads. No live Microsoft witness.")
fixtures = json.loads((here / "runs/campaigns.json").read_bytes())["runs"]
assert len(fixtures) == 7 and sum(r["actions"]["receiptComplete"] for r in fixtures) == 68
assert all(r["restoration"] == "VERIFIED" and r["recorder"] == "MATCHED" for r in fixtures)
print("7 fixture runs, 68 controlled actions")
