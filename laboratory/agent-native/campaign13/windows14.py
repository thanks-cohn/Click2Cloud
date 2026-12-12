"""Windows accessibility is an observation instrument only. All input goes through Desktop."""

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
    if sys.platform != "win32":
        raise ValueError("WINDOWS_UIA_REQUIRED")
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
            if hits.Length > 3500:
                raise ValueError("OBSERVER_BOUND")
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
    return unique(
        (
            n
            for n in nodes
            if n.name == name and (not role or n.role == role) and n.enabled
        ),
        "CONTROL_UNKNOWN",
    )


class Physical(Desktop):
    def __init__(self, site, folder, stream, guard, wait):
        prepare()
        super().__init__(site, folder, stream, guard)
        self.wait = wait
        self.os = Observer(self.target)
        self.log = stream.log
        self.os.title()
        self.address()
        self._in_panel = False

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
        if (
            not inside((0, 0, *self.size), box)
            or not inside(self.target[3], box)
            or (box[2] - box[0]) * (box[3] - box[1]) > 12000000
        ):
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
    ):
        x, y = xy
        if (
            not inside(self.target[3], (x, y, x + 1, y + 1))
            or not 1 < x < self.size[0] - 1
            or not 1 < y < self.size[1] - 1
        ):
            raise ValueError("OUTSIDE_WINDOW")

        def act():
            self.os.hit(x, y, roles, expected)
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
            raise ValueError("CONTROL_NOT_VISIBLE")
        self.point(n.name, center(n.box), roles=(n.role, "text"), expected=n.name)

    def scroll(self, box, amount):
        x, y = center(box)
        self.boundary(
            "scroll", lambda: self.gui.scroll(amount, x=x, y=y), x=x, y=y, amount=amount
        )
        self.wait(0.32)

    def show(self, scope, select):
        previous = None
        for _ in range(16):
            nodes = self.nodes(scope)
            doc = unique(n.box for n in nodes if n.role == "document")
            target = select(nodes)
            if not target.offscreen and inside(doc, target.box, 2):
                return target
            if target.box == previous:
                break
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

    def open(self):
        if self._in_panel:
            return
        self.address()
        if any(
            n.role == "document" and n.name == "ReDown" and not n.offscreen
            for n in self.nodes("window")
        ):
            raise ValueError("CLOSE_PANEL")
        self.key("settings", "ctrl+shift+8")
        self.poll(lambda: find(self.panel_nodes(), "Settings", "tab"))
        self._in_panel = True
        self.tab("Settings")

    def close(self):
        if not self._in_panel:
            return
        self.control(
            unique(
                n
                for n in self.nodes("window")
                if n.name in ("Close side panel", "Close side panel panel")
                and n.role == "button"
                and not n.offscreen
            )
        )
        if any(
            n.role == "document" and n.name == "ReDown" and not n.offscreen
            for n in self.nodes("window")
        ):
            raise ValueError("PANEL_OPEN")
        self._in_panel = False
        self.address()
        self.viewport()

    def settings(self):
        self.open()
        self.tab("Settings")

        def inspect():
            nodes = self.panel_nodes()
            names = [n.name for n in nodes]
            if (
                not any("0.1.10" == n or n.endswith(" 0.1.10") for n in names)
                or not any("Alt+Q" in n for n in names)
                or not any("Ctrl+Shift+8" in n for n in names)
            ):
                raise ValueError("LOADING")
            if any(re.match(r"Loading\b", n) for n in names):
                raise ValueError("LOADING")
            if not all(
                any(n.startswith("Default. " + label) for n in names)
                for label in ["One capture", "Menu selections"]
            ):
                raise ValueError("RATE_OBSERVATION_REQUIRED")
            menu = observed_choices(nodes, "menu")
            return dict(
                menu=sorted(k for k, n in menu.items() if n.checked),
                rates="default",
                build="0.1.10",
                shortcut="Alt+Q",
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
        if route(key).parent == "folder" and "My Drive/redown is ready." not in names:
            return "unknown"
        return "ready"

    def history(self, items):
        self.open()
        self.tab("History")
        self.control(self.show("panel", lambda ns: find(ns, "Refresh", "button")))

        def check():
            names = [n.name for n in self.panel_nodes()]
            for item in items:
                line = unique((s for s in names if item["name"] in s), "LOADING")
                if "complete" not in line:
                    raise ValueError("LOADING")
            return True

        self.poll(check)
        self.close()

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
        if self.os.title().fixture or self._in_panel:
            raise ValueError("START_IN_CATALOG")
        self.address()
        box, nodes = self.viewport()
        if any(
            n.name == "ReDown" and n.role == "document" for n in self.nodes("window")
        ):
            raise ValueError("CLOSE_PANEL")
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

    def card(self, row):
        name = row["title"] + ", " + row["id"]

        def visible(nodes):
            return find(nodes, name, "button")

        for _ in range(24):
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

    def native_photo(self, geometry, key, menu):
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
