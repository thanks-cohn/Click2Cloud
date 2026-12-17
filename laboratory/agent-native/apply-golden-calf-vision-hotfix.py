"""Owner diagnostic patch: local OpenCV proposals + any verified visible image point."""
import ast
import hashlib
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path
from urllib.request import urlopen

PIN = "da0564227d04209d20e8878a50778264f35d61e5"
REL = "laboratory/agent-native/campaign13/chrome_images.py"
OLD = "6befc3eb59f1e98cb1a30396372190510330e31f"
NEW = "3a540c753ea3721ab8f3d3d79465ac70e83e5fa6"
PID_PATCH = "4b19347c7e0b598f1ec7bc9fe11dddccc0bfa98b"

def sha(data):
    return hashlib.sha256(data).hexdigest()

def blob(data):
    return hashlib.sha1(("blob %d" % len(data)).encode() + b"\0" + data).hexdigest()

if len(sys.argv) != 2:
    raise SystemExit("Usage: python3 apply-golden-calf-vision-hotfix.py EXTRACTED_KIT_DIRECTORY")
root = Path(sys.argv[1]).expanduser().resolve()
manifest = root / "kit.json"
identity = json.loads(manifest.read_bytes())
if (identity["version"], identity["extension"], identity["source"]) != ("0.1.20", "0.1.17", PID_PATCH):
    raise SystemExit("Expected Kit 0.1.20 with the previous PID hotfix")
for name, expected in identity["files"].items():
    p = root / name
    if not p.is_file() or p.is_symlink() or sha(p.read_bytes()) != expected:
        raise SystemExit("Existing kit integrity check failed: " + name)
p = root / REL
if REL not in identity["files"] or blob(p.read_bytes()) != OLD:
    raise SystemExit("Unexpected image instrument bytes")
with urlopen("https://raw.githubusercontent.com/thanks-cohn/Click2Cloud/" + PIN + "/" + REL, timeout=30) as response:
    data = response.read()
if blob(data) != NEW:
    raise SystemExit("Published patch bytes did not match")
compile(data, REL, "exec")
tree = ast.parse(data)
node = next(n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name == "visual_points")
# Test the exact downloaded function in the same Python environment as launch.sh.
fn = ast.unparse(node)
python = os.environ.get("REDOWN_PYTHON")
if not python:
    python = str(Path(os.environ["VIRTUAL_ENV"]) / "bin/python") if os.environ.get("VIRTUAL_ENV") else str(root / ".venv/bin/python")
if not Path(python).is_file() and not shutil.which(python):
    raise SystemExit("Kit Python unavailable: launch the original kit once")
backup = root.parent / (root.name + "-before-vision-hotfix")
if backup.exists():
    raise SystemExit("Backup already exists: " + str(backup))
if subprocess.call([python, "-c", "import cv2, numpy"]) != 0:
    subprocess.check_call([python, "-m", "pip", "install", "opencv-python-headless"])
smoke = """
import cv2, numpy as np
rng = np.random.default_rng(7)
image = np.full((480, 640, 3), 240, dtype=np.uint8)
image[80:400, 160:480] = rng.integers(0, 256, (320, 320, 3), dtype=np.uint8)
ok, encoded = cv2.imencode(".png", image)
assert ok
points = visual_points(encoded.tobytes())
assert points and all(0 <= x < 640 and 0 <= y < 480 for x,y in points)
assert any(160 <= x < 480 and 80 <= y < 400 for x,y in points)
ok, blank = cv2.imencode(".png", np.zeros((480, 640, 3), dtype=np.uint8))
assert ok and not visual_points(blank.tobytes())
print("OpenCV", cv2.__version__, "- synthetic visual proposal smoke test passed")
"""
subprocess.check_call([python, "-B", "-c", fn + "\n" + smoke])
backup.mkdir()
shutil.copy2(manifest, backup / "kit.json")
bp = backup / REL
bp.parent.mkdir(parents=True, exist_ok=True)
shutil.copy2(p, bp)
try:
    p.write_bytes(data)
    identity["files"][REL] = sha(data)
    identity["source"] = PIN
    manifest.write_text(json.dumps(identity, indent=2) + "\n", encoding="utf-8")
    assert all(sha((root / n).read_bytes()) == h for n,h in identity["files"].items())
except BaseException:
    shutil.copy2(bp, p)
    shutil.copy2(backup / "kit.json", manifest)
    raise
print("Patched Kit 0.1.20: OpenCV discovery + visible image hit grid")
print("Source:", PIN)
print("Backup:", backup)
print("Extension untouched. Close the old GUI and relaunch the kit.")
