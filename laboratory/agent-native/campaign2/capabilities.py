"""Canonical Script_belongs_here records, validated against immutable repositories and evidence."""

from functools import lru_cache
import json
from pathlib import Path

import source_index as source
from campaign2 import extract, runner

HERE = Path(__file__).resolve().parent
BASE = source.HERE
ROOT = source.ROOT
EVIDENCE = BASE / "evidence/campaign-ii"
REVIEW = HERE / "review.json"
SCHEMA = HERE / "capability-schema.json"
INDEX = BASE / "Script_belongs_here.index.json"
DOCUMENT = BASE / "Script_belongs_here.md"
ROUTES = BASE / "campaign2/ROUTES.md"
ATTEMPTS = EVIDENCE / "attempts.json"
VERSIONS = BASE / "version-catalog.json"

FIELDS = ("id", "domain", "purpose", "owner", "entry", "instrument", "scenario", "deterministicControls",
          "callers", "effects", "risk", "stages", "links", "test", "gap", "access")
STATUSES = {"existing-verified", "existing-unverified", "proposed", "blocked", "rejected"}
RELATIONS = {
    "state:menuManifestState.undo": ("src/manifest/service.mjs", [
        ("writes", "saved.undo={draftId:"),
        ("reads", "const u=saved.undo;", 23),
        ("reads", "const s=await store.read(),u=s.undo;"),
        ("reads", "undo=saved?.undo;"),
        ("clears", "s.undo=null;await store.write(s);"),
    ]),
    "state:menuManifestState": ("src/manifest/service.mjs", [
        ("owns", "export function createManifestStore("),
    ]),
}


def read(path):
    return json.loads(path.read_bytes())


@lru_cache(maxsize=256)
def lines(blob):
    return source.git("cat-file", "blob", blob).decode("utf-8").splitlines()


def locator(revision, spec):
    path, needle, *only_line = spec
    entry = extract.inventory(revision).get(path)
    if not entry or entry[0] not in {"100644", "100755"}:
        raise ValueError("Missing anchor path: " + path)
    matches = [(line, text.casefold().index(needle.casefold()) + 1, text)
               for line, text in enumerate(lines(entry[2]), 1) if (not only_line or line == only_line[0]) and needle.casefold() in text.casefold()]
    if len(matches) != 1:
        raise ValueError(f"Expected one witness in {path} for {needle!r}; found {len(matches)}")
    line, column, text = matches[0]
    literal = text[column - 1:column - 1 + len(needle)]
    return {"revision": revision, "path": path, "blob": entry[2],
            "span": [line, column, line, column + len(literal)], "symbol": literal}


def same_blob(witness, revision):
    entry = extract.inventory(revision).get(witness["path"])
    return bool(entry and entry[2] == witness["blob"])


def appearance_evidence():
    member = next((row for row in read(ROOT / "bugs-and-issues/evidence/manifest.json")["records"]
                   if row["id"] == "EV-VI-APPEARANCE-19"), None)
    if member is None:
        return None
    path = ROOT / member["path"]
    payload = path.read_bytes()
    artifact = json.loads(payload)
    restored = artifact["restoration"]
    if (member["sha256"] != extract.digest(payload) or artifact["revision"] != member["revision"] or
            artifact["status"] != "PASS" or artifact["instrument"] != "VI-P0-appearance" or
            not restored["removed"] or restored["before"] != restored["after"] or artifact["sourcePatches"] or
            [row["id"] for row in artifact["runs"]] != artifact["cases"] or
            not artifact["runs"] or any(row["status"] != "PASS" for row in artifact["runs"])):
        raise ValueError("Invalid appearance evidence or source restoration")
    return {"id": "evidence:EV-VI-APPEARANCE-19", "revision": artifact["revision"],
            "instrument": artifact["instrument"], "tier": "controlled", "outcome": "pass", "seconds": 0,
            "sha256": member["sha256"], "artifact": member["path"]}


def evidence_records():
    rows = {}
    for attempt in read(ATTEMPTS)["attempts"]:
        loc = EVIDENCE / "probes" / attempt
        data = read(loc / "restoration.json")
        raw_path = loc / "raw.txt"
        raw_sha = extract.digest(raw_path.read_bytes())
        if data["rawSha256"] != raw_sha or data["before"] != data["after"] or not data["restored"]:
            raise ValueError("Invalid evidence or restoration receipt: " + attempt)
        if not data["disposableResourcesRemoved"] or data["tier"] != "controlled" or data["differences"]:
            raise ValueError("Fixture cleanup or evidence tier differs: " + attempt)
        pin = data["before"]["revision"]
        files = extract.inventory(pin)
        if (source.identity(ROOT, pin) != pin or not files or len(files) != data["before"]["trackedPaths"]
                or source.git("rev-parse", pin + "^{tree}").decode().strip() != data["before"]["tree"]):
            raise ValueError("Evidence fixture is not the recorded Git tree: " + attempt)
        key = "evidence:II-" + attempt
        rows[key] = {"id": key, "revision": pin, "instrument": data["instrument"], "tier": data["tier"],
                     "outcome": data["outcome"], "seconds": data["seconds"], "sha256": raw_sha,
                     "artifact": raw_path.relative_to(ROOT).as_posix(),
                     "restoration": (loc / "restoration.json").relative_to(ROOT).as_posix(),
                     "restorationSha256": extract.digest((loc / "restoration.json").read_bytes())}
    if current := appearance_evidence():
        rows[current["id"]] = current
    return rows


def namespace():
    access = read(BASE / "access-map.json")
    operations = {row["id"] for row in access["entries"]} | {row["id"] for tier in ("graft3", "graft4") for row in access[tier]["entries"]}
    requirements = {row["id"] for row in access["graft4"]["requirements"]}
    issues = read(ROOT / "bugs-and-issues/registry.json")["records"]
    evidence = read(ROOT / "bugs-and-issues/evidence/manifest.json")["records"]
    return ({"operation:" + key for key in operations} | {"requirement:" + key for key in requirements}
            | {"issue:" + row["id"] for row in issues} | {"evidence:" + row["id"] for row in evidence}
            | {"state:" + key for key in ("menuManifestState.undo", "menuManifestState", "generation", "product")})


def knowledge_fingerprint():
    paths = [REVIEW, SCHEMA, ATTEMPTS, VERSIONS, Path(__file__), Path(extract.__file__), Path(runner.__file__),
             HERE / "refresh.py", HERE / "manifest-probe.mjs", HERE / "root-probe.mjs", HERE / "browser_recovery.py",
             BASE / "access-map.json", ROOT / "bugs-and-issues/registry.json",
             ROOT / "bugs-and-issues/evidence/manifest.json"]
    paths.extend((HERE / "pins.json", ROOT / "AGENTS.md",
                  BASE / "evidence/graft-4/issue-source-intake.json"))
    for item in read(ATTEMPTS)["attempts"]:
        paths.extend(EVIDENCE / "probes" / item / name for name in ("restoration.json", "raw.txt"))
    if read(VERSIONS)["knowledgeVersion"] in {"graft-4.knowledge.4", "graft-4.knowledge.5", "graft-4.knowledge.6",
                                             "graft-4.knowledge.7"}:
        from campaign3 import discovery

        paths.extend(discovery.inputs())
    mini = BASE / "campaign10/catalog.json"
    if mini.is_file():
        paths.append(mini)
    if current := appearance_evidence():
        paths.append(ROOT / current["artifact"])
    return extract.digest(source.encode([(path.resolve().relative_to(ROOT).as_posix(), extract.digest(path.read_bytes()))
                                         for path in sorted(paths)]))


def build(revision, authority):
    raw = read(REVIEW)
    schema = read(SCHEMA)
    if raw["schemaVersion"] != 1 or schema["x-schemaVersion"] != 1:
        raise ValueError("Unsupported capability schema")
    baseline = raw["reviewRevision"]
    versions = read(VERSIONS)
    evidence = evidence_records()
    gaps = {row["id"]: row | {"revision": revision} for row in raw["gaps"]}
    known = namespace()
    results = []
    for record in sorted(raw["capabilities"], key=lambda row: row["id"]):
        if set(record) != set(FIELDS) or record["gap"] not in gaps or set(record["links"]) - known:
            raise ValueError("Invalid capability or dangling canonical link: " + record["id"])
        entry = locator(baseline, record["entry"])
        test = locator(baseline, record["test"]) if record["test"] else None
        stages = [row | {"source": locator(baseline, row["anchor"])} for row in record["stages"]]
        for row in stages:
            del row["anchor"]
        witnesses = [entry, *(row["source"] for row in stages), *([test] if test else [])]
        supported = sorted(version["id"] for version in versions["versions"]
                           if all(same_blob(witness, version["revision"]) for witness in witnesses))
        pending = not all(same_blob(witness, revision) for witness in witnesses)
        # The restoration control's package owner changes only in the .15 metadata commit.
        # Its historic proof is still applicable to the tested revision, but new bytes need a rerun.
        instrument = record["instrument"]
        appearance = instrument == "VI-P0-appearance"
        if instrument is not None and instrument not in runner.INSTRUMENTS and not appearance:
            raise ValueError("Unknown runner instrument: " + instrument)
        seen = [item for item in evidence.values() if item["instrument"] == instrument]
        verified = [item["id"] for item in seen if item["outcome"] in {"pass", "expected-abort"}]
        status = "blocked" if record["access"] == "unavailable" else (
            "existing-verified" if verified and not pending else "existing-unverified")
        result = record | {
            "entry": entry, "test": test, "stages": stages, "status": status,
            "applicability": {"sourceEquivalentVersions": supported, "selection": "exact referenced blobs",
                              "reviewPending": pending, "testedRevisions": sorted({item["revision"] for item in seen
                                    if item["id"] in verified})},
            "evidence": [item["id"] for item in seen], "validatedEvidence": verified,
            "confidence": "source-stale" if pending else "controlled" if verified else "source-reviewed",
            "invocation": (f"python3 -B laboratory/agent-native/campaign2/runner.py {instrument} "
                           "--revision <exact-sha> --evidence-dir <fresh-external-directory>") if instrument else None,
            "interface": {"input": {"case": record["scenario"], "revision": "40 hexadecimal characters",
                                     "evidenceDirectory": "fresh external directory"} if instrument else None,
                          "output": {"restoration": "restoration.json", "raw": "raw.txt",
                                     "tier": "controlled"} if instrument else {"tier": "source-reviewed"}},
            "isolation": ("Disposable Git worktree, Node filesystem permissions and seccomp socket denial."
                          if instrument else "Pinned Git blob inspection."),
            "privacy": "Synthetic identity and no profile access." if instrument else "No execution.",
            "cleanup": "Compare checkout bytes, Git tree and status, then remove only owned fixture." if instrument else None,
            "benefit": "Reusable reproduction with immutable provenance." if instrument else "Locate the established owner and next safe seam.",
            "cost": {"fixtureWallSeconds": round(sum(item["seconds"] for item in seen), 4)} if seen else None,
            "destinations": ["capability", "route", "error", "evidence", "gap"],
        }
        if appearance:
            result.update(invocation="python3 -B laboratory/agent-native/campaign6/recovery.py "
                          "--revision <exact-sha> --output <fresh-external-directory>",
                          interface={"input": {"case": "optional fixed allowlist", "revision": "full Git SHA"},
                                     "output": {"report": "evidence.json", "raw": "per-case text", "tier": "controlled"}},
                          isolation="Read-only Git source in Bubblewrap, no sockets, synthetic Chrome and IndexedDB.",
                          cleanup="Compare staged bytes and file modes, then remove the fixture.",
                          cost={"fixtureWallSeconds": None})
        results.append(result)
        gap = gaps[result["gap"]]
        gap["attempts"] = sorted(set(gap["attempts"]) | {item["id"] for item in seen})
    by_id = {row["id"]: row for row in results}
    if len(by_id) != len(results) or set(row["status"] for row in results) - STATUSES:
        raise ValueError("Duplicate capability or unsupported status")
    recipes = []
    for recipe in raw["recipes"]:
        stages = [by_id[key] for key in recipe["stages"]]
        recipes.append(recipe | {"status": "verified-in-parts" if all(
            row["status"] == "existing-verified" for row in stages) else "pending"})
    relations = []
    for state, (path, assertions) in RELATIONS.items():
        grouped = {}
        for kind, literal, *line in assertions:
            witness = locator(baseline, [path, literal, *line])
            if same_blob(witness, revision):
                grouped.setdefault(kind, []).append(witness)
        for kind, witnesses in grouped.items():
            relations.append({"actor": path, "kind": kind, "object": state, "resolution": "definite",
                              "evidenceClass": "source-reviewed", "sourceLocators": witnesses})
    claims = [row | {"document": locator(authority, row["document"]), "source": locator(
        authority if row["accuracy"] == "owner-rule" or row.get("supportRevision") == "authority" else baseline, row["source"])} for row in raw["claims"]]
    proposals = raw["proposals"]
    if any(row["status"] != "proposed" or set(row["related"]) - (set(gaps) | set(by_id)) for row in proposals):
        raise ValueError("Future capability proposal has an invalid status or link")
    evidence_keys = sorted(evidence)
    model = {"schemaVersion": 1, "knowledgeVersion": versions["knowledgeVersion"], "runtimeRevision": revision,
             "runtimeTree": source.git("rev-parse", revision + "^{tree}").decode().strip(),
             "reviewRevision": baseline, "authorityRevision": authority,
             "inputsSha256": knowledge_fingerprint(), "records": results, "recipes": recipes, "relations": relations,
             "claims": claims, "proposals": proposals, "gaps": sorted(gaps.values(), key=lambda row: row["id"]),
             "evidence": [evidence[key] for key in evidence_keys]}
    return model | {"payloadSha256": extract.digest(source.encode(model))}


def load():
    model = read(INDEX)
    checksum = model["payloadSha256"]
    if checksum != extract.digest(source.encode({key: value for key, value in model.items() if key != "payloadSha256"})):
        raise ValueError("Capability index checksum differs")
    version = next(row for row in read(VERSIONS)["versions"] if row["id"] == "current")
    if (model["runtimeRevision"] != version["revision"] or model["runtimeTree"] != version["tree"]
            or model["inputsSha256"] != knowledge_fingerprint()):
        raise ValueError("Capability index is stale; run the documented refresh")
    return model


def source_link(witness):
    return (f"[{witness['path']}:{witness['span'][0]}]"
            f"(https://github.com/thanks-cohn/Click2Cloud/blob/{witness['revision']}/{witness['path']}#L{witness['span'][0]})")


def views(model):
    human = ["# Script_belongs_here", "", f"Runtime `{model['runtimeRevision']}` · knowledge `{model['knowledgeVersion']}`",
             "", "Find safe entry points and evidence for a source question. Runner authorization comes from the active work order.", "",
             "[Current Version](CURRENT-VERSION.md) links current evidence and research continuation.", "",
             "| Capability | Domain | Access | Status | Exact entry |",
             "| --- | --- | --- | --- | --- |"]
    routes = ["# Reviewed research routes", "", "Each row describes a conditional observation or source decision.", ""]
    for row in model["records"]:
        human.append(f"| `{row['id']}` | {row['domain']} | {row['access']} | {row['status']} | {source_link(row['entry'])} |")
        routes.extend([f"## {row['id']}", "", row["purpose"], "", row["scenario"], "", 
                       "| Condition | Effect | Signal | Source |", "| --- | --- | --- | --- |"])
        for stage in row["stages"]:
            routes.append(f"| {stage['guard']} | {stage['effect']} | {stage['code'] or '—'} | {source_link(stage['source'])} |")
        if row["stages"]:
            # A decision diagram shows alternatives. Ordering is preserved in the decision table.
            routes.extend(["", "```mermaid", "flowchart LR", '    entry["Conditional route"]'])
            for index, stage in enumerate(row["stages"], 1):
                guard = stage["guard"].replace('"', "'")
                effect = stage["effect"].replace('"', "'")
                routes.extend([f'    entry --> g{index}["{guard}"]', f'    g{index} --> e{index}["{effect}"]'])
            routes.append("```")
        else:
            routes.append("| — | No reviewed route stages | — | — |")
        routes.extend(["", f"Continuation `{row['gap']}`", ""])
    human.extend(["", "## Recipes", ""])
    for recipe in model["recipes"]:
        human.extend([f"### {recipe['question']}", "", f"`{recipe['id']}` · {recipe['status']}", "",
                      recipe["composition"], "", " → ".join(f"`{stage}`" for stage in recipe["stages"]), ""])
    human.extend(["## Future entry points", ""])
    for proposal in model["proposals"]:
        human.extend([f"### {proposal['priority']}. {proposal['id']}", "", proposal["benefit"],
                      proposal["evidence"], proposal["constraint"], ""])
    human.extend(["## Query catalog", "", "```sh",
                  "python3 -B laboratory/agent-native/query.py campaign2 capabilities state:menuManifestState.undo",
                  "python3 -B laboratory/agent-native/query.py campaign2 capabilities --domain cloudflare",
                  "python3 -B laboratory/agent-native/query.py campaign2 recipes recipe:native-receipt",
                  "python3 -B laboratory/agent-native/query.py campaign2 decisions cap:manifest-undo",
                  "python3 -B laboratory/agent-native/query.py campaign2 errors NO_PENDING_SETUP",
                  "python3 -B laboratory/agent-native/query.py campaign2 instrument screenshot",
                  "python3 -B laboratory/agent-native/query.py campaign2 gaps --domain current",
                  "```", "", "[Generated routes](campaign2/ROUTES.md)", ""])
    return "\n".join(human).encode(), "\n".join(routes).encode()
