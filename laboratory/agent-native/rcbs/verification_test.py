"""Independent negative controls for the frozen RCBS review input."""
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import import_review as rcbs


class ReviewIntegrity(unittest.TestCase):
    def test_original_archive_and_every_reviewed_workbook_value(self):
        receipt = rcbs.import_or_verify(rcbs.ARCHIVE)
        self.assertEqual(receipt["rows"], {
            "rule-review.jsonl": 132,
            "priority-collisions.jsonl": 18,
            "coverage-gaps.jsonl": 20,
        })
        self.assertEqual(receipt["ownerDecision"], {"Pending": 150})
        self.assertEqual(receipt["qualification"], {"Not run": 150})

    def test_corrupted_archive_rejected_before_extraction(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "tampered.zip"
            damaged = bytearray(rcbs.ARCHIVE.read_bytes())
            damaged[200] ^= 1
            path.write_bytes(damaged)
            with self.assertRaisesRegex(ValueError, "archive SHA-256"):
                rcbs.verify_archive(path)

    def test_existing_admitted_file_must_match_exact_export(self):
        with tempfile.TemporaryDirectory() as directory:
            version = Path(directory)
            for filename in [*rcbs.EXPORTS, "import-manifest.json"]:
                (version / filename).write_bytes((rcbs.VERSION / filename).read_bytes())
            review = version / "rule-review.jsonl"
            review.write_bytes(review.read_bytes().replace(b'"Pending"', b'"Approved"', 1))
            with patch.object(rcbs, "VERSION", version):
                with self.assertRaisesRegex(ValueError, "Canonical import copy differs"):
                    rcbs.import_or_verify(rcbs.ARCHIVE, admit=True)

    def test_reference_compatibility_accepts_only_uniform_crlf_checkout(self):
        canonical = b"first\nsecond\n"
        self.assertTrue(rcbs.matches_text_checkout(b"first\r\nsecond\r\n", canonical))
        self.assertFalse(rcbs.matches_text_checkout(b"first\r\nsecond\n", canonical))
        self.assertFalse(rcbs.matches_text_checkout(b"first\r\nchanged\r\n", canonical))

    def test_proposed_row_without_canonical_authority_rejected(self):
        rows = rcbs.saved_rows()
        rows["rule-review.jsonl"][0]["Original record ID(s)"] = "UNKNOWN-AUTHORITY"
        with self.assertRaisesRegex(ValueError, "Missing canonical original link"):
            rcbs.canonical_references(rows)


if __name__ == "__main__":
    unittest.main()
