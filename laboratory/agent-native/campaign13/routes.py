"""Only tested product positions can be activated. Never deserialize a Manifest here."""

import re, time
from dataclasses import dataclass, asdict
from vision import unique

VERSION = 1
PROVIDERS = {
    "local": dict(
        group="Local",
        witness="local-sha256",
        authorization="dedicated .redown-test directory",
        readiness="available, marked, writable",
        parent="canonical subdirectory",
        limitations="no external downloads or junctions",
    ),
    "google": dict(
        group="Google Drive",
        witness="drive-v3",
        authorization="owner-approved separate read-only test grant",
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
        if target.checked not in (0, 1) or not target.enabled:
            raise ValueError("CHECK_UNKNOWN")
        if not any(n.name == r.group for n in nodes):
            raise ValueError("GROUP_UNKNOWN")
        rows[key] = target
    return rows


def duration(value):
    m = re.fullmatch(r"([0-9]{1,6})(ms|s)", str(value))
    if not m:
        raise ValueError("DURATION_UNITS")
    ms = int(m[1]) * (1000 if m[2] == "s" else 1)
    if not 250 <= ms <= 600000:
        raise ValueError("DURATION_RANGE")
    return ms / 1000


def timing(args, setup, replay=None):
    values = {}
    sources = {}
    for k, default in dict(
        retry="10s", readiness_timeout="120s", max_retries=2
    ).items():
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
    if (
        type(n) != int
        or not 0 <= n <= 5
        or duration(values["retry"]) > duration(values["readiness_timeout"])
    ):
        raise ValueError("RETRY_BUDGET")
    return dict(**values, sources=sources)


class Transitions:
    """Read-after-reopen is authoritative. A timeout is never a definitive failure."""

    def __init__(self, ui, policy, save, wait, log, clock=time.monotonic):
        self.ui, self.save, self.wait, self.log, self.clock = ui, save, wait, log, clock
        self.interval = duration(policy["retry"])
        self.limit = duration(policy["readiness_timeout"])
        self.retries = policy["max_retries"]
        self.last = None

    def ready(self, key, observe, prepare=None):
        end = self.clock() + self.limit
        attempts = 0
        while True:
            status = observe(key)
            self.log(
                "readiness",
                route=key,
                observed=status,
                attempts=attempts,
                remaining=end - self.clock(),
            )
            if self.clock() > end:
                raise ValueError("READINESS_TIMEOUT")
            if status == "ready":
                return
            if status == "failed-retryable" and prepare and attempts <= self.retries:
                if observe(key) == "failed-retryable":
                    self.save(transition="prepare", target=key)
                    prepare(key)
                    attempts += 1
            elif status != "pending":
                raise ValueError("PROVIDER_UNAVAILABLE")
            if self.clock() >= end:
                raise ValueError("READINESS_TIMEOUT")
            self.wait(min(self.interval, end - self.clock()))

    def apply(self, current, desired):
        current = set(current)
        desired = set(desired)
        for k in sorted(desired - current) + sorted(current - desired):
            for attempt in range(self.retries + 1):
                start = self.clock()
                if self.last is not None:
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
                    self.wait(min(0.5, end - self.clock()))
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
