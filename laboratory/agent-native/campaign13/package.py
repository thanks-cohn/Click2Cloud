"""Usage from repository root: python package.py /path/to/built-upstream/dist"""

import hashlib
import json
import subprocess
import sys
import zipfile
from pathlib import Path
from fixtures import inspect
from sites import HERE
from evidence import digest

root = HERE.parents[2]
evidence = HERE.parent / "evidence/campaign-xiii"
dist = root / "redown-mini/dist"


def build(site):
    pin = json.loads((HERE / "site-pin.json").read_bytes())
    if inspect(site) != pin:
        raise ValueError("SITE_MISMATCH")
    receipt = json.loads((dist / "build-receipt.json").read_bytes())
    if receipt["git"]["dirty"] or receipt["version"] != "0.1.10":
        raise ValueError("BUILD_DIRTY")
    files = {}

    def add(path, name=None):
        if path.is_symlink() or not path.is_file():
            raise ValueError("MISSING_FILE")
        files[name or path.relative_to(root).as_posix()] = path

    for row in receipt["members"]:
        path = dist / "unpacked" / row["path"]
        if digest(path) != row["sha256"]:
            raise ValueError("MEMBER")
        add(path, "redown-mini/src/" + row["path"])
    for name in subprocess.check_output(
        ["git", "ls-files", "--", "laboratory/agent-native/campaign13"],
        cwd=root,
        text=True,
    ).splitlines():
        add(root / name)
    for name in pin["files"]:
        add(site / name, "laboratory/agent-native/campaign13/site/" + name)
    for name in ["launch.sh", "launch.cmd", "README.md"]:
        add(HERE / name, name)
    add(root / "tests/fixtures/images/picture.png")
    dep = Path(sys.argv[2])
    if json.loads((dep / "package.json").read_bytes())["version"] != "6.2.4":
        raise ValueError("TEST_DEPENDENCY")
    for path in [
        dep / "LICENSE",
        dep / "package.json",
        *(dep / "build/cjs").rglob("*"),
    ]:
        if path.is_file():
            add(path, "node_modules/fake-indexeddb/" + path.relative_to(dep).as_posix())
    add(dist / "build-receipt.json", "build-receipt.json")
    add(root / "laboratory/CODEX_CAMPAIGN_XIII_PHYSICAL_TELEMETRY.md")
    add(HERE.parent / "campaign11/physical.py")
    for f in (HERE.parent / "campaign12").glob("*.test.mjs"):
        add(f)
    add(evidence / "handoff.jsonl")
    for f in (HERE.parent / "campaign12/fixtures").glob("*.json"):
        add(f)
    for name in [
        "quiet.json",
        "next.json",
        "refresh.json",
        "generated.json",
        "fanout.json",
        "quiet-arms.json",
        "benchmark.jsonl",
        "pressure-before.jsonl",
        "base.log",
        "tests.log",
        "python.log",
        "installed.json",
        "shelf.json",
        "ui.json",
        "search.json",
    ]:
        add(evidence / name)
    for f in (evidence / "example-synthetic").iterdir():
        add(f)
    identity = dict(
        schemaVersion=1,
        version=receipt["version"],
        source=receipt["git"]["revision"],
        site=pin["revision"],
        files={name: digest(path) for name, path in sorted(files.items())},
    )
    archive = evidence / "redown-mini-0.1.10-regression-kit.zip"
    with zipfile.ZipFile(archive, "w") as out:

        def put(name, blob):
            info = zipfile.ZipInfo(name)
            info.external_attr = (0o100755 if name.endswith(".sh") else 0o100644) << 16
            out.writestr(
                info, blob, compress_type=zipfile.ZIP_DEFLATED, compresslevel=6
            )

        for name, f in sorted(files.items()):
            put(name, f.read_bytes())
        put("kit.json", json.dumps(identity, indent=2).encode())
    with zipfile.ZipFile(archive) as z:
        assert z.testzip() is None
        for name, h in identity["files"].items():
            if hashlib.sha256(z.read(name)).hexdigest() != h:
                raise ValueError("ARCHIVE_MISMATCH")
    print(archive.name, archive.stat().st_size, digest(archive))


if __name__ == "__main__":
    build(Path(sys.argv[1]))
