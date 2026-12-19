from pathlib import Path
import sys, time

sys.path.insert(0, "laboratory/agent-native/campaign13")
from desktop import Desktop
from sites import verify, defaults
from evidence import Stream
from PIL import ImageGrab
from research import lock

folder = Path("private/anchors")
site = defaults()["sites"]["local"]
verify(site)
with lock():
    out = Stream(Path("private/" + sys.argv[1] + ".jsonl"), "driver")
    d = Desktop(site, folder, out, lambda: None)
    d.journey = "site-only-control"
    d.deadline = time.monotonic() + 60
    d.ready()
    if sys.argv[1] == "search":
        d.click("audio-tab")
        d.click("query")
        d.boundary(
            "fixture-search",
            lambda: d.gui.write("aud-001", interval=0.08),
            fixture="AUD-001",
        )
        time.sleep(0.7)
        d.key("suggestion", "down")
        d.key("preview", "enter")
    elif sys.argv[1] == "preview":
        d.anchor("audio-preview")
        d.boundary("scroll", lambda: d.gui.scroll(-3))
        d.key("dismiss", "esc")
        d.ready()
    else:
        raise ValueError()
    time.sleep(1)
    d.ready()
    out.close()
    ImageGrab.grab((0, 0, 1440, 650)).save("private/" + sys.argv[1] + ".png")
