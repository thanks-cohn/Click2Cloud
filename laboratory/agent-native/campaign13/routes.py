"""Only tested product positions can be activated. Never deserialize a Manifest here."""

import math, re, time
from dataclasses import dataclass, asdict
from vision import unique


class Abort(Exception):
    """Explicit session stop or resource limit."""


def error(e):
    return str(e) if re.fullmatch("[A-Z][A-Z0-9_]{1,80}", str(e)) else type(e).__name__


VERSION = 1
PROVIDERS = {
    "local": dict(
        group="Local",
        witness="local-sha256",
        authorization="selected Chrome download directory",
        readiness="available and writable",
        parent="canonical subdirectory",
        limitations="no external downloads or junctions",
    ),
    "google": dict(
        group="Google Drive",
        witness="drive-v3",
        authorization="extension login, optional independent read-only witness",
        readiness="connected, writable parent, visible probe, exclusive slot",
        parent="verified My Drive root or redown ID",
        limitations="metadata cannot verify pixels",
    ),
}


@dataclass(frozen=True)
class Route:
    provider: str
    key: str
    label: str
    subtitle: str
    parent: str
    enabled: bool = False
    roles: tuple = ("screenshot", "native")

    @property
    def group(self):
        return PROVIDERS[self.provider]["group"]


ROUTES = {
    r.key: r
    for r in (
        Route("local", "general", "General Downloads", "Downloads", "", True),
        Route("local", "redown", "ReDown Folder", "Downloads/ReDown", "ReDown", True),
        Route("google", "general-cloud", "General Cloud", "My Drive", "root", True),
        Route(
            "google",
            "redown-folder",
            "ReDown Folder",
            "My Drive/redown",
            "folder",
            True,
        ),
    )
}


def route(key, registry=ROUTES):
    r = registry.get(key)
    if r is None:
        raise ValueError("UNKNOWN_ROUTE")
    if not r.enabled or r.provider not in PROVIDERS:
        raise ValueError("INACTIVE_ROUTE")
    return r


def menu_path(key, enabled):
    leaf = route(key)
    if key not in enabled:
        raise ValueError("MENU_DISABLED")
    if len(enabled) == 1:
        return ["Save to " + leaf.group + " · " + leaf.label]
    if sum(route(k).provider == leaf.provider for k in enabled) == 1:
        return ["ReDown", leaf.group + " · " + leaf.label]
    return ["ReDown", leaf.group, leaf.label]


def observed_choices(nodes, kind):
    heading = "Save screenshots" if kind == "screenshot" else "Right Click +"
    names = {n.name for n in nodes}
    if "Use saved choices" in names or any(
        "Screenshot Manifest in use" in n for n in names
    ):
        raise ValueError("IMPORTED_RULES")
    if heading not in names:
        raise ValueError("WRONG_CARD")
    rows = {}
    for key, r in ROUTES.items():
        if not r.enabled:
            continue
        clean = lambda v: re.sub(r"\s", "", v)
        target = unique(
            (
                n
                for n in nodes
                if n.role == "check" and clean(n.name) == clean(r.label + r.subtitle)
            ),
            "ROW_UNKNOWN",
        )
        if target.checked not in (0, 1):
            raise ValueError("CHECK_UNKNOWN")
        if not any(n.name == r.group for n in nodes):
            raise ValueError("GROUP_UNKNOWN")
        rows[key] = target
    return rows


TIMES = dict(
    retry="10s",
    readiness_timeout="120s",
    menu_settle="2s",
    menu_timeout="5s",
    submenu_settle="1s",
    shelf_timeout="4s",
    view_timeout="12s",
    settings_settle="400ms",
    screenshot_settle="500ms",
    history_timeout="15s",
    output_timeout="3s",
    poll_interval="160ms",
    action_delay="0s",
    ui_settle="200ms",
)
OPTIONAL = {
    "screenshot_settle",
    "menu_settle",
    "submenu_settle",
    "action_delay",
    "settings_settle",
    "ui_settle",
}


def seconds(value):
    return duration(value, True) if str(value).endswith("s") else float(value)


def duration(value, allow_zero=False):
    m = re.fullmatch(r"([0-9]+(?:\.[0-9]+)?)(ms|s)", str(value))
    if not m:
        raise ValueError("DURATION_UNITS")
    ms = float(m[1]) * (1000 if m[2] == "s" else 1)
    if not math.isfinite(ms) or (ms == 0 and not allow_zero):
        raise ValueError("DURATION_RANGE")
    return ms / 1000


def timing(args, setup, replay=None):
    values = {}
    sources = {}
    for k, default in dict(TIMES, max_retries=2).items():
        for src, v in [
            ("flag", getattr(args, k, None)),
            ("replay", (replay or {}).get(k)),
            ("setup", setup.get("timing", {}).get(k)),
            ("default", default),
        ]:
            if v is not None:
                values[k] = v
                sources[k] = src
                break
    n = values["max_retries"]
    if type(n) != int or n < 0:
        raise ValueError("RETRY_BUDGET")
    for k in TIMES:
        if k in OPTIONAL and str(values[k]) == "0":
            values[k] = "0s"
        duration(values[k], k in OPTIONAL)
    return dict(**values, sources=sources)


class Transitions:
    """Read-after-reopen is authoritative. A timeout is never a definitive failure."""

    def __init__(self, ui, policy, save, wait, log, clock=time.monotonic):
        self.ui, self.save, self.wait, self.log, self.clock = ui, save, wait, log, clock
        self.interval = duration(policy["retry"])
        self.limit = duration(policy["readiness_timeout"])
        self.retries = policy["max_retries"]
        self.last = None
        self.poll = duration(policy.get("poll_interval", "160ms"))

    def ready(self, key, observe):
        # The actual enabled menu leaf is authoritative. Never initiate sign-in.
        status = observe(key)
        self.log("readiness", route=key, observed=status)
        return status

    def apply(self, current, desired):
        current = set(current)
        desired = set(desired)
        for k in sorted(desired - current) + sorted(current - desired):
            for attempt in range(self.retries + 1):
                start = self.clock()
                if attempt and self.last is not None:
                    self.wait(max(0, self.last + self.interval - start))
                if self.ui.read() != current:
                    raise ValueError("SETTINGS_CHANGED")
                self.save(
                    transition="checkbox",
                    target=sorted(desired),
                    row=k,
                    previous=sorted(current),
                )
                self.log(
                    "setting-write",
                    route=k,
                    attempt=attempt + 1,
                    wait=self.clock() - start,
                    reason="settled failure" if attempt else "difference",
                )
                self.ui.toggle(k, k in current)
                self.last = self.clock()
                end = self.last + self.limit
                while True:
                    status = self.ui.settlement()
                    self.log(
                        "setting-status",
                        route=k,
                        observed=status,
                        elapsed=self.clock() - self.last,
                    )
                    if self.clock() >= end:
                        raise ValueError("SETTING_TIMEOUT")
                    if status != "pending":
                        break
                    self.wait(min(self.poll, max(0, end - self.clock())))
                if status not in ("settled", "failed-retryable"):
                    raise ValueError("WRITE_UNCERTAIN")
                actual = self.ui.read(reopen=True)
                if actual == current ^ {k}:
                    current = actual
                    self.save(transition="readback", observed=sorted(current))
                    break
                if actual != current or status != "failed-retryable":
                    raise ValueError("WRITE_UNCERTAIN")
            else:
                raise ValueError("RETRIES_EXHAUSTED")
        if self.ui.read(reopen=True) != desired:
            raise ValueError("READBACK_MISMATCH")
        return desired
