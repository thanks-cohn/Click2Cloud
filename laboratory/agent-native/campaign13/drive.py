"""Separate read-only Drive instrument for an explicitly supplied credential.
Only exact, UUID-marked test names. No browser access, content download or mutation.
"""

import argparse
import json
import urllib.parse
import urllib.request
from pathlib import Path
from sites import NoRedirect
from evidence import stamp, write, validate_session, Files


def observe(session, root, folder, get):
    events = validate_session(session)
    targets = {
        e["outputId"]: e
        for e in events
        if e["phase"] == "output" and e["provider"] == "google"
    }
    if len(targets) > 128:
        raise ValueError("SELECT_SMALLER_SESSION")
    results = []
    for item in targets.values():
        name = item["filename"]
        if not Files.pattern.fullmatch(name):
            raise ValueError("TEST_NAME_REQUIRED")
        before = stamp()
        page = get(
            {
                "q": f"trashed = false and name = '{name}'",
                "spaces": "drive",
                "pageSize": 10,
                "fields": "nextPageToken,incompleteSearch,files(id,name,size,parents,sha256Checksum,createdTime,modifiedTime)",
            }
        )
        partial = bool(page.get("nextPageToken") or page.get("incompleteSearch"))
        if partial or not page.get("files"):
            results.append(
                dict(
                    provider="google",
                    phase="gap",
                    name=name,
                    reason="PARTIAL" if partial else "NOT_VISIBLE",
                    **stamp(),
                )
            )
        for f in page.get("files", []):
            parent = f["parents"][0] if len(f.get("parents", [])) == 1 else None
            results.append(
                dict(
                    provider="google",
                    phase="object",
                    objectId=f["id"],
                    name=f["name"],
                    bytes=int(f.get("size", -1)),
                    parentId=parent,
                    destination="general-cloud"
                    if parent == root
                    else "redown-folder"
                    if parent == folder
                    else "other",
                    sha256=f.get("sha256Checksum"),
                    providerCreated=f.get("createdTime"),
                    providerModified=f.get("modifiedTime"),
                    searchComplete=not partial,
                    started=before,
                    **stamp(),
                )
            )
    return results


def main():
    import getpass

    p = argparse.ArgumentParser()
    p.add_argument("session", type=Path)
    p.add_argument("out", type=Path)
    p.add_argument("--root", required=True)
    p.add_argument("--folder", required=True)
    a = p.parse_args()
    if a.out.exists() or a.root == a.folder:
        raise ValueError("OUTPUT_OR_PARENT_INVALID")
    token = getpass.getpass(
        "Separate read-only test verifier access token (never a browser token): "
    )
    if not token:
        raise ValueError("NO_VERIFIER_GRANT")
    client = urllib.request.build_opener(NoRedirect)

    def get(params):
        url = "https://www.googleapis.com/drive/v3/files?" + urllib.parse.urlencode(
            params
        )
        request = urllib.request.Request(
            url, headers={"Authorization": "Bearer " + token}
        )
        with client.open(request, timeout=8) as response:
            return json.loads(response.read(65536))

    write(a.out, observe(json.loads(a.session.read_bytes()), a.root, a.folder, get))


if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        raise SystemExit("Drive readback blocked · " + type(e).__name__)
