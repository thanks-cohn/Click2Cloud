"""Executable acceptance for offline lookup, bounds and review invalidation."""

import contextlib
import importlib.util
import io
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

HERE = Path(__file__).resolve().parent
SCRIPT = HERE / "query.py"
sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("active_query", SCRIPT)
query = importlib.util.module_from_spec(spec)
spec.loader.exec_module(query)


def run(*args):
    result = subprocess.run([sys.executable, str(SCRIPT), *args], capture_output=True,
                            text=True, check=False, timeout=5)
    return result.returncode, json.loads(result.stdout)


class QueryTests(unittest.TestCase):
    def test_active_revision_and_inherited_denominators(self):
        exit_code, result = run("validate")
        self.assertEqual(exit_code, 0, result)
        self.assertEqual(result["studiedRuntimeRevision"], query.PIN)
        self.assertNotEqual(result["knowledgeRevision"], result["studiedRuntimeRevision"])
        self.assertEqual(run("inventory", "--limit", "1")[1]["total"], 304)
        counts = run("coverage")[1]["countsByRecordTypeAndStatus"]
        self.assertEqual(sum(counts["journey"].values()), 64)
        self.assertEqual(sum(counts["method"].values()), 82)
        self.assertEqual(counts["method"]["direct-dispatcher-fixture"], 8)

    def test_exact_ambiguous_absent_and_bounded(self):
        self.assertEqual(run("get", "n08")[1]["status"], "ambiguous")
        status, result = run("get", "n08", "--type", "rule")
        self.assertEqual(status, 0, result)
        self.assertEqual(result["records"][0]["symbol"], "diagnosticFallback")
        self.assertEqual(run("get", "unguessed-missing-id"), (1, {
            **query.envelope(), "records": [], "status": "no-match", "total": 0, "truncated": False,
        }))
        first = run("anchor", "extension/app.mjs", "--limit", "1")
        self.assertEqual(first, run("anchor", "extension/app.mjs", "--limit", "1"))
        self.assertTrue(first[1]["truncated"])
        self.assertEqual(len(first[1]["records"]), 1)

    def test_bidirectional_edges_distinguish_sources_and_proposals(self):
        record = run("related", "MODE-01", "--type", "journey")[1]["records"]
        self.assertIn({"direction": "outbound", "id": "menus", "type": "domain"}, record)
        menus = run("related", "menus", "--type", "domain", "--limit", "50")[1]["records"]
        self.assertIn({"direction": "inbound", "id": "MODE-01", "type": "journey"}, menus)
        offer = run("get", "SS-SHORTCUT-01", "--type", "operation")[1]["records"][0]
        self.assertEqual({route["after"] for route in offer["routes"] if route["kind"] == "proposed"},
                         {"unimplemented"})

    def test_exact_reference_impact_and_synthetic_staleness(self):
        before = "131973fe5973d840a6bb47fc714aa23e0bfaa274"
        commit = "87a212de10dc62d25e93595c5333122afd5c7e5c"
        impact = run("impact", before, commit, "--limit", "50")[1]
        self.assertTrue(any(row["id"] == "UI-TRANS-01" for row in impact["records"]))
        self.assertTrue(all(row["disposition"] == "review-required" for row in impact["records"]))

        records = list(query.load_records())
        row = next(row for row in records if row["id"] == "UI-TRANS-01")
        row["callers"][0]["symbol"] = "FixtureMissingAnchor"
        row["routes"][-1]["after"] = "demonstrated"
        errors = query.validate(records)
        self.assertTrue(any("missing source anchor" in line for line in errors))
        self.assertTrue(any("proposed route claimed executable" in line for line in errors))

    def test_topology_opt_in_preserves_existing_lookup_and_paging(self):
        key = "state:screenshotRulesV1"
        self.assertEqual(run("related", key)[1]["records"], [])
        code, direct = run("related", key, "--topology", "--limit", "1")
        self.assertEqual(code, 0)
        self.assertEqual(direct["total"], 2)
        self.assertTrue(direct["truncated"])
        self.assertEqual(direct["records"][0]["edge"]["kind"], "writes")
        code, page = run("related", key, "--topology", "--limit", "1", "--offset", "1")
        self.assertEqual(code, 0)
        self.assertEqual(page["records"][0]["edge"]["kind"], "reads")
        self.assertFalse(page["truncated"])
        self.assertEqual(run("related", "extension/not-reviewed.mjs", "--topology")[0], 1)
        code, claim = run("get", "SS-STATE-002", "--type", "claim")
        self.assertEqual(code, 0)
        self.assertEqual(claim["records"][0]["tier"], "controlled")
        self.assertNotIn("status", claim["records"][0])

    def test_diff_projection_separates_scope_and_physical_paths(self):
        code, applicable = run("impact", query.PIN, "HEAD", "--topology", "--limit", "1")
        self.assertEqual(code, 0)
        self.assertEqual(applicable["records"][0]["scope"], "unreviewed")
        self.assertTrue(applicable["truncated"])
        before = "985abefa7767ed70ed118d8574cfb37a128eac3d"
        after = "13549d6d5263a76e2abca9a3ff859ae23c47f590"
        code, stale = run("impact", before, after, "--topology")
        self.assertEqual(code, 3)
        self.assertEqual(stale["total"], 4)
        self.assertTrue(all(row["scope"] == "inapplicable" for row in stale["records"]))

    def test_brief_orientation_keeps_all_domain_names(self):
        exit_code, brief = run("orient", "--brief")
        self.assertEqual(exit_code, 0)
        full = run("orient")[1]
        self.assertEqual(brief["domains"], {row["id"]: row["domain"] for row in full["domains"]})
        self.assertLess(len(json.dumps(brief).encode()), len(json.dumps(full).encode()))

    def test_retrieval_returns_side_effecting_command_as_data(self):
        with tempfile.TemporaryDirectory() as scratch:
            marker = Path(scratch) / "executed"
            script = Path(scratch) / "example.py"
            script.write_text(f"from pathlib import Path\nPath({str(marker)!r}).touch()\n", encoding="utf-8")
            command = f"{sys.executable} {script}"
            record = {"type": "operation", "id": "fixture-side-effect",
                      "tests": [{"command": command}]}
            out = io.StringIO()
            with patch.object(query, "load_records", return_value=iter([record])), \
                 patch.object(sys, "argv", [str(SCRIPT), "get", record["id"]]), \
                 patch.object(subprocess, "Popen", side_effect=AssertionError("lookup launched a command")), \
                 patch.object(query, "envelope", return_value={}), contextlib.redirect_stdout(out):
                self.assertEqual(query.main(), 0)
            self.assertEqual(json.loads(out.getvalue())["records"][0]["tests"][0]["command"], command)
            self.assertFalse(marker.exists())
            subprocess.run([sys.executable, str(script)], timeout=5, check=True)
            self.assertTrue(marker.is_file())


if __name__ == "__main__":
    unittest.main()
