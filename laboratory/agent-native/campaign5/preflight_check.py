"""Reproduce the newline failure and qualify the collector on a rebuilt frozen .17 package."""

import argparse
from hashlib import sha256
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from campaign4 import owner_collect
from graft4_package import metadata, package_files
import source_index as source

RUNTIME = "298ebf1884a470ef66878a64fc8454c97cf7fffd"


def expect(condition, message):
    if not condition:
        raise ValueError(message)


def check(package):
    reference = owner_collect.REFERENCES["17"]
    receipt, members = owner_collect.expected(reference)
    data = {name: (reference / name).read_bytes() for name in ("package.json", "package-members.sha256")}
    for name, raw in data.items():
        path = (reference / name).relative_to(source.ROOT).as_posix()
        expect(raw == source.git("show", "b224124b:" + path), "Reference diverges from the .17 handoff: " + name)
    expect(metadata(package)["revision"] == RUNTIME, "Use a package built at the frozen .17 runtime pin")
    expect(package_files(package) == members, "Full .17 package differs from the pinned member list")
    original = data["package-members.sha256"]
    converted = original.replace(b"\n",b"\r\n")
    expect(sha256(converted).hexdigest() != receipt["memberListSha256"], "Original raw check did not reproduce")
    results = []
    with TemporaryDirectory(prefix="redown-preflight-controls-") as work:
        work = Path(work)
        fixture = work / "reference"
        fixture.mkdir()
        def references(receipt_data, list_data):
            for name, raw in (("package.json", receipt_data), ("package-members.sha256", list_data)):
                file = fixture / name
                file.unlink(missing_ok=True)
                file.write_bytes(raw)
        scenarios = (
            ("pinned-lf", data["package.json"], original, "PASS"),
            ("windows-crlf-simulation", data["package.json"].replace(b"\n",b"\r\n"), converted, "PASS"),
            ("mixed-lines", data["package.json"], converted.replace(b"\r\n", b"\n", 1), "FAIL"),
            ("changed-member-list", data["package.json"], b"0" * 64 + original[64:], "FAIL"),
            ("stale-receipt", data["package.json"].replace(b"3.35.17",b"3.35.16"), original, "FAIL"),
            ("paired-forgery", data["package.json"].replace(receipt["memberListSha256"].encode(),
                 sha256(b"0" * 64 + original[64:]).hexdigest().encode()), b"0" * 64 + original[64:], "FAIL"),
        )
        with patch.dict(owner_collect.REFERENCES, {"17": fixture}):
            for scenario, receipt_data, list_data, expected in scenarios:
                references(receipt_data, list_data)
                output = work / scenario
                output.mkdir()
                row = owner_collect.collect(package, fixture, output)
                readback = json.loads((output / "evidence.json").read_bytes())
                expect(row == readback and row["outcome"] == expected, "Unexpected outcome: " + scenario)
                if expected == "PASS":
                    expect(owner_collect.validate(output / "evidence.json", fixture)["status"] == "validated-shape",
                           "Owner report validation failed")
                results.append({"scenario":scenario, "expected":expected, "actual":row["outcome"],
                                "reason":row["reason"],"jsonReadback":True})
            references(data["package.json"], original)
            file = fixture / "package-members.sha256"
            file.unlink()
            file.symlink_to(reference / file.name)
            output = work / "link"
            output.mkdir()
            row = owner_collect.collect(package, fixture, output)
            expect(row["outcome"] == "FAIL" and json.loads((output / "evidence.json").read_bytes()) == row,
                   "Symlink fixture was not rejected with JSON")
            results.append({"scenario":"linked-reference", "expected":"FAIL", "actual":row["outcome"],
                            "reason":row["reason"],"jsonReadback":True})
    expect(not work.exists() and package_files(package) == members, "Disposable or package state changed")
    return {"runtime":RUNTIME,"tree":receipt["tree"],"members":len(members),"workers":len(receipt["workerModules"]),
            "memberListSha256":receipt["memberListSha256"], "simulatedWindowsRawSha256":sha256(converted).hexdigest(),
            "platform":"Linux simulation", "oldRawCheck":"FAIL", "controls":results, "restored":True}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("package", type=Path, help="unpacked package just built from the exact .17 runtime")
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    report = check(args.package.resolve(strict=True))
    with args.output.open("xb") as stream:
        stream.write(source.encode(report))
