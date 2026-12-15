"""Inspect Kit plans and pinned public inventory. No operator or browser input."""

from pathlib import Path
import sys, json, hashlib, urllib.request
from urllib.parse import urljoin

sys.path.insert(0, str(Path.cwd() / "laboratory/agent-native/campaign13"))
import photos, acquire, sites

here = Path(__file__).resolve().parent
site = dict(url=sites.CLOUD["url"], releaseSha256=sites.CLOUD["releaseSha256"])
plans = []
for family in ["local", "google", "dropbox", "onedrive"]:
    p = json.loads((here / "runs" / (family + "-plan.log")).read_bytes())
    assert (
        p["provider"] == family
        and p["site"]["url"] == site["url"]
        and p["campaigns"] == 1
        and p["count"] == 2
    )
    (step,) = p["cases"][0]["steps"]
    routes = step["routes"]
    assert (
        len(set(routes)) == 2
        and p["focused"]
        and step["kinds"] == ["original", "thumbnail", "screenshot"]
    )
    work = list(acquire.workload(step["kinds"], routes, routes, p, 0))
    assert len(work) * 2 == p["files"] == 12
    print(family, work, flush=True)
    plans.append(p)

rows = photos.verify(lambda event, **kw: print(event, kw, flush=True), site=site)
samples = [list(acquire.sample(rows, p, 0)) for p in plans]
assert (
    all(s == samples[0] for s in samples) and len(set(r["id"] for r in samples[0])) == 2
)
fields = [
    "id",
    "format",
    "url",
    "size_bytes",
    "sha256",
    "thumbnail",
    "thumbnail_size_bytes",
    "thumbnail_sha256",
]
print(json.dumps([{k: r[k] for k in fields} for r in samples[0]], indent=2), flush=True)
client = urllib.request.build_opener(sites.NoRedirect)
for r in samples[0]:
    for key, prefix in [("url", ""), ("thumbnail", "thumbnail_")]:
        url = urljoin(site["url"], r[key])
        assert url.startswith(site["url"])
        try:
            resource = client.open(url, timeout=8)
        except urllib.error.HTTPError as e:
            print(
                r["id"],
                key,
                "unavailable",
                e.code,
                e.headers.get("x-deny-reason"),
                e.headers.get("x-mitmproxy-blocked-reason"),
                flush=True,
            )
            continue
        with resource as response:
            content = response.read(4 * 1024**2 + 1)
            assert (
                len(content) == r[prefix + "size_bytes"]
                and hashlib.sha256(content).hexdigest() == r[prefix + "sha256"]
            )
            print(r["id"], key, "verified", len(content), flush=True)
