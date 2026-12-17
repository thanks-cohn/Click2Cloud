import ctypes
import os
import shutil
import subprocess
import psutil
from pathlib import Path
import re
import sys
import time
from console14 import excluded
from sites import allowed, HERE

sys.path.insert(0, str(HERE.parent / "campaign11"))
from physical import unique_anchor

CHROME = (
    "chrome",
    "chrome.exe",
    "chromium",
    "chromium.exe",
    "google-chrome",
    "chromium-browser",
    "chrome-for-testing",
)


def browser_windows(processes, *, verified_pid=False):
    """Top-level browser windows only. Do not activate transient dialogs."""
    candidates = []
    if sys.platform == "win32":
        from ctypes import wintypes as w

        user = ctypes.windll.user32

        @ctypes.WINFUNCTYPE(w.BOOL, w.HWND, w.LPARAM)
        def visit(hwnd, _):
            name = ctypes.create_unicode_buffer(512)
            pid = w.DWORD()
            user.GetWindowThreadProcessId(w.HWND(hwnd), ctypes.byref(pid))
            if pid.value in processes and user.IsWindowVisible(w.HWND(hwnd)):
                user.GetClassNameW(w.HWND(hwnd), name, len(name))
                if (verified_pid and not user.GetWindow(w.HWND(hwnd), 4)) or (
                    not verified_pid and name.value == "Chrome_WidgetWin_1"
                ):
                    user.GetWindowTextW(w.HWND(hwnd), name, len(name))
                    if name.value:
                        candidates.append((hwnd, pid.value, name.value))
            return True

        user.EnumWindows(visit, 0)
    else:
        from Xlib import display, X

        d = display.Display()
        try:

            def prop(win, name):
                return win.get_full_property(d.intern_atom(name), X.AnyPropertyType)

            windows = prop(d.screen().root, "_NET_CLIENT_LIST")
            for handle in windows.value if windows else ():
                win = d.create_resource_object("window", handle)
                pid = prop(win, "_NET_WM_PID")
                if (
                    pid
                    and pid.value[0] in processes
                    and ((verified_pid and not win.get_wm_transient_for() and (
                        not (types := prop(win, "_NET_WM_WINDOW_TYPE"))
                        or d.intern_atom("_NET_WM_WINDOW_TYPE_NORMAL") in types.value
                    )) or (not verified_pid and any(
                        re.search(r"chrom(e|ium)", s, re.I)
                        for s in win.get_wm_class() or ()
                    )))
                ):
                    name = prop(win, "_NET_WM_NAME")
                    if name:
                        candidates.append(
                            (
                                int(handle),
                                int(pid.value[0]),
                                bytes(name.value).decode(errors="replace"),
                            )
                        )
        finally:
            d.close()
    return candidates


def activate(handle):
    if sys.platform == "win32":
        from ctypes import wintypes

        user = ctypes.windll.user32
        hwnd = wintypes.HWND(handle)
        if user.IsIconic(hwnd):
            user.ShowWindow(hwnd, 9)
        user.SetForegroundWindow(hwnd)
    else:
        from Xlib import display, X, protocol

        d = display.Display()
        try:
            d.screen().root.send_event(
                protocol.event.ClientMessage(
                    window=handle,
                    client_type=d.intern_atom("_NET_ACTIVE_WINDOW"),
                    data=(32, [2, X.CurrentTime, 0, 0, 0]),
                ),
                event_mask=X.SubstructureRedirectMask | X.SubstructureNotifyMask,
            )
            d.sync()
        finally:
            d.close()


def chrome_window(session, log):
    """Reuse the prepared browser. Launch only once when it isn't running."""
    browsers = {}
    for proc in psutil.process_iter(["name"]):
        if (proc.info["name"] or "").lower() not in CHROME:
            continue
        try:
            args = proc.cmdline()
            if args and not any(arg.startswith("--type=") for arg in args):
                browsers[proc.pid] = args
        except psutil.NoSuchProcess:
            continue
    if not browsers:
        if not session.get("launching"):
            session.pop("navigating", None)
            exe = os.getenv("REDOWN_CHROME") or session.get("exe")
            if not exe and sys.platform == "win32":
                exe = next(
                    (
                        str(path)
                        for folder in (
                            "PROGRAMFILES",
                            "PROGRAMFILES(X86)",
                            "LOCALAPPDATA",
                        )
                        if (
                            path := Path(os.getenv(folder, ""))
                            / "Google/Chrome/Application/chrome.exe"
                        ).is_file()
                    ),
                    None,
                )
            exe = (
                exe
                or shutil.which("google-chrome")
                or shutil.which("chromium")
                or shutil.which("chromium-browser")
            )
            if not exe:
                raise ValueError("CHROME_NOT_FOUND")
            args = [exe, "--force-renderer-accessibility"]
            for option in ("user-data-dir", "profile-directory"):
                value = session.get(option)
                if value:
                    args.append("--" + option + "=" + value)
            subprocess.Popen(args, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            session["launching"] = True
            log("chrome-launch")
        raise ValueError("NO_WINDOW")
    candidates = [c for c in browser_windows(browsers) if not excluded(c[2])]
    if session.get("user-data-dir"):
        candidates = [
            c
            for c in candidates
            if "--user-data-dir=" + session["user-data-dir"] in browsers[c[1]]
        ]
    if session.get("profile-directory"):
        candidates = [
            c
            for c in candidates
            if "--profile-directory=" + session["profile-directory"] in browsers[c[1]]
        ]
    if session.get("pid") in browsers:
        candidates = [c for c in candidates if c[1] == session["pid"]]
    if not candidates:
        raise ValueError("NO_WINDOW")
    try:
        active = foreground()[0]
    except ValueError:
        active = None
    chosen = next((c for c in candidates if c[0] == session.get("handle")), None)
    if not chosen:
        bungle = [c for c in candidates if c[2].startswith("Bungle Research Lab |")]
        choices = bungle or candidates
        chosen = next((c for c in choices if c[0] == active), None)
        if not chosen and len(choices) != 1:
            raise ValueError("CHROME_AMBIGUOUS")
        chosen = chosen or choices[0]
    handle, pid, _ = chosen
    if active != handle:
        activate(handle)
        log("chrome-activate", handle=handle)
    if foreground()[:2] != (handle, pid):
        raise ValueError("FOCUS_CHANGED")
    session.update(handle=handle, pid=pid, launching=False, exe=browsers[pid][0])
    for arg in browsers[pid]:
        if arg.startswith(("--user-data-dir=", "--profile-directory=")):
            k, v = arg[2:].split("=", 1)
            if session.get(k) and session[k] != v:
                raise ValueError("PROFILE_CHANGED")
            session[k] = v


def foreground(popup_owner=None, *, observing=False, expected_pid=None):
    if sys.platform == "win32":
        from ctypes import wintypes

        user = ctypes.windll.user32
        user.GetForegroundWindow.restype = wintypes.HWND
        handle = user.GetForegroundWindow()
        pid = wintypes.DWORD()
        if popup_owner and handle and handle != popup_owner[0]:
            popup = wintypes.HWND(handle)
            user.GetWindowThreadProcessId(popup, ctypes.byref(pid))
            name = ctypes.create_unicode_buffer(64)
            user.GetClassNameW(popup, name, len(name))
            user.GetAncestor.restype = wintypes.HWND
            if (
                pid.value == popup_owner[1]
                and name.value in ("#32768", "Chrome_WidgetWin_2")
                and user.GetAncestor(popup, 3) == popup_owner[0]
            ):
                handle = popup_owner[0]
        rect = wintypes.RECT()
        if (
            not handle
            or not user.GetWindowThreadProcessId(
                wintypes.HWND(handle), ctypes.byref(pid)
            )
            or not user.GetWindowRect(wintypes.HWND(handle), ctypes.byref(rect))
        ):
            raise ValueError("NO_WINDOW")
        if not observing:
            title=ctypes.create_unicode_buffer(1024)
            user.GetWindowTextW(wintypes.HWND(handle),title,len(title))
            if excluded(title.value):
                raise ValueError("CONSOLE_EXCLUDED")
        pid = pid.value
        bounds = (rect.left, rect.top, rect.right, rect.bottom)
    else:
        if sys.platform != "linux" or not os.getenv("DISPLAY"):
            raise ValueError("X_DISPLAY_UNAVAILABLE")
        from Xlib import display, X

        server = display.Display()
        try:
            root = server.screen().root
            active = root.get_full_property(
                server.intern_atom("_NET_ACTIVE_WINDOW"), X.AnyPropertyType
            )
            if not active or not active.value[0]:
                raise ValueError("NO_WINDOW")
            handle = int(active.value[0])
            win = server.create_resource_object("window", handle)
            title=win.get_full_property(server.intern_atom("_NET_WM_NAME"),X.AnyPropertyType)
            if not observing and title and excluded(bytes(title.value).decode(errors="replace")):
                raise ValueError("CONSOLE_EXCLUDED")
            klass = win.get_wm_class() or ()
            if expected_pid is None and not any(re.search(r"chrom(e|ium)", name, re.I) for name in klass):
                raise ValueError("NOT_CHROME")
            prop = win.get_full_property(
                server.intern_atom("_NET_WM_PID"), X.AnyPropertyType
            )
            if not prop:
                raise ValueError("PID_UNAVAILABLE")
            pid = int(prop.value[0])
            focused = server.get_input_focus().focus
            while getattr(focused, "id", None) not in (handle, root.id, None):
                focused = focused.query_tree().parent
            if getattr(focused, "id", None) != handle:
                raise ValueError("FOCUS_CHANGED")
            size = win.get_geometry()
            pos = root.translate_coords(win, 0, 0)
            bounds = (pos.x, pos.y, pos.x + size.width, pos.y + size.height)
        finally:
            server.close()
    if expected_pid is not None and pid != expected_pid:
        raise ValueError("FOREGROUND_PID_MISMATCH")
    process = psutil.Process(pid)
    if expected_pid is None and process.name().lower() not in CHROME:
        raise ValueError("NOT_CHROME")
    return handle, pid, process.create_time(), bounds


def focus_verified_browser(pid, created, guard, wait):
    """Focus only the already CDP/profile/member-verified browser, never by brand."""
    def current():
        guard()
        if psutil.Process(pid).create_time() != created:
            raise ValueError("PROFILE_CHANGED")
    current()
    try:
        return foreground(expected_pid=pid)
    except ValueError:
        pass
    candidates = [w for w in browser_windows({pid}, verified_pid=True) if not excluded(w[2])]
    if not candidates:
        raise ValueError("BROWSER_WINDOW_UNAVAILABLE")
    if len(candidates) != 1:
        raise ValueError("BROWSER_WINDOW_AMBIGUOUS")
    current()
    activate(candidates[0][0])
    end = time.monotonic() + 2
    while True:
        current()
        try:
            target = foreground(expected_pid=pid)
            if target[0] == candidates[0][0] and target[2] == created:
                return target
        except ValueError:
            pass
        if time.monotonic() >= end:
            raise ValueError("BROWSER_FOCUS_UNAVAILABLE")
        wait(0.1)


class Desktop:
    def __init__(self, site, folder, stream, guard, *, expected_pid=None):
        self.expected_pid = expected_pid
        self.target = foreground(expected_pid=expected_pid)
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
        active = (
            foreground(self.target, expected_pid=self.expected_pid)
            if getattr(self, "in_menu", False)
            else foreground(expected_pid=self.expected_pid)
        )
        if active != self.target or self.size != self.gui.size():
            raise ValueError("FOCUS_CHANGED")

    def boundary(self, kind, fn, **fields):
        if getattr(self, "action_delay", 0):
            self.wait(self.action_delay)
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
        if getattr(self, "in_menu", False):
            self.poll(lambda: True, self.times["menu_timeout"])
        else:
            self.focus()

    def address(self):
        original = self.clip.paste()
        self.boundary("address-focus", lambda: self.gui.hotkey("ctrl", "l"))
        try:
            self.clip.copy("")
            self.boundary("address-copy", lambda: self.gui.hotkey("ctrl", "c"))
            getattr(self, "wait", time.sleep)(getattr(self, "tick", 0.08))
            value = self.clip.paste()
        finally:
            self.clip.copy(original)
            self.boundary("address-restore", lambda: self.gui.press("esc"))
        if not allowed(self.site, value):
            raise ValueError("WRONG_ADDRESS")
        self.stream.log("address-verified", site=self.site["id"])

    def navigate(self):
        self.boundary("new-tab", lambda: self.gui.hotkey("ctrl", "t"))
        wait = getattr(self, "wait", time.sleep)
        wait(getattr(self, "settle", 0.35))
        original = self.clip.paste()
        try:
            self.boundary("address-focus", lambda: self.gui.hotkey("ctrl", "l"))
            self.clip.copy(self.site["url"])
            self.boundary("navigate", lambda: self.gui.hotkey("ctrl", "v"))
            self.boundary("open", lambda: self.gui.press("enter"))
        finally:
            self.clip.copy(original)
        if not hasattr(self, "tick"):
            wait(2)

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
        self.key("settings", "ctrl+shift+h")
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


def control_keys():
    """Read F8 and F9 without taking focus, grabbing the keyboard or recording keystrokes."""
    if sys.platform == "win32":
        return tuple(
            bool(ctypes.windll.user32.GetAsyncKeyState(k) & 0x8000)
            for k in (0x77, 0x78)
        )
    if sys.platform == "linux" and os.getenv("DISPLAY"):
        from Xlib import display, XK

        server = display.Display()
        try:
            keys = server.query_keymap()
            codes = (
                server.keysym_to_keycode(XK.string_to_keysym(name))
                for name in ("F8", "F9")
            )
            return tuple(bool(keys[key // 8] & (1 << (key % 8))) for key in codes)
        finally:
            server.close()
    return False, False
