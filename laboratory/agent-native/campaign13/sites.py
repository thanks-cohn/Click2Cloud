"""Site registry. Registration is offline and never fetches a candidate URL."""

import hashlib
import ipaddress
import json
import re
import socket
import urllib.request
from pathlib import Path
from urllib.parse import urlsplit
from evidence import write

HERE = Path(__file__).resolve().parent
PUBLIC = "https://thanks-cohn.github.io/ReDown-Research-Site/"
LOCAL = "http://127.0.0.1:8765/"
REV = "3c52f80d574a8da8c6b1cb2818f492a4bad91206"
CLOUD = json.loads((HERE / "photo-cloudflare.json").read_bytes())
SOURCE = "https://github.com/thanks-cohn/ReDown-Research-Site"


def canonical(raw, local=False):
    if local and raw == LOCAL:
        return raw
    if (
        not isinstance(raw, str)
        or len(raw) > 1024
        or not re.fullmatch(r"https://[a-z0-9.-]+(?:/[A-Za-z0-9_./-]*)?", raw)
    ):
        raise ValueError("URL_SYNTAX")
    u = urlsplit(raw)
    labels = u.hostname.split(".")
    if (
        len(labels) < 2
        or not re.fullmatch("[a-z]{2,63}", labels[-1])
        or labels[-1] in ("internal", "local", "localhost", "lan")
        or any(
            not re.fullmatch("[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?", part)
            or part.startswith("xn--")
            for part in labels
        )
        or "//" in u.path
        or any(p in (".", "..") for p in u.path.split("/"))
    ):
        raise ValueError("URL_BOUNDARY")
    if "thanks-cohn" in u.hostname and raw != PUBLIC:
        raise ValueError("URL_LOOKALIKE")
    return raw.rstrip("/") + "/"


def allowed(site, url):
    base, sep, fragment = url.partition("#")
    return base == site["url"] and (not sep or fragment in site["fragments"])


def defaults():
    pin = HERE / "site-pin.json"
    hashes = json.loads(pin.read_bytes())["files"] if pin.exists() else {}

    def make(key, url, name):
        return dict(
            id=key,
            url=url,
            name=name,
            revision=REV,
            source=SOURCE,
            version=1,
            artifacts={
                n: hashes[n]
                for n in ["index.html", "app.js", "experiments.js", "search.js"]
                if n in hashes
            },
            fragments=["library", "experiments", "test-burst", "test-screenshot"],
            anchor="site",
            capabilities=["controls", "search"],
            inventory="inventory.json",
            checksum="checksums.json",
            search="search-tests.json",
            bindings=["J%02d" % i for i in range(42)],
        )

    return dict(
        schemaVersion=1,
        selected="photo-v2",
        sites={
            "photo-v2": dict(
                id="photo-v2",
                name="Photo v2 · Cloudflare",
                url=CLOUD["url"],
                contract="photo-v2",
                revision=CLOUD["revision"],
                fragments=["library"],
            ),
            "canonical": make("canonical", PUBLIC, "ReDown Research Laboratory"),
            "local": make("local", LOCAL, "Pinned loopback controls"),
        },
    )


def read(folder):
    file = folder / "sites.json"
    data = defaults()
    if file.exists():
        custom = json.loads(file.read_bytes())
        if custom["schemaVersion"] != 1:
            raise ValueError("REGISTRY_VERSION")
        for key, site in custom["sites"].items():
            if (
                key in data["sites"]
                or key != site["id"]
                or canonical(site["url"]) != site["url"]
            ):
                raise ValueError("REGISTRY_INVALID")
            data["sites"][key] = site
        data["selected"] = custom["selected"]
        if data["selected"] == "canonical" and not custom.get("explicit"):
            data["selected"] = "photo-v2"
    return data


def website(folder, op, args):
    data = read(folder)
    sites = data["sites"]
    if op == "list" and not args:
        return data
    if op in ["show", "validate"] and len(args) == 1:
        site = sites[args[0]]
        canonical(site["url"], site["id"] == "local")
        return site
    if op in ["add", "edit", "import"]:
        if op == "import":
            (file,) = args
            extra = json.loads(Path(file).read_bytes())
            name, url = extra["name"], canonical(extra["url"])
        else:
            if op == "edit":
                key, *args = args
            name, url = args
            url = canonical(url)
            extra = {}
        if not name.strip() or not name.isprintable() or len(name) > 70:
            raise ValueError("SITE_NAME")
        if op != "edit":
            key = "site." + hashlib.sha256(url.encode()).hexdigest()[:12]
        elif key not in sites or not key.startswith("site."):
            raise ValueError("PROTECTED")
        if any(
            s["url"] == url and (op != "edit" or s["id"] != key) for s in sites.values()
        ):
            raise ValueError("DUPLICATE")
        site = dict(
            id=key,
            name=name,
            url=url,
            version=sites.get(key, {}).get("version", 0) + 1,
            contract="legacy" if extra else "photo-v2",
            capabilities=[],
            artifacts={},
            bindings=[],
            fragments=[],
            anchor="site",
            revision=None,
        )
        if extra:
            if extra["schemaVersion"] != 1 or not re.fullmatch(
                "[a-z0-9-]+", extra["anchor"]
            ):
                raise ValueError("SITE_CONTRACT")
            for field in [
                "artifacts",
                "bindings",
                "capabilities",
                "fragments",
                "anchor",
                "revision",
                "inventory",
                "checksum",
                "search",
            ]:
                site[field] = extra[field]
            if (
                not site["revision"]
                or "index.html" not in site["artifacts"]
                or len(site["artifacts"]) > 8
                or any(
                    not re.fullmatch(r"[A-Za-z0-9_-]+\.(html|js|json)", n)
                    or not re.fullmatch("[a-f0-9]{64}", h)
                    for n, h in site["artifacts"].items()
                )
            ):
                raise ValueError("SITE_PIN")
        sites[key] = site
        if not extra:
            data["selected"] = key
    elif op == "select":
        (key,) = args
        if key not in sites:
            raise ValueError("UNKNOWN_SITE")
        data["selected"] = key
    elif op == "remove":
        key, confirmation = args
        if not key.startswith("site.") or confirmation != "confirm":
            raise ValueError("CONFIRM_REQUIRED")
        del sites[key]
        if data["selected"] == key:
            data["selected"] = "photo-v2"
    else:
        raise ValueError("WEBSITE_ARGUMENTS")
    write(
        folder / "sites.json",
        dict(
            data,
            explicit=True,
            sites={k: s for k, s in sites.items() if k.startswith("site.")},
        ),
    )
    return data


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        raise ValueError("REDIRECT")


def verify(site):
    if not site["artifacts"]:
        raise ValueError("UNQUALIFIED_SITE")
    url = canonical(site["url"], site["id"] == "local")
    if site["id"] != "local" and any(
        not ipaddress.ip_address(row[4][0]).is_global
        for row in socket.getaddrinfo(urlsplit(url).hostname, 443)
    ):
        raise ValueError("NONPUBLIC_SITE")
    client = urllib.request.build_opener(NoRedirect)
    for name, expected in site["artifacts"].items():
        target = url + ("" if name == "index.html" else name)
        with client.open(target, timeout=6) as response:
            if (
                response.geturl() != target
                or hashlib.sha256(response.read(2097153)).hexdigest() != expected
            ):
                raise ValueError("FIXTURE_DIGEST")
