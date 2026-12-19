"""Regression witnesses for discovery, Git lineage, and evidence boundaries."""

import json
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from campaign2 import capabilities as caps, extract, refresh
from campaign3 import delta, discovery, pins, probe, seams, witness
import source_index as source


class CampaignIII(unittest.TestCase):
    def cli(self, *args, code=0):
        called = subprocess.run([sys.executable, "-B", str(source.HERE / "query.py"), *args],
                                capture_output=True, cwd=source.ROOT, timeout=30)
        self.assertEqual(called.returncode, code, called.stdout + called.stderr)
        return json.loads(called.stdout)

    def test_bidirectional_chain_inherits_real_anchors(self):
        chain = self.cli("campaign3", "chain", "iii:native-delivery")["records"][0]
        self.assertEqual(chain["id"], "chain:native-receipt")
        self.assertEqual(chain["stages"][1]["requires"], ["iii:native-identity"])
        self.assertTrue(all(item["blob"] for stage in chain["stages"] for item in stage["anchors"]))
        self.assertEqual(self.cli("campaign3", "chain", "state:menuManifestState.undo")["records"][0]["id"], "chain:manifest-current")
        self.assertEqual(self.cli("campaign2", "capabilities", "cap:manifest-undo", "--exact")["total"], 1)

    def test_planner_unknown_ambiguous_and_unfamiliar(self):
        self.assertEqual(self.cli("campaign3", "plan", "absent-index-entry-x439", code=1)["status"], "no-match-in-index")
        self.assertEqual(self.cli("campaign3", "plan", "operationId", "--limit", "2", code=2)["status"], "ambiguous")
        result = self.cli("campaign3", "plan", "NO_PENDING_SETUP", "--limit", "2")
        self.assertEqual(result["records"][0]["instrument"], "root-cohort")
        self.assertEqual(result["records"][0]["decisions"][0]["source"]["span"][0], 659)
        found = self.cli("campaign3", "seams", "receipt-chrome-id:", "--limit", "10")
        self.assertTrue(any(row["kind"] == "computed-key-prefix" for row in found["records"]))

    def test_invalidation_and_dark_paths(self):
        result = self.cli("campaign3", "impact", "src/chrome/receipt-delivery.mjs")
        self.assertIn("iii:native-delivery", {row["id"] for row in result["records"]})
        id = self.cli("campaign3", "impact", "src/chrome/receipt-delivery.mjs", "--after", "current", code=1)
        self.assertEqual(id["changedPaths"], [])
        graph = self.cli("campaign3", "matrix", "iii:native-delivery")
        self.assertTrue(any(row["id"] == "cap:receipt-delivery" for row in graph["records"]))
        with self.assertRaisesRegex(ValueError, "allowlist"):
            probe.selection("exec arbitrary", pins.RUNTIME)
        with self.assertRaisesRegex(ValueError, "protected"):
            probe.selection("manifest-readback", pins.BASE)

    def test_tampered_trace_and_candidate_generated_store(self):
        model = caps.load()
        refresh.verify_outputs(model)
        self.assertEqual(model["schemaVersion"], 2)
        with TemporaryDirectory() as directory:
            original = discovery.STORE / "probes/manifest-readback"
            staged = Path(directory) / "run"
            shutil.copytree(original, staged)
            (staged / "raw.txt").write_bytes((staged / "raw.txt").read_bytes() + b"{}\n")
            with self.assertRaisesRegex(ValueError, "tampered"):
                witness.verify(staged, "manifest-readback")
        with patch.object(caps, "knowledge_fingerprint", return_value="0" * 64):
            with self.assertRaisesRegex(ValueError, "stale"):
                caps.load()

    def test_one_blob_refresh_rename_and_generated_exclusion(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)

            def git(*args):
                return source.git(*args, root=root).decode().strip()

            def commit():
                git("add", ".")
                git("-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid", "commit", "-qm", "fixture")
                return git("rev-parse", "HEAD")

            git("init", "-q")
            (root / "src").mkdir()
            owner = root / "src/owner name.mjs"
            owner.write_text("export function store({ clock }) { return clock(); }\n")
            (root / "src/reuse.mjs").write_text("export const fakeFixture = () => 42;\n")
            first = commit()
            cache = {}
            with patch.object(extract, "ROOT", root), patch.object(source, "ROOT", root):
                initial, counts = seams.build(first, cache)
                self.assertEqual(counts["parsedPaths"], 2)
                same, counts = seams.build(first, cache)
                self.assertEqual(counts["parsedPaths"], 0)
                self.assertEqual(initial, same)
                owner.write_text("export function store({ fault }) { return fault(); }\n")
                second = commit()
                updated, counts = seams.build(second, cache)
                self.assertEqual((counts["parsedPaths"], counts["reusedPaths"]), (1, 1))
                self.assertEqual(updated, seams.build(second, {})[0])
                self.assertIn("fault", {row["name"] for row in updated["facts"]})
                artifacts = root / "laboratory/agent-native/evidence/test"
                artifacts.mkdir(parents=True)
                (artifacts / "fake.mjs").write_text("export const poisonFixture = () => 0;\n")
                third = commit()
                generated, counts = seams.build(third, cache)
                self.assertEqual(counts["parsedPaths"], 0)
                self.assertEqual(updated["facts"], generated["facts"])
                owner.rename(root / "src/moved.mjs")
                fourth = commit()
                renamed = delta.inventory(third, fourth, [])
                self.assertEqual([(row["status"], row["oldPath"], row["newPath"], row["hunks"]) for row in renamed],
                                 [("R100", "src/owner name.mjs", "src/moved.mjs", [])])


if __name__ == "__main__":
    unittest.main()
