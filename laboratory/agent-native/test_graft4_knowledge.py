"""Independent question checks and bounded negative controls for the current profile."""

from copy import deepcopy
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import graft4_knowledge as knowledge
import source_index as source


class KnowledgeTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.model = source.read_index(knowledge.INDEX)
        cls.access = knowledge.profiles(cls.model)
        cls.evidence = knowledge.load_evidence()
        cls.registry = knowledge.read(knowledge.REGISTRY)

    def cli(self, *arguments, exit_code=0):
        run = subprocess.run(
            [sys.executable, "-B", str(knowledge.HERE / "query.py"), "current", *arguments],
            cwd=knowledge.ROOT, capture_output=True, text=True, check=False,
        )
        self.assertEqual(run.returncode, exit_code, run.stdout + run.stderr)
        result = json.loads(run.stdout)
        self.assertEqual(result["studiedRuntimeRevision"], knowledge.PIN)
        return result

    def test_controlled_reset_displaces_undo(self):
        record = self.cli("issues", "B02")["records"][0]
        self.assertEqual(record["id"], "C2C-MANIFEST-UNDO")
        self.assertEqual(record["owners"][0]["path"], "src/manifest/service.mjs")
        result = self.cli("evidence", "EV-MANIFEST-UNDO")["records"][0]
        raw = knowledge.read(knowledge.ROOT / result["path"])
        self.assertEqual(len(raw["observations"]), 3)
        for row in raw["observations"].values():
            self.assertEqual(row["undoAfterRestart"], "REVISION_CONFLICT")
            self.assertTrue(row["originalReceiptRetained"])

    def test_root_readiness_does_not_claim_actual_customer_cause(self):
        record = self.cli("issues", "B01")["records"][0]
        self.assertEqual(record["owners"][0]["symbol"], "async function prepareCloudflareSave")
        self.assertEqual(record["confidence"], "medium")
        self.assertIn("EV-ROOT-PROBE", record["evidence"])

    def test_reciprocal_requirement_source_and_api_schema(self):
        method = self.cli("get", "previewMenuManifest", "--type", "api")["records"][0]
        self.assertIn("replaceDraftId", method["schema"]["inputSchema"]["properties"])
        self.assertNotIn("replaceDraftId", method["schema"]["inputSchema"]["required"])
        self.assertEqual(method["source"]["path"], "src/api/service.mjs")
        result = self.cli("related", "operation:MENU-MANIFEST", "--depth", "1", "--limit", "50")
        self.assertTrue(any(row["path"][-1] == "requirement:REQ-DURABLE-APPLY" for row in result["records"]))
        self.assertTrue(any(row["path"][-1] == "src/manifest/service.mjs" for row in result["records"]))

    def test_exact_screenshot_owner_and_dependents(self):
        item = self.cli("get", "capturePlan", "--type", "symbol", "--path", "src/screenshot/rules.mjs", exit_code=2)
        self.assertTrue(all(row["source"]["path"] == "src/screenshot/rules.mjs" for row in item["records"]))
        related = self.cli("related", "src/screenshot/rules.mjs", "--direction", "dependents", "--limit", "50")
        self.assertTrue(any(row["path"][-1] == "src/screenshot/capture.mjs" for row in related["records"]))

    def test_catalog_and_obsolete_instruction(self):
        item = self.cli("documents", "laboratory/CODEX_NEW_14.md")["records"][0]
        self.assertEqual(item["applicability"], "OBSOLETE/NOT_APPLICABLE")
        self.assertEqual(item["successor"], "laboratory/CODEX_GRAFT_4_CAMPAIGN_I2.md")
        root = self.cli("documents", "README.md")["records"][0]
        self.assertEqual(root["accuracy"], "MIXED")
        self.assertEqual(root["originalRevision"], knowledge.HISTORICAL_SOURCE)
        self.assertEqual(root["sourceApplicability"], knowledge.PIN)
        self.assertTrue(root["errata"])
        self.cli("documents", "NO-SUCH-DOCUMENT", exit_code=1)

    def test_optional_presentation_proof_carries_no_installed_claim(self):
        item = self.cli("issues", "GH-22")["records"][0]
        self.assertEqual(item["status"], "fix-present-unqualified")
        self.assertIn("EV-NOTICE-PROBE", item["evidence"])
        self.assertEqual(item["tier"], "controlled")

    def test_corrupt_registry_and_missing_evidence_rejected(self):
        for mutation, expected in (
            (lambda rows: rows.append(rows[0]), "Duplicate issue ID"),
            (lambda rows: rows[0].pop("title"), "Malformed issue record"),
            (lambda rows: rows[0].update(aliases=42), "Malformed issue field"),
            (lambda rows: rows[0].update(evidence=["MISSING"]), "dangling issue link"),
            (lambda rows: rows[0].update(status="verified-fixed"), "Unqualified verified-fixed"),
            (lambda rows: rows[0].update(successor=rows[0]["id"]), "Cyclic or dangling"),
        ):
            with self.subTest(expected=expected):
                registry = deepcopy(self.registry)
                mutation(registry["records"])
                read_original = knowledge.read
                with (patch.object(knowledge, "read", side_effect=lambda path:
                                    registry if path == knowledge.REGISTRY else read_original(path)),
                      self.assertRaisesRegex(ValueError, expected)):
                    knowledge.load_issues(self.model, self.evidence, self.access)

    def test_wrong_runtime_and_schema_rejected(self):
        for key, value in (("runtimeRevision", "f" * 40), ("schemaVersion", 99)):
            with self.subTest(key=key), self.assertRaisesRegex(ValueError, "runtime or copied roots differ"):
                knowledge.stale(self.model | {key: value})

    def test_changed_deleted_renamed_runtime_rejected(self):
        with TemporaryDirectory() as name:
            root = Path(name)
            def git(*args):
                return source.git(*args, root=root).decode().strip()
            git("init", "-q")
            git("config", "user.name", "Synthetic fixture")
            git("config", "user.email", "fixture@example.invalid")
            (root / "src").mkdir()
            path = root / "src/source.mjs"
            path.write_text("export const test = 0;\n")
            git("add", ".")
            git("commit", "-qm", "fixture")
            pin = git("rev-parse", "HEAD")
            with patch.object(knowledge, "PIN", pin):
                model = self.model | {"runtimeRevision": pin}
                knowledge.stale(model, root)
                path.write_text("export const test = 1;\n")
                with self.assertRaisesRegex(ValueError, "src/source.mjs"):
                    knowledge.stale(model, root)
                path.unlink()
                with self.assertRaisesRegex(ValueError, "src/source.mjs"):
                    knowledge.stale(model, root)
                (root / "src/replacement.mjs").write_text("export const test = 0;\n")
                with self.assertRaisesRegex(ValueError, "src/replacement.mjs, src/source.mjs"):
                    knowledge.stale(model, root)

    def test_mutated_catalog_or_evidence_not_current(self):
        load = knowledge.sha
        original_attempts = knowledge.HERE / "evidence/graft-4/attempts.json"
        qualification = [knowledge.ROOT / member["path"] for member in self.evidence.values()
                         if member.get("role") == "qualification" and member["revision"] == knowledge.PIN]
        self.assertEqual(len(qualification), 1)
        for path in (knowledge.REVIEW, original_attempts, qualification[0]):
            with self.subTest(path=path), patch.object(knowledge, "sha", side_effect=lambda item:
                                                        "f" * 64 if item == path else load(item)):
                import argparse
                from contextlib import redirect_stdout
                from io import StringIO

                args = argparse.Namespace(action="orient", format="json")
                output = StringIO()
                with redirect_stdout(output):
                    self.assertEqual(knowledge.run(args), 3)
                self.assertNotIn("records", json.loads(output.getvalue()))

    def test_change_family_links_and_negative_snapshot(self):
        family = self.cli("changes", "MANIFEST-DRAFT")["records"][0]
        self.assertEqual(family["impact"], 10)
        self.assertTrue(all(owner["revision"] == knowledge.PIN for owner in family["owners"]))
        rows = self.cli("changes", "--snapshot", "rejected", "src/cloudflare/files.mjs")["records"]
        self.assertEqual(len(rows), 1)
        self.assertIn("REJECTED-WORKER", rows[0]["families"])
        self.assertNotEqual(rows[0]["oldBlob"], rows[0]["newBlob"])

    def test_historical_method_schema_and_version_specific_issue(self):
        def historical(*arguments):
            result = subprocess.run(
                [sys.executable, "-B", str(knowledge.HERE / "query.py"), "base-v4", *arguments],
                cwd=knowledge.ROOT, capture_output=True, text=True, check=False,
            )
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            return json.loads(result.stdout)

        base = historical("get", "previewMenuManifest", "--type", "api")
        self.assertEqual(base["studiedRuntimeRevision"], knowledge.VERSION_BY_ID["base-v4"]["revision"])
        self.assertNotIn("replaceDraftId", base["records"][0]["schema"]["inputSchema"]["properties"])
        root = historical("issues", "B01")["records"][0]
        self.assertEqual(root["versionApplicability"]["status"], "investigating")

    def test_generated_outputs_reproducible(self):
        self.cli("rebuild", "--check")
        self.cli("validate")


if __name__ == "__main__":
    unittest.main()
