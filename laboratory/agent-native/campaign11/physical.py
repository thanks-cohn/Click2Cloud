"""Owner-observed physical Local journey. PyAutoGUI is only imported for a physical run."""
import argparse
from hashlib import sha256
from http.server import BaseHTTPRequestHandler, HTTPServer
import json
from pathlib import Path
import re
import time

ROOT = Path(__file__).resolve().parents[3]
SCENARIOS = ROOT / "laboratory/agent-native/campaign8/scenarios.json"
PNG = ROOT / "tests/fixtures/images/picture.png"
FIXTURE = b"""<!doctype html><meta charset=utf-8><title>ReDown Local qualification</title>
<body style="background:#37a390"><h1>ReDown Local qualification</h1>
<p><a href="/selected-image"><img alt="Selected qualification image" src="/selected-image" width="180"></a></p>
<div style="width:200px;height:100px;background:#de7f49"></div></body>"""


def fixture():
    png = PNG.read_bytes()
    assert sha256(png).hexdigest() == json.loads(SCENARIOS.read_bytes())["sourceByteOracle"]["sha256"]

    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            routes = {"/": (FIXTURE, "text/html; charset=utf-8"), "/selected-image": (png, "image/png")}
            if self.path not in routes:
                self.send_error(404)
                return
            data, content_type = routes[self.path]
            self.send_response(200)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

    with HTTPServer(("127.0.0.1", 8765), Handler) as server:
        print("http://127.0.0.1:8765/", flush=True)
        server.serve_forever()


def paths(directory):
    return {path for path in directory.rglob("*") if path.is_file()}


def plan(path):
    if path.stat().st_size > 16384:
        raise ValueError("Plan exceeds size limit")
    p = json.loads(path.read_bytes())
    if set(p) != {"schemaVersion", "profile", "version", "extensionId", "downloadRoot",
                  "fixtureLocator", "nativeMenuLocator", "shortcuts", "viewport", "markers"} or p["schemaVersion"] != 1:
        raise ValueError("Unrecognized physical plan")
    if p["profile"] not in {"base-v4", "golden-ux", "golden-engineering", "mini-v2"}:
        raise ValueError("Unrecognized profile")
    if not re.fullmatch(r"[0-9]+(?:\.[0-9]+){2,3}", p["version"]) or not re.fullmatch(r"[a-p]{32}", p["extensionId"]):
        raise ValueError("Build identity required")
    root = Path(p["downloadRoot"])
    if not root.is_absolute() or not root.is_dir() or root.is_symlink() or not (root / ".redown-fixture-downloads").is_file():
        raise ValueError("Use an isolated download directory containing .redown-fixture-downloads")
    for key in ("fixtureLocator", "nativeMenuLocator"):
        relative = Path(p[key])
        full = path.parent / relative
        if relative.name != str(relative) or full.suffix.lower() != ".png" or not full.is_file() or full.is_symlink():
            raise ValueError("Use a calibrated PNG next to the plan: " + key)
    if len(p["shortcuts"]) != 2 or any(not re.fullmatch(r"(?:(?:ctrl|alt|shift|command)\+){1,3}[a-z0-9]",
                                                        chord) for chord in p["shortcuts"]):
        raise ValueError("Record both exact assigned browser chords")
    if len(set(p["shortcuts"])) != 2 or any(len(set(chord.split("+"))) != len(chord.split("+")) for chord in p["shortcuts"]):
        raise ValueError("Duplicate assigned chord or modifier")
    width, height = p["viewport"]
    if not all(type(value) is int and 0 < value <= 16384 for value in (width, height)):
        raise ValueError("Record the calibrated capture dimensions")
    if not 2 <= len(p["markers"]) <= 8:
        raise ValueError("Record at least two calibrated independent pixel markers")
    for x, y, r, g, b in p["markers"]:
        if not (type(x) is int and type(y) is int and 0 <= x < width and 0 <= y < height and
                all(type(value) is int and 0 <= value <= 255 for value in (r, g, b))):
            raise ValueError("Invalid calibrated pixel marker")
    return p


def verify(effect, p, action):
    if effect.is_symlink() or effect.stat().st_size > 32 * 1024**2:
        raise ValueError("Saved file crosses the physical fixture boundary")
    if effect.suffix.lower() != ".png":
        raise ValueError("Expected PNG suffix")
    digest = sha256(effect.read_bytes()).hexdigest()
    if action == "native":
        expected = json.loads(SCENARIOS.read_bytes())["sourceByteOracle"]["sha256"]
        if digest != expected:
            raise ValueError("Native saved file does not match pinned independent fixture")
    else:
        from PIL import Image
        with Image.open(effect) as image:
            if image.format != "PNG" or image.size != tuple(p["viewport"]):
                raise ValueError("Unexpected captured dimensions or file type")
            rgb = image.convert("RGB")
            if any(rgb.getpixel((x, y)) != (r, g, b) for x, y, r, g, b in p["markers"]):
                raise ValueError("Screenshot calibration pixels differ")
    return {"basename": effect.name, "sha256": digest, "bytes": effect.stat().st_size}


def unique_anchor(gui, template, image=None):
    """Share exact matching with the guarded Campaign XIII driver."""
    try:
        hits = list(gui.locateAll(template, image) if image is not None else gui.locateAllOnScreen(template))
    except gui.ImageNotFoundException:
        hits = []
    if len(hits) != 1:
        raise ValueError("ANCHOR_NOT_UNIQUE")
    return gui.center(hits[0])


def exercise(path, p, action):
    import pyautogui as gui
    gui.FAILSAFE = True
    gui.PAUSE = 0.25
    directory = Path(p["downloadRoot"])
    before = paths(directory)

    def find(name):
        template = str(path.parent / p[name])
        return unique_anchor(gui, template)

    point = find("fixtureLocator")
    if action == "native":
        gui.click(point.x, point.y, button="right")
        time.sleep(0.6)
        choice = find("nativeMenuLocator")
        gui.click(choice.x, choice.y)
    else:
        gui.hotkey(*p["shortcuts"][0 if action == "binding-1" else 1].split("+"))
    deadline = time.monotonic() + 15
    stable_since = None
    while time.monotonic() < deadline:
        created = paths(directory) - before
        if len(created) == 1 and all(not item.name.endswith((".crdownload", ".tmp")) for item in created):
            stable_since = stable_since or time.monotonic()
            if time.monotonic() - stable_since >= 2:
                break
        else:
            stable_since = None
        time.sleep(0.2)
    else:
        raise ValueError("Expected exactly one newly completed file in the owned download directory")
    return verify(created.pop(), p, action)


def walk_shelf(directory):
    """Exercise only the tab strip. Use small, local, text-only calibration images."""
    import pyautogui as gui
    gui.FAILSAFE = True
    gui.PAUSE = 0.3
    names = ("providers", "history", "screenshots", "settings")
    print("Focus the Providers tab in the Shelf within five seconds.", flush=True)
    time.sleep(5)
    for index, name in enumerate(names):
        if index:
            gui.press("right")
        anchor = directory / (name + ".png")
        try:
            hits = list(gui.locateAllOnScreen(str(anchor)))
        except gui.ImageNotFoundException:
            hits = []
        if len(hits) != 1:
            raise ValueError("Expected one visible heading matching " + anchor.name)
        print(name, "visible", flush=True)
    gui.press("home")


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("action", choices=("fixture", "shelf", "check-plan", "native", "binding-1", "binding-2"))
    cli.add_argument("plan", nargs="?", type=Path)
    args = cli.parse_args()
    if args.action == "fixture":
        fixture()
        return
    if args.plan is None:
        cli.error("Provide the exact owner-calibrated plan")
    if args.action == "shelf":
        return walk_shelf(args.plan)
    p = plan(args.plan)
    result = {"profile": p["profile"], "version": p["version"], "extensionId": p["extensionId"], "action": args.action}
    if args.action == "check-plan":
        result |= {"tier": "plan-only", "state": "valid"}
    else:
        if input("Confirm the authorized disposable profile and focused loopback fixture [yes]: ") != "yes":
            cli.error("Physical action canceled")
        print("Focus the exact fixture tab now. The action starts in five seconds.", flush=True)
        time.sleep(5)
        result |= {"tier": "physical-file-after-native-input", "effect": exercise(args.plan, p, args.action)}
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
