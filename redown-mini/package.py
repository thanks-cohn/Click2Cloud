"""Create and independently verify the deterministic ReDown-Mini unpacked ZIP."""

from hashlib import sha256
import json
import os
from pathlib import Path
from tempfile import NamedTemporaryFile
from zipfile import ZIP_STORED, ZipFile, ZipInfo

DIST = Path(__file__).resolve().parent / "dist"


def digest(content):
    return sha256(content).hexdigest()


def package():
    receipt = json.loads((DIST / "build-receipt.json").read_bytes())
    members = receipt["members"]
    expected = {row["path"]: row for row in members}
    source = DIST / "unpacked"
    paths = list(source.rglob("*"))
    actual = {path.relative_to(source).as_posix() for path in paths if path.is_file()}
    if any(path.is_symlink() for path in paths) or len(expected) != len(members) or set(expected) != actual:
        raise ValueError("Unexpected or missing member")
    target = DIST / ("redown-mini-" + receipt["version"] + "-unpacked.zip")
    with NamedTemporaryFile(dir=DIST, delete=False) as handle:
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
    print(json.dumps({"artifact": str(target), "bytes": target.stat().st_size, "sha256": digest(target.read_bytes()),
                      "membersSha256": receipt["membersSha256"]}, indent=2))


if __name__ == "__main__":
    package()
