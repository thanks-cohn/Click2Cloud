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
    from unittest.mock import patch
    view.provider.set("OneDrive")
    view.count.set("1")
    view.campaigns.set("1")
    view.seconds.set("")
    for label, total in [("Right-click only", 4), ("Screenshots only", 2), ("All", 6)]:
        view.action.set(label)
        with patch.object(view, "issue") as dispatch:
            view.start()
            argv = dispatch.call_args.args[0]
            plan = launcher.lab.dispatch(argv + ["--preview"])
            assert plan["routes"] == ["onedrive-root", "onedrive-folder"]
            assert plan["files"] == total and "--drive-witness" not in argv
            print("Start", label, total, plan["routes"])
    view.provider.set("All")
    view.action.set("All")
    view.count.set("5")
    view.campaigns.set("")
    view.seconds.set("7200")
    view.issue(["status"])
    view.setup()
    root.update()
    assert (
        view.campaigns.get() == ""
        and view.seconds.get() == "7200"
        and view.count.get() == "5"
        and view.nav.current() == 0
    )
    for child in root.winfo_children():
        if isinstance(child, tk.Toplevel):
            child.destroy()
    view.issue(["acquire", "--preview", "--retry=1000ms"])
    assert "1000ms" in view.console.get("1.0", "end")
    assert view.site_id() == "photo-v2"
    view.work.set("Custom Python Journey")
    view.workload()
    assert "INPUT REQUIRED" in view.console.get("1.0", "end")
    assert view.run.instate(["disabled"])
    view.work.current(0)
    view.workload()
    view.issue(["run", "--all-legacy", "--requests", "1", "--delay", "0"])
    timeout = time.monotonic() + 10
    while view.running and time.monotonic() < timeout:
        root.update()
        time.sleep(0.03)
    assert not view.running
    (report,) = list(Path(tmp).glob("reports/*/report.json"))
    launcher.lab.dispatch(["validate", str(report)])
    assert launcher.json.loads(report.read_text())["blocker"] in (
        "REQUEST_LIMIT",
        "SITE_UNREACHABLE",
    )
    assert len(launcher.json.loads(report.read_text())["cases"]) == 42
    root.destroy()
    print("PASS · Tk defaults, custom trust interlock, All, blocked setup and report")
