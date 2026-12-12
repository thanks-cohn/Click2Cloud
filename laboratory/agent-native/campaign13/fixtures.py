"""Snapshot an already built upstream tree. Verify every locally available resource."""

import argparse
import json
import subprocess
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from evidence import digest, write
from sites import HERE, REV


def inspect(root):
    entries = json.loads((root / "checksums.json").read_bytes())["resources"]
    local = 0
    for item in entries:
        if (
            not item["url"].startswith("fixtures/")
            or item["availability"] != "available"
        ):
            continue
        path = root / item["url"]
        if digest(path) != item["sha256"] or path.stat().st_size != item["size_bytes"]:
            raise ValueError("Bad fixture " + item["id"])
        local += 1
    return dict(
        revision=REV,
        localResources=local,
        photographic="BLOCKED",
        files={
            p.relative_to(root).as_posix(): digest(p)
            for p in sorted(root.rglob("*"))
            if p.is_file()
        },
    )


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        if self.path == "/__control/503":
            self.send_error(503)
            return
        super().do_GET()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--pin", type=Path)
    a = parser.parse_args()
    if a.pin:
        if (
            subprocess.check_output(
                ["git", "rev-parse", "HEAD"], cwd=a.pin, text=True
            ).strip()
            != REV
        ):
            raise ValueError("Revision mismatch")
        data = inspect(a.pin / "dist")
        write(HERE / "site-pin.json", data)
        print(data["localResources"])
    else:
        root = HERE / "site"
        if inspect(root) != json.loads((HERE / "site-pin.json").read_bytes()):
            raise ValueError("Fixture mismatch")
        ThreadingHTTPServer(
            ("127.0.0.1", 8765), partial(Handler, directory=str(root))
        ).serve_forever()
