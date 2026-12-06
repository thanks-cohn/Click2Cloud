"""Exercise policy evaluation without promoting synthetic test records to release evidence."""

from copy import deepcopy
import json
from pathlib import Path
import sys
import unittest

sys.dont_write_bytecode = True
import readiness

POLICY = readiness.HERE / "qualification-policy.json"
SOURCE, ARTIFACT = "a" * 40, "b" * 64
OBSERVED = "2026-12-06T08:32:00Z"
EVALUATED = "2026-12-06T08:59:00Z"


class ReadinessTests(unittest.TestCase):
    def setUp(self):
        self.policy = json.loads(POLICY.read_bytes())
        self.evidence = {"schemaVersion": 1, "policyId": self.policy["policyId"],
                         "sourceRevision": SOURCE, "artifactSha256": ARTIFACT, "evaluatedAt": EVALUATED,
                         "environments": [{**env, "osVersion": "fixture-1", "browserVersion": "fixture-1",
                                           "profileMode": "clean-and-upgrade"} for env in self.policy["environments"]],
                         "attempts": []}
        for requirement in self.policy["requirements"]:
            for environment in requirement["environmentIds"]:
                run = f"fixture-{len(self.evidence['attempts']) + 1}"
                self.evidence["attempts"].append(
                    {"testId": requirement["testId"], "environmentId": environment,
                     "attemptId": run + "-1", "runId": run, "sequence": 1, "priorAttemptId": None,
                     "sourceRevision": SOURCE, "artifactSha256": ARTIFACT, "evidenceSha256": "c" * 64,
                     "status": "pass", "observedAt": OBSERVED})
        self.freeze()

    def freeze(self):
        self.policy_digest = readiness.digest(self.policy)
        self.evidence["policySha256"] = self.policy_digest

    def report(self):
        return readiness.evaluate(self.policy, self.evidence, self.policy_digest)

    def approve(self, kind, trusted=True):
        approval = {"kind": kind, "decision": "approved", "ownerOriginRef": "test-only-attestation",
                    "sourceRevision": SOURCE, "artifactSha256": ARTIFACT, "approvedAt": OBSERVED,
                    "environmentIds": [env["id"] for env in self.policy["environments"]],
                    "checklistSha256": readiness.digest(self.policy["requirements"])}
        self.evidence.setdefault("ownerAttestations", []).append(approval)
        if trusted:
            self.policy["ownerAttestationDigests"].append(readiness.digest(approval))
            self.freeze()

    def test_complete_evidence_without_owner_cannot_pass(self):
        result = self.report()
        self.assertTrue(all(result["gates"].values()))
        self.assertEqual(result["grade"], "A+")
        self.assertEqual(result["status"], "open")
        self.assertFalse(result["readiness"]["accepted"])

    def test_separate_acceptance_and_authorization(self):
        self.approve("human-acceptance")
        result = self.report()
        self.assertEqual(result["status"], "qualified")
        self.assertFalse(result["readiness"]["ownerAuthorized"])
        self.approve("release-authorization")
        self.assertTrue(self.report()["readiness"]["ownerAuthorized"])
        self.assertEqual(self.report()["readiness"]["published"], "outside-evaluator")

    def test_unpinned_attestation_and_wrong_artifact_fail(self):
        self.approve("human-acceptance", trusted=False)
        with self.assertRaisesRegex(ValueError, "not pinned"):
            self.report()
        del self.evidence["ownerAttestations"]
        self.evidence["attempts"][0]["artifactSha256"] = "d" * 64
        with self.assertRaisesRegex(ValueError, "identity differs"):
            self.report()

    def test_gap_and_stale_evidence_are_not_coverage(self):
        self.evidence["attempts"][0]["observedAt"] = "2026-10-01T00:00:00Z"
        self.evidence["attempts"].pop()
        report = self.report()
        self.assertEqual(report["grade"], "U")
        self.assertEqual(report["status"], "open")
        self.assertIn("stale", [row["status"] for row in report["cells"]])
        self.assertIn("no-evidence", [row["status"] for row in report["cells"]])

    def test_contradictory_duplicate_and_retry_laundering(self):
        first = self.evidence["attempts"][0]
        self.evidence["attempts"].append({**first, "status": "fail"})
        with self.assertRaisesRegex(ValueError, "duplicate"):
            self.report()
        self.evidence["attempts"].pop()
        first["status"] = "fail"
        self.assertEqual(self.report()["status"], "open")
        retry = {**first, "attemptId": first["runId"] + "-2", "priorAttemptId": first["attemptId"],
                 "sequence": 2, "status": "pass"}
        self.evidence["attempts"].append(retry)
        self.assertIn("flaky", [row["status"] for row in self.report()["cells"]])
        retry["sequence"] = 3
        with self.assertRaisesRegex(ValueError, "sequence"):
            self.report()

    def test_wrong_scope_and_policy_change(self):
        env = self.evidence["environments"][0]
        env["tier"] = "physical"
        with self.assertRaisesRegex(ValueError, "classification"):
            self.report()
        env["tier"] = "controlled"
        self.policy["requirements"].pop()
        changed_policy = readiness.digest(self.policy)
        with self.assertRaisesRegex(ValueError, "denominator changed"):
            readiness.evaluate(self.policy, self.evidence, changed_policy)

    def test_owner_exception_never_passes_required_cell(self):
        self.approve("human-acceptance")
        for status in ("skip", "blocked", "flaky", "not-applicable", "owner-exception"):
            with self.subTest(status=status):
                case = deepcopy(self.evidence)
                case["attempts"][0]["status"] = status
                result = readiness.evaluate(self.policy, case, self.policy_digest)
                self.assertEqual(result["status"], "open")
                self.assertFalse(result["gates"]["build"])


if __name__ == "__main__":
    unittest.main()
