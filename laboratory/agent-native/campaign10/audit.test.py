"""Negative controls for the Campaign X read-only validation tools."""

from copy import deepcopy
import json
import unittest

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

if __name__ == "__main__":
    unittest.main()
