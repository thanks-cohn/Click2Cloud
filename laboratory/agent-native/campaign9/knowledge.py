"""Read the versioned reconstruction contracts through the existing Current Version query."""

from collections import defaultdict
from hashlib import sha256
import json
from pathlib import Path
import re

from campaign8 import knowledge as inherited
from campaign9 import pins
import source_index as source

HERE = Path(__file__).resolve().parent
RECORDS = HERE / "contracts.jsonl"
EVIDENCE = source.HERE / "evidence/campaign-ix"
RELATIONS = {"refines", "consumes", "requires", "enables", "presents"}


def records():
    return [json.loads(line) for line in RECORDS.read_text(encoding="utf-8").splitlines()]


def lookup(term):
    rows = records()
    reverse = defaultdict(list)
    for row in rows:
        for edge in row["relations"]:
            reverse[edge["target"]].append({"source": row["id"], **edge})
    views = [row | {"kind": "contract", "dependents": reverse[row["id"]]} for row in rows]
    return [row for row in views if term.casefold() in json.dumps(row, ensure_ascii=False).casefold()]


def inspect(rows=None):
    rows = records() if rows is None else rows
    by_id = {row["id"]: row for row in rows}
    legacy = {row["id"] for row in inherited.records()}
    if len(by_id) != len(rows) or by_id.keys() & legacy:
        raise ValueError("Duplicate reconstruction ID")
    edges = set()
    evidence = set()
    for row in rows:
        id = row["id"]
        if not re.fullmatch(r"IX-[A-Z0-9-]+", id) or row["schemaVersion"] != 1 or not all(
                row.get(key) for key in ("owner", "goal", "implemented", "proposedRequirement", "authority",
                                        "preconditions", "postconditions", "state", "effects", "rejected",
                                        "oracle", "limits", "next", "anchors")):
            raise ValueError("Incomplete reconstruction documentation for " + id)
        if row["applicability"] != [pins.GOLDEN_UX, pins.GOLDEN_ENGINEERING]:
            raise ValueError("Wrong reconstruction applicability for " + id)
        for anchor in row["anchors"]:
            path = anchor["path"]
            if anchor["revision"] != pins.GOLDEN_ENGINEERING or any(
                    version not in (*row["applicability"], pins.BASE) or
                    source.git("rev-parse", "--verify", version + ":" + path).decode().strip() != anchor["blob"]
                    for version in [anchor["revision"], *anchor["alsoSameBlob"]]):
                raise ValueError("Stale source dependency for " + id)
            start, end = anchor["lines"]
            if not 1 <= start <= end <= len(source.git("cat-file", "blob", anchor["blob"]).splitlines()):
                raise ValueError("Invalid source span for " + id)
        for edge in row["relations"]:
            key = id, edge["kind"], edge["target"]
            if (edge["kind"] not in RELATIONS or edge["target"] not in by_id.keys() | legacy
                    or key in edges or not edge["when"] or not 0 <= edge["anchorIndex"] < len(row["anchors"])):
                raise ValueError("Duplicate or unresolved reconstruction relationship for " + id)
            edges.add(key)
        evidence.update(row["evidence"])
    vectors = json.loads((HERE / "vectors.json").read_bytes())
    expected = {vector["id"]: vector for vector in vectors["vectors"]}
    if len(expected) != len(vectors["vectors"]) or any(
            item["requirement"] not in by_id for item in expected.values()):
        raise ValueError("Duplicate or orphan vector")
    expected_routes = {(id, route) for id in expected for route in
                       (("screenshot", "right-click") if id.startswith("IX-LOCAL") else ("google-screenshot",))}
    if evidence != {"temporal-ux.json", "temporal-engineering.json"}:
        raise ValueError("Missing documented reconstruction witnesses")
    for name, revision in [("temporal-ux.json", pins.GOLDEN_UX), ("temporal-engineering.json", pins.GOLDEN_ENGINEERING)]:
        receipt = json.loads((EVIDENCE / name).read_bytes())
        raw = (EVIDENCE / (name + "l")).read_bytes()
        observed = receipt["observations"]
        if (receipt["status"] != "PASS" or receipt["revision"] != revision or receipt["tree"] != pins.TREES[revision]
                or not receipt["restoration"]["removed"] or receipt["restoration"]["before"] != receipt["restoration"]["after"]
                or sha256(raw).hexdigest() != receipt["rawSha256"] or json.loads(raw) != observed
                or {(witness["id"], witness["route"]) for witness in observed} != expected_routes
                or len(observed) != len(expected_routes)):
            raise ValueError("Altered or incomplete reconstruction witness " + name)
        for instrument in ("vectors.json", "probe.mjs"):
            if sha256((HERE / instrument).read_bytes()).hexdigest() != receipt["instrumentSha256"][instrument]:
                raise ValueError("Altered reconstruction instrument " + instrument)
        for witness in observed:
            vector = expected[witness["id"]]
            if not witness["pass"] or (witness["observed"], witness.get("later")) != (
                    vector["expected"], vector.get("later")):
                raise ValueError("Altered reconstruction expectation " + vector["id"])
    return {"contracts": len(rows), "typedEdges": len(edges), "vectors": len(expected),
            "observationsPerPin": len(expected_routes), "runtimePins": 2}
