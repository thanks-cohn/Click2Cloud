"""Regenerate only after reviewing the associated handbook delta."""

import csv
import json
import re
import sys
import hashlib
from pathlib import Path

here = Path(__file__).resolve().parent
index = here / "knowledge.json"
root = here.parents[2]
src = root / "redown-mini/src"


def inventory():
    rows = []
    for folder, prefix in [(src, "redown-mini/src"), (here, "campaign13")]:
        for path in sorted(folder.glob("*")):
            if (
                path.suffix
                not in {
                    ".mjs",
                    ".json",
                    ".md",
                    ".css",
                    ".html",
                    ".py",
                    ".sh",
                    ".cmd",
                    ".txt",
                    ".tsv",
                }
                or path == index
            ):
                continue
            data = path.read_bytes()
            lines = data.decode().splitlines()
            symbols = {}
            for n, line in enumerate(lines, 1):
                for match in re.findall(
                    r"(?:function |def |class )([\w$]+)|(?:emit|record|trace)\(['\"]([\w.-]+)|['\"]([A-Z]+_[A-Z_0-9]+)['\"]",
                    line,
                ):
                    symbols.setdefault("".join(match), []).append(n)
            rows.append(
                dict(
                    path=prefix + "/" + path.name,
                    sha256=hashlib.sha256(data).hexdigest(),
                    lines=len(lines),
                    symbols=symbols,
                )
            )
    with (here / "coverage.tsv").open() as f:
        coverage = list(csv.DictReader(f, delimiter="\t"))
    if [r["id"] for r in coverage] != ["J%02d" % n for n in range(42)]:
        raise ValueError("Journey inventory")
    for r in coverage:
        for name in ("module", "check"):
            if not any(
                (folder / r[name]).is_file()
                for folder in (here, src, here.parent / "campaign12")
            ):
                raise ValueError(r)
        if not r["open"]:
            raise ValueError("Missing disposition")
    recorder = (src / "recorder.mjs").read_text()
    detail = set(
        re.findall(
            "'([a-z.]+)'", recorder.split("const detail = new Set([")[1].split("]);")[0]
        )
    )
    producers = []
    for path in sorted(src.glob("*.mjs")):
        text = path.read_text()
        for match in re.finditer(
            r"(?:emit|event)\(\s*'([a-z]+)',\s*'([a-z.]+)'|observe\('([a-z.]+)'", text
        ):
            producer = match[1] or "browser"
            phase = match[2] or match[3]
            producers.append(
                dict(
                    id=producer + "." + phase,
                    phase=phase,
                    producer=producer,
                    source=path.name,
                    line=text[: match.start()].count("\n") + 1,
                    mode="heavy" if phase in detail else "both",
                )
            )
    # Stop and expiry share the same conditional emitter.
    for phase in ("stop", "expiry"):
        producers.append(
            dict(
                id="recorder." + phase,
                producer="recorder",
                phase=phase,
                mode="both",
                source="recorder.mjs",
                line=next(
                    n for n, l in enumerate(recorder.splitlines(), 1) if "'expiry'" in l
                ),
            )
        )
    if detail - {p["phase"] for p in producers}:
        raise ValueError("Unmapped heavy producer")
    return dict(
        schemaVersion=1,
        version="0.1.10",
        acquired="2026-12-12",
        files=rows,
        producers=producers,
        coverage=coverage,
    )


if __name__ == "__main__":
    term = " ".join(sys.argv[1:])
    if term == "--write":
        index.write_text(json.dumps(inventory(), indent=1) + "\n")
    elif term == "--check":
        if json.loads(index.read_text()) != inventory():
            sys.exit(
                "Stale source or missing knowledge. Review handbook and regenerate."
            )
        for item in inventory()["coverage"]:
            if not (
                here.parent / "evidence/campaign-xiii" / item["evidence"]
            ).is_file():
                sys.exit("Missing evidence " + item["evidence"])
    else:
        data = json.loads(index.read_text())
        for row in data["coverage"] + data["producers"]:
            if term.lower() in json.dumps(row).lower():
                print(json.dumps(row))
        for row in data["files"]:
            if term.lower() in json.dumps(row).lower():
                print(
                    row["path"],
                    {
                        k: v
                        for k, v in row["symbols"].items()
                        if term.lower() in k.lower()
                    },
                )
        for line in (here / "KNOWLEDGE.md").read_text().splitlines():
            if term.lower() in line.lower():
                print(line)
