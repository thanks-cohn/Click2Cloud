"""Shared physical operations. Native accessibility is read-only on both platforms."""

import ctypes, sys, time, re
from ctypes import wintypes
from dataclasses import dataclass
from PIL import ImageGrab
from desktop import Desktop, chrome_window
from plan14 import BUILD
from routes import duration, Abort, error, TIMES, OPTIONAL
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
from routes import observed_choices, menu_path, route, ROUTES


@dataclass(frozen=True)
class Node:
    role: str
    name: str
    box: tuple
    checked: int | None = None
    enabled: bool = True
    offscreen: bool = False
    selected: bool = False
    popup: tuple = ()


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
                    and title.startswith("Bungle Research Lab |")
                    or scope == "panel"
                    and title == "ReDown"
                ) and not doc.CurrentIsOffscreen:
                    choices.append(doc)
            root = unique(choices, "DOCUMENT_MISSING")
            tree = 5
        if scope == "chrome":
            cond = self.u.CreateOrCondition(
                self.u.CreatePropertyCondition(30003, 50019),
                self.u.CreatePropertyCondition(30003, 50000),
            )
        if scope == "menu":
            cond = self.u.CreateOrCondition(
                self.u.CreatePropertyCondition(30003, 50013),
                self.u.CreatePropertyCondition(30003, 50011),
            )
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
                    and (
                        other.CurrentControlType == 50011
                        or other.CurrentClassName == "Chrome_WidgetWin_2"
                        or self.user.GetWindow(
                            wintypes.HWND(other.CurrentNativeWindowHandle), 4
                        )
                        == self.hwnd
                    )
                ):
                    roots.append(other)
        result = []
        for root in roots:
            hits = root.FindAllBuildCache(
                5 if scope == "menu" else tree, cond, self.cache
            )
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
                popup = ()
                if scope in ("menu", "chrome"):
                    # Ignore page ARIA menus and page buttons impersonating browser UI.
                    parent = e
                    in_page = False
                    while parent and parent.CurrentNativeWindowHandle != self.hwnd:
                        if parent.CurrentControlType == 50030:
                            in_page = True
                            break
                        if (
                            scope == "menu"
                            and parent.CurrentControlType == 50011
                            and not popup
                        ):
                            box = parent.CurrentBoundingRectangle
                            popup = (box.left, box.top, box.right, box.bottom)
                        parent = self.u.ControlViewWalker.GetParentElement(parent)
                    if in_page or (scope == "menu" and not popup):
                        continue
                result.append(
                    Node(
                        role,
                        (e.CachedName or "").strip(),
                        (rect.left, rect.top, rect.right, rect.bottom),
                        toggle if isinstance(toggle, int) else None,
                        bool(e.CachedIsEnabled),
                        bool(e.CachedIsOffscreen),
                        bool(selected),
                        popup,
                    )
                )
        return result

    def tab_focused(self, label):
        e = self.u.GetFocusedElement()
        return bool(
            e.CurrentHasKeyboardFocus
            and e.CurrentProcessId == self.pid
            and e.CurrentControlType == 50019
            and e.CurrentName == label
            and not e.CurrentIsOffscreen
            and find(self.nodes("panel"), label, "tab").selected
        )

    def key_safe(self):
        e = self.u.GetFocusedElement()
        if (
            e.CurrentProcessId != self.pid
            or e.CurrentControlType in (50004, 50011, 50012, 50013, 50003)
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
    def __init__(self, site, folder, stream, guard, wait, plan=None, session=None):
        prepare()
        self.log, self.wait = stream.log, wait
        self.session = session if session is not None else {}
        self.automatic = bool(plan and plan["navigation"] == "automatic")
        self.times = {
            k: duration((plan or {}).get("timing", {}).get(k, v), k in OPTIONAL)
            for k, v in TIMES.items()
        }
        self.tick = self.times["poll_interval"]
        self.action_delay = self.times["action_delay"]
        self.settle = self.times["ui_settle"]
        self.in_menu = False
        self.tab_retries = min(1, (plan or {}).get("timing", {}).get("max_retries", 0))
        guard()
        if self.automatic:
            chrome_window(self.session, self.log)
        super().__init__(site, folder, stream, guard)
        self.gui.PAUSE = min(0.035, self.tick, self.settle)
        self.os = observer(self.target)
        self.capabilities = capabilities()
        for name in ("input", "clipboard"):
            if not self.capabilities.get(name):
                raise ValueError(name.upper() + "_UNAVAILABLE")
        self.orienting = True
        if self.automatic:
            try:
                self.os.title()
            except ValueError:
                tabs = [
                    n
                    for n in self.nodes("chrome")
                    if n.role == "tab"
                    and n.name.startswith("Bungle Research Lab |")
                    and not n.offscreen
                ]
                if tabs:
                    self.control(unique(tabs, "TAB_AMBIGUOUS"))
                elif not self.session.get("navigating"):
                    self.session["navigating"] = True
                    self.navigate()
        self.os.title()
        self.orienting = False
        self.viewport()
        try:
            self.address()
        except ValueError as ex:
            if (
                not self.automatic
                or str(ex) != "WRONG_ADDRESS"
                or self.session.get("navigating")
            ):
                raise
            # A matching catalog title can belong to a different mirror. Open
            # the selected site once and redo normal handoff and verification.
            self.session["navigating"] = True
            self.orienting = True
            self.navigate()
            raise ValueError("TAB_CHANGED") from ex
        self.session["navigating"] = False
        self._in_panel = self.visible()
        self.shelf_key = self.session.get("shelf_key")
        if self.automatic:
            self.catalog()

    def catalog(self):
        self.escape(filtered=True)
        self.clear_search()
        for name in ("Images", "All formats"):
            n = self.poll(lambda: find(self.nodes(), name, "button"))
            if n.checked != 1:
                self.control(n)
        self.poll(self.base)

    def focus(self):
        super().focus()
        if hasattr(self, "os") and not self.orienting:
            self.os.title()

    def poll(self, fn, timeout=None):
        timeout = self.times["view_timeout"] if timeout is None else timeout
        end = time.monotonic() + timeout
        while True:
            try:
                self.focus()
                return fn()
            except (Abort, MemoryError):
                raise
            except Exception as ex:
                left = end - time.monotonic()
                if (
                    type(ex).__name__ == "FailSafeException"
                    or left <= 0
                    or (
                        isinstance(ex, ValueError)
                        and str(ex)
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
                            "MENU_CHANGED",
                            "MENU_AMBIGUOUS",
                            "HISTORY_UNKNOWN",
                            "CATALOG_COUNT",
                            "CHROME_ACCESSIBILITY_UNAVAILABLE",
                            "FOCUS_CHANGED",
                            "NO_WINDOW",
                            "ROW_UNKNOWN",
                            "GROUP_UNKNOWN",
                            "WRONG_CARD",
                            "NATIVE_STATUS_UNKNOWN",
                            "SCREEN_STATUS_UNKNOWN",
                            "MENU_PENDING",
                            "TARGET_CHANGED",
                        }
                        and not self.in_menu
                    )
                ):
                    raise
                self.wait(min(self.tick, left))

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
            (
                not (self.in_menu and "item" in roles)
                and not inside(self.target[3], (x, y, x + 1, y + 1))
            )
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
                self.gui.moveTo(x, y)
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
        if not self.in_menu:
            self.wait(self.settle)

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
        self.wait(self.settle)

    def show(self, scope, select):
        previous = None
        until = time.monotonic() + self.times["view_timeout"]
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
                # Chrome's compositor and accessibility tree can finish a wheel
                # gesture on different ticks. Require the same bounds twice
                # before using a newly visible Shelf control.
                if scope == "panel" and previous is not None and target.box != previous:
                    previous = target.box
                    self.wait(self.tick)
                    continue
                return target
            if target.box == previous:
                self.wait(self.settle)
                self.log("scroll-stalled", **diagnostic([target]))
            previous = target.box
            distance = max(doc[1] - target.box[1], target.box[3] - doc[3])
            ticks = max(2, min(16, distance // 95)) if scope == "panel" else 3
            self.log("scroll-target", stage=scope, distance=distance, ticks=ticks)
            self.scroll(doc, ticks if target.box[1] < doc[1] else -ticks)
            # Chrome can report stale AT-SPI bounds through several animation ticks.
            # Wait for the wheel gesture before measuring again or adding more ticks.
            if scope == "panel":
                self.wait(0.45)
        raise ValueError("CONTROL_NOT_VISIBLE")

    def panel_nodes(self):
        return self.nodes("panel")

    def tab(self, name):
        def target():
            return self.show("panel", lambda nodes: find(nodes, name, "tab"))

        def check():
            if not find(self.panel_nodes(), name, "tab").selected:
                raise ValueError("LOADING")

        tab = target()
        if tab.selected:
            return
        def select(tab):
            # A Chrome download notification may cover the tab strip. Use
            # Shelf navigation only while the exact starting tab has focus.
            path = {
                "Providers": (("Settings", "home"),),
                "History": (("Settings", "left"), ("Screenshots", "left")),
                "Screenshots": (("Settings", "left"),),
            }.get(name, ())
            for current, key in path:
                if tab.selected or not self.os.tab_focused(current):
                    break
                self.key("tab-navigation", key)
                self.wait(self.settle)
                tab = target()
            if not tab.selected:
                self.control(tab)

        select(tab)
        try:
            self.poll(check, self.times["shelf_timeout"])
        except ValueError as exc:
            if str(exc) != "LOADING" or not self.tab_retries:
                raise
            self.log("tab-retry", stage=name, reason="SELECTION_UNCONFIRMED")
            # Reacquire a fresh panel instead of resending a click to a
            # possibly stale region. Never reissue Alt+Q or a menu save.
            if self.shelf_key:
                self.close()
                self.open()
            select(target())
            self.poll(check, self.times["shelf_timeout"])

    def visible(self):
        # Avoid walking the entire image catalog on each settings read.
        if hasattr(self.os, "panel_visible"):
            self.focus()
            visible = self.os.panel_visible()
            self.focus()
            return visible
        try:
            nodes = self.panel_nodes()
        except ValueError as ex:
            if str(ex) == "DOCUMENT_MISSING":
                return False
            raise
        return any(
            n.role == "document" and n.name == "ReDown" and not n.offscreen
            for n in nodes
        )

    def toolbar(self):
        return [
            n
            for n in self.nodes("chrome")
            if n.role == "button"
            and re.fullmatch(r"(?:Open )?ReDown(?:\n.*| - pinned)?", n.name, re.S)
            and n.enabled
            and not n.offscreen
        ]

    def open(self):
        if self.visible():
            self._in_panel = True
            return
        if self.shelf_key is None:
            # The pinned button lets Settings report the actual Chrome assignment
            # before we try a chord that might belong to another extension.
            choices = self.toolbar()
            if len(choices) == 1:
                self.control(choices[0])
                self.poll(
                    lambda: find(self.panel_nodes(), "Settings", "tab"),
                    self.times["shelf_timeout"],
                )
        if not self.visible():
            if self.shelf_key:
                self.key("settings", self.shelf_key)
                try:
                    self.poll(
                        lambda: find(self.panel_nodes(), "Settings", "tab"),
                        self.times["shelf_timeout"],
                    )
                    self.log("shortcut", dispatched=self.shelf_key, shelf="open")
                except ValueError:
                    if not self.visible():
                        self.log("shortcut", dispatched=self.shelf_key, shelf="unobserved")
                        self.session["shelf_key"] = self.shelf_key = False
            if not self.visible():
                choices = self.toolbar()
                self.log("toolbar-fallback", **diagnostic(choices))
                self.control(unique(choices, "PIN_REDOWN_OR_OPEN_SHELF"))
                self.poll(
                    lambda: find(self.panel_nodes(), "Settings", "tab"),
                    self.times["shelf_timeout"],
                )
        self._in_panel = True

    def close(self):
        def closed():
            if self.visible():
                raise ValueError("LOADING")

        if not self.visible():
            self._in_panel = False
            return
        if self.shelf_key and not self.session.get("native_close"):
            self.key("close-shelf", self.shelf_key)
            try:
                self.poll(closed, self.times["shelf_timeout"])
                self.log("shortcut", dispatched=self.shelf_key, shelf="closed")
                self._in_panel = False
                return
            except ValueError:
                if self.visible():
                    self.log("shortcut", dispatched=self.shelf_key, shelf="still-open")
        if self.visible():
            choices = [
                n
                for n in self.nodes("chrome")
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
            self.poll(closed, self.times["shelf_timeout"])
            self.session["native_close"] = True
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
        if desired is None or desired == current:
            return current

        def check():
            if button(self.panel_nodes()).name.startswith("Collapse") != desired:
                raise ValueError("LOADING")
            return desired

        for attempt in range(self.tab_retries + 1):
            target = self.show("panel", button)
            if target.name.startswith("Collapse") == desired:
                return check()
            # Retry only this reversible disclosure after reading its label
            # again. Never retry the underlying save or screenshot here.
            self.control(target)
            try:
                return self.poll(check, self.times["shelf_timeout"])
            except ValueError as exc:
                if str(exc) != "LOADING" or attempt >= self.tab_retries:
                    raise
                self.log(
                    "disclosure-retry",
                    stage="expand" if desired else "collapse",
                    reason="SELECTION_UNCONFIRMED",
                    attempt=attempt + 1,
                )

    def settings(self):
        self.open()
        self.tab("Settings")

        def inspect():
            nodes = self.panel_nodes()
            if not find(nodes, "Settings", "tab").selected:
                raise ValueError("WRONG_CARD")
            names = [n.name for n in nodes]
            if not any(BUILD == n or n.endswith(" " + BUILD) for n in names):
                raise ValueError("LOADING")
            defaults = all(
                any(n.startswith("Default. " + label) for n in names)
                for label in ["One capture", "Menu selections"]
            )
            try:
                menu, revision, topology = self.native_rows(nodes)
                issue = None
            except ValueError as ex:
                # Shortcut/identity evidence is independent of native choices.
                menu, revision, topology, issue = {}, None, None, error(ex)
            return dict(
                menu=sorted(k for k, n in menu.items() if n.checked),
                menuRevision=revision,
                topology=topology,
                menuIssue=issue,
                nativeAvailable=sorted(k for k, n in menu.items() if n.enabled),
                shelfBinding=next(
                    (n[11:] for n in names if n.startswith("Settings · ")), "unknown"
                ),
                rates="default" if defaults else "custom or unknown",
                build=BUILD,
                shortcut=(
                    "Alt+Q" if any("Binding 1 · Alt+Q" in n for n in names) else None
                ),
                menuReady=topology is not None,
            )

        state = self.poll(inspect, self.times["shelf_timeout"])
        self.session["shelf_key"] = self.shelf_key = (
            state["shelfBinding"].casefold()
            if self.shelf_key is not False and re.fullmatch(
                r"(?:ctrl|alt)(?:\+shift)?\+[a-z0-9]", state["shelfBinding"].casefold()
            ) else False
        )
        state["shelfFallback"] = self.shelf_key is False
        self.log("settings", **state)
        return state

    @staticmethod
    def native_rows(nodes):
        rows = observed_choices(nodes, "menu")
        status = unique(
            (
                m.groups()
                for n in nodes
                if (m := re.search(r" · Native ([a-z,-]+) · revision (\d+)$", n.name))
            ),
            "NATIVE_STATUS_UNKNOWN",
        )
        paths, revision = status
        if paths == "pending":
            raise ValueError("MENU_PENDING")
        full = paths.split(",") if paths != "empty" else []
        if len(set(full)) != len(full) or any(
            k not in rows or not rows[k].checked for k in full
        ):
            raise ValueError("MENU_CHANGED")
        return rows, int(revision), full

    def native(self, reopen=False):
        if reopen:
            self.close()
        self.open()
        self.tab("Settings")

        def observe():
            rows, rev, full = self.native_rows(self.panel_nodes())
            return (
                {k for k, n in rows.items() if n.checked},
                rev,
                full,
                {k for k, n in rows.items() if n.enabled},
            )

        result = self.poll(observe, self.times["shelf_timeout"])
        self.wait(self.times["settings_settle"])
        if result != observe():
            raise ValueError("UNSTABLE_READ")
        checked, self.native_revision, self.topology, self.native_available = result
        self.log(
            "native-selection",
            observed=sorted(checked),
            revision=self.native_revision,
            topology=self.topology,
            available=sorted(self.native_available),
            reopen=reopen,
        )
        return checked

    @staticmethod
    def screen_witness(nodes):
        return unique(
            (
                tuple(map(int, m.groups()))
                for n in nodes
                if (m := re.search(r" · Choices (\d+) · revision (\d+)$", n.name))
            ),
            "SCREEN_STATUS_UNKNOWN",
        )

    def read(self, reopen=False):
        if reopen:
            self.close()
        self.open()
        self.tab("Screenshots")

        def observe():
            nodes = self.panel_nodes()
            self.choice_revision, self.revision = self.screen_witness(nodes)
            if any(
                n.name == "Use saved choices" or "Screenshot Manifest in use" in n.name
                for n in nodes
            ):
                self.mode = "imported"
                self.available = set()
                return set()
            rows = observed_choices(nodes, "screenshot")
            self.available = {k for k, n in rows.items() if n.enabled}
            self.mode = (
                "paused"
                if any(n.name == "Resume imported rules" for n in nodes)
                else "saved"
            )
            return {k for k, n in rows.items() if n.checked}

        a = self.poll(observe, self.times["shelf_timeout"])
        self.wait(self.times["settings_settle"])
        old = self.mode, self.revision, self.choice_revision, self.available
        if a != observe() or old != (
            self.mode,
            self.revision,
            self.choice_revision,
            self.available,
        ):
            raise ValueError("UNSTABLE_READ")
        self.log(
            "selection",
            observed=sorted(a),
            mode=self.mode,
            revision=self.revision,
            choices=self.choice_revision,
            reopen=reopen,
        )
        return a

    def toggle(self, key, previous, kind="screenshot"):
        # Check the tab, card, revision and row again *after* scrolling.
        def target(nodes):
            if kind == "menu":
                rows, revision, full = self.native_rows(nodes)
                if revision != self.native_revision or full != self.topology:
                    raise ValueError("SETTINGS_CHANGED")
            else:
                rows = observed_choices(nodes, kind)
                if self.screen_witness(nodes) != (self.choice_revision, self.revision):
                    raise ValueError("SETTINGS_CHANGED")
            return rows[key]

        shown = self.show("panel", target)
        row = target(self.panel_nodes())
        if row.box != shown.box:
            raise ValueError("TARGET_CHANGED")
        if not row.enabled:
            raise ValueError("CONTROL_DISABLED")
        if row.checked != previous:
            raise ValueError("SETTINGS_CHANGED")
        if row.offscreen:
            raise ValueError("CONTROL_NOT_VISIBLE")
        self.point(
            kind + "-" + key, center(row.box), roles=("check",), expected=row.name
        )

    def settlement(self):
        nodes = self.panel_nodes()
        if any(re.match(r"Loading\b", n.name) for n in nodes):
            return "pending"
        return "settled"

    def provider(self, key):
        self.open()
        self.tab("Providers")
        nodes = self.panel_nodes()
        group = route(key).group
        # Read only the status under this provider heading. Offscreen text can
        # still be accessible, and an absent heading proves nothing.
        start = next((i for i, n in enumerate(nodes) if n.name == group), len(nodes))
        labels = []
        for n in nodes[start + 1 :]:
            if n.name in ("Google Cloud", "Local", "Google Drive", "Dropbox", "OneDrive") and n.name != group:
                break
            if (
                n.name.casefold()
                in (
                    "available",
                    "not connected",
                    "connected",
                    "connecting",
                    "connect",
                    "log out",
                )
                or "preparing the drive folder" in n.name.casefold()
                or "preparing /redown" in n.name.casefold()
            ):
                labels.append(n)
        self.log("provider", group=group, **diagnostic(labels))
        names = {n.name.casefold() for n in labels}
        if group == "Local":
            return "ready" if "available" in names else "unknown"
        if "connecting" in names or any(
            "preparing the drive folder" in n or "preparing /redown" in n for n in names
        ):
            return "pending"
        if "not connected" in names and "connected" not in names:
            return "not-authorized"
        return "ready" if "connected" in names else "unknown"

    def history(self, previous=None, timeout=12):
        # Capture each new operation while it is newest. No final page-one scan.
        self.open()
        self.tab("History")
        # Pre-existing panels may have been left on a later History page.
        nodes = self.panel_nodes()
        deadline = time.monotonic() + timeout
        while any(re.fullmatch(r"Page (?!1 )\d+ of \d+", n.name) for n in nodes):
            if time.monotonic() >= deadline:
                raise ValueError("HISTORY_PAGE_STALE")
            self.control(self.show("panel", lambda ns: find(ns, "Prev", "button")))
            newer = self.panel_nodes()
            if newer == nodes:
                raise ValueError("HISTORY_PAGE_STALE")
            nodes = newer

        def read():
            nodes = self.panel_nodes()
            records = receipts(nodes)
            self.records = records
            if previous is None:
                if not records and not any(
                    n.name == "No recorded saves." for n in nodes
                ):
                    raise ValueError("HISTORY_UNKNOWN")
                return set(records)
            added = set(records) - previous
            if not added:
                raise ValueError("LOADING")
            row = attributed([records[k] for k in added], self.expected_action)
            if len(added) > 1:
                self.log(
                    "history-match",
                    operationId=row["operationId"],
                    candidates=len(added),
                )
            if row["state"] not in {"complete", "partial", "failed", "rejected"}:
                raise ValueError("LOADING")
            # A terminal failure can lack per-output proof. The runner
            # records incomplete evidence without treating it as a new write.
            return row

        return self.poll(read, max(0, deadline - time.monotonic()))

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
        expected = self.site.get("manifest", {}).get("photographs")
        counts = [
            int(m[1].replace(",", ""))
            for n in nodes
            if (m := re.match(r"^([0-9][0-9,]*) resources?\b", n.name))
        ]
        if (
            len(counts) != 1
            or counts[0] < 1
            or expected is not None
            and counts[0] != expected
        ):
            raise ValueError("CATALOG_COUNT")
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

        self.poll(check)

    def search(self, row):
        field = find(self.nodes(), "Search resources", "edit")
        self.control(field)
        self.key("select-query", "ctrl+a")
        self.boundary("search", lambda: self.gui.write(row["id"].lower(), interval=0))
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
            self.wait(self.settle)

    def card(self, row):
        name = row["title"] + ", " + row["id"]

        def visible(nodes):
            return find(nodes, name, "button")

        previous_labels = None
        deadline = time.monotonic() + self.times["view_timeout"]
        while True:
            if time.monotonic() >= deadline:
                raise ValueError("CARD_NOT_READY")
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
            images = [
                i
                for i in nodes
                if i.role == "image"
                and i.name == row["title"]
                and not i.offscreen
                and inside(n.box, i.box)
            ]
            if len(images) == 1:
                return dict(
                    card=tuple(v - box[i % 2] for i, v in enumerate(images[0].box)),
                    viewport=box,
                )
            if not self.os.title().vision:
                raise ValueError("CARD_NEEDS_VISION")
            g, label = catalog(self.frame(box), rect)
            return dict(card=g, label=label, viewport=box)

        return self.stable(check)

    def stable(self, check):
        a = self.poll(check)
        self.wait(self.settle)
        if a != check():
            raise ValueError("STALE_FRAME")
        return a

    def expanded(self, row, pos, total):
        def check():
            box, nodes = self.viewport()
            s = self.os.title()
            if (s.fixture, s.position, s.total, s.state) == (
                row["id"],
                pos,
                total,
                "READY",
            ):
                links = [
                    n
                    for n in nodes
                    if n.role == "link"
                    and not n.offscreen
                    and n.name == "Open original image in a new tab"
                    and inside(box, n.box)
                ]
                if len(links) == 1:
                    link = links[0]
                    return dict(
                        original=tuple(v - box[i % 2] for i, v in enumerate(link.box)),
                        viewport=box,
                    )
                if not s.vision:
                    raise ValueError("ORIGINAL_NEEDS_VISION")
            geometry = expanded(self.frame(box), row, s, pos, total)
            return dict(**geometry, viewport=box)

        return self.stable(check)

    def viewer(self, row, pos, total):
        # Screenshots target the verified visible tab, not an image coordinate.
        def check():
            state = self.os.title()
            if state.state == "UNAVAILABLE":
                raise ValueError("SOURCE_UNAVAILABLE")
            if (state.fixture, state.position, state.total, state.state) != (
                row["id"],
                pos,
                total,
                "READY",
            ):
                raise ValueError("PHOTO_NOT_READY")
            return dict(viewport=self.viewport()[0])

        return self.poll(check)

    def select(self, row, pos, total, advance=False):
        if advance:
            self.os.key_safe()
            self.key("next", "right")
        else:
            label = row["title"] + ", " + row["id"]
            card = self.show("page", lambda ns: find(ns, label, "button"))
            self.control(card)
        return self.viewer(row, pos, total)

    def escape(self, filtered=False):
        if self.os.title().fixture:
            self.os.key_safe()
            self.key("catalog", "esc")

            def returned():
                if self.os.title().fixture:
                    raise ValueError("LOADING")

            self.poll(returned)
            if not filtered:
                self.base()

    @staticmethod
    def xy(geometry, key):
        return tuple(a + b for a, b in zip(geometry["viewport"], center(geometry[key])))

    def native_photo(self, geometry, key, menu, before_leaf=lambda: None):
        planned = menu_path(key, menu)
        leaf = route(key)
        grouped = leaf.group + " · " + leaf.label
        candidates = [
            ["Save to " + grouped],
            ["ReDown", grouped],
            ["ReDown", leaf.group, leaf.label],
        ]
        start = time.monotonic()
        xy = self.xy(geometry, "card" if "card" in geometry else "original")
        self.log("menu-path", path=planned, point=xy)
        committed = False
        prefix = []
        parents = []
        self.in_menu = True

        def commit():
            nonlocal committed
            before_leaf()
            committed = True

        def visible():
            return [
                n
                for n in self.nodes("menu")
                if n.role in ("item", "menu") and n.popup and not n.offscreen
            ]

        def adjacent(box):
            l, t, r, b = box
            if not parents:
                x, y = xy
                return l - 32 <= x <= r + 32 and t - 32 <= y <= b + 32
            x, y, u, v = parents[-1].box
            return min(abs(l - u), abs(r - x)) <= v - y and t <= v and b >= y

        previous = set()
        clicked = False
        try:
            previous = {n.popup for n in self.poll(visible, self.times["menu_timeout"])}
            stale = previous.copy()
            clicked = True
            self.point("resource", xy, "right", ("image", "link", "button"))
            while True:
                labels = {
                    p[len(prefix)] for p in candidates if p[: len(prefix)] == prefix
                }
                self.wait(self.times["submenu_settle" if prefix else "menu_settle"])

                def lookup():
                    rows = visible()
                    options = [
                        n
                        for n in rows
                        if n.popup not in previous
                        and n.name in labels
                        and n.enabled
                        and adjacent(n.popup)
                    ]
                    if not options:
                        self.log(
                            "menu-lookup",
                            expected=sorted(labels),
                            level=len(prefix),
                            elapsed=time.monotonic() - start,
                            **diagnostic(
                                n
                                for n in rows
                                if n.name.startswith(
                                    (
                                        "ReDown",
                                        "Local",
                                        "Google Drive",
                                        "Dropbox",
                                        "OneDrive",
                                        "Save to ",
                                        "General ",
                                    )
                                )
                            ),
                        )
                        raise ValueError("MENU_MISSING")
                    return unique(set(options), "MENU_AMBIGUOUS")

                def stable():
                    n = lookup()
                    if lookup() != n:
                        raise ValueError("MENU_CHANGED")
                    return n

                n = self.poll(stable, self.times["menu_timeout"])
                prefix.append(n.name)
                last = prefix in candidates
                if last and prefix != planned:
                    self.log(
                        "menu-reprojected", expected=planned, observed=list(prefix)
                    )
                self.log(
                    "menu-observed",
                    path=prefix,
                    role=n.role,
                    bounds=n.box,
                    popup=n.popup,
                    enabled=n.enabled,
                    leaf=last,
                    elapsed=time.monotonic() - start,
                )
                if not last:
                    previous.update(
                        row.popup
                        for row in self.poll(visible, self.times["menu_timeout"])
                    )
                parents.append(n)
                self.point(
                    "leaf" if last else n.name,
                    center(n.box),
                    roles=("item", "menu", "text"),
                    hover=not last,
                    before_click=commit if last else None,
                    expected=n.name,
                )
                if last:
                    break
        except Exception as ex:
            self.log(
                "menu-failed",
                path=prefix,
                elapsed=time.monotonic() - start,
                reason=error(ex),
            )
            raise
        finally:
            self.in_menu = False
            if clicked and not committed:
                try:
                    for _ in range(3):
                        if not any(
                            n.popup not in stale
                            and (
                                adjacent(n.popup)
                                or n.popup in {p.popup for p in parents}
                            )
                            for n in visible()
                        ):
                            break
                        self.key("dismiss-menu", "esc")
                        self.wait(self.tick)
                except Abort:
                    raise
                except Exception as ex:
                    self.log("dismiss-failed", reason=error(ex))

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
        candidates=[
            dict(name=n.name, role=n.role, bounds=n.box, enabled=n.enabled)
            for n in rows
        ],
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


def attributed(rows, action):
    """Use the operation identity, or the unique new route and source, never recency."""

    def matches(r):
        if action.get("operationId"):
            return r["operationId"] == action["operationId"]
        if (
            r["kind"] != ("screenshot" if action["kind"] == "screenshot" else "native")
            or r["started"] < action["start"]["epochMs"] - 1
        ):
            return False
        outputs = r["outputs"]
        if not outputs:
            return len(rows) == 1 and r["state"] in ("failed", "rejected")
        return (
            action["routes"] == ["manifest"]
            or all(o["destination"] in action["routes"] for o in outputs)
        ) and all(o["name"].startswith(action["stem"] + "-") for o in outputs)

    eligible = [r for r in rows if matches(r)]
    if len(eligible) > 1 and action.get("sha256"):
        exact = [
            r
            for r in eligible
            if any(o["sourceSha256"] == action["sha256"] for o in r["outputs"])
        ]
        if len(exact) == 1:
            eligible = exact
    if not eligible:
        raise ValueError("LOADING")
    return unique(eligible, "OUTSIDE_ACTIVITY")


def receipts(nodes):
    """Read the Shelf's durable History groups. Never join on a notification or timestamp."""
    records = {}
    objects = {}
    details = {}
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
        elif len(v) == 7 and v[0].startswith("OneDrive object "):
            identity = (v[0].removeprefix("OneDrive object "), v[2])
            detail = dict(driveId=v[3], rev=v[4], observedPath=v[5], proof=v[6])
            if v[1] in objects and (identity != objects[v[1]] or detail != details.get(v[1])):
                raise ValueError("IDENTITY_MISMATCH")
            objects[v[1]], details[v[1]] = identity, detail
        elif len(v) == 6 and v[0].startswith("Dropbox object "):
            objects[v[1]] = (v[0].removeprefix("Dropbox object "), v[2])
            details[v[1]] = dict(rev=v[3], dropboxContentHash=v[4], observedPath=v[5])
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
                **details.get(out, {}),
            )
        )
    return records
