"""From a full source checkout, reconcile published bytes. Optionally compare a separate fetched bare repo."""

from pathlib import Path
import hashlib, io, json, subprocess, sys, zipfile

folder = Path(__file__).resolve().parent
root = folder.parents[3]
base = "bda696562e678a5099308e6f0a7c40011d8c5b06"


def git(*args, repo=root):
    return subprocess.check_output(["git", "-C", repo, *args])


def sha(data):
    return hashlib.sha256(data).hexdigest()


def load(name):
    return json.loads((folder / name).read_bytes())


def check(ok, detail):
    if not ok:
        raise ValueError(detail)


def blob(commit, path):
    return git("show", commit + ":" + path)


manifest = load("manifest.json")
receipt = load("build-receipt.json")
source = manifest["source"]
runtime = receipt["git"]["revision"]
print("Source", source, "Mini", runtime, "dirty", receipt["git"]["dirty"])
check(not receipt["git"]["dirty"], "dirty")
prefix = "redown-mini/src/"
allowed = {"manifest.json", "shelf.mjs", "shelf.html", "observation.html"}
original = git("ls-tree", "-r", "--name-only", base, "--", prefix).decode().splitlines()
for name in original:
    if name[len(prefix) :] not in allowed:
        check(blob(base, name) == blob(source, name), name)
before, after = [
    json.loads(blob(rev, prefix + "manifest.json")) for rev in (base, source)
]
before["version"] = "0.1.16"
check(before == after, "manifest")
check(
    not git("diff", base, source, "--", "laboratory/agent-native/evidence/onedrive"),
    "baseline changed",
)
check(
    not git(
        "diff",
        source,
        "HEAD",
        "--",
        "redown-mini",
        "laboratory/agent-native/campaign13",
    ),
    "source drift",
)
print(
    len(original) - len(allowed),
    "unchanged original Mini files, manifest version only, previous release unchanged",
)
for line in (folder / "SHA256SUMS").read_text().splitlines():
    expected, name = line.split()
    data = (folder / name).read_bytes()
    check(sha(data) == expected, name)
    print(expected, len(data), name)
    if not name.endswith(".zip"):
        continue
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        check(z.testzip() is None and len(z.namelist()) == len(set(z.namelist())), name)
        if "kit.json" in z.namelist():
            kit = json.loads(z.read("kit.json"))
            check(
                kit["source"] == source
                and kit["buildHash"]
                == manifest["buildHash"]
                == sha(z.read("build-receipt.json")),
                name,
            )
            check(
                kit["files"]
                == {n: sha(z.read(n)) for n in z.namelist() if n != "kit.json"},
                name,
            )
            check(all(sha(z.read(prefix + n)) == h for n, h in members.items()), name)
        else:
            members = {r["path"]: r["sha256"] for r in receipt["members"]}
            check({n: sha(z.read(n)) for n in z.namelist()} == members, name)
            for n in members:
                check(
                    z.read(n) == blob(source, prefix + n) == blob(runtime, prefix + n),
                    n,
                )
            check(
                json.loads(
                    z.read("presentation-catalog.mjs")
                    .split(b"export default ")[1]
                    .strip()
                    .rstrip(b";")
                )
                == load("catalog.json"),
                "registry mismatch",
            )
        print("CRC and member digests checked", len(z.namelist()))
for provider in ["local", "google", "dropbox", "onedrive"]:
    row = load("runs/" + provider + ".json")
    check(
        row["candidate"] == manifest
        and row["counts"]["dispatched"] == 0
        and row["counts"]["planned"] == 12,
        provider,
    )
if len(sys.argv) > 1:
    remote = sys.argv[1]
    rev = git("rev-parse", "FETCH_HEAD", repo=remote).decode().strip()
    print("Fresh fetch", rev)
    check(rev == git("rev-parse", "HEAD").decode().strip(), "wrong revision")
    for path in [
        "SHA256SUMS",
        "source.patch.gz",
        "catalog.json",
        "build-receipt.json",
        "manifest.json",
    ] + [r["file"] for r in manifest["artifacts"]]:
        raw = git(
            "show",
            rev + ":" + (folder / path).relative_to(root).as_posix(),
            repo=remote,
        )
        check(raw == (folder / path).read_bytes(), path)
        print("remote byte match", sha(raw), len(raw), path)
