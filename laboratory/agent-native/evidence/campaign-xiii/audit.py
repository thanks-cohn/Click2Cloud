"""Run with the kit Python in the source checkout. Print a reproducible evidence index."""

import datetime
import hashlib
import json
import subprocess
import sys
from collections import Counter, defaultdict
from pathlib import Path, PurePosixPath
from zipfile import ZipFile

import jsonschema

E = Path(__file__).resolve().parent
C = E.parents[1] / "campaign13"
root = C.parents[2]
sys.path.insert(0, str(C))
import evidence


def check(value, name):
    if not value:
        raise ValueError(name)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def read(path):
    return json.loads(path.read_bytes())


def schema(name):
    doc = read(C / (name + ".schema.json"))
    jsonschema.Draft202012Validator.check_schema(doc)
    return jsonschema.Draft202012Validator(
        doc, format_checker=jsonschema.FormatChecker()
    )


subprocess.run([sys.executable, str(C / "knowledge.py"), "--check"], check=True)
K = read(C / "knowledge.json")
receipt = read(E / "build-receipt.json")
out = {"build": receipt["git"], "indexedFiles": len(K["files"]), "reports": {}}
for line in (E / "SHA256SUMS").read_text().splitlines():
    digest, name = line.split()
    check(sha((E / name).read_bytes()) == digest, name)

with (
    ZipFile(E / "redown-mini-0.1.10-regression-kit.zip") as kit,
    ZipFile(E / "redown-mini-0.1.10-unpacked.zip") as extension,
):
    m = json.loads(kit.read("kit.json"))
    check(
        m["source"] == receipt["git"]["revision"] and not receipt["git"]["dirty"], "git"
    )
    check(
        kit.read("build-receipt.json") == (E / "build-receipt.json").read_bytes(),
        "receipt",
    )
    for archive, names in [
        (kit, [*m["files"], "kit.json"]),
        (extension, [f["path"] for f in receipt["members"]]),
    ]:
        check(sorted(archive.namelist()) == sorted(set(names)), "unexpected members")
        for name in names:
            check(
                not PurePosixPath(name).is_absolute()
                and ".." not in PurePosixPath(name).parts
                and "\\" not in name
                and ":" not in name,
                name,
            )
    for name, expected in m["files"].items():
        check(sha(kit.read(name)) == expected, name)
    for row in receipt["members"]:
        name = row["path"]
        path = "redown-mini/src/" + name
        check(
            sha(extension.read(name))
            == row["sha256"]
            == m["files"][path]
            == sha((root / path).read_bytes()),
            name,
        )
    for row in K["files"]:
        path = row["path"]
        if path.startswith("campaign13/"):
            path = "laboratory/agent-native/" + path
        check(m["files"][path] == row["sha256"], path)
    pin = read(C / "site-pin.json")
    check(pin["revision"] == m["site"], "site")
    for name, digest in pin["files"].items():
        check(
            m["files"]["laboratory/agent-native/campaign13/site/" + name] == digest,
            name,
        )
    out.update(
        hashedMembers=len(m["files"]),
        extensionMembers=len(receipt["members"]),
        siteFiles=len(pin["files"]),
    )

report, stream, session = map(schema, ["report", "stream", "session"])
ids = [r["id"] for r in K["coverage"]]
for folder in sorted(E.glob("*/report.json")):
    data = read(folder)
    report.validate(data)
    for name, digest in data["artifacts"].items():
        check(sha((folder.parent / name).read_bytes()) == digest, name)
    check(Counter(c["status"] for c in data["cases"]) == data["counts"], folder)
    if folder.parent.name != "example-synthetic":
        check([c["id"] for c in data["cases"]] == ids, folder)
        check(data["plan"]["buildHash"] == m["files"]["build-receipt.json"], folder)
        if data["plan"]["profile"] == "all":
            check(
                read(folder.parent / "generated.json") == read(E / "generated.json"),
                folder,
            )
    out["reports"][folder.parent.name] = dict(
        counts=data["counts"], reasons=dict(Counter(c["reason"] for c in data["cases"]))
    )
for file in [E / "handoff.jsonl", *E.glob("*/*.jsonl")]:
    for line in file.read_text().splitlines():
        stream.validate(json.loads(line))

rows = read(E / "generated.json")["rows"] + read(E / "fanout.json")
check(len(set(r["id"] for r in rows)) == len(rows), "duplicate case")
check(
    all(r["status"] == "PASS" and r.get("journey", "J05") in ids for r in rows),
    "scenario",
)
out["controlled"] = dict(Counter(r.get("journey", "worker masks") for r in rows))
producers = defaultdict(list)
for row in K["producers"]:
    source = root / "redown-mini/src" / row["source"]
    check(0 < row["line"] <= len(source.read_text().splitlines()), row)
    producers[row["id"]].append(row)
hits = defaultdict(Counter)
for name in ["quiet", "refresh", "next", "adapter", "restart", "settled"]:
    data = read(E / (name + ".json"))
    session.validate(data)
    for e in evidence.validate_session(data):
        key = e["producer"] + "." + e["phase"]
        check(key in producers, key)
        check(
            data["session"]["mode"] == "heavy" or producers[key][0]["mode"] == "both",
            key,
        )
        check(
            abs(
                datetime.datetime.fromisoformat(e["utc"]).timestamp() * 1000
                - e["epochMs"]
            )
            < 1,
            key,
        )
        hits[key][name] += 1
out["producerRows"] = len(K["producers"])
out["sampleCounts"] = {key: hits[key] for key in sorted(producers)}
out["noSampleWitness"] = [key for key in sorted(producers) if not hits[key]]
live = read(E / "adapter.json")
settled = read(E / "settled.json")
check(
    live["events"] == settled["events"][:-1] and not settled["complete"], "settlement"
)
check(not out["noSampleWitness"], "unobserved event family")
print(json.dumps(out, indent=2))
