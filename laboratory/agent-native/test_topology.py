"""Source, graph and proof acceptance independent of query rendering."""

from copy import deepcopy
import json
import subprocess
import unittest

import claims
import topology

RULES = "src/screenshot/rules.mjs"
CAPTURE = "src/screenshot/capture.mjs"
HOST = "extension/screenshot-background.mjs"
BACKGROUND = "extension/background.mjs"
STATE = "state:screenshotRulesV1"


class TopologyTests(unittest.TestCase):
    def setUp(self):
        self.graph = topology.load()

    def test_scoped_source_reference(self):
        # Independent reference slice from the pinned call and assignment sites.
        reference = (
            (BACKGROUND, "dispatches", HOST, BACKGROUND, "screenshotHost().onCommand(command,tab)"),
            (HOST, "invokes", CAPTURE, HOST, "runner.start(command,tab)"),
            (CAPTURE, "imports", RULES, CAPTURE, "from './rules.mjs'"),
            (CAPTURE, "invokes", HOST, CAPTURE, "await uploader.deliver("),
            (RULES, "reads", STATE, RULES, "storage.get(screenshotPreference)"),
            (RULES, "writes", STATE, RULES, "storage.set({[screenshotPreference]:config})"),
        )
        self.assertEqual(topology.validate(self.graph), [])
        admitted = {topology.edge_key(edge) for edge in self.graph["edges"]}
        for actor, kind, obj, path, needle in reference:
            with self.subTest(edge=(actor, kind, obj)):
                source = subprocess.check_output(["git", "show", topology.PIN + ":" + path],
                                                 cwd=topology.ROOT, text=True)
                self.assertIn(needle, source)
                self.assertIn((actor, kind, obj), admitted)

    def test_corrupt_records_are_rejected(self):
        for label in ("revision", "duplicate", "path", "symbol", "reversed-import",
                      "swapped-state-action", "wrong-state-key", "omitted", "forged-pass", "claim-tier",
                      "free-text-expectation", "wrong-subject", "wrong-oracle", "missing-expected-field"):
            with self.subTest(label=label):
                graph = deepcopy(self.graph)
                edges = graph["edges"]
                if label == "revision":
                    graph["runtimeRevision"] = "0" * 40
                elif label == "duplicate":
                    edges.append(edges[0])
                elif label == "path":
                    edges[0]["object"] = "extension/removed.mjs"
                elif label == "symbol":
                    edges[0]["witnesses"][0][2] = "MissingSyntheticAnchor"
                elif label == "reversed-import":
                    edges[0]["actor"], edges[0]["object"] = edges[0]["object"], edges[0]["actor"]
                elif label == "swapped-state-action":
                    next(edge for edge in edges if edge["kind"] == "reads")["kind"] = "writes"
                elif label == "wrong-state-key":
                    edge = next(edge for edge in edges if edge["kind"] == "reads")
                    edge["object"] = "state:screenshotShortcutSetupOfferV1"
                    # Updating the claim reference cannot make the read use a different key.
                    for claim in graph["claims"]:
                        for item in claim["requires"]:
                            if item[:2] == [edge["actor"], edge["kind"]]:
                                item[2] = edge["object"]
                elif label == "omitted":
                    edges[:] = [edge for edge in edges if edge["kind"] != "writes"]
                elif label == "forged-pass":
                    graph["claims"][0]["status"] = "PASS"
                elif label == "claim-tier":
                    graph["claims"][0]["tier"] = "installed"
                elif label == "free-text-expectation":
                    graph["claims"][0]["expectation"] = "captures twice"
                elif label == "wrong-subject":
                    graph["claims"][0]["subject"] = "operation:UI-TRANS-01"
                elif label == "wrong-oracle":
                    graph["claims"][0]["oracle"] = "persisted-rules"
                elif label == "missing-expected-field":
                    graph["claims"][0]["expected"] = {}
                self.assertTrue(topology.validate(graph))

    def test_state_direction_and_reverse_dispatch(self):
        known = topology.describe(self.graph, STATE, "both", 1, 0, 50)["records"]
        for direction, kind in (("dependencies", "writes"), ("dependents", "reads")):
            self.assertIn((direction, kind, [RULES]),
                          [(row["direction"], row["edge"]["kind"], row["path"]) for row in known])
        reverse = topology.describe(self.graph, CAPTURE, "dependents", 2, 0, 50)
        self.assertTrue(any(row.get("path") == [HOST, BACKGROUND] for row in reverse["records"]))
        self.assertTrue(any(row["edge"]["kind"] == "unknown" for row in reverse["records"]))
        self.assertIsNone(topology.describe(self.graph, "unreviewed", "both", 3, 0, 50))

    def test_cycles_depth_and_pages(self):
        whole = topology.describe(self.graph, HOST, "both", 4, 0, 500)
        self.assertTrue(all(HOST not in row.get("path", []) for row in whole["records"]))
        self.assertTrue(all(len(set(row.get("path", []))) == len(row.get("path", [])) for row in whole["records"]))
        self.assertTrue(topology.describe(self.graph, HOST, "both", 1, 0, 1)["depthBound"])
        first = topology.describe(self.graph, HOST, "both", 4, 0, 2)
        second = topology.describe(self.graph, HOST, "both", 4, 2, 2)
        self.assertEqual(first["records"] + second["records"], whole["records"][:4])
        self.assertTrue(first["truncated"])
        self.assertEqual(first, topology.describe(self.graph, HOST, "both", 4, 0, 2))
        self.assertEqual(whole, topology.describe({**self.graph, "edges": self.graph["edges"][::-1]},
                                                HOST, "both", 4, 0, 500))

    def test_synthetic_rename_add_delete(self):
        # Graph root follows the reviewed identity. An absent identity is never inferred as an alias.
        records = deepcopy(self.graph)
        added = "extension/synthetic.mjs"
        records["edges"] = [edge for edge in records["edges"] if RULES not in topology.edge_key(edge)]
        records["edges"].append({"actor": CAPTURE, "kind": "invokes", "object": added, "witnesses": []})
        self.assertIsNone(topology.describe(records, RULES, "both", 2, 0, 8))
        self.assertEqual(topology.describe(records, added, "dependents", 1, 0, 8)["records"][0]["path"], [CAPTURE])
        self.assertTrue(topology.validate(records))

    def test_projection_uses_only_before_identity(self):
        change_text = "R095\0" + RULES + "\0src/screenshot/rules-v2.mjs\0A\0new.mjs\0D\0" + CAPTURE + "\0"
        changes = topology.changes_from_git(change_text)
        renamed, added, deleted = topology.project_changes(self.graph, changes, 2)
        self.assertEqual(renamed["newPath"], "src/screenshot/rules-v2.mjs")
        self.assertTrue(any(row["path"] == [CAPTURE] for row in renamed["possibleDependents"]))
        self.assertEqual(added, {"kind": "A", "newPath": "new.mjs", "scope": "new-path"})
        self.assertEqual(deleted["oldPath"], CAPTURE)
        self.assertNotIn("possibleDependents", next(topology.project_changes(None, changes, 2)))


class ProofTests(unittest.TestCase):
    def setUp(self):
        self.package = {"revision": topology.PIN, "sourceDigest": "synthetic"}
        self.observed = {
            "testId": "SS-SHORTCUT-01", "attemptId": "new-attempt", "status": "PASS", "build": self.package.copy(), "fixtureSha256": "fixture",
            "attempts": [
                dict(command="screenshot.capture." + command, matched=matched, outputs=outputs, chromeCaptureCalls=1,
                     independentlyHashedOutputs=outputs, observedState="confirmed")
                for command, matched, outputs in [("alt-q", 1, 1), ("ctrl-shift-y", 2, 1), ("ctrl-shift-y", 2, 2),
                                                 ("alt-q", 1, 1), ("ctrl-shift-y", 1, 1)]
            ],
            "staleEditRejected": True, "reopenedDefaultAndOtherCardPreserved": True,
            "unassignedChromeBindingFixture": True, "permittedSharedFirstCommand": True,
            "corruptRules": dict(state="blocked", code="SCREENSHOT_RULES_UNAVAILABLE",
                                 captures=0, deliveries=0, writes=0),
        }

    def receipt(self, code=0, **overrides):
        stdout = json.dumps(self.observed).encode()
        attempt = {"attemptId": "new-attempt", "testId": "SS-SHORTCUT-01", "stdoutSha256": claims.digest(stdout),
                   "exitCode": code, "status": "pass"} | overrides
        return claims.check_observation(attempt, stdout, "SS-SHORTCUT-01", self.package, "fixture")

    def verdicts(self):
        status, observation, _ = self.receipt()
        self.assertEqual(status, "PASS")
        return {row["oracle"]: claims.compare(row, observation) for row in topology.load()["claims"]
                if row["subject"] == "operation:SS-SHORTCUT-01"}

    def test_positive_and_skipped_or_failed_execution(self):
        self.assertEqual(set(self.verdicts().values()), {"PASS"})
        self.assertEqual(self.receipt(None, status="blocked")[0], "NOT RUN")
        self.assertEqual(self.receipt(1)[0], "FAIL")

    def test_wrong_artifact_fixture_probe_and_stale_receipt(self):
        self.assertEqual(self.receipt(stdoutSha256="different-stdout")[0], "FAIL")
        self.assertEqual(self.receipt(attemptId="different-attempt")[0], "FAIL")
        self.assertEqual(self.receipt(testId="different-probe")[0], "FAIL")
        self.observed["build"]["sourceDigest"] = "different-package"
        self.assertEqual(self.receipt()[0], "FAIL")
        self.observed["build"] = self.package.copy()
        self.observed["fixtureSha256"] = "elsewhere"
        self.assertEqual(self.receipt()[0], "FAIL")

    def test_contradicted_missing_and_wrong_type_observations(self):
        self.observed["attempts"][2]["outputs"] = 1
        self.assertEqual(self.verdicts()["routes"], "FAIL")
        del self.observed["attempts"]
        self.assertEqual(self.verdicts()["routes"], "FAIL")
        self.observed["corruptRules"]["captures"] = 1
        self.assertEqual(self.verdicts()["corrupt-rules"], "FAIL")
        self.observed["corruptRules"]["captures"] = False
        self.assertEqual(self.verdicts()["corrupt-rules"], "FAIL")

    def test_retained_proof_rejects_stale_obligation_probe_and_observation(self):
        graph = topology.load()
        report = json.loads((topology.HERE / "evidence/campaign-003/controlled.json").read_text(encoding="utf-8"))
        claim_key = "MANIFEST-APPLY-003"
        self.assertEqual(claims.retained_passes(graph, report, {claim_key}), {claim_key})
        for field in ("probeSha256", "fixtureSha256", "stdoutSha256", "attemptId"):
            with self.subTest(field=field):
                altered = deepcopy(report)
                altered["receipts"]["ANC-MANIFEST-03"][field] = "different"
                self.assertEqual(claims.retained_passes(graph, altered, {claim_key}), set())
        altered = deepcopy(graph)
        claim = next(row for row in altered["claims"] if row["id"] == claim_key)
        claim["expected"]["apply"]["projected"]["generation"] = 99
        self.assertEqual(claims.retained_passes(altered, report, {claim_key}), set())
        self.assertEqual(claims.retained_passes(altered, report, {"MANIFEST-PREVIEW-003"}), {"MANIFEST-PREVIEW-003"})

    def test_altered_expectation_cannot_pass_the_same_observation(self):
        graph = topology.load()
        claim = next(row for row in graph["claims"] if row["id"] == "SS-ROUTE-002")
        self.assertEqual(claims.compare(claim, self.observed), "PASS")
        claim["expected"]["attempts"][0]["chromeCaptureCalls"] = 2
        self.assertEqual(topology.validate(graph), [])
        self.assertEqual(claims.compare(claim, self.observed), "FAIL")


if __name__ == "__main__":
    unittest.main()
