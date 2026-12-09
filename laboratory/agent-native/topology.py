"""Validate reviewed source relationships and derive bounded dependency paths."""

from collections import defaultdict, deque
import csv
import json
from pathlib import Path, PurePosixPath
import posixpath
import re
import subprocess

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
DATA = HERE / "topology.json"
PIN = "deadeed78990e575a176eb30af06b02936d2f271"
KINDS = {"imports", "invokes", "dispatches", "reads", "writes", "participates", "verifies", "unknown"}
RUNTIME_ROOTS = ("src/", "extension/", "right2cloud-module/src/")
RELATIVE_IMPORT = re.compile(r"""['"](\.[^'"]+)['"];?\s*$""")
STATE_BINDING = re.compile(r"""const (\w+)=['"]([^'"]+)['"]""")
STATE_ACCESS = {"reads": r"storage\.get\((\w+)\)", "writes": r"storage\.set\(\{\[(\w+)\]"}


def load():
    data = json.loads(DATA.read_text(encoding="utf-8"))
    # Keep historical consumers and claim hashes on their original schema and revision.
    return {key: value for key, value in data.items() if key not in {"graft3", "graft4", "campaign-i2"}}


def edge_key(edge):
    return edge["actor"], edge["kind"], edge["object"]


def is_source(value):
    return (isinstance(value, str) and value.startswith(RUNTIME_ROOTS)
            and posixpath.normpath(value) == value and "\\" not in value)


def subject_ids():
    with (HERE / "state.tsv").open(encoding="utf-8", newline="") as file:
        states = {"state:" + row["id"] for row in csv.DictReader(file, delimiter="\t")}
    operations = json.loads((HERE / "access-map.json").read_text(encoding="utf-8"))["entries"]
    return states | {"operation:" + entry["id"] for entry in operations}


def direction_valid(actor, kind, obj, subjects, probes):
    if kind in {"imports", "invokes", "dispatches"}:
        return is_source(actor) and is_source(obj)
    if kind in {"reads", "writes"}:
        return is_source(actor) and obj.startswith("state:") and obj in subjects
    if kind == "participates":
        return actor.startswith("operation:") and actor in subjects and is_source(obj)
    if kind == "verifies":
        return actor in probes and obj.startswith("operation:") and obj in subjects
    return is_source(actor) and not is_source(obj) and obj not in subjects


def witness_lines(edge, errors, files, root, probes):
    locators = edge["witnesses"]
    if not isinstance(locators, list) or not locators:
        errors.append(f"{edge_key(edge)}: missing source witness")
        return []
    lines = []
    for item in locators:
        if not isinstance(item, list) or len(item) != 3:
            errors.append(f"{edge_key(edge)}: expected [file, line, literal]")
            continue
        path, number, literal = item
        if (not isinstance(path, str) or not (is_source(path) or path in probes) or type(number) is not int or number < 1
                or not isinstance(literal, str) or not literal.strip()
                or not (root / path).is_file()):
            errors.append(f"{edge_key(edge)}: invalid locator {item!r}")
            continue
        if path not in files:
            files[path] = (root / path).read_text(encoding="utf-8").splitlines()
        source = files[path]
        if number > len(source) or literal not in source[number - 1]:
            errors.append(f"{edge_key(edge)}: missing literal at {path}:{number}")
            continue
        lines.append((path, source[number - 1]))
    return lines


def state_access_valid(kind, key, actor, lines):
    source = [line for path, line in lines if path == actor]
    names = {match[1] for line in source if (match := STATE_BINDING.search(line)) and match[2] == key}
    if names:
        accesses = [re.search(STATE_ACCESS[kind], line) for line in source if not STATE_BINDING.search(line)]
        return bool(accesses) and all(match and match[1] in names for match in accesses)
    quote = """['"]"""
    quoted = quote + re.escape(key) + quote
    patterns = {
        "reads": (r"\b\w+\.state\.get\(" + quoted,
                  r"chrome\.storage\.local\.get\((?:" + quoted + r"|\[[^\]]*" + quoted + r"[^\]]*\])"),
        "writes": (r"\b\w+\.state\.(?:put|add)\(\{id:" + quoted,
                   r"chrome\.storage\.local\.set\(\{" + re.escape(key) + r":"),
    }
    return any(re.search(pattern, line) for line in source for pattern in patterns[kind])


def validate(graph, root=ROOT):
    if not isinstance(graph, dict) or set(graph) != {"runtimeRevision", "edges", "claims"}:
        return ["topology: invalid envelope"]
    if graph["runtimeRevision"] != PIN:
        return ["topology: stale runtime revision"]
    if not isinstance(graph["edges"], list) or not isinstance(graph["claims"], list):
        return ["topology: invalid edge or claim collection"]
    from claims import PROBES

    probes = {probe["script"] for probe in PROBES.values()}
    subjects, files, seen, errors = subject_ids(), {}, set(), []
    for edge in graph["edges"]:
        if (not isinstance(edge, dict) or set(edge) != {"actor", "kind", "object", "witnesses"}
                or any(not isinstance(edge[key], str) or not edge[key] for key in ("actor", "kind", "object"))):
            errors.append("topology: malformed edge")
            continue
        actor, kind, obj = key = edge_key(edge)
        if kind not in KINDS or actor == obj or not direction_valid(actor, kind, obj, subjects, probes):
            errors.append(f"{key}: invalid direction or endpoint")
            continue
        if key in seen:
            errors.append(f"{key}: duplicate relationship")
        seen.add(key)
        lines = witness_lines(edge, errors, files, root, probes)
        primary = obj if kind == "participates" else actor
        if not lines or lines[0][0] != primary:
            errors.append(f"{key}: primary witness must belong to {primary}")
        if kind == "imports" and lines:
            match = RELATIVE_IMPORT.search(lines[0][1])
            if not match or posixpath.normpath(str(PurePosixPath(actor).parent / match[1])) != obj:
                errors.append(f"{key}: import does not resolve to object")
        if kind in STATE_ACCESS and lines and not state_access_valid(kind, obj.removeprefix("state:"), actor, lines):
            errors.append(f"{key}: storage witness has the wrong direction or key")
    runtime_paths = {p for p in files if is_source(p)}
    runtime_paths.update(node for actor, _, obj in seen for node in (actor, obj) if is_source(node))
    if runtime_paths:
        result = subprocess.run(["git", "diff", "--quiet", PIN, "--", *sorted(runtime_paths)],
                                cwd=root, check=False, capture_output=True)
        if result.returncode:
            errors.append("topology: witness runtime differs from pin or could not be compared")
        inventory = subprocess.run(["git", "ls-tree", "-r", "--name-only", PIN, "--", *sorted(runtime_paths)],
                                   cwd=root, check=False, capture_output=True, text=True)
        if inventory.returncode or runtime_paths - set(inventory.stdout.splitlines()):
            errors.append("topology: runtime endpoint missing from pinned Git tree")
    return errors + validate_claims(graph["claims"], seen)


def validate_claims(claims, edges):
    from claims import OBLIGATIONS, PROBES, canonical

    errors, seen = [], set()
    for claim in claims:
        if (not isinstance(claim, dict)
                or set(claim) != {"id", "subject", "tier", "oracle", "expected", "requires"}
                or any(not isinstance(claim[key], str) or not claim[key]
                       for key in ("id", "subject", "tier", "oracle"))
                or not isinstance(claim["expected"], dict)):
            errors.append("topology: malformed claim or asserted result")
            continue
        key = claim["id"]
        if key in seen or key not in OBLIGATIONS:
            errors.append(f"{key}: duplicate or unknown claim")
            continue
        seen.add(key)
        subject, oracle, test_id, fields = OBLIGATIONS[key]
        if ((claim["subject"], claim["tier"], claim["oracle"]) != (subject, "controlled", oracle)
                or (PROBES[test_id]["script"], "verifies", subject) not in edges
                or set(claim["expected"]) != set(fields)):
            errors.append(f"{key}: invalid claim authority, oracle, subject or expected fields")
        try:
            canonical(claim["expected"])
        except (ValueError, TypeError):
            errors.append(f"{key}: invalid JSON expectation")
        requirements = claim["requires"]
        if (not isinstance(requirements, list) or not requirements
                or any(not isinstance(item, list) or len(item) != 3
                       or not all(isinstance(part, str) for part in item)
                       or tuple(item) not in edges for item in requirements)):
            errors.append(f"{key}: missing required relationship")
    if seen != set(OBLIGATIONS):
        errors.append("topology: registered claim missing")
    return errors


def describe(graph, origin, direction, depth, offset, limit):
    """Follow either prerequisite or dependent paths, keeping parallel direct edges."""
    nodes, links, unknown = set(), {"dependencies": defaultdict(list), "dependents": defaultdict(list)}, defaultdict(list)
    for edge in sorted(graph["edges"], key=edge_key):
        actor, kind, obj = edge_key(edge)
        nodes.add(actor)
        if kind == "unknown":
            unknown[actor].append(edge)
            continue
        nodes.add(obj)
        dependent, dependency = (obj, actor) if kind == "writes" else (actor, obj)
        links["dependencies"][dependent].append((dependency, edge))
        links["dependents"][dependency].append((dependent, edge))
    if origin not in nodes and origin not in graph.get("nodeIds", ()):
        return None

    rows, boundaries, depth_cut = [], {}, False
    directions = links if direction == "both" else (direction,)
    for name in directions:
        seen = {origin}
        queue = deque([(origin, [])])
        while queue:
            node, path = queue.popleft()
            for edge in unknown[node]:
                boundaries[edge_key(edge)] = edge
            for other, edge in links[name][node]:
                if len(path) == depth:
                    depth_cut |= other not in seen
                    continue
                if other == origin or (path and other in seen):
                    continue
                next_path = [*path, other]
                rows.append({"direction": name, "path": next_path, "edge": edge})
                if other not in seen:
                    seen.add(other)
                    queue.append((other, next_path))
    # Unknowns are first-class paged results, rather than an unbounded side channel.
    rows.extend({"direction": "unknown", "edge": edge} for edge in boundaries.values())
    return {"origin": origin, "depth": depth, "depthBound": depth_cut, "offset": offset,
            "total": len(rows), "unknownCount": sum(edge.get("siteCount", 1) for edge in boundaries.values()), "truncated": offset + limit < len(rows),
            "records": rows[offset:offset + limit]}


def changes_from_git(output):
    fields = iter(output.split("\0")[:-1])
    changes = []
    for status in fields:
        path = next(fields)
        if status[0] in {"R", "C"}:
            changes.append({"kind": status, "oldPath": path, "newPath": next(fields)})
        elif status == "A":
            changes.append({"kind": status, "newPath": path})
        elif status == "D":
            changes.append({"kind": status, "oldPath": path})
        else:
            changes.append({"kind": status, "oldPath": path, "newPath": path})
    return changes


def project_changes(graph, changes, depth):
    """Keep physical path operations distinct from possible dependent reach."""
    for change in changes:
        if "oldPath" not in change or change["kind"].startswith("C"):
            yield change | {"scope": "new-path"}
            continue
        if graph is None:
            yield change | {"scope": "inapplicable"}
            continue
        lookup = describe(graph, change["oldPath"], "dependents", depth, 0, len(graph["edges"]))
        if lookup is None:
            yield change | {"scope": "unreviewed"}
            continue
        paths = {}
        for row in lookup["records"]:
            if row["direction"] == "dependents":
                path = row["path"]
                paths.setdefault(path[-1], {"path": path, "reason": row["edge"]["kind"]})
        yield change | {"scope": "reviewed", "possibleDependents": list(paths.values()),
                        "depthBound": lookup["depthBound"], "unknownCount": lookup["unknownCount"]}
