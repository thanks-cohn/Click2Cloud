"""Render and query the Current Version claims and immutable source references."""

from hashlib import sha256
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


def read(path):
    return json.loads(path.read_bytes())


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


def url(revision, path, lines):
    return f"{PREFIX}{revision}/{quote(path, safe='/')}#L{lines[0]}-L{lines[1]}"


def local_link(path):
    parts = PurePosixPath(path).parts
    return "/".join(parts[2:]) if parts[:2] == ("laboratory", "agent-native") else "../../" + path


def command(ref):
    return ["git", "show", ref["revision"] + ":" + ref["path"]]


def render(model):
    identity = model["identity"]
    output = ["# Current Version", "",
              f"**ReDown {identity['product']}, Chrome {identity['chrome']}**", "",
              "[Machine-readable reference](current-version.json) · [JSON Schema](current-version.schema.json) · [Issue register](../../bugs-and-issues/README.md) · [Operation and state reference](REFERENCE.md)", ""]
    for section in SECTIONS:
        output.extend((f"## {section}", ""))
        for row in model["claims"]:
            if row["section"] != section:
                continue
            footnotes = "".join(f"[^{ref}]" for ref in row["refs"])
            output.extend((f"**{row['title']}** · {row['status']}  ", row["statement"] + footnotes, ""))
            if row.get("route"):
                output.extend(("```sh", row["route"], "```", ""))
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
    if (model["schemaVersion"] != 1 or set(model) != {"schemaVersion", "identity", "claims", "refs"} or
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
    issues = {row["id"] for row in read(ISSUES)["records"]}
    recorded = {row["id"]: row for row in read(EVIDENCE)["records"]}
    touched = set()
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
                    sha256((source.ROOT / path).read_bytes()).hexdigest() != item["sha256"]):
                raise ValueError("Unverified evidence " + ref["id"])
    if page and PAGE.read_text(encoding="utf-8") != render(model):
        raise ValueError("Current Version Markdown differs from the claim registry")
    return {"claims": len(claims), "references": len(refs), "runtime": runtime}


def dispatch(args):
    try:
        model = read(DATA)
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
            result = {"schemaVersion": 1, "identity": model["identity"], "claims": records,
                      "refs": [ref | {"readSource": command(ref)} for ref in model["refs"] if ref["id"] in selected]}
        else:
            if args.offset < 0:
                raise ValueError("Offset must be nonnegative")
            related = {row["id"]: row for row in model["claims"]}
            key = args.id
            hits = []
            for ref in model["refs"]:
                claims = [row["id"] for row in related.values() if ref["id"] in row["refs"]]
                if ((key is None or key in {ref["id"], ref.get("evidenceId"), *claims}) and
                        (not args.path or args.path == ref["path"]) and
                        (not args.revision or args.revision == ref["revision"])):
                    hits.append(ref | {"claimIds": claims, "readSource": command(ref)})
            result = {"schemaVersion": 1, "runtime": counts["runtime"], "total": len(hits),
                      "offset": args.offset, "records": hits[args.offset:args.offset + args.limit]}
        print(source.encode(result).decode(), end="")
        return 1 if args.action == "refs" and not result["records"] else 0
    except (OSError, ValueError, KeyError, TypeError, subprocess.CalledProcessError) as error:
        print(source.encode({"status": "stale-or-invalid", "error": str(error)}).decode(), end="")
        return 3
