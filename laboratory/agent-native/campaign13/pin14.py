"""Reconstruct expected Pages manifest, retaining the owner's non-reproducible hashes."""

import hashlib, json, re, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
REV = "b596c0b054c6ab96e2ea759d45a7d87fdf6fc8bb"


def entry(path, name):
    b = (path / name).read_bytes()
    return dict(path=name, size_bytes=len(b), sha256=hashlib.sha256(b).hexdigest())


def build(site):
    path = site / "dist"
    spec = (HERE.parent / "CAMPAIGN-XIV-REQUEST.md").read_text()
    pinned = {
        n: dict(path=n, size_bytes=int(s), sha256=h)
        for n, s, h in re.findall(
            r"^- ([\w.-]+\.json) (\d+) bytes SHA-256 ([a-f0-9]{64})", spec, re.M
        )
    }
    assert len(pinned) == 7
    pinned.pop("machine-vision-checksums.json")  # superseded by Bungle
    names = [
        "inventory.json",
        "catalog.json",
        "semantic-ground-truth.json",
        "search-contract.json",
        "search-tests.json",
        "navigation.json",
        "scenarios.json",
        "verification-input.json",
        "checksums.json",
        "retired-fixtures.json",
        "VERIFICATION.md",
        "machine-vision-checksums.json",
    ]
    diff = {n: entry(path, n) for n in pinned if entry(path, n) != pinned[n]}
    canonical = entry(site, "data/canonical-photos.json.gz")["sha256"]
    assert canonical in spec
    release = dict(
        algorithm="SHA-256",
        inventory_version="2.0.0",
        canonical_photo_manifest_sha256=canonical,
        photographs=1040,
        technical_resources=38,
        artifacts=[pinned.get(n, entry(path, n)) for n in names],
    )
    core = [
        entry(path, n) for n in "styles.css search.js loading.js LIMITATIONS.md".split()
    ]
    for item in json.loads((path / "machine-vision-checksums.json").read_bytes())[
        "artifacts"
    ]:
        assert entry(path, item["path"]) == item
        core.append(item)
    b = (json.dumps(release, indent=2) + "\n").encode()
    result = dict(
        revision=REV,
        release=release,
        releaseSha256=hashlib.sha256(b).hexdigest(),
        core=core,
        localDifferences=diff,
        provenance="expected from pinned build and owner hashes, not measured live",
    )
    (HERE / "photo-v2.json").write_text(json.dumps(result, indent=2) + "\n")
    rows = json.loads((path / "inventory.json").read_bytes())["resources"]
    sample = [
        next(r for r in rows if r["format"] == fmt) for fmt in ("jpeg", "png", "webp")
    ]
    sample.append([r for r in rows if r["format"] == "png"][1])
    sample.insert(1, [r for r in rows if r["format"] == "jpeg"][1])
    (HERE / "photo-control.json").write_text(json.dumps(sample, indent=1) + "\n")


if __name__ == "__main__":
    build(Path(sys.argv[1]))
