"""Graft-4 profile of query.py. Uses the existing source extractor and topology traversal."""

from collections import Counter
import gzip
from hashlib import sha256
from functools import lru_cache
import io
import json
from pathlib import Path, PurePosixPath
import re
import subprocess

import current_reference as reference
import source_index as source
import topology

ROOT, HERE = source.ROOT, source.HERE
VERSIONS = HERE / "version-catalog.json"
VERSION_DATA = json.loads(VERSIONS.read_text(encoding="utf-8"))
VERSION_BY_ID = {row["id"]: row for row in VERSION_DATA["versions"]}
PIN = VERSION_BY_ID["current"]["revision"]
CANDIDATE = PIN
CAMPAIGN_I = VERSION_BY_ID["campaign-i"]["revision"]
CAMPAIGN_I2 = VERSION_BY_ID["campaign-i2"]["revision"]
CAMPAIGN_II = VERSION_BY_ID.get("campaign-ii", VERSION_BY_ID["current"])["revision"]
CAMPAIGN_III = VERSION_BY_ID.get("campaign-iii", VERSION_BY_ID["current"])["revision"]
CAMPAIGN_IV = VERSION_BY_ID.get("campaign-iv", VERSION_BY_ID["current"])["revision"]
CAMPAIGN_V = VERSION_BY_ID.get("campaign-v", VERSION_BY_ID["current"])["revision"]
CAMPAIGN_VI = VERSION_BY_ID.get("campaign-vi", VERSION_BY_ID["current"])["revision"]
CAMPAIGN_VII = VERSION_BY_ID.get("campaign-vii", VERSION_BY_ID["current"])["revision"]
I2_STORE = HERE / VERSION_BY_ID["campaign-i2"]["store"]
HISTORICAL_SOURCE = VERSION_BY_ID["graft-4-handoff"]["revision"]
KNOWLEDGE_VERSION = VERSION_DATA["knowledgeVersion"]
GENERATOR_VERSION = 2
STORE = HERE / VERSION_BY_ID["current"]["store"]
INDEX = STORE / "source-index.json.gz"
MEMBERS = STORE / "package-members.sha256"
IX_REFERENCE = HERE / "RECONSTRUCTION-REFERENCE.md"
X_REFERENCE = HERE / "campaign10/catalog.json"
XI_REFERENCE = HERE / "campaign11/catalog.json"
XII_REFERENCE = HERE / "campaign12/README.md"
XII1_QUALIFICATION = HERE / "evidence/campaign-xii-1/qualification.json"
if XII1_QUALIFICATION.is_file():
    CATALOG = XII1_QUALIFICATION.with_name("documentation.json.gz")
elif XII_REFERENCE.is_file():
    CATALOG = HERE / "evidence/campaign-xii/documentation.json.gz"
elif XI_REFERENCE.is_file():
    CATALOG = HERE / "evidence/campaign-xi/documentation.json.gz"
elif X_REFERENCE.is_file():
    CATALOG = HERE / "evidence/campaign-x/documentation.json.gz"
else:
    CATALOG = (HERE / "evidence/campaign-ix" if IX_REFERENCE.is_file() else STORE) / "documentation.json.gz"
CHANGES = HERE / "change-families.json"
COMPARISONS = STORE / "comparisons.json"
REVIEW = HERE / "documentation-review.json"
ISSUES = ROOT / "bugs-and-issues"
REGISTRY = ISSUES / "registry.json"
SCHEMA = ISSUES / "schema.json"
EVIDENCE = ISSUES / "evidence/manifest.json"
SOURCE_SCOPE = (*source.PROTECTED, "right2cloud-module/tests", "docs/api")
DOC_SUFFIXES = {".md", ".rst", ".adoc", ".txt", ".log", ".json", ".yaml", ".yml", ".csv", ".tsv", ".jsonl", ".ndjson",
                ".sha256", ".gz", ".zip", ".tar", ".patch", ".pdf", ".docx", ".pptx", ".xlsx", ".html", ".toml", ".ts"}
CURRENT_PATHS = (
    "README.md", "AGENTS.md", "laboratory/agent-native/README.md", "laboratory/agent-native/REFERENCE.md",
    "laboratory/agent-native/GRAFT-4.md", "docs/engineering/graft-4-investigation.md",
    "docs/engineering/graft-4-repair-requests.md", "bugs-and-issues/README.md", "bugs-and-issues/schema.json",
    "bugs-and-issues/registry.json", "bugs-and-issues/evidence/manifest.json",
    "11.2026/workings/right-click-workings.json", "docs/evidence/reliability-ratchet/system-map.json",
    "laboratory/BASE_V4_REFERENCE.md", "laboratory/CODEX_GRAFT_4_CAMPAIGN_I2.md",
    "laboratory/agent-native/CAMPAIGN-I2.md", "laboratory/agent-native/version-catalog.json",
    "laboratory/agent-native/change-families.json", "docs/engineering/graft-4-campaign-i2.md",
    "docs/engineering/base-v4-divergence.md", "docs/engineering/graft-4-next-machinery-request.md",
    "docs/api/API-COMMAND-REFERENCE.md", "laboratory/agent-native/CAMPAIGN-II.md",
    "laboratory/CODEX_1_0_15_KNOWLEDGE_EXTRACTION.md", "codex/postponed/README.md",
    "laboratory/agent-native/CAMPAIGN-III.md", "laboratory/CODEX_CAMPAIGN_III_RESEARCH_FLYWHEEL.md",
    "laboratory/CODEX_STANDING_BASE_V4_DELTA.md",
    "codex/postponed/CAMPAIGN_I2_MACHINERY_ORIGINAL.md",
    "laboratory/agent-native/CAMPAIGN-IV.md", "laboratory/CODEX_CAMPAIGN_IV_KNOWLEDGE_PRODUCTION.md",
    "laboratory/agent-native/CURRENT-VERSION.md", "laboratory/agent-native/current-version.json",
    "laboratory/agent-native/CAMPAIGN-VI.md", "laboratory/agent-native/Script_belongs_here.md",
    "laboratory/agent-native/CAMPAIGN-VII.md", "laboratory/CODEX_CAMPAIGN_VII_SYSTEM_UNDERSTANDING.md",
    "laboratory/agent-native/CAMPAIGN-VIII.md", "laboratory/CODEX_CAMPAIGN_VIII_VERSIONED_LOGIC_EXTRACTION.md",
    "laboratory/agent-native/campaign8/screenshot-manifest.schema.json",
    "laboratory/agent-native/campaign8/menu-manifest.schema.json",
    "laboratory/agent-native/campaign8/logic.jsonl",
    "laboratory/agent-native/continuation.json",
    "laboratory/agent-native/current-version.schema.json",
    "laboratory/CODEX_CAMPAIGN_VI_COMPOUNDING_TRANSPARENCY.md",
    "laboratory/agent-native/CAMPAIGN-V.md", "laboratory/CODEX_CAMPAIGN_V_SEMANTIC_RESEARCH.md",
    "self-sustaining-and-understanding-aspect/README.md",
)
if IX_REFERENCE.is_file():
    CURRENT_PATHS += ("RELEASE-REGISTER.md",
                      "laboratory/CODEX_CAMPAIGN_IX_GOLDEN_REFERENCE_EXTRACTION.md",
                      "laboratory/agent-native/RECONSTRUCTION-REFERENCE.md",
                      "laboratory/agent-native/campaign9/ASSESSMENT.md",
                      "laboratory/agent-native/campaign9/contracts.jsonl",
                      "laboratory/agent-native/campaign9/scope.tsv",
                      "laboratory/agent-native/campaign9/fields.tsv",
                      "laboratory/agent-native/campaign9/vectors.json")
if X_REFERENCE.is_file():
    CURRENT_PATHS += ("redown-mini/README.md",
                      "laboratory/CODEX_CAMPAIGN_X_REDOWN_MINI.md",
                      "laboratory/agent-native/campaign10/README.md",
                      "laboratory/agent-native/campaign10/catalog.json",
                      "laboratory/agent-native/campaign10/CONTRACT.md",
                      "laboratory/agent-native/campaign10/MECHANISMS.md",
                      "laboratory/agent-native/campaign10/GOOGLE-PUBLICATION.md",
                      "laboratory/agent-native/campaign10/google-vectors.json",
                      "laboratory/agent-native/campaign10/scope.tsv",
                      "laboratory/agent-native/campaign10/vectors.json")
if XI_REFERENCE.is_file():
    CURRENT_PATHS += ("laboratory/CODEX_CAMPAIGN_XI_MINI_MANIFEST_API.md",
                      "laboratory/agent-native/campaign11/README.md",
                      "laboratory/agent-native/rcbs/README.md",
                      "laboratory/agent-native/rcbs/v0.1/import-manifest.json",
                      "laboratory/agent-native/rcbs/v0.1/rule-review.jsonl",
                      "laboratory/agent-native/rcbs/v0.1/priority-collisions.jsonl",
                      "laboratory/agent-native/rcbs/v0.1/coverage-gaps.jsonl",
                      "laboratory/agent-native/campaign11/catalog.json",
                      "laboratory/agent-native/campaign11/INSTRUMENTS.md",
                      "laboratory/agent-native/campaign11/PILOT.md",
                      "laboratory/agent-native/campaign11/rules.jsonl",
                      "laboratory/agent-native/campaign11/venture.tsv",
                      "laboratory/agent-native/campaign11/v1-semantics.tsv",
                      "laboratory/agent-native/campaign11/v2-semantics.tsv")
if XII1_QUALIFICATION.is_file():
    CURRENT_PATHS += ("laboratory/CODEX_CAMPAIGN_XII_1_STANDALONE_POLISH.md",
                      "laboratory/agent-native/campaign12/README.md",
                      "laboratory/agent-native/campaign12/PILOT.md",
                      "laboratory/agent-native/campaign12/PUBLIC-REVIEW.md",
                      "laboratory/agent-native/campaign12/rules.jsonl",
                      "laboratory/agent-native/campaign12/abilities.tsv")
APPLICABILITY = {"CURRENT", "HISTORICAL_VALID", "SUPERSEDED", "OBSOLETE/NOT_APPLICABLE", "DRAFT/PROPOSAL", "UNKNOWN/UNREVIEWED"}
ACCURACY = {"VERIFIED", "PARTIAL", "UNVERIFIED", "FAULTY/CONTRADICTED", "STALE", "MIXED"}
AUTHORITY = {"active owner rule/work order", "current reference", "historical instruction", "evidence", "proposal", "unresolved"}
STATUSES = {
    "reported", "investigating", "reproduced", "confirmed", "blocked", "fix-proposed", "fix-present-unqualified",
    "verified-fixed", "not-reproduced", "obsolete/not-applicable", "duplicate", "deferred",
}
TYPES = {"defect", "suspected defect", "risk", "requirement", "debt", "test/fixture failure", "documentation inconsistency", "evidence gap"}
TIERS = {"reported", "source", "controlled", "emulator", "installed fixture", "owner hardware", "live-provider", "unknown"}


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def sha(path):
    return sha256(path.read_bytes()).hexdigest()


def rel(path):
    return path.relative_to(ROOT).as_posix()


def git_link(path, revision=PIN):
    return f"https://github.com/thanks-cohn/Click2Cloud/blob/{revision}/{path}"


def member_inputs(manifest=None):
    manifest = manifest or MEMBERS
    rows = [line.split("  ", 1) for line in manifest.read_text(encoding="utf-8").splitlines()]
    result = {path: digest for digest, path in rows}
    if len(result) != len(rows) or not all(re.fullmatch(r"[0-9a-f]{64}", value) for value in result.values()):
        raise ValueError("Invalid package member manifest")
    return result


def fingerprint(paths):
    digest = sha256()
    for path in sorted(paths):
        digest.update(source.encode([rel(path), sha(path)]))
    return digest.hexdigest()


def source_model():
    model = source.index_model(ROOT, PIN, member_inputs())
    model["packageHashListSha256"] = sha(MEMBERS)
    return model


def stale(model, root=ROOT):
    if (model.get("schemaVersion"), model.get("runtimeRevision"), model.get("copiedRoots")) != (1, PIN, list(source.COPIED)):
        raise ValueError("Source index schema, runtime or copied roots differ")
    if model.get("extractorSha256") != source.fingerprint() or model.get("packageHashListSha256") != sha(MEMBERS):
        raise ValueError("Source extractor or package manifest changed. Rebuild the profile.")
    changed = source.changed_paths(root, PIN, SOURCE_SCOPE)
    if changed:
        raise ValueError("Protected paths differ from pinned runtime: " + ", ".join(changed))


def check_model(model):
    stale(model)
    files = model["files"]
    paths = {row[0] for row in files}
    tracked = {path: [mode, kind, blob] for path, _, mode, kind, blob, _ in files if blob}
    if len(paths) != len(files) or tracked != source.tree(ROOT, PIN):
        raise ValueError("Source entries do not match pinned Git tree")
    if {row[0]: row[-1] for row in files if row[-1]} != member_inputs():
        raise ValueError("Source package members differ from the build manifest")
    expected_parsers = {row[0] for row in files if row[1] == "shipping-code"}
    if set(model["parserInputs"]) != expected_parsers or set(model["parseErrors"]) - expected_parsers:
        raise ValueError("Parser scope differs from first-party JavaScript census")
    definitions = Counter(row[2] for row in model["facts"] if row[1] == "api-definition")
    registry = Counter(row["name"] for row in model["apiRegistry"])
    if definitions != registry or any(count != 1 for count in registry.values()):
        raise ValueError("Independent API facts differ from build registry")
    seen = set()
    for key, kind, _, file, span, _, resolution, targets, _ in model["facts"]:
        if (key in seen or not 0 <= file < len(files) or len(span) != 4 or min(span) < 1 or span[:2] > span[2:]
                or resolution not in {"definite", "possible", "unresolved", "embedded"}
                or (resolution == "unresolved" and targets)
                or (resolution == "definite" and kind in source.RELATIONS and not targets)
                or any(":" not in target and target not in paths for target in targets)):
            raise ValueError("Invalid source fact: " + key)
        seen.add(key)


def doc_candidate(path):
    suffix = PurePosixPath(path).suffix.lower()
    return (suffix in DOC_SUFFIXES or PurePosixPath(path).name in {"LICENSE", "README", "NOTICE"}
            or "/evidence/" in path or path.startswith("docs/evidence/"))


def doc_type(path):
    suffix = PurePosixPath(path).suffix.lower()
    if "/evidence/" in path or path.startswith("docs/evidence/"):
        return "retained evidence"
    if PurePosixPath(path).name.startswith(("CODEX_", "codex-request", "NEXT_")):
        return "work order"
    if path.startswith(("bugs/", "Issues_and_Bugs/")):
        return "issue source"
    if suffix in {".ts", ".json", ".yaml", ".yml", ".toml", ".tsv", ".csv"}:
        return "structured reference or configuration"
    return "document or retained artifact"


def catalog_rows(model):
    review = read(REVIEW)
    overrides = review["documents"]
    originals = source.tree(ROOT, HISTORICAL_SOURCE)
    pinned = {row[0]: row[4] for row in model["files"] if row[4] and doc_candidate(row[0])
              and not row[0].startswith(("laboratory/agent-native/evidence/campaign-ii/",
                                         "laboratory/agent-native/evidence/campaign-iii/",
                                         "laboratory/agent-native/evidence/campaign-iv/",
                                         "laboratory/agent-native/evidence/campaign-v/",
                                         "laboratory/agent-native/evidence/campaign-vi/",
                                         "laboratory/agent-native/evidence/campaign-vii/",
                                         "laboratory/agent-native/Script_belongs_here",
                                         "laboratory/agent-native/campaign2/"))}
    if any(path not in pinned and path not in CURRENT_PATHS for path in overrides):
        raise ValueError("Documentation review refers to a missing path")
    pinned.update({path: originals[path][2] for path in pinned.keys() & originals.keys()})
    retained = {row["path"]: row.get("revision") for row in read(EVIDENCE)["records"] if row.get("path")}
    for visual_manifest in ("visual.json", "explorer-visual.json"):
        for batch in read(I2_STORE / visual_manifest)["profiles"]:
            for shot in batch["captures"]:
                retained[shot["path"]] = batch["revision"]
    text_paths = {path: blob for path, blob in pinned.items()
                  if PurePosixPath(path).suffix.lower() == ".md"}
    markdown = source.blobs(ROOT, text_paths.values())
    for path in sorted(pinned.keys() | set(CURRENT_PATHS) | retained.keys()):
        blob = pinned.get(path)
        kind = doc_type(path)
        original = markdown.get(blob, b"").decode("utf-8", errors="replace")
        heading = re.search(r"^#{1,3}\s+(.+)$", original, re.M)
        title = heading[1].strip() if heading else PurePosixPath(path).name
        date = re.search(r"20\d{2}-\d{2}-\d{2}", title + " " + PurePosixPath(path).name)
        defaults = {
            "id": "DOC-" + sha256(path.encode()).hexdigest()[:16], "path": path, "title": title, "type": kind,
            "originalBlob": blob, "originalRevision": (HISTORICAL_SOURCE if path in originals else PIN) if blob else None,
            "dateLabel": date[0] if date else "UNKNOWN", "originalVersion": "UNKNOWN",
            "originalAuthority": "UNKNOWN", "applicability": "UNKNOWN/UNREVIEWED", "accuracy": "UNVERIFIED",
            "authority": {"retained evidence": "evidence", "work order": "historical instruction",
                          "issue source": "evidence"}.get(kind, "unresolved"), "sourceApplicability": retained.get(path) or "UNKNOWN",
            "reviewDepth": "inventory only",
            "reason": ("Recorded artifact provenance; no claim review assigned." if path in retained
                       else "Cataloged by path or format; claims require source review."),
            "successor": None, "aliases": [], "errata": [],
        }
        row = defaults | overrides.get(path, {})
        if path in CURRENT_PATHS:
            row["knowledgeSha256"] = sha(ROOT / path)
            if not blob and path.endswith(".md"):
                heading = re.search(r"^#{1,3}\s+(.+)$", (ROOT / path).read_text(encoding="utf-8"), re.M)
                if heading:
                    row["title"] = heading[1].strip()
        yield row


def catalog(model):
    rows = list(catalog_rows(model))
    if (len({row["id"] for row in rows}) != len(rows)
            or any(row["applicability"] not in APPLICABILITY or row["accuracy"] not in ACCURACY
                   or row["authority"] not in AUTHORITY for row in rows)):
        raise ValueError("Invalid catalog classification or duplicate ID")
    aliases = [alias for row in rows for alias in row["aliases"]]
    paths = {row["path"] for row in rows}
    if len(aliases) != len(set(aliases)) or set(aliases) & (paths | {row["id"] for row in rows}):
        raise ValueError("Duplicate or shadowing documentation alias")
    current_pins = {PIN}
    if XI_REFERENCE.is_file():
        current_pins.add(source.identity(ROOT, read(XI_REFERENCE)["candidateSource"]))
    for row in rows:
        if ((row["successor"] and row["successor"] not in paths)
                or any(not (ROOT / erratum["evidencePath"]).is_file() for erratum in row["errata"])
                or (row["applicability"] == "CURRENT" and row["sourceApplicability"] not in current_pins)):
            raise ValueError("Catalog link or applicability is invalid: " + row["path"])
    return {"schemaVersion": 1, "runtimeRevision": PIN, "knowledgeVersion": KNOWLEDGE_VERSION, "documents": rows}


def load_evidence():
    data = read(EVIDENCE)
    if data["schemaVersion"] != 1 or data["runtimeRevision"] != PIN:
        raise ValueError("Evidence manifest schema or applicability differs")
    rows = {}
    for row in data["records"]:
        key = row["id"]
        if key in rows or row["tier"] not in TIERS:
            raise ValueError("Duplicate or invalid evidence ID: " + key)
        if row.get("path"):
            path = PurePosixPath(row["path"])
            if path.is_absolute() or ".." in path.parts or sha(ROOT / path) != row["sha256"]:
                raise ValueError("Evidence file changed: " + key)
            if path.name in {"visual.json", "explorer-visual.json"}:
                for batch in read(ROOT / path)["profiles"]:
                    for shot in batch["captures"]:
                        member = PurePosixPath(shot["path"])
                        if (member.is_absolute() or ".." in member.parts or
                                sha(ROOT / member) != shot["sha256"]):
                            raise ValueError("Visual evidence member changed: " + str(member))
        elif not row.get("url", "").startswith("https://github.com/thanks-cohn/Click2Cloud/"):
            raise ValueError("Evidence record has no retained file or repository URL: " + key)
        if row.get("revision") not in {None, "UNKNOWN"} and source.identity(ROOT, row["revision"]) != row["revision"]:
            raise ValueError("Evidence revision does not resolve exactly: " + key)
        rows[key] = row
    return rows


@lru_cache(maxsize=128)
def pinned_lines(blob):
    return source.git("cat-file", "blob", blob).decode("utf-8").splitlines()


def check_source(locator, files):
    path = locator["path"]
    entry = files.get(path)
    revision = locator["revision"]
    if revision == PIN:
        blob = entry[4] if entry else None
    elif revision in {HISTORICAL_SOURCE, CAMPAIGN_I, CAMPAIGN_I2, CAMPAIGN_II, CAMPAIGN_III, CAMPAIGN_IV, CAMPAIGN_V, CAMPAIGN_VI, CAMPAIGN_VII}:
        blob = source.git("rev-parse", "--verify", revision + ":" + path).decode().strip()
    else:
        blob = None
    if not blob or locator["blob"] != blob:
        raise ValueError("Stale or missing source locator: " + path)
    line, start, end_line, end = locator["span"]
    lines = pinned_lines(blob)
    if (line != end_line or not 1 <= line <= len(lines) or not 1 <= start < end
            or lines[line - 1][start - 1:end - 1] != locator["symbol"]):
        raise ValueError("Source witness does not match pinned blob: " + path)



def load_issues(model, evidence, access):
    schema, registry = read(SCHEMA), read(REGISTRY)
    if schema["x-schemaVersion"] != 1 or registry["schemaVersion"] != 1 or registry["runtimeRevision"] != PIN:
        raise ValueError("Issue schema or applicability differs")
    item_schema = schema["properties"]["records"]["items"]
    required = set(item_schema["required"])
    properties = item_schema["properties"]
    records = registry["records"]
    by_id = {row["id"]: row for row in records}
    if len(by_id) != len(records):
        raise ValueError("Duplicate issue ID")
    aliases = set(by_id)
    files = {row[0]: row for row in model["files"]}
    operations = set(reference.known_operations(model, access))
    requirements = {row["id"] for row in access["requirements"]}
    for row in records:
        issue = row["id"]
        if required - row.keys() or set(row) - properties.keys() or not re.fullmatch(r"C2C-[A-Z0-9-]+", issue) or row["schemaVersion"] != 1:
            raise ValueError("Malformed issue record: " + issue)
        for key, field in properties.items():
            if key not in row:
                continue
            value, expected_type = row[key], field.get("type")
            if ((expected_type == "string" and not isinstance(value, str))
                    or (expected_type == ["string", "null"] and value is not None and not isinstance(value, str))
                    or (expected_type == "object" and not isinstance(value, dict))
                    or (expected_type == "array" and not isinstance(value, list))):
                raise ValueError("Malformed issue field: " + issue + " " + key)
            if expected_type == "array" and field.get("items", {}).get("type") == "string":
                if any(not isinstance(item, str) or not item for item in value) or len(set(value)) != len(value):
                    raise ValueError("Malformed issue list: " + issue + " " + key)
        if (row["status"] not in STATUSES or row["type"] not in TYPES or row["tier"] not in TIERS
                or row["lastReviewedRevision"] not in {PIN, HISTORICAL_SOURCE, CAMPAIGN_I, CAMPAIGN_I2, CAMPAIGN_II, CAMPAIGN_III, CAMPAIGN_IV, CAMPAIGN_V, CAMPAIGN_VI, CAMPAIGN_VII} or row["applicability"] not in {PIN, CAMPAIGN_I2, CAMPAIGN_II, CAMPAIGN_III, CAMPAIGN_IV, CAMPAIGN_V, CAMPAIGN_VI, CAMPAIGN_VII, "UNKNOWN", "HISTORICAL"}
                or row["confidence"] not in {"low", "medium", "high", "unknown"}
                or any(type(row[key]) is not int or not 1 <= row[key] <= 10 for key in ("impact", "severity", "priority"))):
            raise ValueError("Invalid issue metadata: " + issue)
        if (len(set(row["aliases"])) != len(row["aliases"]) or aliases.intersection(row["aliases"])
                or set(row["related"]) - by_id.keys() or set(row["evidence"]) - evidence.keys()
                or set(row["operations"]) - operations or set(row["requirements"]) - requirements):
            raise ValueError("Duplicate alias or dangling issue link: " + issue)
        if any(not (ROOT / path).is_file() for path in row["tests"]):
            raise ValueError("Missing issue test: " + issue)
        if row["applicability"] == PIN and (not row["evidence"] or not row["owners"]):
            raise ValueError("Current issue needs a source locator and evidence: " + issue)
        if row["status"] == "verified-fixed":
            fixed = row["versions"]["fixed"]
            if fixed == "UNKNOWN" or row["versions"]["verified"] == "UNKNOWN" or not any(
                evidence[key].get("qualifiedFix") == issue and evidence[key].get("revision") == fixed
                and evidence[key].get("artifactSha256") and evidence[key].get("environment") for key in row["evidence"]
            ):
                raise ValueError("Unqualified verified-fixed claim: " + issue)
        elif row["versions"]["verified"] != "UNKNOWN":
            raise ValueError("Verification version conflicts with lifecycle: " + issue)
        if row["status"] == "duplicate" and not row.get("successor"):
            raise ValueError("Duplicate must name its canonical issue: " + issue)
        seen_versions = set()
        for version in row.get("applicableVersions", []):
            revision = version["revision"]
            if (set(version) != {"revision", "status", "detail"} or version["status"] not in STATUSES or
                    not isinstance(version["detail"], str) or not version["detail"] or
                    revision in seen_versions or source.identity(ROOT, revision) != revision or
                    (revision == PIN and version["status"] != row["status"])):
                raise ValueError("Invalid per-version issue status: " + issue)
            seen_versions.add(revision)
        for transition in row["history"]:
            if transition["status"] not in STATUSES:
                raise ValueError("Invalid historical status: " + issue)
        if not row["history"] or row["history"][-1]["status"] != row["status"]:
            raise ValueError("Issue status and last transition differ: " + issue)
        for locator in row["owners"]:
            check_source(locator, files)
        target, visited = row.get("successor"), {issue}
        while target:
            if target in visited or target not in by_id:
                raise ValueError("Cyclic or dangling issue successor: " + issue)
            visited.add(target)
            target = by_id[target].get("successor")
        aliases.update(row["aliases"])
    return records


def locate(blob, line, literal):
    lines = pinned_lines(blob)
    if 1 <= line <= len(lines) and literal in lines[line - 1]:
        return line
    matches = [number for number, text in enumerate(lines, 1) if literal in text]
    return matches[0] if len(matches) == 1 else None


def profiles(model):
    revision = model["runtimeRevision"]
    raw = read(HERE / "access-map.json")
    historical = raw["graft3"]
    profile = raw["graft4"]
    if profile["runtimeRevision"] != HISTORICAL_SOURCE:
        raise ValueError("Graft-4 access map uses another runtime")
    paths = {row[0]: row for row in model["files"]}
    excluded = []
    entries = []
    custom = {row["id"]: row for row in profile["entries"]}
    for old in historical["entries"]:
        if old["id"] in custom:
            continue
        anchors = []
        for entry in [old["owner"], *old.get("relatedOwners", [])]:
            path, literal = entry["path"], entry["symbol"]
            line = locate(paths[path][4], entry.get("line", 0), literal) if path in paths else None
            if line:
                anchors.append(entry | {"line": line, "blob": paths[path][4], "revision": revision})
        if not anchors or anchors[0]["path"] != old["owner"]["path"] or anchors[0]["symbol"] != old["owner"]["symbol"]:
            excluded.append(old["id"])
            continue
        entries.append(old | {
            "owner": anchors[0], "relatedOwners": anchors[1:], "requirements": [],
            "revisionApplicability": "source locators rechecked; operation prose and recipes are inherited leads",
            "historicalRevision": source.PIN, "evidenceClass": "source-locator",
            "evidenceStatus": "No fresh profile-specific proof attributed to this operation",
            "fixtures": [fixture | {"applicability": "inherited recipe, result not carried forward"}
                         for fixture in old.get("fixtures", [])],
        })
    api = {row["name"] for row in model["apiRegistry"]}
    features = set(reference.feature_profile())
    for row in custom.values():
        owner = row["owner"]
        line = locate(paths[owner["path"]][4], 0, owner["symbol"])
        if not line or set(row["features"]) - features or set(row["methods"]) - api:
            raise ValueError("New operation has a dangling owner, feature or API: " + row["id"])
        entries.append(row | {"owner": owner | {"line": line, "blob": paths[owner["path"]][4], "revision": revision},
                              "evidenceRevision": HISTORICAL_SOURCE})
    ids = {row["id"] for row in entries}
    operations = ids | api
    requirements = {row["id"] for row in profile["requirements"]}
    if len(ids) != len(entries) or len(requirements) != len(profile["requirements"]):
        raise ValueError("Duplicate operation or requirement")
    for row in entries:
        if (set(row.get("methods", [])) - api or set(row.get("requirements", [])) - requirements
                or any(not (ROOT / fixture["path"]).is_file() for fixture in row.get("fixtures", []))):
            raise ValueError("Operation has dangling methods, requirements or fixtures: " + row["id"])
    for row in profile["requirements"]:
        if (set(row["operations"]) - operations or not (ROOT / row["authority"]).is_file()
                or any(not (ROOT / path).is_file() for path in row["tests"])):
            raise ValueError("Requirement has dangling operation, decision or test: " + row["id"])
    aliases = {alias: selected for alias, candidates in historical["aliases"].items()
               if (selected := [target for target in candidates if target in operations | features])}
    return profile | {"runtimeRevision": revision, "evidenceRevision": HISTORICAL_SOURCE, "entries": sorted(entries, key=lambda row: row["id"]), "aliases": aliases, "excluded": sorted(excluded)}


def reviewed_topology(model, access):
    data = read(topology.DATA)
    files = {row[0]: row[4] for row in model["files"] if row[4]}
    revision = model["runtimeRevision"]
    output, omitted = [], []
    current = data["graft4"]
    if current["runtimeRevision"] != HISTORICAL_SOURCE:
        raise ValueError("Curated Graft-4 relationships use another runtime")
    additions = data["campaign-i2"]
    if additions["runtimeRevision"] != CAMPAIGN_I2:
        raise ValueError("Campaign I.2 relationship pin differs")
    required = current["edges"] + (additions["edges"] if revision in {PIN, CAMPAIGN_I2} else [])
    for edge in data["graft3"]["edges"] + required:
        witnesses = []
        for path, number, literal in edge["witnesses"]:
            new_line = locate(files[path], number, literal) if path in files else None
            if new_line is None:
                break
            witnesses.append([path, new_line, literal])
        if witnesses and len(witnesses) == len(edge["witnesses"]):
            if edge["resolution"] not in {"definite", "possible", "unresolved"}:
                raise ValueError("Invalid relation resolution: " + str(topology.edge_key(edge)))
            output.append(edge | {"witnesses": witnesses})
        elif edge in required:
            raise ValueError("Current relationship witness missing: " + str(topology.edge_key(edge)))
        else:
            omitted.append(topology.edge_key(edge))
    keys = [topology.edge_key(row) for row in output]
    if len(set(keys)) != len(keys):
        raise ValueError("Duplicate curated relationship")
    return {"runtimeRevision": revision, "edges": output, "unresolvedInheritedRelationships": omitted}


def extra_edges(model, records, access, documents, changes=()):
    def edge(actor, kind, endpoint, record):
        return {"actor": actor, "kind": kind, "object": endpoint, "resolution": "definite",
                "evidenceClass": "knowledge-metadata", "record": record}

    for item in changes:
        change = "change:" + item["id"]
        for owner in item["owners"]:
            yield edge(change, "touches", owner["path"], item["id"]) | {"sourceLocator": owner}
        for issue_id in item["issues"]:
            yield edge(change, "concerns", "issue:" + issue_id, item["id"])
        for evidence_id in item["evidence"]:
            yield edge(change, "cites", "evidence:" + evidence_id, item["id"])
    for item in records:
        issue = "issue:" + item["id"]
        for key, kind, target in (("related", "relates-to", "issue:"), ("requirements", "concerns", "requirement:"),
                                  ("operations", "affects", "operation:"), ("evidence", "cites", "evidence:"),
                                  ("tests", "has-test-anchor", "")):
            for value in item[key]:
                yield edge(issue, kind, target + value, item["id"])
        for owner in item["owners"]:
            yield edge(issue, "has-source-owner", owner["path"], item["id"]) | {"sourceLocator": owner}
    for item in access["requirements"]:
        req = "requirement:" + item["id"]
        for operation in item["operations"]:
            yield edge(req, "governs", "operation:" + operation, item["id"])
        for test in item["tests"]:
            yield edge(req, "has-test-anchor", test, item["id"])
        yield edge(req, "derived-from", item["authority"], item["id"])
    for item in access["entries"]:
        operation = "operation:" + item["id"]
        yield edge(operation, "has-source-owner", item["owner"]["path"], item["id"]) | {"sourceLocator": item["owner"]}
        for method in item["methods"]:
            yield edge(operation, "has-api-route", "api:" + method, item["id"])
        for fixture in item.get("fixtures", []):
            yield edge(operation, "has-fixture", fixture["path"], item["id"])
    for row in model["facts"]:
        if row[1] == "api-definition":
            witness = source.fact(model, row)
            yield edge("api:" + row[2], "defined-in", witness["source"]["path"], row[0]) | {"sourceLocator": witness["source"]}
    by_path = {row["path"]: row["id"] for row in documents}
    for item in documents:
        if item["successor"]:
            yield edge("document:" + item["id"], "superseded-by", "document:" + by_path[item["successor"]], item["id"])


def generated_views(records, docs, changes):
    risk = sorted(records, key=lambda row: (-row["impact"], -row["priority"], row["id"]))
    titles = [
        ("OPEN", "Open and under review", lambda row: row["status"] not in {"verified-fixed", "obsolete/not-applicable", "duplicate"}),
        ("RELEASE-BLOCKERS", "Release blockers and critical machinery", lambda row: row["impact"] >= 9 and row["applicability"] == PIN),
        ("RISK", "Machinery impact", lambda row: True),
        ("HISTORICAL", "Historical, resolved and duplicate reports", lambda row: row["applicability"] != PIN or row["status"] in {"verified-fixed", "duplicate"}),
        ("UNVERIFIED", "Unverified, blocked and pending", lambda row: row["status"] in {"reported", "investigating", "blocked", "fix-present-unqualified", "deferred"}),
        ("OWNER", "Pending owner decisions", lambda row: bool(row["nextOwnerAction"]) and row["applicability"] == PIN),
    ]
    def row_link(row):
        title = row["title"].replace("|", "\\|").replace("\n", " ")
        return f'| [{row["id"]}](../registry.json) | {row["impact"]} | {row["subsystem"]} | {row["status"]} | {row["confidence"]} | {title} |'

    for file, title, include in titles:
        items = [row_link(row) for row in risk if include(row)]
        yield ISSUES / f"views/{file}.md", ("\n".join([
            f"# {title}", "", "Generated by the current query from the canonical issue registry.", "",
            "| Issue | Impact | Subsystem | Status | Causal confidence | Title |", "|---|---:|---|---|---|---|",
            *items, "",
        ])).encode()
    by_group = sorted(records, key=lambda row: (row["subsystem"], -row["impact"], row["id"]))
    yield ISSUES / "views/SUBSYSTEM.md", ("\n".join([
        "# Issues by subsystem", "", "Generated by the current query.", "",
        "| Issue | Impact | Subsystem | Status | Causal confidence | Title |", "|---|---:|---|---|---|---|",
        *(row_link(row) for row in by_group), "",
    ])).encode()
    yield ISSUES / "history/aliases-and-transitions.json", source.encode([
        {key: row[key] for key in ("id", "aliases", "history")} for row in sorted(records, key=lambda row: row["id"])
    ])
    review = [row for row in docs if row["reviewDepth"] != "inventory only"]
    navigation = [
        "# Documentation catalog", "", f"Generated view of the [versioned catalog]({CATALOG.relative_to(HERE).as_posix()}).",
        "", "Use the current query for individual documents or the full paginated census.", "",
        f"{len(docs)} records. {len(review)} have claim or applicability review.", "",
        "| Document | Applicability | Accuracy | Authority |", "|---|---|---|---|",
    ]
    for row in review:
        title = row["title"].replace("|", "\\|")
        path = ("../../" + row["path"] if row["path"] in CURRENT_PATHS or not row["originalRevision"]
                else git_link(row["path"], row["originalRevision"]))
        navigation.append(f"| [{title}]({path}) | {row['applicability']} | {row['accuracy']} | {row['authority']} |")
    yield HERE / "DOCUMENTATION.md", ("\n".join(navigation) + "\n").encode()
    matrix = [
        "# Base v4 change families", "",
        "Generated from the [canonical change-family index](change-families.json).",
        f"Exact path and commit comparisons live in [versioned comparisons]({STORE.relative_to(HERE).as_posix()}/comparisons.json).", "",
        "| Impact | Family | Scope and evidence | Disposition |", "|---:|---|---|---|",
    ]
    for item in changes:
        scope = "Rejected .12 only" if item["negative"] else item["observation"]
        matrix.append(f'| {item["impact"]} | {item["id"]} · {item["title"]} | {scope} | {item["disposition"]} |')
    yield HERE / "CHANGE-FAMILIES.md", ("\n".join(matrix) + "\n").encode()


def packed(value):
    output = io.BytesIO()
    payload = source.encode(value | {"payloadSha256": sha256(source.encode(value)).hexdigest()})
    with gzip.GzipFile(filename="", mode="wb", fileobj=output, mtime=0, compresslevel=6) as stream:
        stream.write(payload)
    return output.getvalue()


def write_or_compare(outputs, compare):
    changed = []
    for path, contents in outputs:
        if path.is_file() and path.read_bytes() == contents:
            continue
        if compare:
            changed.append(rel(path))
        else:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(contents)
    if changed:
        raise ValueError("Generated outputs differ: " + ", ".join(changed))


def report_counts(result, model, records, docs, access, manual, evidence):
    result.update(source.coverage(model))
    result["packageMembers"]["denominator"] = len(member_inputs())
    directories = {str(parent) for row in model["files"] if row[4]
                   for parent in PurePosixPath(row[0]).parents if str(parent) != "."}
    result["trackedDirectories"] = len(directories)
    result.update(
        issueCounts={key: dict(Counter(row[key] for row in records)) for key in ("status", "type", "subsystem")},
        documentCounts={key: dict(Counter(row[key] for row in docs)) for key in ("applicability", "accuracy", "reviewDepth")},
        evidenceRecords=len(evidence), currentOperations=len(access["entries"]),
        inheritedOperationsWithUnresolvedOwner=access["excluded"],
        recheckedRelationshipWitnesses=len(manual["edges"]), missingInheritedWitnesses=manual["unresolvedInheritedRelationships"],
    )


def dispatch(args, result, model, access, manual, records, docs, evidence, changes, comparisons):
    action = args.action
    if action in {"versions", "changes"}:
        if action == "versions":
            rows = VERSION_DATA["versions"]
        elif args.snapshot:
            if args.snapshot == "delivery":
                before = VERSION_BY_ID["base-v4"]["revision"]
                revision = source.identity(ROOT, "HEAD")
                comparisons = comparisons | {"delivery": comparison_snapshot(before, revision,
                                                                             [item for item in changes if not item["negative"]])}
            if args.snapshot not in comparisons:
                raise ValueError("Unknown comparison snapshot: " + args.snapshot)
            snapshot = comparisons[args.snapshot]
            excluded = {"paths"}
            if args.summary:
                excluded.update(("commits", "numstat", "stat"))
            result["comparison"] = {key: value for key, value in snapshot.items() if key not in excluded}
            if args.summary:
                result["comparison"]["commitCount"] = len(snapshot["commits"])
            rows = snapshot["paths"]
        else:
            rows = changes
        if args.id:
            rows = [row for row in rows if args.id in (row.get("id"), row.get("oldPath"), row.get("newPath"), *row.get("families", []))]
        result.update(reference.paged(rows, args), status="ok" if rows else "no-match")
        return 0 if rows else 1
    collections = {"changes": ("change", changes), "issues": ("issue", records), "documents": ("document", docs),
                   "evidence": ("evidence", list(evidence.values()))}
    if action in collections or action == "get":
        candidates = []
        if action == "get":
            for kind, rows in collections.values():
                if args.type in (None, kind) and not args.path:
                    candidates.extend(row | {"recordType": kind} for row in rows)
        else:
            kind, rows = collections[action]
            candidates = [row | {"recordType": kind} for row in rows]
        lookup = getattr(args, "id", None)
        matches = [row for row in candidates if not lookup or lookup in (row["id"], row.get("path"), *row.get("aliases", []))]
        if matches or action in collections or getattr(args, "type", None) in {kind for kind, _ in collections.values()}:
            status = "ok" if matches else "no-match"
            result.update(reference.paged(matches, args), status=status)
            return 0 if matches else 1
    if action == "get" and args.type in (None, "path") and not args.path:
        directory = args.id.rstrip("/")
        prefix = directory + "/"
        children = [row[0] for row in model["files"] if row[4] and row[0].startswith(prefix)]
        if children:
            tree_sha = source.git("rev-parse", "--verify", PIN + ":" + directory).decode().strip()
            rows = [{"type": "directory", "path": directory, "tree": tree_sha, "trackedDescendants": len(children)}]
            result.update(reference.paged(rows, args))
            return 0
    if action == "orient":
        import current_version

        model = read(current_version.DATA)
        identity = model["identity"]
        if identity["runtime"] != PIN or identity["tree"] != VERSION_BY_ID["current"]["tree"]:
            raise ValueError("The Current Version entry point disagrees with the version catalog")
        result.update({"entrypoint": rel(current_version.PAGE), "runtimeIdentity": identity,
                "knowledgeRevision": source.identity(ROOT, "HEAD"),
                "charter": "self-sustaining-and-understanding-aspect/README.md",
                "contract": "laboratory/agent-native/Script_belongs_here.md",
                "investigation": "laboratory/agent-native/campaign2/ROUTES.md",
                "commands": ["navigate", "navigate --kind task", "reference", "refs CV-RECOVERY",
                             "issues C2C-RECOVERY-APPEARANCE", "documents README.md", "get commitMenuManifest --type api",
                             "related operation:MENU-MANIFEST --depth 2", "versions", "changes --snapshot final --summary",
                             "unresolved --reviewed", "coverage", "validate"]})
        return 0
    if action == "verify":
        from graft4_package import compare_build

        if args.claim:
            result.update(status="no-match", errors=["No Campaign 005 claim is qualified for this profile. Use the current evidence and fixture records."])
            return 1
        result["build"] = compare_build(args.runtime)
        return 0
    if action in {"coverage", "validate", "rebuild"}:
        report_counts(result, model, records, docs, access, manual, evidence)
        return 0
    def build_graph(item):
        from campaign2 import capabilities

        model = capabilities.load()
        additions = extra_edges(item, records, access, docs, changes)
        return reference.graph(item, manual, (*additions, *model["relations"]))

    return reference.resolve(args, result, model, access=access, build_graph=build_graph)


def run(args):
    result = {"schemaVersion": 1, "studiedRuntimeRevision": PIN, "runtimeBuildCandidate": CANDIDATE,
              "knowledgeVersion": KNOWLEDGE_VERSION, "generatorVersion": GENERATOR_VERSION, "status": "ok"}
    try:
        if args.action == "id-diff":
            return reference.run(args)
        is_rebuild = args.action == "rebuild"
        if is_rebuild and (changed := source.changed_paths(ROOT, PIN, SOURCE_SCOPE)):
            raise ValueError("Protected paths differ from pinned runtime: " + ", ".join(changed))
        model = source_model() if is_rebuild else source.read_index(INDEX)
        stale(model)
        access = profiles(model)
        manual = reviewed_topology(model, access)
        evidence = load_evidence()
        records = load_issues(model, evidence, access)
        regenerate = is_rebuild and not args.check
        changes, comparisons = comparison_records(records, evidence,
                                                   deep=is_rebuild or args.action == "validate",
                                                   regenerate=regenerate)
        # On ordinary lookups, avoid rereading the Git document corpus. Still fence all
        # current document bytes and every manually reviewed classification input.
        if is_rebuild or args.action == "validate":
            check_model(model)
            data = catalog(model)
            data["reviewSha256"] = sha(REVIEW)
        else:
            data = source.read_index(CATALOG)
            if (data["schemaVersion"] != 1 or data["runtimeRevision"] != PIN or
                    data["knowledgeVersion"] != KNOWLEDGE_VERSION or data["reviewSha256"] != sha(REVIEW)):
                raise ValueError("Documentation catalog requires regeneration")
            for row in data["documents"]:
                if "knowledgeSha256" in row and row["knowledgeSha256"] != sha(ROOT / row["path"]):
                    raise ValueError("Current document changed: " + row["path"])
        docs = data["documents"]
        if is_rebuild or args.action == "validate":
            outputs = [(INDEX, packed(model)), (CATALOG, packed(data)), *generated_views(records, docs, changes)]
            write_or_compare(outputs, not is_rebuild or args.check)
        inputs = [REGISTRY, SCHEMA, EVIDENCE, REVIEW, MEMBERS, HERE / "query.py", Path(__file__),
                  HERE / "graft4_package.py", HERE / "current_reference.py", HERE / "access-map.json", topology.DATA,
                  VERSIONS, CHANGES,
                  HERE / "topology.py", HERE / "atlas.tsv", HERE / "state.tsv", HERE / "diagnostic-anchors.tsv",
                  *(ROOT / row["path"] for row in docs if "knowledgeSha256" in row)]
        result.update(knowledgeRevision=source.identity(ROOT, "HEAD"),
                      knowledgeInputSha256=fingerprint(set(inputs)), checkedAtUtc=read(EVIDENCE)["checkedAtUtc"],
                      extractorSha256=model["extractorSha256"])
        if args.action == "validate":
            import current_version
            result["currentVersion"] = current_version.checked(current_version.read(current_version.DATA))
            if VERSION_BY_ID["current"]["store"] == "evidence/campaign-vii":
                from campaign7.conservation import reconcile

                conservation = reconcile(result["knowledgeRevision"])
                if conservation["unmatched"]:
                    raise ValueError("Unmatched conservation records: " + ", ".join(conservation["unmatched"][:12]))
                result["conservation"] = {key: conservation[key] for key in (
                    "baseline", "incomingPaths", "byteAndModeIdentical", "unmatched")}
            elif XI_REFERENCE.is_file():
                from campaign9.conservation import reconcile
                from campaign10 import audit
                from campaign11 import conservation as mini_conservation
                from rcbs import import_review

                inherited = reconcile(audit.INCOMING)
                if inherited["unmatched"]:
                    raise ValueError("Incoming Campaign IX evidence is not conserved")
                audit.check_archived_evidence()
                admission = read(mini_conservation.HERE / "admission.json")["paths"]
                if XII_REFERENCE.is_file():
                    from campaign12 import checkpoint

                    result["inheritedXIConservation"] = mini_conservation.check(checkpoint.BASE, admission)
                    if current_version.MINI_XII_1.is_file():
                        from campaign12 import polish
                        result["conservation"] = polish.verify(result["knowledgeRevision"])
                    else:
                        result["conservation"] = checkpoint.verify_conservation(result["knowledgeRevision"])
                else:
                    result["conservation"] = mini_conservation.check(result["knowledgeRevision"], admission)
                result["rcbs"] = import_review.import_or_verify(import_review.ARCHIVE)
            elif X_REFERENCE.is_file():
                from campaign9.conservation import reconcile
                from campaign10 import audit

                inherited = reconcile(audit.INCOMING)
                if inherited["unmatched"]:
                    raise ValueError("Incoming Campaign IX evidence is not conserved")
                result["conservation"] = audit.audit(result["knowledgeRevision"])
            elif IX_REFERENCE.is_file():
                from campaign9.conservation import reconcile

                conservation = reconcile(result["knowledgeRevision"])
                if conservation["unmatched"]:
                    raise ValueError("Unmatched Campaign IX records: " + ", ".join(conservation["unmatched"][:12]))
                result["conservation"] = conservation
            elif VERSION_BY_ID["current"]["store"] == "evidence/campaign-viii":
                from campaign8.conservation import reconcile

                conservation = reconcile(result["knowledgeRevision"])
                if conservation["unmatched"]:
                    raise ValueError("Unmatched Campaign VIII records: " + ", ".join(conservation["unmatched"][:12]))
                result["conservation"] = conservation
        code = dispatch(args, result, model, access, manual, records, docs, evidence, changes, comparisons)
    except (ValueError, OSError, KeyError, TypeError, IndexError, subprocess.CalledProcessError) as error:
        result.update(status="stale-or-invalid", errors=[str(error)])
        from current_version import missing_pin

        if diagnostic := missing_pin(error):
            result.update(status="missing-git-object", diagnostic=diagnostic)
        code = 3
    if args.format == "text":
        reference.text_result(result)
    else:
        print(json.dumps(result, ensure_ascii=False, sort_keys=True, separators=(",", ":")))
    return code


def version_pins():
    if VERSION_DATA["schemaVersion"] != 1 or len(VERSION_BY_ID) != len(VERSION_DATA["versions"]):
        raise ValueError("Invalid version catalog")
    for item in VERSION_BY_ID.values():
        revision = item["revision"]
        if (source.identity(ROOT, revision) != revision or
                source.git("rev-parse", revision + "^{tree}").decode().strip() != item["tree"]):
            raise ValueError("Version pin differs: " + item["id"])
    base = VERSION_BY_ID["base-v4"]
    if (source.git("rev-parse", "refs/tags/base-v4").decode().strip() != base["tag"] or
            source.identity(ROOT, "refs/tags/base-v4") != base["revision"]):
        raise ValueError("Base v4 tag differs from the protected reference")


def comparison_snapshot(before, after, families):
    """Compare exact trees. Stamp object identities and reconcile each Git path once."""
    net = ("diff", "--name-status", "-z", "-M", "-C", before, after)
    rows = topology.changes_from_git(source.git(*net).decode())
    left, right = source.tree(ROOT, before), source.tree(ROOT, after)
    commits = source.git("log", "--reverse", "--format=%H%x09%s", before + ".." + after).decode().splitlines()
    included = {row.split("\t", 1)[0] for row in commits}
    applicable = [row for row in families if "since" not in row or row["since"] in included]
    for row in rows:
        old, new = row.get("oldPath"), row.get("newPath")
        path = new or old
        identifiers = [family["id"] for family in applicable
                       if path in family["paths"] or any(path.startswith(prefix) for prefix in family["prefixes"])]
        if not identifiers:
            raise ValueError("Unclassified path: " + path)
        row.update(families=identifiers, oldBlob=left[old][2] if old else None,
                   newBlob=right[new][2] if new else None, pathClass=source.classify(path))
    return {
        "before": before, "after": after,
        "mergeBase": source.git("merge-base", before, after).decode().strip(),
        "aheadBehind": source.git("rev-list", "--left-right", "--count", before + "..." + after).decode().split(),
        "commits": [dict(zip(("revision", "subject"), row.split("\t", 1))) for row in commits],
        "paths": rows, "pathCount": len(rows),
        "numstat": source.git("diff", "--numstat", "-M", "-C", before, after).decode().splitlines(),
        "stat": source.git("diff", "--stat", "-M", "-C", before, after).decode().splitlines(),
    }


def comparison_outputs(families):
    before = VERSION_BY_ID["base-v4"]["revision"]
    return {
        label: comparison_snapshot(before, VERSION_BY_ID[profile]["revision"],
                                   [row for row in families if (label == "rejected") == row.get("negative", False)])
        for label, profile in (("incoming", "campaign-i"), ("final", "current"), ("rejected", "rejected-12"))
    }


def comparison_records(issues, evidence, *, deep, regenerate=False):
    data = read(CHANGES)
    families = data["families"]
    if data["schemaVersion"] != 1 or data["sourceRevision"] != PIN:
        raise ValueError("Change-family applicability differs from current source")
    if len({item["id"] for item in families}) != len(families):
        raise ValueError("Duplicate change-family ID")
    issue_ids = {row["id"] for row in issues}
    files = source.tree(ROOT, PIN)
    for row in families:
        if (type(row["impact"]) is not int or not 1 <= row["impact"] <= 10 or
                set(row["issues"]) - issue_ids or set(row["evidence"]) - evidence.keys()):
            raise ValueError("Invalid ranking or links: " + row["id"])
        for owner in row["owners"]:
            revision = owner.get("revision", PIN)
            tree = files if revision == PIN else source.tree(ROOT, revision)
            blob = tree[owner["path"]][2]
            if owner["blob"] != blob or owner["symbol"] not in pinned_lines(blob)[owner["line"] - 1]:
                raise ValueError("Stale change-family witness: " + row["id"])
    if regenerate:
        version_pins()
        snapshots = {"schemaVersion": 1, "familySha256": sha(CHANGES), "snapshots": comparison_outputs(families)}
        write_or_compare([(COMPARISONS, source.encode(snapshots))], False)
        return sorted(families, key=lambda row: (-row["impact"], row["id"])), snapshots["snapshots"]
    snapshots = read(COMPARISONS)
    if snapshots["familySha256"] != sha(CHANGES):
        raise ValueError("Comparison snapshots require regeneration")
    if deep:
        version_pins()
        if snapshots["snapshots"] != comparison_outputs(families):
            raise ValueError("Comparison snapshots differ from pinned trees")
    return sorted(families, key=lambda row: (-row["impact"], row["id"])), snapshots["snapshots"]


def run_historical(args):
    label = "campaign-i" if args.command == "graft4" else args.command
    profile = VERSION_BY_ID[label]
    revision = profile["revision"]
    store = HERE / profile["store"]
    result = {"status": "ok", "profile": label, "studiedRuntimeRevision": revision,
              "tree": profile["tree"], "scope": "historical source and recorded applicability"}
    try:
        model = source.read_index(store / "source-index.json.gz")
        if model["runtimeRevision"] != revision or model["packageHashListSha256"] != sha(store / "package-members.sha256"):
            raise ValueError("Historical source or package receipt differs")
        if args.action == "orient":
            result.update(version=profile, commands=["coverage", "get previewMenuManifest --type api",
                                                     "get prepareCloudflareSave --type symbol", "issues B02"])
        elif args.action in {"coverage", "validate"}:
            if args.action == "validate":
                version_pins()
                tracked = {row[0]: row[2:5] for row in model["files"] if row[4]}
                if tracked != source.tree(ROOT, revision):
                    raise ValueError("Historical source census differs from the pinned tree")
            result.update(source.coverage(model))
        elif args.action in {"issues", "evidence", "documents"}:
            if args.action == "issues":
                if label in {"campaign-i", "campaign-i2"}:
                    issues_revision = revision if label == "campaign-i" else "631687132d2696c5873f1807e13451f9673e0603"
                    rows = json.loads(source.git("show", issues_revision + ":bugs-and-issues/registry.json"))["records"]
                else:
                    rows = [row | {"versionApplicability": status, "status": status["status"],
                                   "applicability": revision, "observed": status["detail"]}
                            for row in read(REGISTRY)["records"] for status in row.get("applicableVersions", [])
                            if status["revision"] == revision]
            elif args.action == "evidence":
                rows = ([row for row in json.loads(source.git("show", revision + ":bugs-and-issues/evidence/manifest.json"))["records"]]
                        if label == "campaign-i" else
                        [row for row in load_evidence().values() if row.get("revision") == revision])
            elif label in {"campaign-i", "campaign-i2"}:
                catalog_store = HERE / "evidence/graft-4" if label == "campaign-i" else store
                rows = source.read_index(catalog_store / "documentation.json.gz")["documents"]
            else:
                rows = [{"id": "DOC-" + sha256(path.encode()).hexdigest()[:16], "path": path,
                         "originalBlob": blob, "originalRevision": revision, "type": doc_type(path),
                         "reviewDepth": "inventory only"}
                        for path, _, _, _, blob, _ in model["files"] if blob and doc_candidate(path)]
            if args.id:
                rows = [row for row in rows if args.id in (row["id"], row.get("path"), *row.get("aliases", []))]
            result.update(reference.paged(rows, args), status="ok" if rows else "no-match",
                          absence="Unknown when no applicable record exists")
        elif args.action in {"get", "callers", "related", "access", "fixtures", "conformance", "inventory", "unresolved", "impact"}:
            access = profiles(model) if label in {"campaign-i", "campaign-i2"} else {"entries": [], "requirements": [], "aliases": {}}
            manual = reviewed_topology(model, access) if label in {"campaign-i", "campaign-i2"} else {"edges": []}
            code = reference.resolve(args, result, model, access=access,
                                     build_graph=lambda item: reference.graph(item, manual))
            result.setdefault("status", "ok" if code == 0 else "no-match")
        else:
            result.update(status="no-match", errors=["Use the historical checkout for rebuild or active proof."])
    except (ValueError, OSError, KeyError, TypeError, subprocess.CalledProcessError) as error:
        result.update(status="stale-or-invalid", errors=[str(error)])
    if args.format == "text":
        reference.text_result(result)
    else:
        print(json.dumps(result, ensure_ascii=False, sort_keys=True, separators=(",", ":")))
    return {"ok": 0, "no-match": 1, "ambiguous": 2}.get(result["status"], 3)
