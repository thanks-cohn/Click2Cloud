"""Evaluate a frozen ReDown research readiness policy against artifact-bound evidence."""

import argparse
from collections import Counter, defaultdict
from datetime import datetime, timedelta
import hashlib
import json
from pathlib import Path
import re
import sys

HERE = Path(__file__).resolve().parent
STATUSES = {"pass", "fail", "skip", "blocked", "flaky", "not-applicable", "owner-exception"}
GATES = ("build", "automatic", "physical", "live")


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def digest(record):
    return sha256(json.dumps(record, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode())


def require(value, message):
    if not value:
        raise ValueError(message)


def utc(text):
    require(isinstance(text, str) and re.fullmatch(r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ", text),
            "timestamp must be UTC YYYY-MM-DDTHH:MM:SSZ")
    return datetime.fromisoformat(text)


def hash_is(value, length=64):
    return isinstance(value, str) and re.fullmatch(r"[0-9a-f]{" + str(length) + "}", value) is not None


def keyed(items, field, label):
    result = {}
    for item in items:
        key = item[field]
        require(isinstance(key, str) and key and key not in result, "duplicate or invalid " + label)
        result[key] = item
    return result


def reduce_attempts(attempts, oldest):
    if not attempts:
        return "no-evidence"
    statuses = [row["status"] for row in attempts]
    if statuses[0] == "fail" and "pass" in statuses[1:]:
        return "flaky"
    if "fail" in statuses:
        return "fail"
    if "flaky" in statuses:
        return "flaky"
    if statuses[0] != "pass":
        return statuses[0]
    if len(attempts) > 1 and any(status != "pass" for status in statuses):
        return "blocked"
    return "stale" if utc(attempts[0]["observedAt"]) < oldest else "pass"


def evaluate(policy, evidence, expected_policy_digest):
    require(evidence["schemaVersion"] == policy["schemaVersion"] == 1, "unsupported schema")
    require(evidence["policyId"] == policy["policyId"], "wrong policy")
    require(evidence["policySha256"] == expected_policy_digest, "policy digest or denominator changed")
    source, artifact = evidence["sourceRevision"], evidence["artifactSha256"]
    require(hash_is(source, 40) and hash_is(artifact), "invalid artifact or source identification")
    now = utc(evidence["evaluatedAt"])
    oldest = now - timedelta(days=policy["evidenceMaxAgeDays"])
    matrix_env = keyed(policy["environments"], "id", "policy environment")
    observed_env = keyed(evidence["environments"], "id", "environment")
    require(set(observed_env) <= set(matrix_env), "unknown environment")
    for key, env in observed_env.items():
        require(all(env.get(field) == matrix_env[key][field] for field in ("osFamily", "browserFamily", "tier")),
                "environment classification differs: " + key)
        require(all(isinstance(env.get(field), str) and env[field].strip()
                    for field in ("osVersion", "browserVersion", "profileMode")), "missing exact environment: " + key)

    requirements = {}
    for requirement in policy["requirements"]:
        require(requirement["dimension"] in policy["weights"] and requirement["gate"] in GATES,
                "unknown policy dimension or gate")
        for env in requirement["environmentIds"]:
            cell = requirement["testId"], env
            require(env in matrix_env and cell not in requirements, "invalid or duplicated policy cell")
            requirements[cell] = requirement

    attempts = keyed(evidence["attempts"], "attemptId", "attempt ID")
    chains, run_keys = defaultdict(list), {}
    for entry in attempts.values():
        cell = entry["testId"], entry["environmentId"]
        require(cell in requirements and cell[1] in observed_env, "attempt outside verified matrix")
        require(entry["sourceRevision"] == source and entry["artifactSha256"] == artifact,
                "attempt identity differs from candidate")
        require(hash_is(entry["evidenceSha256"]) and entry["status"] in STATUSES,
                "invalid attempt evidence or status")
        require(isinstance(entry["runId"], str) and entry["runId"] and
                type(entry["sequence"]) is int and entry["sequence"] > 0, "invalid run chain")
        require(utc(entry["observedAt"]) <= now, "attempt occurs after evaluation")
        require(run_keys.setdefault(entry["runId"], cell) == cell, "run ID crosses evidence cells")
        chains[cell].append(entry)

    progress = {gate: [] for gate in GATES}
    coverage = {dimension: Counter() for dimension in policy["weights"]}
    rows = []
    for cell, requirement in sorted(requirements.items()):
        chain = sorted(chains[cell], key=lambda entry: entry["sequence"])
        for index, entry in enumerate(chain):
            require(entry["sequence"] == index + 1, "missing or duplicate attempt sequence")
            if index == 0:
                require(entry.get("priorAttemptId") is None, "first attempt cannot have a predecessor")
            else:
                prior = chain[index - 1]
                require(entry.get("priorAttemptId") == prior["attemptId"] and
                        entry["runId"] == prior["runId"] and utc(entry["observedAt"]) >= utc(prior["observedAt"]),
                        "invalid retry predecessor, run or chronology")
        status = reduce_attempts(chain, oldest)
        progress[requirement["gate"]].append(status == "pass")
        coverage[requirement["dimension"]][status] += 1
        rows.append({"testId": cell[0], "environmentId": cell[1], "status": status,
                     "attemptIds": [entry["attemptId"] for entry in chain]})

    accepted = authorized = False
    checklist_digest = digest(policy["requirements"])
    for approval in evidence.get("ownerAttestations", []):
        require(digest(approval) in policy["ownerAttestationDigests"],
                "owner attestation not pinned by trusted policy")
        require(approval["sourceRevision"] == source and approval["artifactSha256"] == artifact and
                approval["checklistSha256"] == checklist_digest and
                sorted(approval["environmentIds"]) == sorted(matrix_env) and
                approval["decision"] == "approved" and bool(approval["ownerOriginRef"]) and
                oldest <= utc(approval["approvedAt"]) <= now, "owner attestation outside candidate scope")
        if approval["kind"] == "human-acceptance":
            require(not accepted, "duplicate human acceptance")
            accepted = True
        elif approval["kind"] == "release-authorization":
            require(not authorized, "duplicate release authorization")
            authorized = True
        else:
            raise ValueError("owner attestation has unknown kind")

    gates = {gate: bool(progress[gate]) and all(progress[gate]) for gate in GATES}
    targets_met = all(gates.values())
    score = None
    grade = "U"
    complete = all(counts and set(counts) <= {"pass", "fail"} for counts in coverage.values())
    if complete:
        total = sum(policy["weights"].values())
        score = round(sum(policy["weights"][dimension] * counts["pass"] / counts.total()
                          for dimension, counts in coverage.items()) * 100 / total, 3)
        grade = max(policy["grades"], key=lambda key: policy["grades"][key] if score >= policy["grades"][key] else -1)
    return {"status": "qualified" if targets_met and accepted else "open",
            "schemaVersion": 1, "policyId": policy["policyId"], "policySha256": expected_policy_digest,
            "sourceRevision": source, "artifactSha256": artifact, "evaluatedAt": evidence["evaluatedAt"],
            "readiness": {"buildVerified": gates["build"],
                          "automatedTestingReady": gates["build"],
                          "humanTestReady": gates["build"] and gates["automatic"],
                          "accepted": accepted, "releaseQualified": targets_met and accepted,
                          "ownerAuthorized": authorized, "published": "outside-evaluator"},
            "gates": gates, "coverage": coverage, "cells": rows, "provisionalScore": score, "grade": grade}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("evidence", type=Path)
    parser.add_argument("--brief", action="store_true")
    args = parser.parse_args()
    policy_input = (HERE / "qualification-policy.json").read_bytes()
    try:
        report = evaluate(json.loads(policy_input), json.loads(args.evidence.read_text(encoding="utf-8")),
                          sha256(policy_input))
    except (KeyError, ValueError, OSError, TypeError) as error:
        print(json.dumps({"status": "invalid", "error": str(error)}, sort_keys=True))
        return 2
    if args.brief:
        print("State", report["status"], "| Grade", report["grade"])
        for gate, value in report["gates"].items():
            print(gate, "PASS" if value else "OPEN")
        for state, count in sorted(Counter(cell["status"] for cell in report["cells"]).items()):
            print(state, count)
    else:
        print(json.dumps(report, indent=2, sort_keys=True))
    return int(report["status"] != "qualified")


if __name__ == "__main__":
    sys.exit(main())
