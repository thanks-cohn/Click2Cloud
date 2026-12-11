"""Create and independently verify the deterministic ReDown-Mini unpacked ZIP."""

from hashlib import sha256
import json
import os
import sys
from pathlib import Path
from tempfile import NamedTemporaryFile
from zipfile import ZIP_STORED, ZipFile, ZipInfo

DIST = Path(__file__).resolve().parent / "dist"


def digest(content):
    return sha256(content).hexdigest()


def package(registered=False):
    dist = DIST / "registered" if registered else DIST
    receipt = json.loads((dist / "build-receipt.json").read_bytes())
    profile = "registered" if registered else "unregistered"
    if receipt["profile"] != profile:
        raise ValueError("Unexpected build profile")
    members = receipt["members"]
    expected = {row["path"]: row for row in members}
    source = dist / "unpacked"
    if len(expected) != len(members) or sorted(expected) != sorted(path.name for path in source.iterdir()):
        raise ValueError("Unexpected or missing member")
    manifest = json.loads((source / "manifest.json").read_bytes())
    if manifest["version"] != receipt["version"]:
        raise ValueError("Manifest version differs from receipt")
    if registered:
        if manifest.get("oauth2") != {"client_id": receipt["oauth"]["clientId"], "scopes": receipt["oauth"]["scopes"]} or not manifest.get("key"):
            raise ValueError("Registered manifest differs from receipt")
    elif "key" in manifest or "oauth2" in manifest:
        raise ValueError("Unregistered package contains OAuth configuration")
    suffix = "-registered-unpacked.zip" if registered else "-unpacked.zip"
    target = dist / ("redown-mini-" + receipt["version"] + suffix)
    with NamedTemporaryFile(dir=dist, delete=False) as handle:
        stage = Path(handle.name)
    try:
        with ZipFile(stage, "w", compression=ZIP_STORED) as archive:
            for name, row in expected.items():
                path = source / name
                if path.is_symlink() or not path.is_file() or (
                    os.name != "nt" and path.stat().st_mode & 0o777 != 0o644):
                    raise ValueError("Unexpected member type or mode: " + name)
                data = path.read_bytes()
                if len(data) != row["bytes"] or digest(data) != row["sha256"]:
                    raise ValueError("Build receipt differs: " + name)
                info = ZipInfo(name, (1980, 1, 1, 0, 0, 0))
                info.create_system = 3
                info.external_attr = 0o100644 << 16
                archive.writestr(info, data)
        with ZipFile(stage) as archive:
            if archive.namelist() != list(expected) or archive.testzip() is not None:
                raise ValueError("ZIP integrity failed")
            for name, row in expected.items():
                if digest(archive.read(name)) != row["sha256"] or archive.getinfo(name).external_attr >> 16 != 0o100644:
                    raise ValueError("ZIP member mismatch: " + name)
        stage.chmod(0o644)
        stage.replace(target)
    finally:
        stage.unlink(missing_ok=True)
    print(json.dumps({"profile": profile, "identity": receipt["identity"], "artifact": str(target), "bytes": target.stat().st_size, "sha256": digest(target.read_bytes()),
                      "membersSha256": receipt["membersSha256"]}, indent=2))


if __name__ == "__main__":
    if sys.argv[1:] not in ([], ["--registered"]):
        raise SystemExit("Usage: py -3 -B redown-mini/package.py [--registered]")
    package(registered=bool(sys.argv[1:]))
