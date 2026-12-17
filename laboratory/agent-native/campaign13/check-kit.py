"""Check extracted file bytes before starting the lab."""

from pathlib import Path
import sys
import hashlib
import subprocess, importlib.util
import json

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

if sys.version_info < (3, 10):
    raise SystemExit("Use Python 3.10 or newer.")
modules = {
    "cv2": "opencv-python-headless==5.1.0.95",
    "numpy": "numpy==2.5.5" if sys.version_info >= (3,12) else "numpy==2.2.6",
    "PIL": "Pillow>=10",
    "playwright": "playwright==1.62.0",
    "psutil": "psutil>=5.9",
    "jsonschema": "jsonschema>=4.18",
    "pyperclip": "pyperclip>=1.8",
    "pyautogui": "PyAutoGUI>=0.9.54",
}
if sys.platform == "win32":
    modules["comtypes"] = "comtypes>=1.4"
if sys.platform == "linux":
    modules["Xlib"] = "python-xlib>=0.33"
missing = [pkg for mod, pkg in modules.items() if not importlib.util.find_spec(mod)]
if "playwright==1.62.0" not in missing:
    from importlib.metadata import version

    if version("playwright") != "1.62.0":
        missing.append("playwright==1.62.0")
if missing:
    subprocess.check_call(
        [
            sys.executable,
            "-m",
            "pip",
            "install",
            "--disable-pip-version-check",
            *missing,
        ],
        stdout=sys.stderr,
    )
