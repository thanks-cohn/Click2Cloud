"""Regression controls for exact IX documentation, evidence and admission."""

from copy import deepcopy
from pathlib import Path
import unittest
from unittest.mock import patch

from campaign8 import conservation as historical
from campaign9 import knowledge, pins


class CampaignNine(unittest.TestCase):
    def test_contract_and_vector_proof(self):
        self.assertEqual(knowledge.inspect(), {"contracts": 10, "typedEdges": 17, "vectors": 10,
                                               "observationsPerPin": 15, "runtimePins": 2})
        local = next(row for row in knowledge.lookup("downloadId") if row["id"] == "IX-LOCAL-OWNERSHIP")
        self.assertIn("IX-NATIVE-AUTHORITY", {edge["target"] for edge in local["relations"]})
        native = next(row for row in knowledge.lookup("generation") if row["id"] == "IX-NATIVE-AUTHORITY")
        self.assertIn("IX-LOCAL-OWNERSHIP", {edge["source"] for edge in native["dependents"]})
        self.assertEqual(knowledge.lookup("IX-NOT-A-CAPABILITY-TEST-000"), [])

    def test_invalid_or_unexplained_records_are_rejected(self):
        rows = knowledge.records()
        bad_cases = [
            (lambda rows: rows.append(rows[0]), "Duplicate reconstruction ID"),
            (lambda rows: rows[0]["relations"][0].update(target="IX-ABSENT"), "unresolved reconstruction relationship"),
            (lambda rows: rows[0]["anchors"][0].update(blob="0" * 40), "Stale source dependency"),
            (lambda rows: rows[0].pop("oracle"), "Incomplete reconstruction documentation"),
            (lambda rows: rows[0].update(applicability=[pins.BASE]), "Wrong reconstruction applicability"),
        ]
        for mutate, error in bad_cases:
            with self.subTest(error=error):
                changed = deepcopy(rows)
                mutate(changed)
                with self.assertRaisesRegex(ValueError, error):
                    knowledge.inspect(changed)

    def test_missing_or_altered_evidence_and_expectation(self):
        original = Path.read_bytes
        for name, variant, error in [
            ("temporal-ux.jsonl", "altered", ValueError),
            ("temporal-engineering.jsonl", "missing", FileNotFoundError),
            ("vectors.json", "altered", ValueError),
        ]:
            with self.subTest(name=name, variant=variant):
                def read(path):
                    if path.name != name:
                        return original(path)
                    if variant == "missing":
                        raise FileNotFoundError(path)
                    return original(path).replace(b"unconfirmed", b"complete")

                with patch.object(Path, "read_bytes", read), self.assertRaises(error):
                    knowledge.inspect()

    def test_nonadmitted_or_missing_paths_are_rejected(self):
        blob = ("100644", "blob", "0" * 40, 0)
        self.assertEqual(historical.compare({}, {"unexpected": blob}, [], incoming=pins.INCOMING),
                         ["unauthorized:unexpected"])
        self.assertEqual(historical.compare({}, {}, [{"path": "missing"}], incoming=pins.INCOMING),
                         ["missing-or-unchanged:missing"])


if __name__ == "__main__":
    unittest.main()
