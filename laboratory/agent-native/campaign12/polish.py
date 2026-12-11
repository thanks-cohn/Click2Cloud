"""Verify XII.1 path admission, frozen foundation and reviewed source anchors."""
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import sys

if __name__ == "__main__":
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from campaign12 import checkpoint as inherited

ROOT = inherited.ROOT
AGENT = inherited.AGENT
GIT_FRAME = inherited.git
REQUEST = "9c3e6eebbed7f9a889e52d91b1b911b182bbcdfe"
FOUNDATION = "ffbcf6145ebba66939a105621f535b8e31853115"
TAG = "64787f6a1952f4548b1982897b6a57285ee305cb"
REGULAR = inherited.REGULAR
ADMISSION = "laboratory/agent-native/campaign12/xii1-admission.json"
EVIDENCE = "laboratory/agent-native/evidence/campaign-xii-1/"
KNOWLEDGE = {"CURRENT-VERSION.md", "RECONSTRUCTION-REFERENCE.md", "current_version.py", "graft4_knowledge.py",
             "Script_belongs_here.md", "Script_belongs_here.index.json", "campaign5/semantic-review.json"}
INSTRUMENTS = {"README.md", "PILOT.md", "PUBLIC-REVIEW.md", "abilities.tsv", "rules.jsonl", "polish.py",
               "xii1-screenshot.test.mjs", "xii1-oauth.test.mjs", "xii1-layout.mjs"}


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def text(*args):
    return GIT_FRAME(*args).decode().strip()


def admitted(path):
    return (path.startswith(("redown-mini/", EVIDENCE)) or
            path.removeprefix("laboratory/agent-native/") in KNOWLEDGE or
            path.startswith("laboratory/agent-native/campaign12/") and Path(path).name in INSTRUMENTS)


def admission(tree):
    baseline, current = map(inherited.records, (REQUEST, tree))
    require(baseline.keys() <= current.keys(), "An inherited path was removed")
    changed = inherited.diff(baseline, current) - {ADMISSION}
    require(all(admitted(path) for path in changed), "Out-of-scope path change")
    return {path: {"before": baseline.get(path), "after": current[path]} for path in sorted(changed)}


def verify_reviews(records):
    original = json.loads(GIT_FRAME("show", f"{REQUEST}:laboratory/agent-native/campaign5/semantic-review.json"))["records"]
    require(records[:len(original)] == original, "Inherited review records differ")
    require(len({row["id"] for row in records}) == len(records), "Duplicate review identifier")
    new = records[len(original):]
    require(new, "Missing new Regular source review")
    for row in new:
        require(row["id"].startswith("review:xii1:") and row["revision"] == REGULAR, "Unexpected review applicability")
        label = REGULAR + ":" + row["path"]
        require(text("rev-parse", label) == row["blob"], "Incorrect pinned source blob")
        first, last = row["lines"]
        require(0 < first <= last <= len(GIT_FRAME("show", label).splitlines()), "Incorrect pinned line range")
        for name in row["controlledEvidenceRoute"]:
            require((ROOT / name).is_file(), "Unknown evidence target")


def verify_rules(rules):
    rule_ids = {row["id"] for row in rules}
    require(len(rule_ids) == len(rules), "Duplicate rule identifier")
    for row in filter(lambda row: row["id"].startswith("XII1-"), rules):
        require(row["ownerDecision"] == "pending" and row["if"] and row["then"] and row["else"], "Incomplete RCBS decision")
        for gate in row["gates"]:
            require((Path(__file__).parent / gate).is_file(), "Unknown instrument target")
        for other in row["conflicts"]:
            require(other in rule_ids, "Unknown rule conflict link")


def verify(head):
    prior = inherited.verify_conservation(FOUNDATION)
    require(text("rev-parse", "redown-mini-foundation-v1") == TAG and
            text("rev-parse", "redown-mini-foundation-v1^{commit}") == FOUNDATION, "Permanent foundation tag differs")
    require(text("rev-parse", REQUEST + "^") == FOUNDATION, "Request must extend the exact foundation")
    require(REQUEST in text("rev-list", head).splitlines() and not text("rev-list", "--merges", REQUEST + ".." + head),
            "XII.1 must have linear audited ancestry")
    changes = admission(head)
    registry = json.loads(GIT_FRAME("show", head + ":" + ADMISSION))
    require(changes == registry, "Changed paths differ from XII.1 admission")
    review = json.loads(GIT_FRAME("show", head + ":laboratory/agent-native/campaign5/semantic-review.json"))["records"]
    verify_reviews(review)
    rule_source = "laboratory/agent-native/campaign12/rules.jsonl"
    raw = GIT_FRAME("show", head + ":" + rule_source)
    require(raw.startswith(GIT_FRAME("show", REQUEST + ":" + rule_source)), "Inherited RCBS rules differ")
    rules = list(map(json.loads, raw.splitlines()))
    verify_rules(rules)
    original_evidence = inherited.verify_archive()
    qualification = json.loads(GIT_FRAME("show", head + ":" + EVIDENCE + "qualification.json"))
    candidate = qualification["candidate"]
    build = json.loads(GIT_FRAME("show", head + ":" + EVIDENCE + "build-receipt.json"))
    archive = GIT_FRAME("show", head + ":" + EVIDENCE + candidate["zip"])
    require(sha256(archive).hexdigest() == candidate["zipSha256"] and
            candidate["membersSha256"] == build["membersSha256"] and build["profile"] == "unregistered" and
            build["git"]["dirty"] is False, "Candidate package receipt differs")
    for item in build["members"]:
        data = GIT_FRAME("show", build["git"]["revision"] + ":redown-mini/src/" + item["path"])
        require(sha256(data).hexdigest() == item["sha256"], "Candidate source receipt differs")
    return {"status": "PASS", "head": head, "pathsAdmitted": len(changes),
            "protectedRegularPaths": prior["protectedSourcePaths"], "inheritedCandidate": original_evidence,
            "reviewRecordsAdded": sum(row["id"].startswith("review:xii1:") for row in review),
            "ownerDecisions": dict(Counter(row["ownerDecision"] for row in rules if row["id"].startswith("XII1-")))}


if __name__ == "__main__":
    if sys.argv[1:2] == ["--admit-tree"]:
        print(json.dumps(admission(sys.argv[2]), indent=2))
    else:
        print(json.dumps(verify(text("rev-parse", "HEAD")), indent=2))
