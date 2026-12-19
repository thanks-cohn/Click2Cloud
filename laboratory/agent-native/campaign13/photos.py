"""Versioned photo-v2 references. No screen or input access from the HTTP client."""

import hashlib, json, re, urllib.request
from collections import Counter
from urllib.parse import urljoin
from sites import CLOUD, canonical, read as registry, HERE, PUBLIC, NoRedirect
from evidence import stamp

PIN = json.loads((HERE / "photo-v2.json").read_bytes())
PROFILE = dict(
    id="photo-v2",
    name="Photo v2 · Images",
    url=PUBLIC,
    revision=PIN["revision"],
    fragments=["library"],
)
ID = r"IMG-[A-F0-9]{10}"
MIRROR = "https://open-images-dataset.s3.amazonaws.com/validation/"
ASSETS = {v["path"]: v for v in PIN["core"] + PIN["release"]["artifacts"]}
VERSIONED = {n for n in ASSETS if n.endswith((".css", ".js", ".mjs"))} | {
    "catalog.json"
}


def resolve(home, key=None):
    data = registry(home)
    site = data["sites"][key or data["selected"]]
    if site["id"] in ("local", "canonical") or site.get("contract") == "legacy":
        raise ValueError("LEGACY_PROFILE")
    return dict(
        id=site["id"],
        url=canonical(site["url"]),
        contract="photo-v2",
        fragments=["library"],
        revision=None,
    )


def historical(kit):
    if kit == "0.1.14":
        return PROFILE, PIN["releaseSha256"]
    return (
        dict(PROFILE, revision="3175e4142a7769fef17d4e58fbdebb2c469d565c"),
        "f5252329f8cf21b42a5d63ebf62091736f864d42de9819ae202f4917de3f6e67",
    )


def check_site(site, release):
    if (
        canonical(site["url"]) != site["url"]
        or site.get("contract") != "photo-v2"
        or site.get("fragments") != ["library"]
        or not re.fullmatch(r"photo-v2|site\.[a-f0-9]{12}", site["id"])
    ):
        raise ValueError("SITE_CONTRACT")
    if site.get("historical") is not None:
        if (
            site["historical"] not in ("0.1.12", "0.1.13", "0.1.14")
            or site["id"] != "photo-v2"
        ):
            raise ValueError("PIN_MISMATCH")
    elif site["id"] == "photo-v2" and site["url"] != CLOUD["url"]:
        raise ValueError("PIN_MISMATCH")
    if release is None:
        if (
            site.get("revision") is not None
            or site.get("manifest")
            or site.get("releaseSha256")
            or site.get("historical")
        ):
            raise ValueError("PIN_MISMATCH")
        return
    if (
        not re.fullmatch("[a-f0-9]{64}", release)
        or site.get("releaseSha256") != release
    ):
        raise ValueError("PIN_MISMATCH")
    if site.get("historical"):
        old, h = historical(site["historical"])
        if (site["url"], site["revision"], release) != (old["url"], old["revision"], h):
            raise ValueError("PIN_MISMATCH")
        return
    manifest = site["manifest"]
    known = site["url"] == CLOUD["url"] and release == CLOUD["releaseSha256"]
    if (
        not re.fullmatch(r"2\.\d+\.\d+", manifest["version"])
        or not re.fullmatch("[a-f0-9]{64}", manifest["inventorySha256"])
        or site["revision"] != (CLOUD["revision"] if known else release)
        or not manifest["formats"]
        or any(type(v) is not int or v <= 0 for v in manifest["formats"].values())
        or sum(manifest["formats"].values()) != manifest["photographs"]
        or manifest.get("provenance")
        != ("shipped reference" if known else "site declared")
        or (
            manifest.get("photoManifest") is not None
            and not re.fullmatch("[a-f0-9]{64}", manifest["photoManifest"])
        )
        or not set(manifest["formats"]) <= {"jpeg", "png", "webp"}
        or known
        and (
            manifest["inventorySha256"] != inventory_ref(CLOUD["release"])["sha256"]
            or manifest["version"] != CLOUD["release"]["inventory_version"]
            or manifest["photographs"] != CLOUD["release"]["photographs"]
            or manifest.get("photoManifest")
            != CLOUD["release"]["canonical_photo_manifest_sha256"]
        )
    ):
        raise ValueError("PIN_MISMATCH")


def validate(row):
    sid = row["source_image_id"]
    fmt = row["format"]
    mirror = MIRROR + sid + ".jpg"
    active = (
        (mirror, f"photo-originals/{sid}.jpg")
        if fmt == "jpeg"
        else (f"photo-variants/{sid}.{fmt}",)
    )
    if not (
        re.fullmatch("[0-9a-f]{16}", sid)
        and row["id"] == "IMG-" + sid[:10].upper()
        and row["category"] == "Images"
        and fmt in ("jpeg", "png", "webp")
        and row["mime"] == "image/" + fmt
        and row["mapped_url"] == mirror
        and row["url"] in active
        and row["thumbnail"] == f"photo-thumbs/{sid}.webp"
        and all(
            re.fullmatch("[a-f0-9]{64}", row[k + "sha256"])
            and 0 < row[k + "size_bytes"] < 4 * 1024**2
            for k in ("", "thumbnail_", "source_mirror_")
        )
        and (fmt != "jpeg" or row["sha256"] == row["source_mirror_sha256"])
    ):
        raise ValueError("INVALID_PHOTO")
    return row


def inventory(data, release=None):
    release = release or PIN["release"]
    rows = sorted(
        [validate(r) for r in data["resources"] if r["category"] == "Images"],
        key=lambda r: r["id"],
    )
    if (
        data["version"] != release["inventory_version"]
        or not rows
        or len(rows) != release["photographs"]
        or len(data["resources"]) != len(rows) + release["technical_resources"]
        or len(set(r["id"] for r in rows)) != len(rows)
    ):
        raise ValueError("SITE_VERSION")
    return rows


def representation(row, kind, site=PROFILE):
    validate(row)
    prefix = "thumbnail_" if kind == "thumbnail" else ""
    url = row["thumbnail"] if prefix else row["url"]
    return dict(
        id=row["id"],
        kind=kind,
        url=urljoin(site["url"], url),
        mirror=row["mapped_url"],
        split=row["split"],
        mime=(
            "image/webp"
            if prefix
            else "image/png" if kind == "screenshot" else row["mime"]
        ),
        sha256=None if kind == "screenshot" else row[prefix + "sha256"],
        bytes=None if kind == "screenshot" else row[prefix + "size_bytes"],
    )


def inventory_ref(release):
    if release["algorithm"] != "SHA-256" or not re.fullmatch(
        r"2\.\d+\.\d+", release["inventory_version"]
    ):
        raise ValueError("SITE_VERSION")
    photo_sha = release.get("canonical_photo_manifest_sha256")
    if photo_sha is not None and not re.fullmatch("[a-f0-9]{64}", photo_sha):
        raise ValueError("INVALID_MANIFEST")
    (ref,) = [x for x in release["artifacts"] if x["path"] == "inventory.json"]
    if not 0 < ref["size_bytes"] <= 64 * 1024**2 or not re.fullmatch(
        "[a-f0-9]{64}", ref["sha256"]
    ):
        raise ValueError("SITE_SIZE")
    return ref


def verify(log, guard=lambda: None, client=None, site=None):
    # Historical calls keep the original fixed release. Current runs resolve
    # the supported catalog during ordinary acquisition, with no image probes.
    if site is None:
        site = dict(PROFILE, releaseSha256=PIN["releaseSha256"], historical="0.1.14")
    if client is None:
        client = urllib.request.build_opener(NoRedirect)
        from plan14 import KIT

        client.addheaders = [("User-Agent", "ReDown-Research-Kit/" + KIT)]
    base = canonical(site["url"])

    def read(name, expected, limit):
        guard()
        url = urljoin(base, name)
        started = stamp()
        try:
            with client.open(url, timeout=12) as response:
                if response.status != 200 or response.geturl() != url:
                    raise ValueError("REDIRECT")
                data = response.read(limit + 1)
        except (OSError, ValueError) as e:
            log(
                "site-blocked",
                url=url,
                code=getattr(e, "code", type(e).__name__),
                started=started,
            )
            raise ValueError("SITE_UNREACHABLE") from e
        actual = hashlib.sha256(data).hexdigest()
        log(
            "site-byte",
            url=url,
            redirect=False,
            expected=expected,
            observed=actual,
            size=len(data),
            started=started,
        )
        if len(data) > limit or expected and actual != expected:
            raise ValueError("PIN_MISMATCH")
        return data, actual

    raw, digest = read("release-checksums.json", site.get("releaseSha256"), 65536)
    release = json.loads(raw)
    ref = inventory_ref(release)
    raw, _ = read("inventory.json", ref["sha256"], ref["size_bytes"])
    if len(raw) != ref["size_bytes"]:
        raise ValueError("SITE_SIZE")
    rows = inventory(json.loads(raw), release)
    if not site.get("historical"):
        known = base == CLOUD["url"] and digest == CLOUD["releaseSha256"]
        meta = dict(
            version=release["inventory_version"],
            photographs=len(rows),
            formats=dict(Counter(r["format"] for r in rows)),
            inventorySha256=ref["sha256"],
            photoManifest=release.get("canonical_photo_manifest_sha256"),
            provenance="shipped reference" if known else "site declared",
        )
        if site.get("manifest", meta) != meta:
            raise ValueError("PIN_MISMATCH")
        site.update(
            manifest=meta,
            releaseSha256=digest,
            revision=CLOUD["revision"] if known else digest,
        )
    return rows


def blind(rows, site=PROFILE):
    return [
        dict(id=r["id"], url=urljoin(site["url"], r["url"]), split=r["split"])
        for r in rows
    ]


def score(row, observed):
    """Reference pairing is mandatory. No detector is inferred from a digest."""
    result = dict(
        id=row["id"],
        split=row["split"],
        provenance=row["semantic_verification_status"],
        semantic="NOT_RUN",
    )
    if not observed:
        return result
    if observed.get("id") != row["id"]:
        raise ValueError("OBSERVER_ID")
    result.update(semantic="COMPARED", observer=observed.get("observer", "unspecified"))
    for field in [
        "expected_visible_objects",
        "verified_counts",
        "colors",
        "scene_characteristics",
        "spatial_relationships",
        "object_annotations",
    ]:
        a, b = row.get(field), observed.get(field)
        result[field] = dict(
            reference=a or None,
            observation=b,
            comparison=(
                "UNKNOWN"
                if not a
                else "NOT_ASSESSED" if b is None else "EXACT" if a == b else "REVIEW"
            ),
        )
    tokens = lambda s: set(re.findall(r"\w+", s.lower()))
    a, b = tokens(row["verified_reference_caption"]), tokens(
        observed.get("caption", "")
    )
    result["captionLexicalJaccard"] = len(a & b) / len(a | b) if b else None
    return result
