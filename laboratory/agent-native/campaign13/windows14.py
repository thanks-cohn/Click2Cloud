"""Shared physical operations. Native accessibility is read-only on both platforms."""

import ctypes, sys, time, re
from ctypes import wintypes
from dataclasses import dataclass
from PIL import ImageGrab, ImageChops
from desktop import Desktop
from vision import (
    marker_mask,
    unique,
    parse,
    center,
    inside,
    catalog,
    expanded,
    rectangles,
)
from routes import observed_choices, menu_path, route


@dataclass(frozen=True)
class Node:
    role: str
    name: str
    box: tuple
    checked: int | None = None
    enabled: bool = True
    offscreen: bool = False
    selected: bool = False


ROLES = {
    50000: "button",
    50002: "check",
    50004: "edit",
    50005: "link",
    50006: "image",
    50011: "menu",
    50012: "menubar",
    50013: "item",
    50019: "tab",
    50020: "text",
    50026: "group",
    50030: "document",
    50032: "window",
}


def prepare():
    if sys.platform == "linux":
        return
    if sys.platform != "win32":
        raise ValueError("DESKTOP_UNAVAILABLE")
    user = ctypes.windll.user32
    user.SetThreadDpiAwarenessContext(ctypes.c_void_p(-4))
    if not user.GetSystemMetrics(0):
        raise ValueError("INTERACTIVE_DESKTOP_REQUIRED")


class Observer:
    def __init__(self, target):
        import comtypes, comtypes.client

        comtypes.CoInitialize()
        lib = comtypes.client.GetModule("UIAutomationCore.dll")
        self.point_type = getattr(lib, "tagPOINT", wintypes.POINT)
        self.u = comtypes.client.CreateObject(
            lib.CUIAutomation, interface=lib.IUIAutomation
        )
        self.hwnd, self.pid = target[:2]
        self.user = ctypes.windll.user32
        self.dpi = self.user.GetDpiForWindow(wintypes.HWND(self.hwnd))
        self.cache = self.u.CreateCacheRequest()
        for prop in (30001, 30003, 30005, 30010, 30022, 30079, 30086):
            self.cache.AddProperty(prop)

    def title(self):
        hwnd = wintypes.HWND(self.hwnd)
        if not self.dpi or self.user.GetDpiForWindow(hwnd) != self.dpi:
            raise ValueError("DPI_CHANGED")
        buf = ctypes.create_unicode_buffer(512)
        self.user.GetWindowTextW(hwnd, buf, len(buf))
        return parse(buf.value)

    def nodes(self, scope="page"):
        root = self.u.ElementFromHandle(self.hwnd)
        cond = self.u.CreateTrueCondition()
        tree = 4
        if scope in ("page", "panel"):
            docs = root.FindAll(4, self.u.CreatePropertyCondition(30003, 50030))
            choices = []
            for i in range(docs.Length):
                doc = docs.GetElement(i)
                title = doc.CurrentName or ""
                if (
                    scope == "page"
                    and title.startswith("ReDown Lab |")
                    or scope == "panel"
                    and title == "ReDown"
                ) and not doc.CurrentIsOffscreen:
                    choices.append(doc)
            root = unique(choices, "DOCUMENT_MISSING")
            tree = 5
        if scope == "menu":
            cond = self.u.CreatePropertyCondition(30003, 50013)
        roots = [root]
        if scope == "menu":
            others = self.u.GetRootElement().FindAll(
                2, self.u.CreatePropertyCondition(30002, self.pid)
            )
            for i in range(others.Length):
                other = others.GetElement(i)
                if (
                    other.CurrentNativeWindowHandle != self.hwnd
                    and not other.CurrentIsOffscreen
                    and other.CurrentControlType != 50032
                ):
                    roots.append(other)
        result = []
        for root in roots:
            hits = root.FindAllBuildCache(tree, cond, self.cache)
            for i in range(hits.Length):
                e = hits.GetElement(i)
                role = ROLES.get(e.CachedControlType, "other")
                rect = e.CachedBoundingRectangle
                toggle = (
                    e.GetCachedPropertyValue(30086)
                    if role in ("check", "button")
                    else None
                )
                selected = e.GetCachedPropertyValue(30079) if role == "tab" else False
                result.append(
                    Node(
                        role,
                        (e.CachedName or "").strip(),
                        (rect.left, rect.top, rect.right, rect.bottom),
                        toggle if isinstance(toggle, int) else None,
                        bool(e.CachedIsEnabled),
                        bool(e.CachedIsOffscreen),
                        bool(selected),
                    )
                )
        return result

    def key_safe(self):
        e = self.u.GetFocusedElement()
        if (
            e.CurrentControlType in (50004, 50011, 50012, 50013, 50003)
            or not e.CurrentHasKeyboardFocus
        ):
            raise ValueError("FOCUS_UNKNOWN")

    def hit(self, x, y, roles, expected=None):
        e = self.u.ElementFromPoint(self.point_type(x, y))
        if e.CurrentProcessId != self.pid:
            raise ValueError("FOCUS_CHANGED")
        if expected is not None and (e.CurrentName or "").strip() != expected:
            raise ValueError("TARGET_CHANGED")
        if ROLES.get(e.CurrentControlType) not in roles or not e.CurrentIsEnabled:
            raise ValueError("OCCLUDED")


def find(nodes, name, role=None):
    matches = [n for n in nodes if n.name == name and (not role or n.role == role)]
    if not matches:
        raise ValueError("CONTROL_UNKNOWN")
    if len(matches) > 1:
        raise ValueError("CONTROL_AMBIGUOUS")
    if not matches[0].enabled:
        raise ValueError("CONTROL_DISABLED")
    return matches[0]


class Physical(Desktop):
    def __init__(self, site, folder, stream, guard, wait):
        prepare()
        super().__init__(site, folder, stream, guard)
        self.wait = wait
        self.os = observer(self.target)
        self.capabilities = capabilities()
        for name in ("input", "capture", "clipboard"):
            if not self.capabilities.get(name):
                raise ValueError(name.upper() + "_UNAVAILABLE")
        self.log = stream.log
        self.os.title()
        self.viewport()
        self.address()
        self._in_panel = self.visible()

    def focus(self):
        super().focus()
        if hasattr(self, "os"):
            self.os.title()

    def poll(self, fn, timeout=12):
        end = time.monotonic() + timeout
        while True:
            self.focus()
            try:
                return fn()
            except ValueError as ex:
                if (
                    str(ex)
                    not in {
                        "CONTROL_UNKNOWN",
                        "DOCUMENT_MISSING",
                        "NO_VIEWER",
                        "NO_READY_LIGHT",
                        "NO_ORIGINAL",
                        "PHOTO_NOT_READY",
                        "CARD_NOT_READY",
                        "LOADING",
                        "MENU_MISSING",
                    }
                    or time.monotonic() >= end
                ):
                    raise
            self.wait(0.32)

    def nodes(self, scope="page"):
        self.focus()
        result = self.os.nodes(scope)
        self.focus()
        return result

    def viewport(self):
        nodes = self.nodes()
        box = unique((n.box for n in nodes if n.role == "document"), "DOCUMENT_MISSING")
        if not inside((0, 0, *self.size), box) or not inside(self.target[3], box):
            raise ValueError("VIEWPORT_UNSAFE")
        return box, nodes

    def frame(self, box):
        self.focus()
        s = self.os.title()
        image = ImageGrab.grab(box).convert("RGB")
        self.focus()
        if s != self.os.title():
            raise ValueError("PHOTO_NOT_READY")
        return image

    def point(
        self,
        name,
        xy,
        button="left",
        roles=("button", "tab", "check", "item", "image", "text", "link"),
        hover=False,
        expected=None,
        before_click=None,
    ):
        x, y = xy
        if (
            not inside(self.target[3], (x, y, x + 1, y + 1))
            or not 1 < x < self.size[0] - 1
            or not 1 < y < self.size[1] - 1
        ):
            raise ValueError("OUTSIDE_WINDOW")

        def act():
            try:
                self.os.hit(x, y, roles, expected)
            except ValueError:
                self.log("target", stage=name, status="stale", point=[x, y])
                raise
            if before_click:
                before_click()
            if hover:
                self.gui.moveTo(x, y, duration=0.22)
            else:
                self.gui.click(x, y, button=button)

        self.boundary(
            "hover" if hover else "native" if name == "leaf" else "click",
            act,
            x=x,
            y=y,
            target=name,
            button=button,
        )
        self.wait(0.35)

    def control(self, n):
        if n.offscreen or not n.enabled:
            self.log("target", **diagnostic([n]))
            raise ValueError("CONTROL_OFFSCREEN" if n.offscreen else "CONTROL_DISABLED")
        self.point(n.name, center(n.box), roles=(n.role, "text"), expected=n.name)

    def scroll(self, box, amount):
        # Use the document gutter, outside selects and nested scroll areas.
        x, y = box[0] + max(3, (box[2] - box[0]) // 50), center(box)[1]
        self.boundary(
            "scroll", lambda: self.gui.scroll(amount, x=x, y=y), x=x, y=y, amount=amount
        )
        self.wait(0.32)

    def show(self, scope, select):
        previous = None
        until = time.monotonic() + 15
        while time.monotonic() < until:
            nodes = self.nodes(scope)
            doc = unique(n.box for n in nodes if n.role == "document")
            try:
                target = select(nodes)
            except ValueError as e:
                self.log(
                    "control-lookup",
                    stage=scope,
                    reason=str(e),
                    **diagnostic(
                        [
                            n
                            for n in nodes
                            if n.role == "tab" or n.name.endswith("(Development)")
                        ]
                    ),
                )
                raise
            if not target.offscreen and inside(doc, target.box, 2):
                return target
            if target.box == previous:
                self.wait(0.2)
                self.log("scroll-stalled", **diagnostic([target]))
            previous = target.box
            self.scroll(doc, 3 if target.box[1] < doc[1] else -3)
        raise ValueError("CONTROL_NOT_VISIBLE")

    def panel_nodes(self):
        return self.nodes("panel")

    def tab(self, name):
        n = self.show("panel", lambda nodes: find(nodes, name, "tab"))
        if not n.selected:
            self.control(n)

        def check():
            if not find(self.panel_nodes(), name, "tab").selected:
                raise ValueError("LOADING")

        self.poll(check)

    def visible(self):
        return any(
            n.role == "document" and n.name == "ReDown" and not n.offscreen
            for n in self.nodes("window")
        )

    def open(self):
        if not self.visible():
            self.key("settings", "ctrl+shift+8")
            self.poll(lambda: find(self.panel_nodes(), "Settings", "tab"))
        self._in_panel = True

    def close(self):
        if not self.visible():
            self._in_panel = False
            return
        self.key("close-shelf", "ctrl+shift+8")

        def closed():
            if self.visible():
                raise ValueError("LOADING")

        try:
            self.poll(closed, 2)
        except ValueError as e:
            if str(e) != "LOADING":
                raise
            # Open-only Chrome. Never guess at a close button.
            choices = [
                n
                for n in self.nodes("window")
                if n.name in ("Close side panel", "Close side panel panel")
                and n.role == "button"
            ]
            self.log("native-close", **diagnostic(choices))
            self.control(
                unique(
                    (n for n in choices if n.enabled and not n.offscreen),
                    "CLOSE_CONTROL_UNKNOWN",
                )
            )
            self.poll(closed)
        self._in_panel = False

    def expansion(self, desired=None):
        def button(nodes):
            return unique(
                (
                    n
                    for n in nodes
                    if n.role == "button"
                    and n.name
                    in ("Expand All (Development)", "Collapse All (Development)")
                ),
                "CONTROL_UNKNOWN",
            )

        current = button(self.panel_nodes()).name.startswith("Collapse")
        if desired is not None and desired != current:
            self.control(self.show("panel", button))

            def check():
                if button(self.panel_nodes()).name.startswith("Collapse") != desired:
                    raise ValueError("LOADING")
                return desired

            return self.poll(check)
        return current

    def settings(self):
        self.open()
        self.tab("Settings")

        def inspect():
            nodes = self.panel_nodes()
            names = [n.name for n in nodes]
            if not any(
                "0.1.11" == n or n.endswith(" 0.1.11") for n in names
            ) or not any("Ctrl+Shift+8" in n for n in names):
                raise ValueError("LOADING")
            if any(re.match(r"Loading\b", n) for n in names):
                raise ValueError("LOADING")
            defaults = all(
                any(n.startswith("Default. " + label) for n in names)
                for label in ["One capture", "Menu selections"]
            )
            menu = observed_choices(nodes, "menu")
            return dict(
                menu=sorted(k for k, n in menu.items() if n.checked),
                rates="default" if defaults else "custom or unknown",
                build="0.1.11",
                shortcut="Alt+Q" if any("Alt+Q" in n for n in names) else None,
                menuReady=any("Chrome acknowledged" in n for n in names),
            )

        state = self.poll(inspect)
        self.log("settings", **state)
        return state

    def read(self, reopen=False):
        if reopen:
            self.close()
        self.open()
        self.tab("Screenshots")

        def observe():
            nodes = self.panel_nodes()
            if any(re.match(r"Loading\b", n.name) for n in nodes):
                raise ValueError("LOADING")
            if any(
                n.name == "Use saved choices" or "Screenshot Manifest in use" in n.name
                for n in nodes
            ):
                self.mode = "imported"
                self.revision = next(
                    (
                        int(m[1])
                        for n in nodes
                        if (m := re.search(r"revision (\d+)$", n.name))
                    ),
                    0,
                )
                return set()
            rows = observed_choices(nodes, "screenshot")
            self.mode = (
                "paused"
                if any(n.name == "Resume imported rules" for n in nodes)
                else "saved"
            )
            self.revision = next(
                (
                    int(m[1])
                    for n in nodes
                    if (m := re.search(r"revision (\d+)$", n.name))
                ),
                0,
            )
            return {k for k, n in rows.items() if n.checked}

        a = self.poll(observe)
        self.wait(0.4)
        if a != observe():
            raise ValueError("UNSTABLE_READ")
        self.log(
            "selection",
            observed=sorted(a),
            mode=self.mode,
            revision=self.revision,
            reopen=reopen,
        )
        return a

    def toggle(self, key, previous):
        self.show("panel", lambda nodes: observed_choices(nodes, "screenshot")[key])
        row = observed_choices(self.panel_nodes(), "screenshot")[key]
        if row.checked != previous:
            raise ValueError("SETTINGS_CHANGED")
        if row.offscreen:
            raise ValueError("CONTROL_NOT_VISIBLE")
        self.point(
            "screenshot-" + key, center(row.box), roles=("check",), expected=row.name
        )

    def settlement(self):
        nodes = self.panel_nodes()
        if any(re.match(r"Loading\b", n.name) for n in nodes):
            return "pending"
        if any(n.name == "Dismiss notification" for n in nodes) and not any(
            n.name == "Destination updated." for n in nodes
        ):
            return "uncertain"
        return "settled"

    def provider(self, key):
        self.open()
        self.tab("Providers")
        names = [n.name for n in self.panel_nodes()]
        if route(key).provider == "local":
            return "ready" if "Available" in names else "unknown"
        if "Connecting" in names or any(
            "Preparing the Drive folder" in n for n in names
        ):
            return "pending"
        if "Connected" not in names:
            return "not-authorized"
        # A connected account can prepare the managed folder on its first save.
        return "ready"

    def history(self, previous=None, timeout=12):
        # Capture each new operation while it is newest. No final page-one scan.
        self.open()
        self.tab("History")
        # Pre-existing panels may have been left on a later History page.
        nodes = self.panel_nodes()
        while any(re.fullmatch(r"Page (?!1 )\d+ of \d+", n.name) for n in nodes):
            self.control(self.show("panel", lambda ns: find(ns, "Prev", "button")))
            newer = self.panel_nodes()
            if newer == nodes:
                raise ValueError("HISTORY_PAGE_STALE")
            nodes = newer

        def read():
            nodes = self.panel_nodes()
            if any(n.name.startswith("Loading") for n in nodes):
                raise ValueError("LOADING")
            records = receipts(nodes)
            if previous is None:
                if not records and not any(
                    n.name == "No recorded saves." for n in nodes
                ):
                    raise ValueError("HISTORY_UNKNOWN")
                return set(records)
            added = set(records) - previous
            if not added:
                raise ValueError("LOADING")
            if len(added) > 1:
                raise ValueError("OUTSIDE_ACTIVITY")
            row = records[added.pop()]
            if row["state"] not in {"complete", "partial", "failed", "rejected"}:
                raise ValueError("LOADING")
            if len(row["outputs"]) != row["count"]:
                raise ValueError("LOADING")
            return row

        return self.poll(read, timeout)

    def feedback(self):
        allowed = {
            "File saved.",
            "Screenshot saved.",
            "File not saved. Check History for details.",
            "Screenshot failed. See History for details.",
            "Action limit reached. Check Concurrency in Settings.",
            "Save unconfirmed. Check History before retrying.",
        }
        return sorted(
            {
                n.name
                for n in self.nodes("window")
                if n.role == "button" and n.name in allowed and not n.offscreen
            }
        )

    def base(self):
        if self.os.title().fixture:
            raise ValueError("START_IN_CATALOG")
        box, nodes = self.viewport()
        if any(n.name == "Clear" and n.role == "button" for n in nodes):
            raise ValueError("CLEAR_SEARCH")
        for name in ("Images", "All formats"):
            n = find(nodes, name, "button")
            if n.checked != 1:
                raise ValueError("SELECT_IMAGES_ALL_FORMATS")
        if not any(n.name.startswith("1,040 resources") for n in nodes):
            raise ValueError("CATALOG_COUNT")
        find(nodes, "Machine Vision", "button")
        return self.os.title().vision

    def vision(self, desired, save):
        s = self.os.title()
        if s.vision == desired:
            return
        node = find(self.nodes(), "Machine Vision", "button")
        if node.checked != int(s.vision):
            raise ValueError("MODE_UNKNOWN")
        save(transition="vision", targetVision=desired)
        self.control(node)

        def check():
            cur = self.os.title()
            if cur.vision != desired or cur.fixture != s.fixture:
                raise ValueError("LOADING")
            view, _ = self.viewport()
            im = self.frame(view)
            if bool(rectangles(im, "magenta" if s.fixture else "green")) != desired:
                raise ValueError("LOADING")

        self.poll(check)

    def search(self, row):
        field = find(self.nodes(), "Search resources", "edit")
        self.control(field)
        self.key("select-query", "ctrl+a")
        self.boundary(
            "search", lambda: self.gui.write(row["id"].lower(), interval=0.02)
        )
        self.key("submit-query", "enter")

        def ready():
            nodes = self.nodes()
            find(nodes, row["title"] + ", " + row["id"], "button")
            if (
                sum(
                    bool(re.search(r"IMG-[A-F0-9]{10}$", n.name))
                    for n in nodes
                    if n.role == "button"
                )
                != 1
            ):
                raise ValueError("LOADING")

        self.poll(ready)

    def clear_search(self):
        buttons = [n for n in self.nodes() if n.role == "button" and n.name == "Clear"]
        if buttons:
            self.control(unique(buttons))
            self.wait(0.3)

    def card(self, row):
        name = row["title"] + ", " + row["id"]

        def visible(nodes):
            return find(nodes, name, "button")

        previous_labels = None
        while True:
            box, nodes = self.viewport()
            if self.os.title().fixture:
                raise ValueError("START_IN_CATALOG")
            if any(n.name == name for n in nodes):
                break
            labels = [
                n.name[-14:]
                for n in nodes
                if n.role == "button" and re.search(r"IMG-[A-F0-9]{10}$", n.name)
            ]
            if not labels:
                raise ValueError("GRID_MISSING")
            if labels == previous_labels:
                raise ValueError("CARD_NOT_READY")
            previous_labels = labels
            results = find(nodes, "Resource results")
            self.scroll(results.box, 3 if min(labels) > row["id"] else -3)

        def check():
            box, nodes = self.viewport()
            n = visible(nodes)
            if not inside(box, n.box, 1) or n.offscreen:
                self.scroll(
                    find(nodes, "Resource results").box,
                    2 if n.box[1] < box[1] + 150 else -2,
                )
                raise ValueError("CARD_NOT_READY")
            rect = tuple(v - box[i % 2] for i, v in enumerate(n.box))
            g, label = catalog(self.frame(box), rect)
            return dict(card=g, label=label, viewport=box)

        return self.stable(check)

    def stable(self, check):
        a = self.poll(check)
        self.wait(0.25)
        if a != check():
            raise ValueError("STALE_FRAME")
        return a

    def expanded(self, row, pos, total):
        def check():
            box, nodes = self.viewport()
            s = self.os.title()
            geometry = expanded(self.frame(box), row, s, pos, total)
            return dict(**geometry, viewport=box)

        return self.stable(check)

    def select(self, row, pos, total, advance=False):
        if advance:
            self.os.key_safe()
            self.key("next", "right")
        else:
            card = self.card(row)
            self.point("card", self.xy(card, "card"))
        return self.expanded(row, pos, total)

    def escape(self, filtered=False):
        if self.os.title().fixture:
            self.os.key_safe()
            self.key("catalog", "esc")
            self.wait(0.4)
            if not filtered:
                self.base()

    @staticmethod
    def xy(geometry, key):
        return tuple(a + b for a, b in zip(geometry["viewport"], center(geometry[key])))

    def native_photo(self, geometry, key, menu, before_leaf=lambda: None):
        path = menu_path(key, menu)
        self.log("menu-path", path=path)
        if not self.os.title().vision:
            raise ValueError("MODE_UNKNOWN")
        self.point(
            "resource",
            self.xy(geometry, "card" if "card" in geometry else "original"),
            "right",
            ("image", "link", "button"),
        )
        for i, label in enumerate(path):

            def lookup():
                rows = [
                    n
                    for n in self.nodes("menu")
                    if n.role == "item"
                    and not n.offscreen
                    and n.enabled
                    and n.name == label
                ]
                if len(rows) != 1:
                    self.log(
                        "menu-lookup",
                        expected=label,
                        **diagnostic(
                            [n for n in self.nodes("menu") if n.name == label]
                        ),
                    )
                if not rows:
                    raise ValueError("MENU_MISSING")
                return unique(rows, "MENU_AMBIGUOUS")

            n = self.poll(lookup, 5)
            if lookup() != n:
                raise ValueError("MENU_CHANGED")
            last = i == len(path) - 1
            self.point(
                "leaf" if last else label,
                center(n.box),
                roles=("item", "text"),
                hover=not last,
                before_click=before_leaf if last else None,
                expected=label,
            )
        if any(n.role == "item" and not n.offscreen for n in self.nodes("menu")):
            raise ValueError("MENU_OPEN")

    def marker_evidence(self, geometry, action_id):
        # Only a binary control outline. Do not retain source or desktop RGB pixels.
        thumb = "card" in geometry
        l, t, r, b = geometry["card" if thumb else "original"]
        x, y = geometry["viewport"][:2]
        box = (x + l, y + t, x + min(r, l + 64), y + min(b, t + 64))
        mask = marker_mask(self.frame(box), "green" if thumb else "magenta")
        if not mask.getbbox():
            raise ValueError("STALE_FRAME")
        name = "marker-" + action_id + ".png"
        with (self.stream.path.parent / name).open("xb") as f:
            mask.convert("1").save(f, format="PNG")
        return name

    def reference(self, geometry):
        box, _ = self.viewport()
        if box != geometry["viewport"]:
            raise ValueError("VIEWPORT_CHANGED")
        a = self.frame(box)
        self.wait(0.35)
        if ImageChops.difference(a, self.frame(box)).getbbox():
            raise ValueError("VIEW_UNSTABLE")
        return a


def diagnostic(nodes):
    rows = list(nodes)
    status = (
        "absent"
        if not rows
        else (
            "ambiguous"
            if len(rows) > 1
            else (
                "disabled"
                if not rows[0].enabled
                else "offscreen" if rows[0].offscreen else "verified"
            )
        )
    )
    return dict(
        status=status,
        count=len(rows),
        candidates=[dict(name=n.name, role=n.role, bounds=n.box) for n in rows],
    )


def observer(target):
    if sys.platform == "linux":
        try:
            from linux14 import Observer as Linux

            return Linux(target)
        except (ImportError, OSError) as ex:
            raise ValueError("LINUX_ACCESSIBILITY_UNAVAILABLE") from ex
    return Observer(target)


def capabilities():
    import os

    result = dict(
        session=os.getenv("XDG_SESSION_TYPE", sys.platform),
        input=False,
        capture=False,
        clipboard=False,
    )
    try:
        import pyautogui, pyperclip

        size = pyautogui.size()
        result["screen"] = list(size)
        if sys.platform == "linux":
            from Xlib import display

            d = display.Display()
            try:
                result["input"] = bool(
                    d.has_extension("XTEST")
                    and d.screen().root.query_pointer().same_screen
                )
            finally:
                d.close()
        else:
            result["input"] = bool(pyautogui.position())
        try:
            from shutil import which

            if sys.platform == "linux":
                tool = next((v for v in ("xclip", "xsel") if which(v)), None)
                if tool:
                    pyperclip.set_clipboard(tool)
                result["clipboard"] = bool(tool and pyperclip.paste() is not None)
            else:
                result["clipboard"] = pyperclip.paste() is not None
        except Exception:
            pass
        image = ImageGrab.grab(xdisplay="" if sys.platform == "linux" else None)
        result["capture"] = image.size == tuple(size) and any(
            a != b for a, b in image.convert("RGB").getextrema()
        )
    except Exception as e:
        result["error"] = type(e).__name__
    return result


def inspect():
    from desktop import foreground

    answer = dict(
        chrome="unknown",
        catalog="unknown",
        shelf="unknown",
        tab="unknown",
        expanded="unknown",
        controls={},
    )
    prepare()
    target = foreground()
    answer["chrome"] = "verified"
    answer["capabilities"] = capabilities()
    try:
        os = observer(target)
        try:
            state = os.title()
            answer["catalog"] = state.state
        except ValueError:
            answer["catalog"] = "unrecognized"
        nodes = os.nodes("window")
        if foreground() != target:
            raise ValueError("FOCUS_CHANGED")
        docs = [n for n in nodes if n.role == "document" and not n.offscreen]
        if not docs:
            raise ValueError("DOCUMENT_MISSING")
        opened = any(n.name == "ReDown" for n in docs)
        answer["shelf"] = "open" if opened else "closed"
        if answer["catalog"] == "CATALOG" and not any(
            n.name == "Machine Vision" for n in nodes
        ):
            answer["catalog"] = "unknown"
        if opened:
            panel = os.nodes("panel")
            answer["tab"] = next(
                (n.name for n in panel if n.role == "tab" and n.selected), "unknown"
            )
            for n in panel:
                if n.role == "button" and n.name in (
                    "Expand All (Development)",
                    "Collapse All (Development)",
                ):
                    answer["expanded"] = n.name.startswith("Collapse")
        else:
            panel = []
        for label in [
            "Machine Vision",
            "Images",
            "Settings",
            "History",
            "Screenshots",
            "Providers",
            "Expand All (Development)",
            "Collapse All (Development)",
        ]:
            answer["controls"][label] = diagnostic(
                n
                for n in (panel if label not in ("Machine Vision", "Images") else nodes)
                if n.name == label and n.role in ("tab", "button")
            )
    except ValueError as ex:
        if str(ex) in (
            "FOCUS_CHANGED",
            "DOCUMENT_MISSING",
            "CHROME_ACCESSIBILITY_UNAVAILABLE",
        ):
            raise
        answer["reason"] = str(ex)
    return answer


def receipts(nodes):
    """Read the Shelf's durable History groups. Never join on a notification or timestamp."""
    records = {}
    objects = {}
    outputs = []
    for node in nodes:
        v = node.name.split(" · ")
        if len(v) == 6 and v[0].startswith("Operation "):
            oid = v[0][10:]
            records[oid] = dict(
                operationId=oid,
                kind=v[1],
                state=v[2],
                started=int(v[3]),
                count=int(v[4]),
                code=v[5],
                outputs=[],
            )
        elif len(v) == 7 and v[0].startswith("Output "):
            outputs.append(v)
        elif len(v) == 3 and v[0].startswith("Drive object "):
            objects[v[1]] = (v[0][13:], v[2])
    for v in outputs:
        out = v[0][7:]
        oid = out.rsplit("-", 1)[0]
        if oid not in records:
            raise ValueError("HISTORY_ID_MISMATCH")
        obj, parent = objects.get(out, (None, None))
        records[oid]["outputs"].append(
            dict(
                outputId=out,
                destination=v[1],
                state=v[2],
                name=v[3],
                bytes=int(v[4]),
                sourceSha256=v[5],
                code=v[6],
                objectId=obj,
                parentId=parent,
            )
        )
    return records
