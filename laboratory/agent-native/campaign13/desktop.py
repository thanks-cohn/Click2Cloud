import ctypes
import os
import re
import sys
import time
from sites import allowed, HERE

sys.path.insert(0, str(HERE.parent / "campaign11"))
from physical import unique_anchor


def foreground():
    import psutil

    if sys.platform == "win32":
        from ctypes import wintypes

        user = ctypes.windll.user32
        user.GetForegroundWindow.restype = wintypes.HWND
        handle = user.GetForegroundWindow()
        pid = wintypes.DWORD()
        rect = wintypes.RECT()
        if (
            not handle
            or not user.GetWindowThreadProcessId(
                wintypes.HWND(handle), ctypes.byref(pid)
            )
            or not user.GetWindowRect(wintypes.HWND(handle), ctypes.byref(rect))
        ):
            raise ValueError("NO_WINDOW")
        pid = pid.value
        bounds = (rect.left, rect.top, rect.right, rect.bottom)
    else:
        if (
            sys.platform != "linux"
            or os.getenv("WAYLAND_DISPLAY")
            or os.getenv("XDG_SESSION_TYPE") == "wayland"
            or not os.getenv("DISPLAY")
        ):
            raise ValueError("X11_REQUIRED")
        from Xlib import display, X

        server = display.Display()
        try:
            root = server.screen().root
            handle = int(
                root.get_full_property(
                    server.intern_atom("_NET_ACTIVE_WINDOW"), X.AnyPropertyType
                ).value[0]
            )
            win = server.create_resource_object("window", handle)
            if win.get_wm_class()[-1].lower() not in [
                "chromium",
                "google-chrome",
                "google-chrome-for-testing",
            ]:
                raise ValueError("NOT_CHROME")
            pid = int(
                win.get_full_property(
                    server.intern_atom("_NET_WM_PID"), X.AnyPropertyType
                ).value[0]
            )
            size = win.get_geometry()
            pos = root.translate_coords(win, 0, 0)
            bounds = (pos.x, pos.y, pos.x + size.width, pos.y + size.height)
        finally:
            server.close()
    process = psutil.Process(pid)
    if process.name().lower() not in [
        "chrome",
        "chrome.exe",
        "chromium",
        "chromium.exe",
        "google-chrome",
    ]:
        raise ValueError("NOT_CHROME")
    return handle, pid, process.create_time(), bounds


class Desktop:
    def __init__(self, site, folder, stream, guard):
        self.target = foreground()
        import pyautogui as gui
        import pyperclip

        gui.PAUSE = 0.035
        gui.FAILSAFE = True
        self.gui, self.clip = gui, pyperclip
        self.folder, self.site, self.stream, self.guard = folder, site, stream, guard
        self.journey = "handoff"
        self.size = gui.size()
        self.deadline = float("inf")
        self.region_cache = {}
        self.panel = None
        self.focus()

    def focus(self):
        self.guard()
        if time.monotonic() > self.deadline:
            raise TimeoutError("CASE_TIMEOUT")
        if foreground() != self.target or self.size != self.gui.size():
            raise ValueError("FOCUS_CHANGED")

    def boundary(self, kind, fn, **fields):
        self.focus()
        start = self.stream.log("attempt", kind=kind, journey=self.journey, **fields)
        success = False
        try:
            fn()
            success = True
        finally:
            self.stream.log(
                "returned",
                action=start["sequence"],
                success=success,
                journey=self.journey,
            )
        self.focus()

    def address(self):
        original = self.clip.paste()
        if len(original) > 16384:
            raise ValueError("CLIPBOARD_TOO_LARGE")
        self.boundary("address-focus", lambda: self.gui.hotkey("ctrl", "l"))
        try:
            self.clip.copy("")
            self.boundary("address-copy", lambda: self.gui.hotkey("ctrl", "c"))
            time.sleep(0.08)
            value = self.clip.paste()
        finally:
            self.clip.copy(original)
            self.boundary("address-restore", lambda: self.gui.press("esc"))
        if not allowed(self.site, value):
            raise ValueError("WRONG_ADDRESS")
        self.stream.log("address-verified", site=self.site["id"])

    def navigate(self):
        self.boundary("new-tab", lambda: self.gui.hotkey("ctrl", "t"))
        time.sleep(0.35)
        self.boundary(
            "navigate", lambda: self.gui.write(self.site["url"], interval=0.015)
        )
        self.boundary("open", lambda: self.gui.press("enter"))
        time.sleep(2)

    def anchor(self, name):
        from PIL import ImageGrab, Image

        if not re.fullmatch("[a-z0-9-]{1,60}", name):
            raise ValueError("ANCHOR_INVALID")
        path = self.folder / (name + ".png")
        if not path.is_file():
            raise ValueError("CALIBRATION_REQUIRED")
        self.focus()
        x, y, right, bottom = self.target[3]
        with Image.open(path) as template:
            if min(template.size) < 8:
                raise ValueError("ANCHOR_TOO_SMALL")
            image = ImageGrab.grab((x, y, right, bottom))
            point = unique_anchor(
                self.gui, template.convert("RGB"), image.convert("RGB")
            )
        self.focus()
        self.stream.log("anchor", name=name, confidence=1, journey=self.journey)
        return x + point.x, y + point.y

    def ready(self):
        self.address()
        self.anchor(self.site["anchor"])

    def panel_find(self, name):
        for i in range(12):
            try:
                return self.anchor(name)
            except ValueError as ex:
                if str(ex) != "ANCHOR_NOT_UNIQUE" or not self.panel:
                    raise
            x, y = self.panel
            self.boundary(
                "scroll",
                lambda: self.gui.scroll(-3, x=x, y=y),
                target="shelf",
                x=x,
                y=y,
            )
            time.sleep(0.25)
        raise ValueError("CONTROL_NOT_VISIBLE")

    def panel_click(self, name):
        x, y = self.panel_find(name)
        self.boundary("click", lambda: self.gui.click(x, y), target=name, x=x, y=y)
        time.sleep(0.4)

    def click(self, name, button="left"):
        x, y = self.anchor(name)
        self.boundary(
            "click",
            lambda: self.gui.click(x, y, button=button),
            x=x,
            y=y,
            target=name,
            button=button,
        )
        time.sleep(0.35)

    def key(self, kind, keys, scheduled=None):
        self.boundary(
            kind,
            lambda: self.gui.hotkey(*keys.split("+")),
            keys=keys,
            scheduledNs=scheduled,
        )

    def shots(self, count, gap, shortcut="alt+q"):
        self.ready()
        start = time.monotonic_ns()
        for n in range(count):
            target = start + n * gap * 1000000
            while time.monotonic_ns() < target:
                self.focus()
                time.sleep(0.01)
            self.anchor(self.site["anchor"])
            self.key("screenshot", shortcut, target)

    def native(self):
        self.ready()
        self.click("resource", "right")
        x, y = self.anchor("native")
        self.boundary("native", lambda: self.gui.click(x, y), x=x, y=y)

    def settings(self):
        self.ready()
        self.key("settings", "ctrl+shift+8")
        time.sleep(0.7)
        self.panel = self.anchor("settings")

    def routes(self, desired, expected):
        self.settings()
        self.click("screenshots-tab")
        self.anchor("saved-choices")
        options = ["general", "redown", "general-cloud", "redown-folder"]

        def inspect(key):
            matches = []
            for suffix in ["-off", "-on"]:
                try:
                    self.anchor(key + suffix)
                except ValueError as ex:
                    if str(ex) != "ANCHOR_NOT_UNIQUE":
                        raise
                else:
                    matches.append(suffix)
            if len(matches) != 1:
                raise ValueError("CHOICE_AMBIGUOUS")
            return matches[0] == "-on"

        selected = {key for key in options if inspect(key)}
        if selected != expected:
            raise ValueError("PREPARED_STATE_CHANGED")
        for key in options:
            if (key in selected) != (key in desired):
                self.click(key + ("-on" if key in selected else "-off"))
                if inspect(key) != (key in desired):
                    raise ValueError("UNCONFIRMED_SETTING")
        self.click("fixture-focus")
        self.ready()

    def record(self):
        self.settings()
        self.panel_click("debug-off")
        self.panel_click("heavy")
        for item, value in [("name", "research"), ("hours", "4")]:
            self.panel_click(item)
            self.boundary("session-field", lambda: self.gui.write(value), target=item)
        self.panel_click("start")
        self.panel_find("recording")

    def finalize(self):
        self.settings()
        self.panel_find("recording")
        self.panel_click("stop")
        for _ in range(18):
            try:
                self.anchor("completed")
                break
            except ValueError as e:
                if str(e) != "ANCHOR_NOT_UNIQUE":
                    raise
                time.sleep(1)
        else:
            raise ValueError("FINALIZATION_UNCONFIRMED")
        self.panel_click("export-json")
        self.panel_click("export-jsonl")


def recovery(code, disconnected, budget):
    return (
        budget > 0
        and disconnected
        and code
        in {"GOOGLE_TOKEN_EXPIRED", "GOOGLE_AUTH_REQUIRED", "GOOGLE_SCOPE_REQUIRED"}
    )


def calibrate(site, folder, stream, name, rect, delay):
    """User-selected crop of a verified test surface, never a full-screen artifact."""
    from PIL import ImageGrab

    if not re.fullmatch("[a-z0-9-]{1,60}", name) or not 1 <= delay <= 300:
        raise ValueError("CALIBRATION_INPUT")
    x, y, w, h = rect
    if min(w, h) < 8 or w > 500 or h > 200 or x < 0 or y < 0:
        raise ValueError("CROP_SIZE")
    time.sleep(delay)
    import sites

    sites.verify(site)
    d = Desktop(site, folder, stream, lambda: None)
    d.address()
    l, t, r, b = d.target[3]
    if x < l or y < t or x + w > r or y + h > b:
        raise ValueError("CROP_OUTSIDE_WINDOW")
    d.focus()
    crop = ImageGrab.grab((x, y, x + w, y + h))
    d.focus()
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / (name + ".png")
    with path.open("xb") as out:
        crop.save(out, "PNG")
    d.anchor(name)
    return {"name": name, "unique": True}
