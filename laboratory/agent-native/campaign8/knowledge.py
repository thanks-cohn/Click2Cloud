"""Validate and retrieve Campaign VIII rows through the Current Version interface."""

from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import re
from zipfile import ZipFile

import source_index as source

HERE = Path(__file__).resolve().parent
STORE = source.HERE / "evidence/campaign-viii"
LOCATORS = {"VIII-DIFFERENTIAL": ("logic-base-v4.json", "logic-1.0.20.json"),
            "VIII-P0": ("p0-partial.json", "p0-late.json"), "VIII-DOMAINS": ("runtime-gates.json",)}
RELATIONS = {"authorizes", "calls", "configures", "consumes", "enables", "produces", "requires", "validates", "verifies", "writes"}


def records():
    with (HERE / "logic.jsonl").open(encoding="utf-8") as handle:
        return [json.loads(line) for line in handle]


def inspect(rows, runtime, root=source.ROOT):
    by_id = {row["id"]: row for row in rows}
    if len(by_id) != len(rows):
        raise ValueError("Duplicate logic ID")
    edges = Counter()
    evidence = set()
    for row in rows:
        if (row["schemaVersion"] != 1 or not re.fullmatch(r"VIII-[A-Z0-9-]+", row["id"]) or
                not row["meaning"] or not row["limit"] or row["evidence"] not in LOCATORS or
                not (root / row["owner"]).is_file() or len(row["anchors"]) != 2):
            raise ValueError("Missing documentation or provenance for " + row["id"])
        for edge in row["relations"]:
            if edge["target"] not in by_id or edge["kind"] not in RELATIONS:
                raise ValueError("Unresolved relationship in " + row["id"])
            edges[row["id"], edge["kind"], edge["target"]] += 1
        if any(count != 1 for count in edges.values()):
            raise ValueError("Duplicated directed edge")
        for anchor in row["anchors"]:
            revision, path, blob = (anchor[key] for key in ("revision", "path", "blob"))
            actual = source.git("rev-parse", "--verify", f"{revision}:{path}", root=root).decode().strip()
            if actual != blob:
                raise ValueError("Stale source dependency for " + row["id"])
            start, end = anchor["lines"]
            lines = source.git("cat-file", "blob", blob, root=root).splitlines()
            if not 1 <= start <= end <= len(lines):
                raise ValueError("Invalid source span for " + row["id"])
        current = row["anchors"][1]
        if source.git("rev-parse", "--verify", f"{runtime}:{current['path']}", root=root).decode().strip() != current["blob"]:
            raise ValueError("Current applicability needs a rereview for " + row["id"])
        evidence.update(LOCATORS[row["evidence"]])
    for name in sorted(evidence):
        report = json.loads((root / STORE.relative_to(source.ROOT) / name).read_bytes())
        if name == "runtime-gates.json":
            bundle = root / STORE.relative_to(source.ROOT) / "runtime-logs.zip"
            with ZipFile(bundle) as archive:
                logs = report["gates"]
                if sha256(bundle.read_bytes()).hexdigest() != report["logArchiveSha256"] or any(
                        sha256(archive.read(log["log"])).hexdigest() != log["sha256"] for log in logs.values()):
                    raise ValueError("Runtime trace archive differs")
        elif name.startswith("logic-"):
            raw = root / STORE.relative_to(source.ROOT) / (name + "l")
            if (report["status"] != "PASS" or sha256(raw.read_bytes()).hexdigest() != report["rawSha256"] or
                    json.loads(raw.read_bytes()) != report["observations"]):
                raise ValueError("Logic witness differs")
            for filename, expected in report["instrumentSha256"].items():
                if sha256((root / HERE.relative_to(source.ROOT) / filename).read_bytes()).hexdigest() != expected:
                    raise ValueError("Logic instrument differs")
        else:
            raw = root / STORE.relative_to(source.ROOT) / (name + "l")
            if (report["status"] != "PASS" or sha256(raw.read_bytes()).hexdigest() != report["runs"][0]["rawSha256"] or
                    json.loads(raw.read_bytes()) != report["runs"][0]["observation"]):
                raise ValueError("P0 witness differs")
    return {"logicRows": len(rows), "typedEdges": len(edges), "unresolvedEndpoints": 0, "witnessFiles": len(evidence)}


def lookup(term):
    rows = records()
    reverse = {}
    for row in rows:
        for link in row["relations"]:
            reverse.setdefault(link["target"], []).append({"source": row["id"], "kind": link["kind"]})
    result = []
    for row in rows:
        view = row | {"kind": "logic", "dependents": reverse.get(row["id"], []),
                      "applicableVersions": ["Base v4 / 1.0.12", "1.0.20", "1.0.21 Alpha 1 where current source is verified identical"],
                      "witnesses": [str((STORE / p).relative_to(source.ROOT)) for p in LOCATORS[row["evidence"]]]}
        if term.casefold() in json.dumps(view, ensure_ascii=False).casefold():
            result.append(view)
    return result
