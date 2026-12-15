"""X11/Tk isolated GUI button and command entry. No browser work."""

import os, tempfile, time, tkinter as tk
from unittest.mock import patch

with tempfile.TemporaryDirectory() as private:
    os.environ["REDOWN_LAB"] = private
    import launcher

    root = tk.Tk()
    view = launcher.Launcher(root)
    root.update()
    view.provider.set("Dropbox")
    view.count.set("2")
    view.campaigns.set("1")
    view.seconds.set("")

    def complete():
        deadline = time.monotonic() + 5
        while view.resetting and time.monotonic() < deadline:
            root.update()
            time.sleep(0.02)
        assert view.status.cget("text").startswith("Ready"), view.status.cget("text")
        assert not view.busy and not view.running
        print(view.status.cget("text"))

    b = view.reset_button
    print(
        "button bounds",
        b.winfo_rootx(),
        b.winfo_rooty(),
        b.winfo_width(),
        b.winfo_height(),
    )
    assert (
        b.winfo_ismapped()
        and b.winfo_rootx() + b.winfo_width() <= root.winfo_rootx() + root.winfo_width()
    )
    import pyautogui

    pyautogui.click(
        b.winfo_rootx() + b.winfo_width() // 2, b.winfo_rooty() + b.winfo_height() // 2
    )
    root.update()
    complete()
    view.input.insert(0, "reset")
    view.enter()
    complete()
    with patch.object(view, "issue") as send:
        view.start()
        argv = send.call_args.args[0]
        plan = launcher.lab.dispatch(argv + ["--preview"])
        assert plan["files"] == 12 and plan["provider"] == "dropbox"
        print("Start preview", plan["files"], plan["provider"])
    root.destroy()
