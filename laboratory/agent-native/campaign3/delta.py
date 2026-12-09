"""NUL-safe full net Git coverage for the standing Base v4 ratchet."""

from collections import Counter
from hashlib import sha256
import re

from campaign2 import extract
from campaign3 import pins
import source_index as source

OPTIONS = ("--no-ext-diff", "--no-textconv", "-M", "-C", "--find-copies-harder", "-l5000")
HEADER = re.compile(rb"^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@", re.MULTILINE)


def short_id(parts):
    return sha256(source.encode(parts)).hexdigest()[:22]


def inventory(before, after, families):
    left, right = extract.inventory(before), extract.inventory(after)
    arguments = (*OPTIONS, before, after)
    raw = iter(source.git("diff", "--raw", "--no-abbrev", "-z", *arguments, root=source.ROOT).split(b"\0"))
    patch = source.git("diff", "--patch", "--unified=0", "--no-color", *arguments, root=source.ROOT)
    sections = iter(re.split(rb"(?m)^diff --git ", patch)[1:])
    stat = iter(source.git("diff", "--numstat", "-z", *arguments, root=source.ROOT).split(b"\0"))
    result = []
    protected = tuple(item.rstrip("/") + "/" for item in pins.SCOPE)
    for entry in raw:
        if not entry:
            break
        old_mode, new_mode, old_blob, new_blob, status = entry[1:].decode().split(" ")
        old = next(raw).decode()
        new = next(raw).decode() if status[0] in "RC" else old
        adds, deletes, stat_path = next(stat).split(b"\t", 2)
        stat_paths = [stat_path.decode()] if stat_path else [next(stat).decode(), next(stat).decode()]
        if stat_paths != ([old, new] if status[0] in "RC" else [new]):
            raise ValueError("Raw and numstat diff paths disagree")
        section = next(sections)
        old, new = (None if status[0] == "A" else old), (None if status[0] == "D" else new)
        for path, mode, blob, tree in ((old, old_mode, old_blob, left), (new, new_mode, new_blob, right)):
            if path and tree[path][:3:2] != (mode, blob):
                raise ValueError("Diff and tree identity disagree for " + path)
        matched = [family["id"] for family in families if not family.get("negative") and any(
            path in family["paths"] or any(path.startswith(prefix) for prefix in family["prefixes"])
            for path in (old, new) if path)]
        unit = short_id([old, new])
        spans = []
        shipping = any(path and (path in pins.SCOPE or path.startswith(protected)) for path in (old, new))
        generated = any(path and ("/evidence/" in path or "/views/" in path or path.startswith("laboratory/agent-native/Script_belongs_here"))
                        for path in (old, new))
        kind = "unresolved-mechanism" if shipping else "derived-output" if generated else "unreviewed-nonshipping"
        mechanical = bool(old and new and old_blob == new_blob)
        for match in HEADER.finditer(section):
            numbers = [int(value or b"1") for value in match.groups()]
            content_start = section.index(b"\n", match.end()) + 1
            next_header = HEADER.search(section, content_start)
            content = section[content_start:next_header.start() if next_header else len(section)]
            spans.append({"id": "hunk:" + short_id([unit, sha256(content).hexdigest(), len(spans)]),
                          "old": numbers[:2], "new": numbers[2:],
                          "classification": kind})
        if adds != b"-" and [sum(span[side][1] for span in spans) for side in ("new", "old")] != [int(adds), int(deletes)]:
            raise ValueError("Numstat and exact hunk line counts disagree for " + (new or old))
        result.append({"id": "delta:" + unit, "status": status, "oldPath": old, "newPath": new,
                       "oldBlob": old_blob if old else None, "newBlob": new_blob if new else None,
                       "oldMode": old_mode if old else None, "newMode": new_mode if new else None,
                       "classification": "byte-identical-metadata" if mechanical else
                           "binary-or-opaque" if adds == b"-" else
                           "empty-or-metadata" if not spans else
                           kind,
                       "families": matched, "hunks": spans})
    if next(sections, None) is not None or next(stat, b""):
        raise ValueError("Unmatched patch or numstat records")
    return result


def summary(before, after, rows):
    return {"before": before, "after": after,
            "trees": [source.git("rev-parse", revision + "^{tree}").decode().strip() for revision in (before, after)],
            "paths": len(rows), "hunks": sum(len(row["hunks"]) for row in rows),
            "pathClasses": dict(Counter(row["classification"] for row in rows)),
            "statuses": dict(Counter(row["status"][0] for row in rows)),
            "hunkClasses": dict(Counter(hunk["classification"] for row in rows for hunk in row["hunks"])),
            "familyLinkedPaths": sum(bool(row["families"]) for row in rows),
            "inventorySha256": sha256(source.encode(rows)).hexdigest()}


def dispositions(before, after):
    def key(row):
        return row["newPath"] if row["newPath"] is not None else row["oldPath"]

    left = {key(row): row for row in before}
    right = {key(row): row for row in after}
    return {"carried": sorted(path for path in left.keys() & right.keys() if left[path] == right[path]),
            "changed": sorted(path for path in left.keys() & right.keys() if left[path] != right[path]),
            "introduced": sorted(right.keys() - left.keys()), "noLongerInNetDelta": sorted(left.keys() - right.keys())}


def assert_base():
    if (source.git("cat-file", "-t", "base-v4").strip() != b"tag"
            or source.git("rev-parse", "base-v4").decode().strip() != pins.BASE_TAG
            or source.identity(source.ROOT, "base-v4") != pins.BASE
            or source.git("rev-parse", pins.BASE + "^{tree}").decode().strip() != pins.BASE_TREE):
        raise ValueError("Base v4 does not match the owner pin")
