"""Independent golden questions, restricted evidence acceptance and a synthetic refresh replay."""

import gzip
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import source_index as source
from campaign2 import capabilities as caps, extract, refresh


class CampaignII(unittest.TestCase):
    def cli(self, *args, code=0):
        invoked = subprocess.run([sys.executable, "-B", str(source.HERE / "query.py"), *args],
                                 cwd=source.ROOT, capture_output=True, text=True, timeout=30)
        self.assertEqual(invoked.returncode, code, invoked.stdout + invoked.stderr)
        return json.loads(invoked.stdout)

    def test_reverse_undo_is_exact_and_reciprocal(self):
        identifier = "state:menuManifestState.undo"
        result = self.cli("current", "related", identifier, "--direction", "dependents")
        self.assertTrue(any(row.get("path") == ["src/manifest/service.mjs"] for row in result["records"]))
        rows = self.cli("campaign2", "state", identifier, "--exact")["records"]
        self.assertEqual({row["kind"] for row in rows}, {"writes", "reads", "clears"})
        self.assertEqual({w["span"][0] for row in rows for w in row["sourceLocators"]}, {23, 70, 78, 87, 144})
        deps = self.cli("current", "related", "src/manifest/service.mjs", "--direction", "dependencies", "--limit", "50")
        self.assertTrue(any(row.get("path", [None])[-1] == identifier for row in deps["records"]))

    def test_priority_routes(self):
        expected = {
            "manifest": "cap:manifest-undo", "cloudflare": "cap:cloudflare-root", "native": "cap:native-save",
            "current": "cap:current-ack", "screenshot": "cap:screenshot-dispatch", "basic": "cap:basic-adapters",
            "transfers": "cap:receipt-delivery", "authorization": "cap:authentication", "explorer": "cap:explorer-search",
            "notifications": "cap:notices", "settings": "cap:settings-shortcuts", "api": "cap:trusted-api",
            "packaging": "cap:packaging",
        }
        for domain, identifier in expected.items():
            with self.subTest(domain=domain):
                rows = self.cli("campaign2", "capabilities", "--domain", domain)["records"]
                self.assertIn(identifier, {row["id"] for row in rows})
        result = self.cli("campaign2", "errors", "NO_PENDING_SETUP", "--exact")["records"]
        self.assertEqual([(row["id"], row["source"]["span"][0]) for row in result], [("cap:cloudflare-root", 659)])
        self.assertEqual(self.cli("campaign2", "recipes", "recipe:native-receipt", "--exact")["records"][0]["stages"],
                         ["cap:native-save", "cap:receipt-delivery"])

    def test_wrong_revision_missing_and_ambiguous(self):
        self.assertEqual(self.cli("campaign2", "capabilities", "dOeS-nOt-ExIsT", code=1)["status"], "no-match")
        self.assertEqual(self.cli("campaign2", "capabilities", "manifest", "--exact", code=2)["status"], "ambiguous")
        self.assertEqual(self.cli("campaign2", "facts", "--revision", "base-v4", code=1)["status"], "unsupported")
        self.assertEqual(self.cli("campaign2", "capabilities", "--revision", "0" * 40, code=3)["status"], "stale-or-invalid")
        self.assertEqual(self.cli("current", "unresolved", "--kind", "computed-member", "--limit", "1")["total"], 1304)

    def test_registry_evidence_and_historical_api_schema(self):
        rows = self.cli("campaign2", "evidence", "--revision", "campaign-i2", "--limit", "100")["records"]
        self.assertIn("failed", {row["outcome"] for row in rows})
        self.assertIn("expected-abort", {row["outcome"] for row in rows})
        self.assertTrue(all(row["tier"] == "controlled" for row in rows))
        diff = self.cli("campaign2", "diff", "base-v4", "--level", "api")
        self.assertIn("previewMenuManifest", {row["id"] for row in diff["records"]})
        self.assertEqual(self.cli("campaign2", "history", "B02")["records"][0]["id"], "C2C-MANIFEST-UNDO")
        claims = self.cli("campaign2", "claims", "claim:ii-approval", "--exact")["records"]
        self.assertEqual(claims[0]["accuracy"], "owner-rule")

    def test_invalid_index_and_missing_fixture_evidence(self):
        model = caps.read(caps.INDEX)
        with patch.object(caps, "read", return_value=model | {"payloadSha256": "0"*64}):
            with self.assertRaisesRegex(ValueError, "checksum"):
                caps.load()
        with patch.object(caps, "knowledge_fingerprint", return_value="0"*64):
            with self.assertRaisesRegex(ValueError, "stale"):
                caps.load()
        with patch.object(caps, "EVIDENCE", caps.EVIDENCE / "missing-fixture"):
            with self.assertRaises(FileNotFoundError):
                caps.evidence_records()

    def test_promoted_inventory_reconciles_git_and_outputs(self):
        model = caps.load()
        manifest = refresh.verify_outputs(model)
        data = json.loads(gzip.decompress(refresh.OUTPUTS["inventory"].read_bytes()))
        git = source.tree(source.ROOT, manifest["runtimeRevision"])
        self.assertEqual({row["path"]: [row["mode"], row["objectType"], row["blob"]] for row in data["files"]}, git)
        self.assertEqual(len({row["id"] for row in data["facts"]}), len(data["facts"]))
        self.assertEqual(len({row["occurrence"] for row in data["facts"]}), len(data["facts"]))

    def test_synthetic_incremental_update_and_generated_report(self):
        with TemporaryDirectory(prefix="campaign-ii-replay-") as directory:
            root = Path(directory)
            def git(*args):
                return source.git(*args, root=root).decode().strip()

            def commit(subject):
                git("add", ".")
                git("-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid", "commit", "-qm", subject)
                return git("rev-parse", "HEAD")

            git("init", "-q")
            (root / "src").mkdir()
            (root / "src/manifest-state.json").write_text('{\n"undo": null\n}\n')
            (root / "src/run.py").write_text("def immutable():\n    pass\n")
            first = commit("pinned source")
            cache = {}
            with patch.object(extract, "ROOT", root):
                original, initial = extract.build(first, set(), cache=cache)
                self.assertEqual(initial["parsedBlobs"], 2)
                unchanged, stable = extract.build(first, set(), cache=cache)
                self.assertEqual(original, unchanged)
                self.assertEqual(stable["reusedBlobs"], 2)
                (root / "src/manifest-state.json").write_text('{\n"replacement": null\n}\n')
                second = commit("synthetic owner change")
                updated, stats = extract.build(second, set(), cache=cache)
                clean, _ = extract.build(second, set())
                self.assertEqual(extract.pack(updated), extract.pack(clean))
                self.assertEqual((stats["parsedBlobs"], stats["reusedBlobs"]), (1, 1))
                self.assertIn("undo", {row["name"] for row in original["facts"]})
                self.assertNotIn("undo", {row["name"] for row in updated["facts"]})
                artifact = root / "laboratory/agent-native/evidence/generated"
                artifact.mkdir(parents=True)
                (artifact / "report.json").write_text('{\n"wrong": null\n}\n')
                third = commit("generated report")
                report, stats = extract.build(third, set(), cache=cache)
                self.assertEqual(stats["parsedBlobs"], 0)
                self.assertEqual({row["id"] for row in report["facts"]}, {row["id"] for row in updated["facts"]})
                self.assertEqual(len(report["files"]), len(updated["files"]) + 1)
                (root / "src/manifest-state.json").rename(root / "src/moved.json")
                (root / "src/run.py").unlink()
                fourth = commit("move and delete")
                delta = {row["path"]: row["kind"] for row in extract.file_diff(third, fourth)}
                self.assertEqual(delta, {"src/moved.json": "same-bytes-move-candidate", "src/run.py": "removed"})
                cache[next(iter(cache))]["sha256"] = "0" * 64
                with self.assertRaisesRegex(ValueError, "Corrupt"):
                    extract.build(first, set(), cache=cache)


if __name__ == "__main__":
    unittest.main()
