"""Opt-in, settled-boundary observation. All pointer input here is wheel only."""

import ctypes
import re
import sys
import time
from ctypes import wintypes

TITLE = "ReDown · Observation Console · ajppphdiamdobknpamcheohmdbdbeoal"
REGION = "ReDown console events"
LINE = re.compile(r"^(\d{4}-\d\d-\d\dT[\d:.]+Z) #(\d+) ([\w.-]+) ([\w.-]+) (.*)")


def excluded(title):
    # Exclude even while loading and before any preferred handle exists.
    return (
        TITLE in title
        or "observation.html" in title
        or "ReDown · Observation Console" in title
    )


def minimized(handle):
    if sys.platform == "win32":
        return bool(ctypes.windll.user32.IsIconic(wintypes.HWND(handle)))
    from Xlib import display, X

    d = display.Display()
    try:
        window = d.create_resource_object("window", handle)
        state = window.get_full_property(
            d.intern_atom("_NET_WM_STATE"), X.AnyPropertyType
        )
        return window.get_attributes().map_state != X.IsViewable or bool(
            state and d.intern_atom("_NET_WM_STATE_HIDDEN") in state.value
        )
    finally:
        d.close()


def minimize(handle):
    if sys.platform == "win32":
        ctypes.windll.user32.ShowWindow(wintypes.HWND(handle), 6)
    else:
        from Xlib import display, X, protocol, Xutil

        d = display.Display()
        try:
            d.screen().root.send_event(
                protocol.event.ClientMessage(
                    window=handle,
                    client_type=d.intern_atom("WM_CHANGE_STATE"),
                    data=(32, [Xutil.IconicState, 0, 0, 0, 0]),
                ),
                event_mask=X.SubstructureRedirectMask | X.SubstructureNotifyMask,
            )
            d.sync()
        finally:
            d.close()


def observe(driver, *, settled, scroll=False):
    from desktop import activate, browser_windows, foreground
    from windows14 import observer

    if not settled or driver.in_menu:
        return None
    driver.focus()
    target = driver.target
    windows = [w for w in browser_windows({target[1]}) if TITLE in w[2]]
    if len(windows) != 1:
        return None
    handle, pid, _ = windows[0]
    if handle == target[0]:
        raise ValueError("CONSOLE_EXCLUDED")
    original = driver.os.title(), driver.viewport()[0]

    def recover(expected):
        end = time.monotonic() + 2
        activate(expected)
        while time.monotonic() < end:
            try:
                active = foreground(observing=True)
                if active[:2] == (expected, pid) and not minimized(expected):
                    return active
            except ValueError:
                pass
            time.sleep(driver.tick)
        raise ValueError("FOCUS_CHANGED")

    confirmed = False
    samples = []
    try:
        console = recover(handle)
        os = observer(console)
        for delta in ([0, 6, -100] if scroll else [0]):
            nodes = os.nodes("window")
            regions = [n for n in nodes if n.name == REGION and not n.offscreen]
            modes = [
                n.name
                for n in nodes
                if n.role == "button" and n.name in ("CAPPED", "UNCAPPED")
            ]
            if (
                len(regions) != 1
                or len(modes) != 1
                or not any(
                    n.role == "document" and n.name == TITLE and not n.offscreen
                    for n in nodes
                )
            ):
                return None
            confirmed = True
            if delta:
                l, t, r, b = regions[0].box
                x, y = (l + r) // 2, (t + b) // 2
                a, c, d, e = console[3]
                if not (
                    a < x < d
                    and c < y < e
                    and 2 < x < driver.size[0] - 2
                    and 2 < y < driver.size[1] - 2
                ):
                    return None
                driver.guard()
                if foreground(observing=True) != console:
                    raise ValueError("FOCUS_CHANGED")
                driver.gui.scroll(delta, x=x, y=y)
                time.sleep(driver.settle)
                nodes = os.nodes("window")
            samples.append(
                [
                    m.groups()
                    for n in nodes
                    if n.role == "text"
                    and not n.offscreen
                    and (m := LINE.match(n.name))
                ]
            )
        return dict(mode=modes[0], samples=samples)
    finally:
        if confirmed and any(
            w[0] == handle and TITLE in w[2] for w in browser_windows({pid})
        ):
            try:
                minimize(handle)
                until = time.monotonic() + 2
                while not minimized(handle):
                    if time.monotonic() >= until:
                        raise ValueError("CONSOLE_MINIMIZE_UNVERIFIED")
                    time.sleep(driver.tick)
            except Exception:
                driver.log("console-unavailable", reason="CONSOLE_MINIMIZE_UNVERIFIED")
        if recover(target[0]) != target or original != (
            driver.os.title(),
            driver.viewport()[0],
        ):
            raise ValueError("FOCUS_CHANGED")
        driver.address()
        driver.focus()
