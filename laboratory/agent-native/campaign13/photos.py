"""Pinned v2 references. No screen or input access from the HTTP client."""

import hashlib, json, re, urllib.request
from collections import Counter
from urllib.parse import urljoin
from sites import HERE, PUBLIC, NoRedirect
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


def validate(row):
    sid = row["source_image_id"]
    fmt = row["format"]
    mirror = MIRROR + sid + ".jpg"
    active = mirror if fmt == "jpeg" else f"photo-variants/{sid}.{fmt}"
    if not (
        re.fullmatch("[0-9a-f]{16}", sid)
        and row["id"] == "IMG-" + sid[:10].upper()
        and row["category"] == "Images"
        and fmt in ("jpeg", "png", "webp")
        and row["mime"] == "image/" + fmt
        and row["mapped_url"] == mirror
        and row["url"] == active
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


def inventory(data):
    rows = sorted(
        [validate(r) for r in data["resources"] if r["category"] == "Images"],
        key=lambda r: r["id"],
    )
    if (
        data["version"] != "2.0.0"
        or len(data["resources"]) != 1078
        or len(set(r["id"] for r in rows)) != 1040
        or Counter(r["format"] for r in rows) != dict(jpeg=998, png=21, webp=21)
    ):
        raise ValueError("SITE_VERSION")
    return rows


def representation(row, kind):
    validate(row)
    prefix = "thumbnail_" if kind == "thumbnail" else ""
    url = row["thumbnail"] if prefix else row["url"]
    return dict(
        id=row["id"],
        kind=kind,
        url=urljoin(PUBLIC, url),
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


def verify(log, guard=lambda: None, client=None):
    client = client or urllib.request.build_opener(NoRedirect)

    def read(name, expected, limit):
        guard()
        url = (
            PUBLIC
            + ("" if name == "index.html" else name)
            + (
                "?v=photo-v2-bungle"
                if name == "app.js"
                else "?v=photo-v2" if name in VERSIONED else ""
            )
        )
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
        if actual != expected or len(data) > limit:
            raise ValueError("PIN_MISMATCH")
        return data

    manifest = read("release-checksums.json", PIN["releaseSha256"], 65536)
    if json.loads(manifest) != PIN["release"]:
        raise ValueError("RELEASE_MISMATCH")
    rows = None
    for name, ref in ASSETS.items():
        data = read(name, ref["sha256"], ref["size_bytes"])
        if len(data) != ref["size_bytes"]:
            raise ValueError("SITE_SIZE")
        if name == "inventory.json":
            rows = inventory(json.loads(data))
    return rows


def blind(rows):
    return [
        dict(id=r["id"], url=urljoin(PUBLIC, r["url"]), split=r["split"]) for r in rows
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
