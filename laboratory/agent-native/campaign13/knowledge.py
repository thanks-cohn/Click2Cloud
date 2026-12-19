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
    from routes import ROUTES, PROVIDERS, VERSION
    from dataclasses import asdict

    capabilities = json.loads(
        json.dumps(
            dict(
                version=VERSION,
                providers=PROVIDERS,
                routes=[asdict(r) for r in ROUTES.values()],
            )
        )
    )
    sections = json.loads((here / "requirements14.json").read_bytes())
    if [item["section"] for item in sections] != list(range(1, 18)):
        raise ValueError("Requirements inventory")
    for item in sections:
        for file in item["sources"] + [item["evidence"], item["test"]]:
            if not (here / file).is_file():
                raise ValueError("Missing reference " + file)
        if not item["open"] or not item["owner"]:
            raise ValueError("Missing ownership")
    for row in coverage:
        if (
            not row["xivTier"]
            or not row["xivPrerequisite"]
            or not (here / row["xivEvidence"]).exists()
        ):
            raise ValueError("Coverage gap")
    for name in ["README.md", "AUDIT.md"]:
        for target in re.findall(r"\]\(([^)]+)\)", (here / name).read_text()):
            if (
                not target.startswith("https://")
                and not (here / target.split("#")[0]).is_file()
            ):
                raise ValueError("Missing link " + target)
    return dict(
        schemaVersion=1,
        version="0.1.20",
        extension="0.1.17",
        requirements=sections,
        capabilities=capabilities,
        cases=[
            dict(
                id="native-source",
                tier="physical Local and controlled transport",
                result="PARTIAL",
                test="source.test.mjs + test_campaigns.py",
                evidence="PARITY.md",
            ),
            dict(
                id="A14",
                tier="physical",
                result="BLOCKED",
                test="test_smoke_two_complete",
                evidence="AUDIT.md",
            ),
        ],
        acquired="2026-12-16",
        files=rows,
        producers=producers,
        coverage=coverage,
    )


def lookup(term):
    data = json.loads(index.read_bytes())
    if not term or len(term) > 100:
        raise ValueError("QUERY")
    key = term.casefold()
    found = []
    for group in ("coverage", "producers", "requirements", "cases"):
        found.extend(
            r
            for r in data[group]
            if key in json.dumps(r).casefold()
            or group == "requirements"
            and key == "section " + str(r["section"])
        )
    for row in data["capabilities"]["routes"]:
        if key in json.dumps(row).casefold():
            found.append(row)
    for row in data["files"]:
        symbols = {
            name: lines
            for name, lines in row["symbols"].items()
            if key in name.casefold()
        }
        if symbols or key in row["path"].casefold():
            found.append(dict(path=row["path"], symbols=symbols))
    for name in ("README.md", "AUDIT.md", "KNOWLEDGE.md", "PARITY.md"):
        found.extend(
            line
            for line in (here / name).read_text().splitlines()
            if key in line.casefold()
        )
    return found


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
        for item in lookup(term):
            print(json.dumps(item, ensure_ascii=True))
