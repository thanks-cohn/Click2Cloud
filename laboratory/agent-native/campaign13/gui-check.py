"""X11/CMD smoke test of the real launcher using an unconfigured, isolated state directory."""

import os
import tempfile
import time
import tkinter as tk
from pathlib import Path

with tempfile.TemporaryDirectory() as tmp:
    os.environ["REDOWN_LAB"] = tmp
    import launcher

    root = tk.Tk()
    view = launcher.Launcher(root)
    root.update()
    assert (
        view.mode.current() == 0
        and view.minimize.get()
        and view.delay.get() == view.placeholder
    )
    view.issue(["status"])
    view.setup()
    root.update()
    assert set(view.declared) == {"general", "redown", "general-cloud", "redown-folder"}
    for child in root.winfo_children():
        if isinstance(child, tk.Toplevel):
            child.destroy()
    view.issue(["acquire", "--preview", "--retry=1000ms"])
    assert "1000ms" in view.console.get("1.0", "end")
    assert view.site_id() == "photo-v2"
    view.work.current(5)
    view.workload()
    assert "INPUT REQUIRED" in view.console.get("1.0", "end")
    assert view.run.instate(["disabled"])
    view.work.current(0)
    view.workload()
    view.start(True)
    timeout = time.monotonic() + 10
    while view.running and time.monotonic() < timeout:
        root.update()
        time.sleep(0.03)
    assert not view.running
    (report,) = list(Path(tmp).glob("reports/*/report.json"))
    launcher.lab.dispatch(["validate", str(report)])
    assert "CONFIRM_DEDICATED_INSTALL" in report.read_text()
    assert len(launcher.json.loads(report.read_text())["cases"]) == 42
    root.destroy()
    print("PASS · Tk defaults, custom trust interlock, All, blocked setup and report")
