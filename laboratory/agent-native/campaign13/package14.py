"""Deterministic kit from tracked sources and verified Campaign XIII test dependency."""

from pathlib import Path
import csv, hashlib, json, subprocess, sys, zipfile
from sites import HERE
from photos import PIN
from plan14 import KIT

ROOT = HERE.parents[2]
OUT = HERE.parent / "evidence/campaign-xiv"
PARENT = HERE.parent / "evidence/campaign-xiii"


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT, text=True).strip()


def build(destination):
    if git("status", "--porcelain", "--untracked-files=no"):
        raise ValueError("DIRTY_BUILD")
    files = {}

    def add(path, key=None):
        if path.is_symlink() or not path.is_file():
            raise ValueError("MEMBER")
        files[key or path.relative_to(ROOT).as_posix()] = path.read_bytes()

    for name in git(
        "ls-files", "--", str(HERE), str(ROOT / "redown-mini/src")
    ).splitlines():
        add(ROOT / name)
    for path in (HERE.parent / "campaign12").glob("*.test.mjs"):
        add(path)
    for path in (HERE.parent / "campaign12/fixtures").glob("*.json"):
        add(path)
    for name in [
        "build-receipt.json",
        "quiet.json",
        *{
            r["evidence"]
            for r in csv.DictReader((HERE / "coverage.tsv").open(), delimiter="\t")
        },
    ]:
        add(PARENT / name)
    add(PARENT / "build-receipt.json", "build-receipt.json")
    add(HERE.parent / "campaign11/physical.py")
    add(HERE.parent / "CAMPAIGN-XIV-REQUEST.md")
    add(ROOT / "tests/fixtures/images/picture.png")
    for n in ("launch.cmd", "launch.sh"):
        add(HERE / n, n)
    files["README.md"] = (
        b"# ReDown Mini research kit 0.1.11\n\n[Start here](laboratory/agent-native/campaign13/README.md). Run launch.cmd in this directory. Keep the existing 0.1.10 extension. Windows qualification is open.\n"
    )
    archive = PARENT / "redown-mini-0.1.10-regression-kit.zip"
    if (
        hashlib.file_digest(archive.open("rb"), "sha256").hexdigest()
        != "4d19d0d0f151c4531045b9eacb19018e7efd16b8c3581ee76c6c275d9e0ea286"
    ):
        raise ValueError("PARENT_ARCHIVE")
    with zipfile.ZipFile(archive) as z:
        for key in z.namelist():
            if key.startswith("node_modules/fake-indexeddb/"):
                files[key] = z.read(key)
    if len(set(k.lower() for k in files)) != len(files):
        raise ValueError("CASE_COLLISION")
    identity = dict(
        schemaVersion=1,
        version=KIT,
        extension="0.1.10",
        source=git("rev-parse", "HEAD"),
        site=PIN["revision"],
        expectedRelease=PIN["releaseSha256"],
        files={n: hashlib.sha256(b).hexdigest() for n, b in sorted(files.items())},
    )
    for member in json.loads(files["build-receipt.json"])["members"]:
        if identity["files"]["redown-mini/src/" + member["path"]] != member["sha256"]:
            raise ValueError("EXTENSION_CHANGED")
    files["kit.json"] = (json.dumps(identity, indent=2) + "\n").encode()
    destination.mkdir(parents=True, exist_ok=True)
    path = destination / ("redown-mini-" + KIT + "-research-kit.zip")
    with zipfile.ZipFile(path, "w") as z:
        for name, b in sorted(files.items()):
            info = zipfile.ZipInfo(name)
            info.external_attr = (0o100755 if name.endswith(".sh") else 0o100644) << 16
            z.writestr(info, b, compress_type=zipfile.ZIP_DEFLATED, compresslevel=6)
    with zipfile.ZipFile(path) as z:
        if z.testzip() or any(z.read(n) != b for n, b in files.items()):
            raise ValueError("ARCHIVE_CORRUPT")
    print(
        json.dumps(
            dict(
                file=path.name,
                source=identity["source"],
                size=path.stat().st_size,
                members=len(files),
                sha256=hashlib.sha256(path.read_bytes()).hexdigest(),
            )
        )
    )


if __name__ == "__main__":
    build(Path(sys.argv[1]) if len(sys.argv) > 1 else OUT)
