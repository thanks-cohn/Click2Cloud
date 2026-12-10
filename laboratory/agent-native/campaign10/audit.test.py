"""Negative controls for the Campaign X read-only validation tools."""

from copy import deepcopy
import json
import unittest

import audit
import records


class NegativeControls(unittest.TestCase):
    def test_reject_catalog_corruption(self):
        baseline = json.loads(records.CATALOG.read_bytes())
        variations = [
            (lambda data: data["records"].append(data["records"][0]), "Duplicate"),
            (lambda data: data["records"][0]["relations"][0].update(id="X-MISSING"), "Orphan"),
            (lambda data: data["records"][0]["relations"].append(data["records"][0]["relations"][0]), "Duplicate relationship"),
            (lambda data: data["records"][0]["anchors"][0].update(sha256="0"*64), "Stale pinned anchor"),
            (lambda data: data["records"][0].update(document="does-not-exist"), "Missing repository artifact"),
            (lambda data: data["profiles"]["golden-ux"].update(tree="0"*40), "Wrong profile tree"),
            (lambda data: data["product"].update(chrome="7.5.3"), "Invalid catalog version"),
        ]
        for modify, expected in variations:
            with self.subTest(expected=expected):
                data = deepcopy(baseline)
                modify(data)
                with self.assertRaisesRegex(ValueError, expected):
                    records.validate(data)

    def test_protected_blob_or_mode(self):
        path = "right2cloud-module/src/worker.mjs"
        origin = {path: ("100644", "blob", "1"*40, 50)}
        for candidate in (("100644", "blob", "2"*40, 50), ("100755", "blob", "1"*40, 50)):
            with self.subTest(candidate=candidate):
                with self.assertRaisesRegex(ValueError, "Protected original bytes or modes"):
                    audit.check_paths(origin, {path: candidate}, [])


if __name__ == "__main__":
    unittest.main()
