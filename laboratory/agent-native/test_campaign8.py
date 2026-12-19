"""Validate Campaign VIII admission, exact applicability and portable entry points."""

from copy import deepcopy
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from campaign8 import conservation, knowledge, pins
from current_version import same_working_evidence
import source_index as source

BOOTSTRAP = """
from importlib.abc import MetaPathFinder
import pathlib
import runpy
import sys

class BlockUnix(MetaPathFinder):
    def find_spec(self, fullname, path=None, target=None):
        if fullname in {'resource', 'fcntl'}:
            raise ModuleNotFoundError(fullname, name=fullname)

sys.meta_path.insert(0, BlockUnix())
sys.argv = sys.argv[1:]
sys.path.insert(0, str(pathlib.Path(sys.argv[0]).resolve().parent))
runpy.run_path(sys.argv[0], run_name='__main__')
"""


def command(program, *args):
    return subprocess.run([sys.executable, "-B", "-c", BOOTSTRAP, str(source.HERE / program), *args],
                          cwd=source.ROOT, capture_output=True, timeout=90)


class CampaignEight(unittest.TestCase):
    def test_portable_queries_in_clean_processes(self):
        cases = [
            ("--help",), ("current", "orient", "--file-only"), ("current", "reference", "--section", "Identity"),
            ("current", "refs", "CV-IDENTITY"), ("current", "navigate", "VIII-SS-MATCH", "--kind", "logic"),
            ("current", "orient"), ("current", "get", "recoverOperations", "--type", "api"),
            ("current", "access"), ("current", "issues", "C2C-RECOVERY-APPEARANCE"),
            ("current", "changes", "--snapshot", "final", "--summary", "--limit", "1"),
            ("current", "coverage"), ("current", "validate"),
        ]
        for args in cases:
            with self.subTest(args=args):
                result = command("query.py", *args)
                self.assertEqual(result.returncode, 0, (result.stdout[:800], result.stderr[:800]))
        unknown = command("query.py", "current", "navigate", "nothing-matches-this-fixture")
        self.assertEqual(unknown.returncode, 1)

    def test_execution_closed_before_staging(self):
        with TemporaryDirectory() as tmp:
            for runner, flags in [
                ("campaign2/runner.py", ("abort", "--evidence-dir")),
                ("campaign3/probe.py", ("containment", "--evidence-dir")),
            ]:
                result = command(runner, *flags, tmp, "--revision", pins.RUNTIME)
                self.assertEqual(result.returncode, 3)
                self.assertEqual(json.loads(result.stderr)["status"], "UNSUPPORTED_PLATFORM")
                self.assertEqual(list(Path(tmp).iterdir()), [])

    def test_missing_artifact_or_document_rejected(self):
        rows = knowledge.records()
        with TemporaryDirectory() as root, self.assertRaisesRegex(ValueError, "Missing documentation"):
            knowledge.inspect(rows, pins.RUNTIME, Path(root))
        missing = knowledge.STORE / "logic-1.0.20.json"
        original = Path.read_bytes

        def selectively_missing(path):
            if path == missing:
                raise FileNotFoundError(path)
            return original(path)

        with patch.object(Path, "read_bytes", selectively_missing):
            with self.assertRaises(FileNotFoundError):
                knowledge.inspect(rows, pins.RUNTIME)

    def test_orphan_duplicate_and_stale_rejected(self):
        rows = knowledge.records()
        for change, expected in [
            (lambda items: items.append(items[0]), "Duplicate logic ID"),
            (lambda items: items[0]["relations"][0].update(target="VIII-ABSENT"), "Unresolved relationship"),
            (lambda items: items[0]["anchors"][0].update(blob="0" * 40), "Stale source dependency"),
        ]:
            altered = deepcopy(rows)
            change(altered)
            with self.assertRaisesRegex(ValueError, expected):
                knowledge.inspect(altered, pins.RUNTIME)

    def test_unauthorized_added_and_absent_admitted_paths(self):
        blob = ("100644", "blob", "0" * 40, 0)
        self.assertEqual(conservation.compare({}, {"unexpected": blob}, []), ["unauthorized:unexpected"])
        self.assertEqual(conservation.compare({}, {}, [{"path": "missing"}]), ["missing-or-unchanged:missing"])

    def test_uniform_crlf_keeps_canonical_comparison(self):
        expected = b'{\n  "state": "confirmed"\n}\n'
        with TemporaryDirectory() as tmp:
            path = Path(tmp) / "witness.json"
            path.write_bytes(expected.replace(b"\n", b"\r\n"))
            self.assertTrue(same_working_evidence(path, expected))
            path.write_bytes(expected.replace(b"\n", b"\r\n", 1))
            self.assertFalse(same_working_evidence(path, expected))
            path.write_bytes(expected.replace(b"confirmed", b"pending"))
            self.assertFalse(same_working_evidence(path, expected))


if __name__ == "__main__":
    unittest.main()
