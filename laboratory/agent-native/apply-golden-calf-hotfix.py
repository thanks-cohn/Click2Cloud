"""Apply the two-file owner diagnostic hotfix to an intact extracted Kit 0.1.20."""
import hashlib
import json
import shutil
import sys
from pathlib import Path
from urllib.request import urlopen

PIN = "4b19347c7e0b598f1ec7bc9fe11dddccc0bfa98b"
PREFIX = "laboratory/agent-native/campaign13/"
FILES = {
    "desktop.py": ("515e8be412cb08ec558cc80fb37f7fc19e8a00a3", "c3baceb9ffba4dad4a81faa37c9af809cfe63800"),
    "chrome_images.py": ("24791502480e6e069f478752710402c46fcf587e", "6befc3eb59f1e98cb1a30396372190510330e31f"),
}
def sha(data):
    return hashlib.sha256(data).hexdigest()
def blob(data):
    return hashlib.sha1(("blob %d" % len(data)).encode() + b"\0" + data).hexdigest()

if len(sys.argv) != 2:
    raise SystemExit("Usage: python3 apply-golden-calf-hotfix.py EXTRACTED_KIT_DIRECTORY")
root = Path(sys.argv[1]).expanduser().resolve()
manifest = root / "kit.json"
identity = json.loads(manifest.read_bytes())
if identity["version"] != "0.1.20" or identity["extension"] != "0.1.17":
    raise SystemExit("Wrong kit or extension identity")
for name, expected in identity["files"].items():
    p = root / name
    if not p.is_file() or p.is_symlink() or sha(p.read_bytes()) != expected:
        raise SystemExit("Original kit integrity check failed: " + name)
replacements = {}
for name, (old, new) in FILES.items():
    rel = PREFIX + name
    p = root / rel
    if rel not in identity["files"] or blob(p.read_bytes()) != old:
        raise SystemExit("Expected unmodified Kit 0.1.20 file: " + rel)
    with urlopen("https://raw.githubusercontent.com/thanks-cohn/Click2Cloud/" + PIN + "/" + rel, timeout=30) as response:
        data = response.read()
    if blob(data) != new:
        raise SystemExit("Published patch bytes did not match: " + rel)
    compile(data, rel, "exec")
    replacements[rel] = data

backup = root.parent / (root.name + "-before-pid-hotfix")
if backup.exists():
    raise SystemExit("Backup already exists: " + str(backup))
backup.mkdir()
shutil.copy2(manifest, backup / "kit.json")
for rel in replacements:
    p = backup / rel
    p.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(root / rel, p)
try:
    for rel, data in replacements.items():
        (root / rel).write_bytes(data)
        identity["files"][rel] = sha(data)
    identity["source"] = PIN
    manifest.write_text(json.dumps(identity, indent=2) + "\n", encoding="utf-8")
except BaseException:
    for rel in replacements:
        shutil.copy2(backup / rel, root / rel)
    shutil.copy2(backup / "kit.json", manifest)
    raise
print("Patched Kit 0.1.20: verified PID / foreground activation hotfix")
print("Source:", PIN)
print("Backup:", backup)
print("Extension files untouched. Close the old GUI and relaunch the kit.")
