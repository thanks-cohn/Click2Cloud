"""Independent, read-only observations. Common code owns attribution and verdicts."""

import hashlib, io, json, re, tempfile, urllib.error, urllib.parse, urllib.request, uuid
from pathlib import Path
from typing import Protocol
from PIL import Image, ImageChops, ImageStat
from evidence import digest, stream_digest, stamp, validate_session
from sites import NoRedirect
from routes import ROUTES, route
from vision import unique

LIMIT = 32 * 1024**2
NAME = re.compile(
    r"^[\w.-]+-([\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12})-([1-9]\d*)(?: \(\d+\)|[ _-]\d+)?\.\w+$"
)
VERSION = 1


class Witness(Protocol):
    provider: str

    def preflight(self, key): ...
    def snapshot(self, stem): ...
    def content(self, row): ...


def onedrive_receipt(item):
    path = "/redown/" if item["destination"] == "onedrive-folder" else "/"
    if (
        not all(item.get(k) for k in ("objectId", "driveId", "parentId", "rev"))
        or item.get("observedPath") != path + item["name"]
        or item.get("proof") != "provider-content-readback"
        or item.get("bytes", 0) <= 0
        or not re.fullmatch("[0-9a-f]{64}", item.get("sourceSha256", ""))
        or output(item["name"]) != item["outputId"]
    ):
        raise ValueError("ONEDRIVE_RECEIPT_INVALID")


def output(name):
    match = NAME.fullmatch(name)
    if not match:
        raise ValueError("UNCORRELATED_OUTPUT")
    return str(uuid.UUID(match[1])) + "-" + match[2]


def snapshot(provider, items, start):
    if len({r["objectId"] for r in items}) != len(items):
        raise ValueError("LISTING_AMBIGUOUS")
    return dict(
        version=VERSION,
        provider=provider,
        started=start,
        ended=stamp(),
        complete=True,
        objects=items,
    )


def manifest(data):
    # Retain a set commitment, not a copy of prior test file names on every step.
    payload = json.dumps(
        sorted(data["objects"], key=lambda r: r["objectId"]), sort_keys=True
    ).encode()
    return dict(
        provider=data["provider"],
        started=data["started"],
        ended=data["ended"],
        complete=data["complete"],
        count=len(data["objects"]),
        sha256=hashlib.sha256(payload).hexdigest(),
    )


class Local:
    provider = "local"

    def __init__(self, path):
        self.root = Path(path).resolve(strict=True)
        if not self.root.is_dir():
            raise ValueError("DOWNLOADS_DIRECTORY")

    def preflight(self, key):
        r = route(key)
        if r.provider != self.provider:
            raise ValueError("WRONG_WITNESS")
        d = self.root / r.parent
        if d.is_symlink() or d.resolve() != d or d.exists() and not d.is_dir():
            raise ValueError("UNSAFE_PARENT")
        return "ready"

    def snapshot(self, stem):
        start = stamp()
        items = []
        for key, r in ROUTES.items():
            if not r.enabled or r.provider != self.provider:
                continue
            self.preflight(key)
            d = self.root / r.parent
            if not d.exists():
                continue
            for f in d.iterdir():
                if not f.name.startswith(stem + "-"):
                    continue
                if f.name.endswith(".crdownload"):
                    raise ValueError("DOWNLOAD_PENDING")
                if not NAME.fullmatch(f.name):
                    continue
                if f.is_symlink() or not f.is_file() or f.resolve() != f:
                    raise ValueError("UNSAFE_OUTPUT")
                s = f.stat()
                items.append(
                    dict(
                        name=f.name,
                        objectId=f"{s.st_dev}-{s.st_ino}",
                        bytes=s.st_size,
                        destination=key,
                        parentId=key,
                        modified=s.st_mtime_ns,
                        provider=self.provider,
                        method="local-content",
                        algorithm="sha256",
                    )
                )
        return snapshot(self.provider, items, start)

    def content(self, row):
        self.preflight(row["destination"])
        f = self.root / route(row["destination"]).parent / row["name"]
        if not NAME.fullmatch(row["name"]) or f.resolve() != f or f.is_symlink():
            raise ValueError("UNSAFE_OUTPUT")
        s = f.stat()
        if (
            row["bytes"] > LIMIT
            or s.st_size != row["bytes"]
            or row["objectId"] != f"{s.st_dev}-{s.st_ino}"
            or s.st_mtime_ns != row["modified"]
        ):
            raise ValueError("OUTPUT_CHANGED")
        row["sha256"] = digest(f)
        with Image.open(f) as im:
            row["mime"] = Image.MIME[im.format]
            if im.width * im.height > 12000000:
                raise ValueError("IMAGE_BOUND")
            im.verify()
        if row["mime"] == "image/png":
            with Image.open(f) as im:
                im.load()
                row["dimensions"] = list(im.size)
        if f.stat().st_mtime_ns != s.st_mtime_ns:
            raise ValueError("OUTPUT_CHANGED")
        return f


def client(token, limit=None, on_request=lambda: None):
    if not token:
        raise ValueError("GRANT_REQUIRED")
    opener = urllib.request.build_opener(NoRedirect)
    remaining = limit

    def get(path, params, stream=False):
        nonlocal remaining
        on_request()
        if remaining is not None:
            remaining -= 1
        if remaining is not None and remaining < 0:
            raise ValueError("REQUEST_LIMIT")
        url = (
            "https://www.googleapis.com/drive/v3/"
            + path
            + "?"
            + urllib.parse.urlencode(params)
        )
        request = urllib.request.Request(
            url, headers={"Authorization": "Bearer " + token}
        )
        try:
            with opener.open(request, timeout=10) as response:
                if not stream:
                    return json.loads(response.read(512 * 1024))
                out = tempfile.SpooledTemporaryFile(max_size=512 * 1024)
                try:
                    while chunk := response.read(65536):
                        if out.tell() + len(chunk) > LIMIT:
                            raise ValueError("IMAGE_BOUND")
                        out.write(chunk)
                    out.seek(0)
                    return out
                except Exception:
                    out.close()
                    raise
        except urllib.error.HTTPError as e:
            raise ValueError(
                {
                    401: "GRANT_EXPIRED",
                    403: "SCOPE_DENIED",
                    404: "NOT_VISIBLE",
                    429: "RATE_LIMIT",
                }.get(e.code, "DRIVE_UNAVAILABLE")
            ) from None
        except OSError:
            raise ValueError("DRIVE_UNAVAILABLE") from None

    return get


def private_id(value):
    if not re.fullmatch("[A-Za-z0-9_-]{3,200}", value):
        raise ValueError("IDENTITY_REQUIRED")
    return value


class Drive:
    provider = "google"

    def __init__(self, setup, get):
        self.get = get
        self.ids = setup.get("witness", {})
        self.parents = {
            k: private_id(self.ids.get(r.parent, ""))
            for k, r in ROUTES.items()
            if r.provider == "google" and self.ids.get(r.parent)
        }
        if not self.ids.get("exclusive") or len(set(self.parents.values())) != len(
            self.parents
        ):
            raise ValueError("EXCLUSIVE_SLOT_REQUIRED")

    def preflight(self, key):
        if key not in self.parents:
            raise ValueError("PARENT_REQUIRED")
        who = self.get("about", dict(fields="user(permissionId)"))["user"][
            "permissionId"
        ]
        if who != private_id(self.ids.get("account", "")):
            raise ValueError("WRONG_ACCOUNT")
        root = self.get("files/root", dict(fields="id"))["id"]
        if root != self.ids["root"]:
            raise ValueError("WRONG_ROOT")
        parent = self.parents[key]
        if parent != root:
            f = self.get(
                "files/" + parent, dict(fields="id,name,parents,trashed,mimeType")
            )
            if (
                f.get("trashed")
                or f.get("parents") != [root]
                or f.get("name") != "redown"
                or f.get("mimeType") != "application/vnd.google-apps.folder"
                or f["id"] != parent
            ):
                raise ValueError("WRONG_PARENT")
        probe = private_id(self.ids.get("probe", ""))
        f = self.get(
            "files/" + probe, dict(fields="id,name,parents,trashed,sha256Checksum")
        )
        if (
            f.get("trashed")
            or f["id"] != probe
            or not NAME.fullmatch(f["name"])
            or f.get("parents") not in [[p] for p in self.parents.values()]
            or not f.get("sha256Checksum")
        ):
            raise ValueError("VISIBILITY_UNPROVEN")
        return "ready"

    def snapshot(self, stem):
        if not re.fullmatch(r"Screenshot|[a-f0-9]{16}", stem):
            raise ValueError("INVALID_STEM")
        start = stamp()
        items = []
        q = " or ".join(f"'{p}' in parents" for p in self.parents.values())
        params = dict(
            q=f"trashed = false and ({q}) and name contains '{stem}-'",
            spaces="drive",
            pageSize=100,
            fields="nextPageToken,incompleteSearch,files(id,name,size,parents,mimeType,sha256Checksum,createdTime,modifiedTime)",
        )
        seen = set()
        while True:
            result = self.get("files", params)
            if result.get("incompleteSearch"):
                raise ValueError("PARTIAL_LISTING")
            for f in result["files"]:
                if not f["name"].startswith(stem + "-") or not NAME.fullmatch(
                    f["name"]
                ):
                    continue
                key = unique(
                    (k for k, v in self.parents.items() if [v] == f.get("parents")),
                    "WRONG_PARENT",
                )
                items.append(
                    dict(
                        provider=self.provider,
                        destination=key,
                        parentId=self.parents[key],
                        name=f["name"],
                        objectId=f["id"],
                        bytes=int(f.get("size", -1)),
                        mime=f.get("mimeType"),
                        algorithm="sha256",
                        method="drive-metadata",
                        sha256=f.get("sha256Checksum"),
                        modified=f.get("modifiedTime"),
                        created=f.get("createdTime"),
                    )
                )
            if not result.get("nextPageToken"):
                return snapshot(self.provider, items, start)
            if result["nextPageToken"] in seen:
                raise ValueError("PARTIAL_LISTING")
            seen.add(result["nextPageToken"])
            params["pageToken"] = result["nextPageToken"]

    def content(self, row):
        if not self.ids.get("content"):
            raise ValueError("CONTENT_SCOPE_REQUIRED")
        stream = self.get(
            "files/" + private_id(row["objectId"]), {"alt": "media"}, True
        )
        if stream_digest(stream) != row["sha256"]:
            stream.close()
            raise ValueError("READBACK_CHANGED")
        stream.seek(0)
        return stream


def delta(before, after):
    if (
        not before["complete"]
        or not after["complete"]
        or before["provider"] != after["provider"]
    ):
        raise ValueError("PARTIAL_LISTING")
    old = {r["objectId"]: r for r in before["objects"]}
    latest = {r["objectId"]: r for r in after["objects"]}
    if any(latest.get(k) != r for k, r in old.items()):
        raise ValueError("OUTSIDE_ACTIVITY")
    return [row for k, row in latest.items() if k not in old]


def compare_png(source, reference):
    with Image.open(source) as im:
        if im.format != "PNG" or im.size != reference.size:
            raise ValueError("VIEWPORT_MISMATCH")
        diff = ImageChops.difference(im.convert("RGB"), reference.convert("RGB"))
        return dict(
            mean=max(ImageStat.Stat(diff).mean),
            peak=max(high for _, high in diff.getextrema()),
            dimensions=im.size,
            status="DIFFERENT" if diff.getbbox() else "MATCHED",
        )


def reconcile(witness, row, expected, key, reference=None):
    if (
        row["destination"] != key
        or witness.provider != route(key).provider
        or row["provider"] != witness.provider
    ):
        raise ValueError("WRONG_ROUTE")
    item = dict(row, outputId=output(row["name"]))
    source = witness.content(item) if witness.provider == "local" else None
    if not item.get("sha256") or item.get("algorithm") != "sha256":
        raise ValueError("CHECKSUM_MISSING")
    if item["mime"] != expected["mime"]:
        raise ValueError("MIME_MISMATCH")
    if expected["kind"] == "screenshot":
        if source is None and witness.ids.get("content"):
            with witness.content(item) as stream, Image.open(stream) as im:
                if im.format != "PNG":
                    raise ValueError("MIME_MISMATCH")
                im.load()
                item["dimensions"] = list(im.size)
        item["visual"] = "NOT_CHECKED"
        if reference is not None and source is not None:
            try:
                item["pixels"] = compare_png(source, reference)
                item["visual"] = item["pixels"]["status"]
            except Exception:
                item["visual"] = "UNAVAILABLE"
    elif (item["sha256"], item["bytes"]) != (expected["sha256"], expected["bytes"]):
        raise ValueError("BYTE_MISMATCH")
    return item


def correlate(data, items):
    events = validate_session(data)
    if (
        not data.get("complete")
        or data["session"].get("gaps") != 0
        or data["session"].get("pending")
    ):
        raise ValueError("SESSION_GAP")
    # The recorder indexes final outputs by provider, operation and output.
    # The requested My Drive alias and Google's actual parent ID are distinct.
    outputs = {}
    proofs = {}
    for e in events:
        if e["phase"] not in ("output", "verified") or not e.get("outputId"):
            continue
        key = (e["provider"], e["operationId"], e["outputId"])
        if e["phase"] == "output":
            outputs[key] = e
        elif e["provider"] == "google":
            proofs.setdefault(key, []).append(e)
    if not items:
        raise ValueError("NO_OUTPUTS")
    links = []
    for start in range(0, len(items), 128):
        for item in items[start : start + 128]:
            retrospective = item.get("verification") == "REVIEW_PENDING"
            if retrospective:
                item = dict(item, sha256=item["sourceSha256"])
            oid = output(item["name"])
            key = (item["provider"], oid.rsplit("-", 1)[0], oid)
            e = outputs.get(key)
            if (
                oid != item["outputId"]
                or not e
                or data["outputs"].get(":".join(key)) != e["sequence"]
                or e["state"] != "complete"
                or any(
                    item[k] != e.get(k)
                    for k in ("provider", "bytes", "sha256", "destination")
                )
                or item["name"] != (e.get("actual") or e.get("filename"))
            ):
                raise ValueError("RECEIPT_MISMATCH")
            verified = []
            if item["provider"] == "onedrive":
                onedrive_receipt(item)
                if e.get("proof") != item["proof"]:
                    raise ValueError("IDENTITY_MISMATCH")
            if item["provider"] in ("dropbox", "onedrive") and (
                not retrospective or not item.get("objectId") or not item.get("parentId")
                or any(item[k] != e.get(k) for k in ("objectId", "parentId"))
            ):
                raise ValueError("IDENTITY_MISMATCH")
            if item["provider"] == "google":
                verified = proofs.get(key, [])
                requested = e.get("parentId")
                parent = item.get("parentId")
                alias = requested == "root"
                if retrospective and alias and parent == "root" and verified:
                    parent = verified[0].get("parentId")
                    item = dict(item, parentId=parent)
                if (
                    not parent
                    or parent == "root"
                    or not item.get("objectId")
                    or item["objectId"] != e.get("objectId")
                    or (
                        alias
                        and (
                            route(item["destination"]).parent != "root" or not verified
                        )
                    )
                    or (not alias and requested != parent)
                    or any(
                        proof["sequence"] >= e["sequence"]
                        or any(
                            item[k] != proof.get(k)
                            for k in ("objectId", "parentId", "sha256", "bytes")
                        )
                        for proof in verified
                    )
                ):
                    raise ValueError("IDENTITY_MISMATCH")
            links.append(
                dict(
                    operation=e["operationId"],
                    output=e["outputId"],
                    sequence=e["sequence"],
                    providerProofs=[v["sequence"] for v in verified],
                    externalReviewPending=retrospective,
                )
            )
    if len({r["output"] for r in links}) != len(items):
        raise ValueError("DUPLICATE")
    return links
