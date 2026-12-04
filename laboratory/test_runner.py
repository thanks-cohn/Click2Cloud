import unittest
from pathlib import Path
import tempfile
import runner

def campaign():
    return {"protocolVersion": "0.1", "revision": runner.PIN, "seed": 1, "repeat": 1,
            "timeoutSeconds": 60, "cases": ["screenshot-routing", "storage-full"]}

class RunnerTests(unittest.TestCase):
    def test_valid(self):
        self.assertEqual(runner.validate(campaign()), campaign())
    def test_wrong_revision(self):
        d = campaign(); d["revision"] = "main"
        with self.assertRaises(ValueError): runner.validate(d)
    def test_command_injection_rejected(self):
        d = campaign(); d["cases"] = ["node --eval arbitrary"]
        with self.assertRaises(ValueError): runner.validate(d)
    def test_bounds_and_duplicate_rejected(self):
        for key, val in [("repeat", 4), ("timeoutSeconds", 181), ("seed", True), ("cases", ["storage-full", "storage-full"])]:
            d = campaign(); d[key] = val
            with self.assertRaises(ValueError): runner.validate(d)
    def test_unknown_fields_rejected(self):
        d = campaign(); d["live"] = True
        with self.assertRaises(ValueError): runner.validate(d)
    def test_classification(self):
        self.assertEqual(runner.classify(0), "PASS")
        self.assertEqual(runner.classify(1), "FAIL")
        self.assertEqual(runner.classify(0, True), "INCONCLUSIVE")
    def test_receipt_file(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d)/"results.json"
            runner.write_json(p, {"status":"NOT_RUN"})
            self.assertEqual(len(runner.digest(p)), 64)
            runner.write_json(p, {"status":"BLOCKED"})
            self.assertIn("BLOCKED", p.read_text())
            self.assertFalse(p.with_suffix(".tmp").exists())

if __name__ == "__main__":
    unittest.main()
