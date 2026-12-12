"""Render and query the Current Version claims and immutable source references."""

from hashlib import sha256
import csv
import json
from pathlib import PurePosixPath
import re
import subprocess
from urllib.parse import quote

import source_index as source

DATA = source.HERE / "current-version.json"
PAGE = source.HERE / "CURRENT-VERSION.md"
ISSUES = source.ROOT / "bugs-and-issues/registry.json"
EVIDENCE = source.ROOT / "bugs-and-issues/evidence/manifest.json"
PREFIX = "https://github.com/thanks-cohn/Click2Cloud/blob/"
SECTIONS = ("Identity", "Architecture and contracts", "Capabilities", "Failure and recovery",
            "Setup and verification", "Version history and continuation")
STATUSES = {"verified", "works", "partial", "broken", "unverified", "blocked", "deferred"}
NAVIGATION = {"journey": "PyAutoGUI", "reuse": "Snowball ledger", "task": "Current continuation"}
SCRIPTS = "Script_belongs_here.index.json"
MINI_CATALOG = source.HERE / "campaign10/catalog.json"
MINI_XI = source.HERE / "campaign11/catalog.json"
MINI_XII = source.HERE / "campaign12/README.md"
MINI_RELEASE = source.HERE / "evidence/campaign-xii/0.1.9/qualification.json"


def read(path):
    return json.loads(path.read_bytes())


def same_working_evidence(path, canonical):
    working = path.read_bytes()
    if working == canonical:
        return True
    # Git may materialize text with uniform CRLF on Windows. The Git blob
    # and registered raw digest still identify the canonical evidence bytes.
    return (path.suffix in {".json", ".jsonl", ".md", ".txt", ".tsv", ".sha256"}
            and b"\r" not in canonical and working == canonical.replace(b"\n", b"\r\n"))


def missing_pin(error, root=source.ROOT):
    """Identify a missing immutable commit in a failed read without fetching or retrying."""
    if not isinstance(error, subprocess.CalledProcessError) or not isinstance(error.cmd, (list, tuple)):
        return None
    for argument in error.cmd[2:]:
        if not isinstance(argument, str):
            continue
        match = re.fullmatch(r"([a-f0-9]{40})(?:\^\{(?:commit|tree)\}|:[^\r\n]+)?", argument)
        if match:
            revision = match[1]
            try:
                source.identity(root, revision)
            except subprocess.CalledProcessError:
                return {"code": "MISSING_GIT_OBJECT", "revision": revision,
                        "fetch": ["git", "fetch", "--no-tags", "origin", revision]}
        if argument == "refs/tags/base-v4":
            try:
                source.identity(root, argument)
            except subprocess.CalledProcessError:
                return {"code": "MISSING_GIT_OBJECT", "ref": argument,
                        "fetch": ["git", "fetch", "origin", "tag", "base-v4"]}
    return None


def file_orientation():
    model = read(DATA)
    value = {"schemaVersion": 1, "status": "unverified-orientation", "identity": model["identity"],
             "entrypoint": "laboratory/agent-native/CURRENT-VERSION.md",
             "navigation": [{"id": row["id"], "kind": row["kind"]} for row in model.get("navigation", [])]}
    if (source.HERE / "RECONSTRUCTION-REFERENCE.md").is_file():
        value["reconstruction"] = "laboratory/agent-native/RECONSTRUCTION-REFERENCE.md"
    if MINI_CATALOG.is_file():
        mini = read(MINI_CATALOG)
        value["experimental"] = mini["product"] | {"entrypoint": mini["orientation"]["readme"]}
    if MINI_XI.is_file():
        value["campaignXI"] = read(MINI_XI)
    if MINI_XII.is_file():
        value["campaignXII"] = {"entrypoint": MINI_XII.relative_to(source.ROOT).as_posix(),
                               "rules": "laboratory/agent-native/campaign12/rules.jsonl",
                               "qualification": "laboratory/agent-native/evidence/campaign-xii/completion/qualification.json"}
    if MINI_RELEASE.is_file():
        value["campaignX"] = value.pop("experimental", None)
        value["experimental"] = read(MINI_RELEASE)
    print(source.encode(value).decode(), end="")
    return 0


def setup(commands):
    page = commands.add_parser("reference", help="read the Current Version claim registry")
    page.add_argument("--section", choices=SECTIONS)
    page.add_argument("--revision")
    refs = commands.add_parser("refs", help="find evidence by claim ID, source path or evidence ID")
    refs.add_argument("id", nargs="?")
    refs.add_argument("--path")
    refs.add_argument("--revision")
    refs.add_argument("--limit", type=int, choices=range(1, 51), default=16, metavar="1..50")
    refs.add_argument("--offset", type=int, default=0)
    render = commands.add_parser("reference-render", help="verify or regenerate the Current Version Markdown")
    render.add_argument("--write", action="store_true")
    navigate = commands.add_parser("navigate", help="find a script, journey, reuse record or next task")
    navigate.add_argument("term", nargs="?", default="")
    navigate.add_argument("--kind", choices=(*NAVIGATION, "script", "logic", "contract"))
    navigate.add_argument("--limit", type=int, choices=range(1, 51), default=16, metavar="1..50")
    navigate.add_argument("--offset", type=int, default=0)


def url(revision, path, lines):
    return f"{PREFIX}{revision}/{quote(path, safe='/')}#L{lines[0]}-L{lines[1]}"


def local_link(path):
    parts = PurePosixPath(path).parts
    return "/".join(parts[2:]) if parts[:2] == ("laboratory", "agent-native") else "../../" + path


def command(ref):
    return ["git", "show", ref["revision"] + ":" + ref["path"]]


def navigation(model):
    return model.get("navigation", [])


def instruments():
    return read(source.HERE / SCRIPTS)["records"]


def inherited_journeys():
    with (source.HERE / "journey-groups.tsv").open(encoding="utf-8", newline="") as stream:
        return [{"id": "JOURNEY-GROUP-" + row["prefix"], "kind": "journey", "status": "unverified",
                 "acquisition": "AGENT_STATIC", **row} for row in csv.DictReader(stream, delimiter="\t")]


def navigation_rows(model, kind, term):
    rows = []
    if kind in (None, "script"):
        for row in instruments():
            rows.append(row | {"kind": "script"})
    rows.extend(row for row in navigation(model) if kind is None or row["kind"] == kind)
    if kind in (None, "journey"):
        rows.extend(inherited_journeys())
    refs = {row["id"]: row for row in model["refs"]}
    term = term.casefold()
    matched = [row for row in rows if term in json.dumps(
        [row, *(refs[key] for key in row.get("citations", []))], ensure_ascii=False).casefold()]
    if (kind in (None, "logic") and
            (source.HERE / "campaign8/logic.jsonl").is_file()):
        from campaign8 import knowledge

        matched.extend(knowledge.lookup(term))
    if kind in (None, "contract") and (source.HERE / "campaign9/contracts.jsonl").is_file():
        from campaign9 import knowledge as reconstruction

        matched.extend(reconstruction.lookup(term))
    if MINI_CATALOG.is_file():
        kinds = {"instrument": "script", "requirement": "contract", "continuation": "task"}
        matched.extend(row | {"kind": kinds[row["kind"]]} for row in read(MINI_CATALOG)["records"]
                       if kind in (None, kinds[row["kind"]])
                       and term in json.dumps(row, ensure_ascii=False).casefold())
    if MINI_XII.is_file() and kind in (None, "contract"):
        rules = (MINI_XII.parent / "rules.jsonl").read_text(encoding="utf-8").splitlines()
        matched.extend(json.loads(row) | {"kind": "contract", "authority": "Campaign XII historical 0.1.8"}
                       for row in rules if term in row.casefold())
    if MINI_RELEASE.is_file():
        release = read(MINI_RELEASE)
        matched[:0] = [row | {"runtimeRevision": release["runtimeRevision"], "entrypoint": release["entrypoint"]}
                       for row in release["navigation"] if kind in (None, row["kind"])
                       and term in json.dumps(row, ensure_ascii=False).casefold()]
    return matched


def render(model):
    identity = model["identity"]
    issues = {row["id"]: row["status"] for row in read(ISSUES)["records"]} if navigation(model) else {}
    output = ["# Current Version", "",
              f"**ReDown {identity['product']}, Chrome {identity['chrome']}**", "",
              "[Machine-readable reference](current-version.json) · [JSON Schema](current-version.schema.json) · [Issue register](../../bugs-and-issues/README.md) · [Operation and state reference](REFERENCE.md)", ""]
    if MINI_CATALOG.is_file():
        output[4:4] = ["[Campaign X · ReDown-Mini](campaign10/README.md) is the separate experimental Local implementation. "
                       "[Mini installation](../../redown-mini/README.md)", ""]
    if MINI_XI.is_file():
        output[6:6] = ["[Campaign XI · ReDown-Mini V2](campaign11/README.md) · "
                       "[Venture coverage](campaign11/venture.tsv) · [RCBS review](rcbs/README.md) · "
                       "[Qualification](evidence/campaign-xi/qualification.json)", ""]
    if MINI_XII.is_file():
        output[6:6] = ["[Campaign XII · 0.1.8 historical](campaign12/README.md) · "
                       "[XII qualification](evidence/campaign-xii/completion/qualification.json)", ""]
    if MINI_RELEASE.is_file():
        release = read(MINI_RELEASE)
        output[2:2] = [f"**Mini {release['version']} · Campaign XII.3** · [Install](../../redown-mini/README.md) · "
                       "[Engineering and issues](campaign12/XII.3.md) · [Windows pilot](campaign12/PILOT.md) · "
                       "[Notifications](campaign12/NOTIFICATIONS.md) · [Evidence](evidence/campaign-xii/0.1.9/qualification.json)",
                       "", f"Runtime `{release['runtimeRevision']}`. {release['status']}", "",
                       "## Regular and earlier Mini references", ""]
    if (source.HERE / "RECONSTRUCTION-REFERENCE.md").is_file():
        output.extend(("[Reconstruction Reference](RECONSTRUCTION-REFERENCE.md) · "
                       "[Golden comparisons](evidence/campaign-ix/golden-trees.json) · "
                       "[Reconstruction contracts](campaign9/contracts.jsonl)", ""))
    if any(row["id"] == "VIII-NEXT-01" for row in navigation(model)):
        output.extend(("## Versioned behavior and minimal profiles", "",
                       "[Screenshot API](CAMPAIGN-VIII.md#screenshot-api-and-routing) · "
                       "[Screenshot Manifest](CAMPAIGN-VIII.md#screenshot-manifest-v1) · "
                       "[Right-Click API](CAMPAIGN-VIII.md#right-click-api-and-ordered-dispatch) · "
                       "[Menu Manifest](CAMPAIGN-VIII.md#menu-manifest-v1)", "",
                       "[Behavior tables and reverse relationships](campaign8/logic.jsonl) · "
                       "[Minimum behavioral profiles](CAMPAIGN-VIII.md#minimum-behavioral-profiles) · "
                       "[Reproduction](CAMPAIGN-VIII.md#campaign-viii-behavioral-reference)", ""))
    for section in SECTIONS:
        output.extend((f"## {section}", ""))
        for row in model["claims"]:
            if row["section"] != section:
                continue
            footnotes = "".join(f"[^{ref}]" for ref in row["refs"])
            output.extend((f"**{row['title']}** · {row['status']}", "", row["statement"] + footnotes, ""))
            if issues and row["issues"]:
                output.extend((" · ".join(f"[`{key}`](../../bugs-and-issues/registry.json) · {issues[key]}"
                                          for key in row["issues"]), ""))
            if row.get("route"):
                output.extend(("```sh", row["route"], "```", ""))
    if navigation(model):
        output.extend(("## Scripts (Full-Coverage)", "",
                       "[Canonical script catalog](Script_belongs_here.md) · [Machine-readable instrument index](Script_belongs_here.index.json) · [Controlled fixtures](campaign4/cohorts.json)", "",
                       f"The index owns {len(instruments())} capability records. See the Snowball ledger for the distinct sweep denominator and the continuation below for uncovered mechanisms.", "",
                       "```sh", "python3 -B laboratory/agent-native/query.py current navigate --kind script operational-recovery",
                       "```", ""))
        by_ref = {ref["id"]: ref for ref in model["refs"]}
        for kind, heading in NAVIGATION.items():
            output.extend((f"## {heading}", ""))
            if kind == "journey":
                output.extend((f"[Historical journey groups](journey-groups.tsv) contribute {len(inherited_journeys())} source and fixture candidates. Each still needs exact journey and modality validation.", ""))
            for row in navigation(model):
                if row["kind"] != kind:
                    continue
                citations = " · ".join(f"[{key}]({by_ref[key]['url'] if by_ref[key]['scope'] == 'published' else local_link(by_ref[key]['path'])})"
                                       for key in row["citations"])
                output.extend((f"### {row['id']} · {row['title']}", "", row["summary"], "",
                               f"**{row['status']} · {row['acquisition']}**. {row['next']}", "",
                               citations, ""))
                if row["instruments"]:
                    output.extend((", ".join(f"[`{key}`](Script_belongs_here.md)" for key in row["instruments"]), ""))
                if row["command"]:
                    output.extend(("```text", row["command"], "```", ""))
    for ref in model["refs"]:
        a, b = ref["lines"]
        link = f"[repository permalink]({ref['url']})"
        if ref["scope"] == "local":
            link = f"[checkout file]({local_link(ref['path'])})"
        proof = f" · {ref['evidenceId']} · SHA-256 `{ref['sha256']}`" if ref.get("evidenceId") else ""
        output.append(f"[^{ref['id']}]: `{ref['revision']}` · `{ref['path']}` L{a}–L{b} · `{ref['anchor']}` · {ref['tier']}{proof} · {link}.")
    return "\n".join(output) + "\n"


def checked(model, *, page=True):
    schema = read(source.HERE / "current-version.schema.json")
    if schema["properties"]["schemaVersion"]["const"] != model["schemaVersion"]:
        raise ValueError("Current Version schema version differs")
    old_catalog = read(source.HERE / "version-catalog.json")
    current = next(row for row in old_catalog["versions"] if row["id"] == "current")
    runtime = current["revision"]
    if (model["schemaVersion"] != 1 or set(model) - {"navigation"} != {"schemaVersion", "identity", "claims", "refs"} or
            model["identity"]["runtime"] != runtime or model["identity"]["tree"] != current["tree"] or
            model["identity"]["chrome"] != current["chromeVersion"] or
            model["identity"]["product"] != current["productVersion"] + " Alpha 1"):
        raise ValueError("Current Version identity and version catalog disagree")
    identity = model["identity"]
    for key in ("incomingHandoff", "carrier", "runtime", "qualificationCheckout", "evidenceRevision"):
        if source.identity(source.ROOT, identity[key]) != identity[key]:
            raise ValueError("Unexpected identity pin " + key)
    package = read(source.HERE / current["store"] / "package.json")
    if (identity["packageMembersSha256"] != package["memberListSha256"] or
            identity["packageSourceSha256"] != package["buildInfo"]["sourceDigest"] or
            identity["installedOwnerBuild"] != "UNKNOWN" or package["buildInfo"]["revision"] != runtime):
        raise ValueError("Current Version package or installed identity disagrees")
    refs = {row["id"]: row for row in model["refs"]}
    claims = {row["id"]: row for row in model["claims"]}
    if len(refs) != len(model["refs"]) or len(claims) != len(model["claims"]):
        raise ValueError("Duplicate claim or reference ID")
    routes = navigation(model)
    ids = {row["id"] for row in routes}
    instrument_ids = {row["id"] for row in instruments()} if routes else set()
    if len(ids) != len(routes) or ids & claims.keys():
        raise ValueError("Duplicate navigation ID")
    fields = {"id", "kind", "title", "status", "acquisition", "summary", "next", "command",
              "citations", "dependsOn", "instruments", "terms"}
    for row in routes:
        if (set(row) != fields or row["kind"] not in NAVIGATION or row["status"] not in STATUSES or
                row["acquisition"] not in {"AGENT_STATIC", "AGENT_CONTROLLED", "AGENT_BLOCKED",
                                           "OWNER_RUN", "OWNER_AUTHORIZATION", "DEFERRED"} or
                not re.fullmatch(r"[A-Z][A-Z0-9-]+", row["id"]) or
                not row["citations"] or set(row["citations"]) - refs.keys() or
                set(row["instruments"]) - instrument_ids or set(row["dependsOn"]) - ids or
                any(not isinstance(row[key], str) or not row[key].strip() for key in ("title", "summary", "next")) or
                any(len(row[key]) != len(set(row[key])) for key in ("citations", "dependsOn", "instruments", "terms"))):
            raise ValueError("Invalid or unlinked navigation record " + row["id"])
    pending = {row["id"]: set(row["dependsOn"]) for row in routes}
    while pending:
        ready = {key for key, dependencies in pending.items() if not dependencies}
        if not ready:
            raise ValueError("Cyclic navigation prerequisites")
        pending = {key: dependencies - ready for key, dependencies in pending.items() if key not in ready}
    issues = {row["id"] for row in read(ISSUES)["records"]}
    recorded = {row["id"]: row for row in read(EVIDENCE)["records"]}
    touched = {key for row in routes for key in row["citations"]}
    for row in claims.values():
        if (row["status"] not in STATUSES or row["section"] not in SECTIONS or not row["refs"] or
                set(row["refs"]) - refs.keys() or set(row["issues"]) - issues or
                row["verifiedFor"] != runtime or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", row["lastVerified"])):
            raise ValueError("Malformed, dangling or stale claim " + row["id"])
        if row.get("supersedes") in claims or not row["statement"].strip():
            raise ValueError("Unexpected replacement or empty claim " + row["id"])
        touched.update(row["refs"])
    if touched != refs.keys():
        raise ValueError("Orphan reference")
    for ref in refs.values():
        path, revision = ref["path"], ref["revision"]
        parts = PurePosixPath(path)
        if (parts.is_absolute() or ".." in parts.parts or path in {
                PAGE.relative_to(source.ROOT).as_posix(), DATA.relative_to(source.ROOT).as_posix()} or
                not re.fullmatch(r"[0-9a-f]{40}", revision) or source.identity(source.ROOT, revision) != revision):
            raise ValueError("Unpinned or circular reference " + ref["id"])
        blob = source.git("rev-parse", "--verify", revision + ":" + path).decode().strip()
        if blob != ref["blob"]:
            raise ValueError("Stale blob " + ref["id"])
        data = source.git("cat-file", "blob", blob)
        lines = data.decode("utf-8").splitlines()
        a, b = ref["lines"]
        if (not 1 <= a <= b <= len(lines) or ref["anchor"] not in "\n".join(lines[a - 1:b]) or
                url(revision, path, [a, b]) != ref["url"] or ref["scope"] not in {"published", "local"}):
            raise ValueError("Malformed source span or link " + ref["id"])
        if ref["applicability"] not in {"exact evidence", "same current blob", "historical only"}:
            raise ValueError("Unrecognized applicability " + ref["id"])
        if ref["applicability"] == "same current blob" and source.git(
                "rev-parse", "--verify", runtime + ":" + path).decode().strip() != blob:
            raise ValueError("Reference requires re-review " + ref["id"])
        if ref.get("evidenceId"):
            item = recorded[ref["evidenceId"]]
            if (ref["applicability"] != "exact evidence" or item["path"] != path or item["tier"] != ref["tier"] or
                    item["sha256"] != ref["sha256"] or sha256(data).hexdigest() != item["sha256"] or
                    not same_working_evidence(source.ROOT / path, data)):
                raise ValueError("Unverified evidence " + ref["id"])
    if page and PAGE.read_text(encoding="utf-8") != render(model):
        raise ValueError("Current Version Markdown differs from the claim registry")
    return {"claims": len(claims), "references": len(refs), "runtime": runtime}


def dispatch(args):
    try:
        model = read(DATA)
        if args.action == "navigate":
            if args.offset < 0:
                raise ValueError("Offset must be nonnegative")
            rows = navigation_rows(model, args.kind, args.term)
            result = {"schemaVersion": 1, "runtime": model["identity"]["runtime"], "total": len(rows),
                      "offset": args.offset, "records": rows[args.offset:args.offset + args.limit]}
            if any(row["kind"] == "logic" for row in result["records"]):
                result["logicPinStatus"] = "file-only; use current validate to verify exact objects"
            if any(row["kind"] == "contract" for row in result["records"]):
                result["contractPinStatus"] = "file-only; use current validate to verify exact objects"
            print(source.encode(result).decode(), end="")
            return 0 if result["records"] else 1
        counts = checked(model, page=args.action != "reference-render" or not args.write)
        if args.action == "reference-render":
            if args.write:
                PAGE.write_text(render(model), encoding="utf-8", newline="\n")
            result = counts
        elif args.action == "reference":
            if args.revision and args.revision != counts["runtime"]:
                raise ValueError("Requested revision differs from current. Use the matching historical profile.")
            records = [row for row in model["claims"] if not args.section or row["section"] == args.section]
            selected = {ref for row in records for ref in row["refs"]}
            selected.update(ref for row in navigation(model) for ref in row["citations"] if not args.section)
            result = {"schemaVersion": 1, "identity": model["identity"], "claims": records,
                      "navigation": navigation(model) if not args.section else [],
                      "refs": [ref | {"readSource": command(ref)} for ref in model["refs"] if ref["id"] in selected]}
            if navigation(model):
                issue_ids = {key for row in records for key in row["issues"]}
                result["issueStatuses"] = {row["id"]: row["status"] for row in read(ISSUES)["records"]
                                           if row["id"] in issue_ids}
                discovered = {key for row in result["navigation"] for key in row["instruments"]}
                result["instruments"] = [{key: row[key] for key in ("id", "instrument", "status")}
                                         for row in instruments() if row["id"] in discovered]
        else:
            if args.offset < 0:
                raise ValueError("Offset must be nonnegative")
            related = {row["id"]: row for row in model["claims"]}
            key = args.id
            hits = []
            for ref in model["refs"]:
                claims = [row["id"] for row in related.values() if ref["id"] in row["refs"]]
                routes = [row["id"] for row in navigation(model) if ref["id"] in row["citations"]]
                if ((key is None or key in {ref["id"], ref.get("evidenceId"), *claims, *routes}) and
                        (not args.path or args.path == ref["path"]) and
                        (not args.revision or args.revision == ref["revision"])):
                    hits.append(ref | {"claimIds": claims, "navigationIds": routes, "readSource": command(ref)})
            result = {"schemaVersion": 1, "runtime": counts["runtime"], "total": len(hits),
                      "offset": args.offset, "records": hits[args.offset:args.offset + args.limit]}
        print(source.encode(result).decode(), end="")
        return 1 if args.action == "refs" and not result["records"] else 0
    except (OSError, ValueError, KeyError, TypeError, subprocess.CalledProcessError) as error:
        diagnostic = missing_pin(error)
        result = {"status": "stale-or-invalid", "error": str(error)}
        if diagnostic:
            result.update(status="missing-git-object", diagnostic=diagnostic)
        print(source.encode(result).decode(), end="")
        return 3
