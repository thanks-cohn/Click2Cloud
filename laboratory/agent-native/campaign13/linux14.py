import ctypes as c

lib = c.CDLL("libatspi.so.0")
P, I = c.c_void_p, c.c_int


def bind(name, result, *args):
    f = getattr(lib, name)
    f.restype, f.argtypes = result, args
    return f


init = bind("atspi_init", I)
desktop = bind("atspi_get_desktop", P, I)
unref = bind("g_object_unref", None, P)
free = bind("g_free", None, P)
child = bind("atspi_accessible_get_child_at_index", P, P, I, P)
count = bind("atspi_accessible_get_child_count", I, P, P)
role = bind("atspi_accessible_get_role_name", P, P, P)
name = bind("atspi_accessible_get_name", P, P, P)
pid = bind("atspi_accessible_get_process_id", I, P, P)
states = bind("atspi_accessible_get_state_set", P, P)
contains = bind("atspi_state_set_contains", I, P, I)
component = bind("atspi_accessible_get_component_iface", P, P)
extent = bind("atspi_component_get_extents", P, P, I, P)


def string(fn, node):
    val = fn(node, None)
    if not val:
        return ""
    try:
        return c.string_at(val).decode(errors="replace").strip()
    finally:
        free(val)


def rect(node):
    comp = component(node)
    if not comp:
        return (0,) * 4
    val = extent(comp, 0, None)
    unref(comp)
    if not val:
        return (0,) * 4
    x, y, w, h = (I * 4).from_address(val)
    free(val)
    return x, y, x + w, y + h


def children(node):
    for i in range(count(node, None)):
        obj = child(node, i, None)
        if obj:
            try:
                yield obj
            finally:
                unref(obj)


# Native Linux accessibility counterpart of UIA. Read-only. Desktop owns all input.
from Xlib import display, X
from windows14 import Node
from vision import parse, unique, center

ROLES = {
    "document web": "document",
    "document frame": "document",
    "button": "button",
    "push button": "button",
    "toggle button": "button",
    "check box": "check",
    "page tab": "tab",
    "menu item": "item",
    "check menu item": "item",
    "radio menu item": "item",
    "popup menu": "menu",
    "menu": "menu",
    "image": "image",
    "link": "link",
    "entry": "edit",
    "static": "text",
    "text": "text",
    "grouping": "group",
}


class Observer:
    def __init__(self, target):
        self.handle, self.pid, _, self.bounds = target
        self.server = display.Display()
        self.window = self.server.create_resource_object("window", self.handle)
        self.dpi = (
            round(
                25.4
                * self.server.screen().width_in_pixels
                / self.server.screen().width_in_mms
            )
            if self.server.screen().width_in_mms
            else None
        )
        if init() not in (0, 1):
            raise ValueError("ACCESSIBILITY_UNAVAILABLE")

    def title(self):
        value = self.window.get_full_property(
            self.server.intern_atom("_NET_WM_NAME"), X.AnyPropertyType
        )
        return parse(
            bytes(value.value).decode() if value else self.window.get_wm_name() or ""
        )

    def nodes(self, scope="page", match=None):
        # Reacquire by process and active frame for every observation. Never
        # invoke accessible actions. A stale or hidden node cannot be targeted.
        result = []
        self.focused = []
        self.focused_tabs = []

        def visit(obj, inside=False, popup=()):
            kind = string(role, obj)
            r = ROLES.get(kind, kind)
            # A panel check must not query all the geometry and text of the
            # surrounding browser or of an unrelated document.
            if (
                scope in ("panel", "page", "presence")
                and not inside
                and r != "document"
            ):
                for ch in children(obj):
                    visit(ch, inside, popup)
                return
            label = string(name, obj)
            state = states(obj)
            try:
                has = lambda i: bool(contains(state, i))
                if has(6):
                    return  # defunct
                if r == "document":
                    if scope in ("menu", "chrome"):
                        return
                    if scope in ("page", "panel", "presence"):
                        inside = (
                            label.startswith("Bungle Research Lab |")
                            if scope == "page"
                            else label == "ReDown"
                        )
                        if not inside:
                            return
                if has(12):
                    self.focused.append(r)
                    if r == "tab" and inside and has(23):
                        self.focused_tabs.append(label)
                if (match is None or match(r, label)) and (
                    inside
                    or scope in ("window", "chrome")
                    or scope == "menu"
                    and r in ("item", "menu")
                ):
                    box = rect(obj)
                    if scope == "menu" and r == "menu" and not label:
                        popup = box
                    # Chromium ATK reports the last device pixel, inclusive.
                    if (
                        r == "document"
                        and box[2] == self.bounds[2] - 1
                        and box[3] == self.bounds[3] - 1
                    ):
                        box = (*box[:2], box[2] + 1, box[3] + 1)
                    off = (
                        not has(25)
                        or not has(30)
                        or box[0] >= box[2]
                        or box[1] >= box[3]
                    )
                    result.append(
                        Node(
                            r,
                            label,
                            box,
                            int(has(4) or has(20)),
                            has(8) and has(24),
                            off,
                            has(23),
                            popup,
                        )
                    )
            finally:
                unref(state)
            if scope == "presence" and r == "document":
                return
            for ch in children(obj):
                visit(ch, inside, popup)

        root = desktop(0)
        found = False
        try:
            for app in children(root):
                if pid(app, None) != self.pid:
                    continue
                for frame in children(app):
                    s = states(frame)
                    active = contains(s, 1)
                    unref(s)
                    if scope == "menu":
                        # AT-SPI makes a new unnamed frame per Chrome popup. Only
                        # inspect live native menu windows from this process.
                        box = rect(frame)
                        if not string(name, frame) and self.popup_at(*center(box)):
                            visit(frame, popup=box)
                    elif active:
                        found = True
                        visit(frame)
        finally:
            unref(root)
        if not found and scope != "menu":
            raise ValueError("CHROME_ACCESSIBILITY_UNAVAILABLE")
        if scope in ("page", "panel"):
            unique(
                [n for n in result if n.role == "document" and not n.offscreen],
                "DOCUMENT_MISSING",
            )
        return result

    def panel_visible(self):
        docs = [
            n
            for n in self.nodes("presence")
            if n.role == "document" and not n.offscreen
        ]
        if len(docs) > 1:
            raise ValueError("PANEL_AMBIGUOUS")
        return bool(docs)

    def popup_at(self, x, y):
        root = self.server.screen().root
        child = root.translate_coords(root, x, y).child
        if not child:
            return False
        atom = self.server.intern_atom
        proc = child.get_full_property(atom("_NET_WM_PID"), X.AnyPropertyType)
        types = child.get_full_property(atom("_NET_WM_WINDOW_TYPE"), X.AnyPropertyType)
        return bool(
            proc
            and proc.value[0] == self.pid
            and types
            and any(
                atom("_NET_WM_WINDOW_TYPE_" + kind) in types.value
                for kind in ("MENU", "POPUP_MENU", "DROPDOWN_MENU")
            )
        )

    def tab_focused(self, label):
        self.nodes("panel")
        return self.focused_tabs == [label]

    def key_safe(self):
        self.nodes("window")
        if not self.focused or set(self.focused) & {"edit", "menu", "item"}:
            raise ValueError("FOCUS_UNKNOWN")

    def hit(self, x, y, roles, expected=None):
        # Check the top X window and fresh accessible bounds, including popups.
        scope = "menu" if "item" in roles and expected else "window"
        root = self.server.screen().root
        child = root.translate_coords(root, x, y).child
        if not child:
            raise ValueError("OCCLUDED")
        if scope == "menu" and not self.popup_at(x, y):
            raise ValueError("OCCLUDED")
        if scope != "menu":
            # A reparenting window manager can put the client's origin outside
            # the visible screen, or behind a decoration. Inspect the actual
            # target point's X window ancestry instead of the client origin.
            if not (self.bounds[0] <= x < self.bounds[2] and
                    self.bounds[1] <= y < self.bounds[3]):
                raise ValueError("POINT_OUTSIDE_CLIENT")
            current = child
            visited = set()
            while current and current.id not in visited:
                if current.id == self.handle:
                    break
                visited.add(current.id)
                current = current.translate_coords(root, x, y).child
            else:
                raise ValueError("POINT_NOT_IN_BROWSER_WINDOW")

        def matches(n):
            l, t, r, b = n.box
            return (
                n.enabled
                and not n.offscreen
                and l <= x < r
                and t <= y < b
                and n.role in roles
                and (expected is None or n.name == expected)
            )

        candidate = (
            None
            if scope == "menu"
            else lambda role, name: role in roles
            and (expected is None or name == expected)
        )
        if not any(matches(n) for n in self.nodes(scope, candidate)):
            raise ValueError("TARGET_CHANGED")
