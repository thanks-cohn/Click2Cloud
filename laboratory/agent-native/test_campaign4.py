"""Focused regression checks for Campaign IV extraction and evidence boundaries."""

from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
import json
import shutil
import unittest

from campaign4 import census, owner_collect, protocol, views
import source_index as source


class CampaignIV(unittest.TestCase):
    def test_tap_exact_fixture_membership(self):
        ok = b"TAP version 13\nok 1 - alpha\nok 2 - beta\n1..2\n# pass 2\n# fail 0\n# cancelled 0\n# skipped 0\n# todo 0\n"
        self.assertEqual(protocol.exact_tap(ok, ["alpha", "beta"]), ["alpha", "beta"])
        for raw in (ok.replace(b"beta", b"alpha"), ok.replace(b"beta", b"gamma"),
                    ok.replace(b"ok 2 - beta\n", b""), ok.replace(b"# skipped 0", b"# skipped 1"),
                    ok.replace(b"ok 2 - beta", b"not ok 2 - beta")):
            with self.subTest(raw=raw), self.assertRaises(ValueError):
                protocol.exact_tap(raw, ["alpha", "beta"])

    def test_allowlist_and_pins(self):
        self.assertEqual(protocol.protected_delta(protocol.RUNTIME), ".16")
        with self.assertRaises(ValueError):
            protocol.protected_delta("HEAD")
        with self.assertRaises(ValueError):
            protocol.reviewed_selection("provider-proof", ["unreviewed"])
        with self.assertRaises(ValueError):
            protocol.new_identity(b"malformed", "extension/manifest.json")

    def test_computed_key_callback_and_shadowing(self):
        path = "src/research-fixture.mjs"
        text = """
const stable = 'firstKey';
const alias = stable;
owner[alias]();
let mutable = 'mutableKey';
owner[mutable]();
{ const stable = 'shadowKey'; owner[stable](); }
function ready() {}
button.addEventListener('load', ready);
button.addEventListener('defer', injected);
"""
        with patch.object(census.source, "EXTRACTOR", source.HERE / "parser/extract.mjs"):
            result = census.parser_rows([path], {path: text}, {path}, [])[path]["facts"]
        keys = [row[1] for row in result if row[0] == "computed-key-value"]
        self.assertEqual(keys, ["firstKey", "shadowKey"])
        self.assertEqual(sum(row[0] == "callback-binding" for row in result), 1)
        self.assertIn(["callback-port", "load"], [row[:2] for row in result])

    def test_malformed_members_and_symlink(self):
        with TemporaryDirectory() as temporary:
            root = Path(temporary)
            target = root / "other"
            target.write_text("test")
            (root / "raw.txt").symlink_to(target)
            with self.assertRaises(ValueError):
                protocol.bounded_read(root, "raw.txt", 100)
            with self.assertRaises(ValueError):
                owner_collect.safe_file(root / "raw.txt")

    def test_owner_preflight_with_tiny_package(self):
        with TemporaryDirectory() as temporary:
            root = Path(temporary)
            reference, package, out = (root / name for name in ("reference", "package", "out"))
            for directory in (reference, package / "src", out):
                directory.mkdir(parents=True)
            expected = {"revision": protocol.RUNTIME, "productVersion": "1.0.16", "extensionVersion": "3.35.16"}
            receipt_bytes = source.encode(expected).rstrip()
            metadata = b"export const BUILD_INFO=Object.freeze(" + receipt_bytes + b");\n"
            file = package / "src/build-info.mjs"
            file.write_bytes(metadata)
            raw = (owner_collect.identity(metadata) + "  src/build-info.mjs\n").encode()
            (reference / "package-members.sha256").write_bytes(raw)
            (reference / "package.json").write_bytes(source.encode({
                "memberListSha256": owner_collect.identity(raw), "packageMembers": 1, "buildInfo": expected, "extensionId": "fixture"
            }))
            self.assertEqual(owner_collect.collect(package, reference, out)["outcome"], "PASS")
            report = out / "evidence.json"
            self.assertEqual(owner_collect.validate(report, reference)["status"], "validated-shape")
            modified = json.loads(report.read_bytes())
            modified["unreviewed"] = "input"
            report.write_bytes(source.encode(modified))
            with self.assertRaises(ValueError):
                owner_collect.validate(report, reference)
            file.write_bytes(metadata.replace(b"1.0.16", b"1.0.15"))
            with self.assertRaisesRegex(ValueError, "stale"):
                owner_collect.preflight(package, reference)

    def test_matrix_covers_every_canonical_gap(self):
        model = views.capabilities.read(source.HERE / "Script_belongs_here.index.json")
        matrix = views.matrix(model, {"results": []})
        self.assertEqual(matrix["coverage"]["canonicalGaps"], 17)
        self.assertEqual(matrix["coverage"]["postponed"], ["B02", "B01", "B03", "B04", "B05"])

    def test_retained_bundle_and_forgery(self):
        fixture = census.STORE / "probes/provider-proof"
        if not fixture.exists():
            self.skipTest("Retained sweep is being generated")
        revision = json.loads((fixture / "evidence.json").read_bytes())["runtime"]
        with TemporaryDirectory() as temporary:
            directory = Path(temporary) / "fixture"
            shutil.copytree(fixture, directory)
            self.assertEqual(protocol.verify("provider-proof", revision, directory)["status"], "PASS")
            receipt = directory / "receipt.json"
            original = json.loads(receipt.read_bytes())
            for key, value in (("runnerSha256", "1" * 64), ("tree", "1" * 40), ("revision", "1" * 40)):
                receipt.write_bytes(source.encode(original | {key: value}))
                with self.assertRaises(ValueError):
                    protocol.verify("provider-proof", revision, directory)


if __name__ == "__main__":
    unittest.main()
