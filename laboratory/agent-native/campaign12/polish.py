"""Verify XII.1 path admission, frozen foundation and reviewed source anchors."""
from collections import Counter
from copy import deepcopy
from hashlib import sha256
import json
from io import BytesIO
from pathlib import Path
import sys
from zipfile import ZipFile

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
KNOWLEDGE = {"CURRENT-VERSION.md", "DOCUMENTATION.md", "RECONSTRUCTION-REFERENCE.md", "current_version.py", "graft4_knowledge.py",
             "Script_belongs_here.md", "Script_belongs_here.index.json", "campaign2/refresh.py", "campaign5/semantic-review.json"}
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
    request_commits = text("rev-list", "--reverse", FOUNDATION + ".." + REQUEST).splitlines()
    require(request_commits == ["b28795624c328ebf1109886bd82111b02d88ee9d", REQUEST] and
            text("rev-parse", request_commits[0] + "^") == FOUNDATION and
            inherited.diff(inherited.records(FOUNDATION), inherited.records(REQUEST)) ==
            {"AGENTS.md", "laboratory/CODEX_CAMPAIGN_XII_1_STANDALONE_POLISH.md"},
            "Request ancestry or audited files differ from the exact foundation")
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
    with ZipFile(BytesIO(archive)) as package:
        require(package.namelist() == [item["path"] for item in build["members"]] and package.testzip() is None,
                "Candidate archive membership or format differs")
        for item in build["members"]:
            data = GIT_FRAME("show", build["git"]["revision"] + ":redown-mini/src/" + item["path"])
            member = package.getinfo(item["path"])
            require(sha256(data).hexdigest() == item["sha256"] and package.read(member) == data and
                    member.external_attr >> 16 == 0o100644, "Candidate source, archive member or mode differs")
    return {"status": "PASS", "head": head, "pathsAdmitted": len(changes),
            "protectedRegularPaths": prior["protectedSourcePaths"], "inheritedCandidate": original_evidence,
            "reviewRecordsAdded": sum(row["id"].startswith("review:xii1:") for row in review),
            "ownerDecisions": dict(Counter(row["ownerDecision"] for row in rules if row["id"].startswith("XII1-")))}


def negative_controls():
    reviews = json.loads((AGENT / "campaign5/semantic-review.json").read_bytes())["records"]
    rules = list(map(json.loads, (AGENT / "campaign12/rules.jsonl").read_bytes().splitlines()))
    original = [row for row in reviews if not row["id"].startswith("review:xii1:")]
    mutations = [(verify_reviews, original, "Missing new Regular source review")]
    for field, value, expected in (("blob", "0" * 40, "Incorrect pinned source blob"),
                                   ("revision", FOUNDATION, "Unexpected review applicability"),
                                   ("lines", [1, 9999], "Incorrect pinned line range"),
                                   ("controlledEvidenceRoute", ["missing-fixture"], "Unknown evidence target")):
        changed = deepcopy(reviews)
        changed[-1][field] = value
        mutations.append((verify_reviews, changed, expected))
    changed = deepcopy(rules)
    changed[-1]["conflicts"] = ["missing-rule"]
    mutations += [(verify_rules, changed, "Unknown rule conflict link"),
                  (verify_rules, rules + [rules[-1]], "Duplicate rule identifier")]
    for check, records, expected in mutations:
        try:
            check(records)
        except ValueError as caught:
            require(str(caught) == expected, str(caught))
        else:
            raise ValueError("Negative control escaped: " + expected)
    return [expected for _, _, expected in mutations]


if __name__ == "__main__":
    if sys.argv[1:2] == ["--admit-tree"]:
        print(json.dumps(admission(sys.argv[2]), indent=2))
    elif sys.argv[1:] == ["--self-check"]:
        print(json.dumps({"passed": negative_controls()}, indent=2))
    else:
        print(json.dumps(verify(text("rev-parse", "HEAD")), indent=2))
