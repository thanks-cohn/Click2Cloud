"""Assemble both archives from Git objects, including the pinned XIII test library."""

import hashlib, io, json, subprocess, sys, zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
LAB = "laboratory/agent-native/"
HERE = LAB + "campaign13/"
OUT = ROOT / LAB / "evidence/source-acquisition-parity"


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def encode(obj):
    return (json.dumps(obj, indent=2) + "\n").encode()


def build(destination, rev="HEAD"):
    source = git("rev-parse", rev + "^{commit}").decode().strip()

    def blob(path):
        return git("show", source + ":" + path)

    names = (
        git(
            "ls-tree",
            "-r",
            "--name-only",
            source,
            "--",
            HERE,
            LAB + "campaign12",
            "redown-mini/src",
        )
        .decode()
        .splitlines()
    )
    files = {
        n: blob(n)
        for n in names
        if n.startswith((HERE, "redown-mini/src/", LAB + "campaign12/fixtures/"))
        or n.endswith(".test.mjs")
    }
    for n in [
        # Base source comparison used by source.test.mjs, kit side only.
        "src/basic/lib/source.js",
        "src/basic/lib/common.js",
        "src/basic/lib/preview.mjs",
        "src/basic/save-protocol.mjs",
        "src/explorer/image-preview.mjs",
        "src/explorer/file-api.mjs",
        "right2cloud-module/src/public-address.mjs",
        LAB + "campaign11/physical.py",
        LAB + "evidence/campaign-xiii/quiet.json",
        LAB + "DIAGNOSTICS-EXPORT-REQUEST.md",
        LAB + "evidence/simplify4gui/build-receipt.json",
        LAB + "evidence/diagnostics-export/instrument-receipt.json",
        LAB + "evidence/diagnostics-export/build-receipt.json",
        LAB + "RESEARCH-ISOLATION-REQUEST.md",
        LAB + "ONEDRIVE-EXTRACTION-REQUEST.md",
        LAB + "evidence/onedrive/KNOWLEDGE.md",
        LAB + "evidence/dropbox/KNOWLEDGE.md",
        "tests/fixtures/images/picture.png",
        "redown-mini/build.mjs",
        "redown-mini/package.py",
    ]:
        files[n] = blob(n)
    files[LAB + "campaign12/fixtures/regular-92e7c980.json"] = git(
        "show", "92e7c980afa7925f8c452aa9ef1b15cee567154e:extension/manifest.json"
    )
    for n in ["launch.cmd", "launch.sh", "README.md", "PARITY.md", "INSTRUMENT.md"]:
        files[n] = files[HERE + n]
    receipt = files["build-receipt.json"] = blob(
        LAB + "evidence/source-acquisition-parity/build-receipt.json"
    )
    build = json.loads(receipt)
    extension = {
        n.removeprefix("redown-mini/src/"): b
        for n, b in files.items()
        if n.startswith("redown-mini/src/")
    }
    if {n: sha(b) for n, b in extension.items()} != {
        r["path"]: r["sha256"] for r in build["members"]
    }:
        raise ValueError("BUILD_MISMATCH")
    parent = blob(LAB + "evidence/campaign-xiii/redown-mini-0.1.10-regression-kit.zip")
    if (
        sha(parent)
        != "4d19d0d0f151c4531045b9eacb19018e7efd16b8c3581ee76c6c275d9e0ea286"
    ):
        raise ValueError("PARENT_ARCHIVE")
    with zipfile.ZipFile(io.BytesIO(parent)) as z:
        for n in z.namelist():
            if n.startswith("node_modules/fake-indexeddb/"):
                files[n] = z.read(n)
    site = json.loads(files[HERE + "photo-cloudflare.json"])
    version = json.loads(extension["manifest.json"])["version"]
    kit = files[HERE + "plan14.py"].decode().split('KIT = "')[1].split('"')[0]
    identity = dict(
        schemaVersion=1,
        version=kit,
        extension=version,
        source=source,
        site=site["revision"],
        website=site["url"],
        buildHash=sha(receipt),
        expectedRelease=site["releaseSha256"],
        files={n: sha(b) for n, b in sorted(files.items())},
    )
    files["kit.json"] = encode(identity)
    destination.mkdir(parents=True, exist_ok=True)

    def save(name, data):
        path = destination / name
        if path.exists():
            if path.read_bytes() != data:
                raise ValueError(
                    f"Existing artifact differs, use another directory: {name}"
                )
        else:
            with path.open("xb") as f:
                f.write(data)
        return dict(file=name, sha256=sha(data), bytes=len(data))

    def archive(name, entries):
        if len({n.lower() for n in entries}) != len(entries):
            raise ValueError("CASE_COLLISION")
        buffer = io.BytesIO()
        with zipfile.ZipFile(buffer, "w") as z:
            for n, b in sorted(entries.items()):
                info = zipfile.ZipInfo(n)
                info.create_system = 3
                info.external_attr = (0o100755 if n.endswith(".sh") else 0o100644) << 16
                z.writestr(
                    info,
                    b,
                    compress_type=(
                        zipfile.ZIP_STORED
                        if entries is extension
                        else zipfile.ZIP_DEFLATED
                    ),
                    compresslevel=6,
                )
        with zipfile.ZipFile(buffer) as z:
            if z.testzip() or any(z.read(n) != b for n, b in entries.items()):
                raise ValueError("ARCHIVE_CORRUPT")
        return save(name, buffer.getvalue())

    results = [
        archive(f"redown-mini-{version}-unpacked.zip", extension),
        archive(f"redown-mini-{kit}-research-kit.zip", files),
    ]
    manifest = dict(
        source=source,
        kit=kit,
        extension=version,
        extensionId=build["extensionId"],
        site=site["revision"],
        website=site["url"],
        buildHash=sha(receipt),
        artifacts=results,
    )
    records = results + [
        save("manifest.json", encode(manifest)),
        save("build-receipt.json", receipt),
    ]
    save(
        "SHA256SUMS", "".join(f"{r['sha256']}  {r['file']}\n" for r in records).encode()
    )
    print(json.dumps(manifest, indent=2))


if __name__ == "__main__":
    build(
        Path(sys.argv[1]) if len(sys.argv) > 1 else OUT,
        sys.argv[2] if len(sys.argv) > 2 else "HEAD",
    )
