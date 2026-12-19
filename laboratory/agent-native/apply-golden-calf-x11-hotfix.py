"""Repair native X11 hit validation on top of the vision hotfix."""
import hashlib
import json
import shutil
import sys
from pathlib import Path
from urllib.request import urlopen

PREVIOUS = "da0564227d04209d20e8878a50778264f35d61e5"
PIN = "e8aa276984a6f17a33fba857896784a9a058bef8"
REL = "laboratory/agent-native/campaign13/linux14.py"
OLD = "bdc324ef06ab74848bf4a873770b54b3716b1b8a"
NEW = "7abc0ee28e14d7c06819cae476c19836cb777a1e"

def sha(data):
    return hashlib.sha256(data).hexdigest()

def blob(data):
    return hashlib.sha1(("blob %d" % len(data)).encode() + b"\0" + data).hexdigest()

if len(sys.argv) != 2:
    raise SystemExit("Usage: python3 apply-golden-calf-x11-hotfix.py EXTRACTED_KIT_DIRECTORY")
root = Path(sys.argv[1]).expanduser().resolve()
manifest = root / "kit.json"
identity = json.loads(manifest.read_bytes())
if (identity["version"], identity["extension"], identity["source"]) != ("0.1.20", "0.1.17", PREVIOUS):
    raise SystemExit("Expected Kit 0.1.20 with the vision hotfix")
for name, expected in identity["files"].items():
    p = root / name
    if not p.is_file() or p.is_symlink() or sha(p.read_bytes()) != expected:
        raise SystemExit("Existing kit integrity check failed: " + name)
p = root / REL
if REL not in identity["files"] or blob(p.read_bytes()) != OLD:
    raise SystemExit("Unexpected native observer bytes")
with urlopen("https://raw.githubusercontent.com/thanks-cohn/Click2Cloud/" + PIN + "/" + REL, timeout=30) as response:
    data = response.read()
if blob(data) != NEW:
    raise SystemExit("Published patch bytes did not match")
compile(data, REL, "exec")
backup = root.parent / (root.name + "-before-x11-hit-hotfix")
if backup.exists():
    raise SystemExit("Backup already exists: " + str(backup))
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
print("Patched Kit 0.1.20: X11 click-point window ancestry")
print("Source:", PIN)
print("Backup:", backup)
print("Vision and extension unchanged. Relaunch the kit.")
