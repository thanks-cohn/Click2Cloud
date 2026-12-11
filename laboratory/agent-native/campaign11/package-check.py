"""Compare exact Mini package members in disposable autocrlf checkouts."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[3]
LOCAL_V1 = "7cdf31489e32d68596cc0c07a9f5d97077f5a97c"
OWNER_V1 = "b1428c1becf23208e1c614f392dfb3d2b612a43acfff58ba225b189bd4fc08ad"


def git(*args, cwd=ROOT, env=None):
    return subprocess.check_output(["git", *args], cwd=cwd, env=env, stderr=subprocess.PIPE)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def checkout(root, revision, autocrlf, attributes=True):
    root.mkdir()
    git("init", "-q", cwd=root)
    object_path = git("rev-parse", "--path-format=absolute", "--git-path", "objects").decode().strip()
    env = os.environ | {"GIT_ALTERNATE_OBJECT_DIRECTORIES": object_path}
    git("read-tree", revision, cwd=root, env=env)
    paths = git("ls-tree", "-r", "--name-only", revision, "redown-mini").decode().splitlines()
    paths.insert(0, ".gitattributes")
    if not attributes:
        paths.remove("redown-mini/.gitattributes")
        git("update-index", "--force-remove", "redown-mini/.gitattributes", cwd=root, env=env)
    git("-c", "core.autocrlf=" + autocrlf, "checkout-index", "--", *paths, cwd=root, env=env)
    return root


def build(root, revision, negative=False):
    subprocess.run(["node", "redown-mini/build.mjs"], cwd=root, check=True, stdout=subprocess.DEVNULL, timeout=30)
    result = json.loads(subprocess.check_output([sys.executable, "-B", "redown-mini/package.py"], cwd=root, timeout=30))
    receipt = json.loads((root / "redown-mini/dist/build-receipt.json").read_bytes())
    mismatches = []
    with ZipFile(result["artifact"]) as archive:
        for row in receipt["members"]:
            member = row["path"]
            canonical = git("show", f"{revision}:redown-mini/src/{member}")
            raw = archive.read(member)
            if raw != canonical:
                mismatches.append(member)
            assert sha(raw) == row["sha256"] and archive.getinfo(member).external_attr >> 16 == 0o100644
            if negative and member != "icon.png":
                assert raw != canonical and raw.replace(b"\r\n", b"\n") == canonical, member
    assert ("icon.png" not in mismatches) and bool(mismatches) == negative
    return {key: result[key] for key in ("sha256", "membersSha256", "bytes")} | {"noncanonical": mismatches}


def reproduce_v1():
    with tempfile.TemporaryDirectory(prefix="redown-mini-v1-crlf-") as directory:
        root = checkout(Path(directory) / "legacy", LOCAL_V1, "true")
        subprocess.run(["node", "redown-mini/build.mjs"], cwd=root, check=True, stdout=subprocess.DEVNULL, timeout=30)
        receipt = json.loads((root / "redown-mini/dist/build-receipt.json").read_bytes())
    actual = receipt["membersSha256"]
    if actual != OWNER_V1:
        raise ValueError("Historical CRLF member digest differs")
    return {"revision": LOCAL_V1, "ownerReportedMembersSha256": OWNER_V1,
            "reproducedMembersSha256": actual, "coreAutocrlf": True, "platform": sys.platform}


def main():
    if sys.argv[1:] == ["--reproduce-v1"]:
        print(json.dumps(reproduce_v1(), indent=2))
        return
    revision = git("rev-parse", (sys.argv[1] if len(sys.argv) == 2 else "HEAD") + "^{commit}").decode().strip()
    with tempfile.TemporaryDirectory(prefix="redown-mini-checkout-") as directory:
        base = Path(directory)
        lf = build(checkout(base / "false", revision, "false"), revision)
        crlf = build(checkout(base / "true", revision, "true"), revision)
        negative = build(checkout(base / "control", revision, "true", attributes=False), revision, negative=True)
    assert lf == crlf and lf["membersSha256"] != negative["membersSha256"] and lf["sha256"] != negative["sha256"]
    print(json.dumps({"revision": revision, "autocrlfFalse": lf, "autocrlfTrue": crlf,
                      "negativeWithoutAttributes": negative, "platform": sys.platform}, indent=2))


if __name__ == "__main__":
    main()
