"""Check extracted file bytes before starting the lab."""

from pathlib import Path
import sys
import hashlib
import shutil
import json

if sys.version_info < (3, 11):
    raise SystemExit("Python 3.11 or newer required")
if (
    not Path(".venv/.redown-0.1.11").exists()
    and shutil.disk_usage(".").free < 320 * 1024**2
):
    raise SystemExit("Reserve at least 320 MiB before creating the lab environment.")
manifest = Path("kit.json")
if manifest.is_file():
    for name, expected in json.loads(manifest.read_bytes())["files"].items():
        file = Path(name)
        if (
            file.is_symlink()
            or not file.is_file()
            or hashlib.sha256(file.read_bytes()).hexdigest() != expected
        ):
            raise SystemExit("Kit integrity check failed: " + name)
elif Path("laboratory").exists():
    raise SystemExit("Missing kit.json. Re-extract the full archive.")
