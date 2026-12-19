"""Browse and validate Campaign X records without importing product code."""

import argparse
from collections import Counter
import csv
from hashlib import sha256
import json
from pathlib import Path
import re
import subprocess

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
CATALOG = HERE / "catalog.json"


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT, stderr=subprocess.DEVNULL, timeout=10)


def canonical(path):
    candidate = ROOT / path
    if not candidate.resolve().is_relative_to(ROOT) or candidate.relative_to(ROOT).as_posix() != path:
        raise ValueError("Invalid repository locator: " + path)
    if not candidate.is_file():
        raise ValueError("Missing repository artifact: " + path)
    return candidate


def build_index(catalog):
    rows = catalog["records"]
    index = {row["id"]: row for row in rows}
    if len(index) != len(rows) or any(not re.fullmatch(r"X-[A-Z0-9-]+", name) for name in index):
        raise ValueError("Duplicate or invalid Campaign X record ID")
    return index


def validate(catalog):
    manifest = json.loads(git("show", catalog["product"]["revision"] + ":redown-mini/src/manifest.json"))
    if catalog["schemaVersion"] != 1 or catalog["product"]["chrome"] != manifest["version"]:
        raise ValueError("Invalid catalog version")
    records = build_index(catalog)
    external = set()
    for rel in ("campaign8/logic.jsonl", "campaign9/contracts.jsonl"):
        external.update(json.loads(line)["id"] for line in (HERE.parent / rel).read_text().splitlines())
    domains = set()
    for file, col, result in ((HERE.parent / "campaign9/scope.tsv", "id", domains),
                              (HERE / "scope.tsv", "original_id", set())):
        with file.open() as stream:
            for row in csv.DictReader(stream, delimiter="\t"):
                key = row[col]
                if key in result:
                    raise ValueError("Duplicate scope row: " + key)
                result.add(key)
        if col == "original_id" and result != domains:
            raise ValueError("Campaign X scope no longer covers the declared IX domains")
    external.update(domains)
    regions = set()
    for key, item in records.items():
        canonical(item["document"])
        for path in item["paths"]:
            canonical(path)
        for relation in item["relations"]:
            if relation["kind"] not in {"reconstructs", "qualifies", "depends-on", "follows", "observes"}:
                raise ValueError("Unknown relation in " + key)
            if relation["id"] not in records and relation["id"] not in external:
                raise ValueError("Orphan relationship in " + key + ": " + relation["id"])
            relationship = (key, relation["kind"], relation["id"])
            if relationship in regions:
                raise ValueError("Duplicate relationship in " + key)
            regions.add(relationship)
        for anchor in item.get("anchors", []):
            profile = catalog["profiles"][anchor["profile"]]
            try:
                raw = git("show", profile["revision"] + ":" + anchor["path"])
            except subprocess.CalledProcessError as error:
                raise ValueError("Missing pinned anchor: " + anchor["path"]) from error
            line = anchor["line"]
            if sha256(raw).hexdigest() != anchor["sha256"] or not 0 < line <= len(raw.splitlines()):
                raise ValueError("Stale pinned anchor: " + anchor["path"])
        if item["kind"] == "instrument" and not all(item.get(field) for field in (
            "run", "inputs", "outputs", "profiles", "effects", "limits", "oracle", "cleanup", "status", "owner", "version"
        )):
            raise ValueError("Incomplete instrument metadata: " + key)
    for name, profile in catalog["profiles"].items():
        try:
            tree = git("rev-parse", profile["revision"] + "^{tree}").decode().strip()
        except subprocess.CalledProcessError as error:
            raise ValueError("Missing pin: " + name) from error
        if tree != profile["tree"]:
            raise ValueError("Wrong profile tree: " + name)
    vectors = json.loads((HERE / "vectors.json").read_bytes())
    cases = vectors["vectors"] + vectors["manifestVectors"] + vectors["sourceVectors"] + vectors["lifecycleVectors"]
    google = json.loads((HERE / "google-vectors.json").read_bytes())
    cases += [row | {"requirement": google["contract"]} for row in google["additional"]]
    if len({row["id"] for row in cases}) != len(cases) or any(row["requirement"] not in records for row in cases):
        raise ValueError("Duplicate or orphan acceptance vector")
    return {"status": "PASS", "records": dict(Counter(row["kind"] for row in records.values())),
            "relations": len(regions), "originalDomains": len(domains), "vectors": len(cases)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    actions = parser.add_subparsers(dest="action", required=True)
    actions.add_parser("orient")
    actions.add_parser("validate")
    actions.add_parser("get").add_argument("query")
    actions.add_parser("related").add_argument("query")
    args = parser.parse_args()
    try:
        catalog = json.loads(CATALOG.read_bytes())
        records = build_index(catalog)
        if args.action == "orient":
            result = {key: catalog[key] for key in ("product", "orientation", "profiles")}
        elif args.action == "validate":
            result = validate(catalog)
        elif args.action == "get":
            result = records.get(args.query)
        else:
            result = [row for row in records.values() if args.query in row["paths"] or
                      any(edge["id"] == args.query for edge in row["relations"]) or
                      any(anchor["path"] == args.query for anchor in row.get("anchors", []))]
    except (OSError, ValueError, KeyError, subprocess.SubprocessError) as error:
        result = {"status": "INVALID", "error": str(error)}
        code = 3
    else:
        code = 0 if result else 1
        if code:
            result = {"status": "MISSING", "query": args.query}
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return code


if __name__ == "__main__":
    raise SystemExit(main())
