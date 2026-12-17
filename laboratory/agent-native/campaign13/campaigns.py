"""Finite image experiments. The legacy rotation planner is never expanded here."""

import argparse, os, json
import hashlib
import math
import re
from urllib.parse import urlsplit, unquote
from plan14 import KIT, BUILD
from routes import TIMES, OPTIONAL, ROUTES, seconds
from sites import CLOUD

SITES = (
    CLOUD["url"],
    "https://commons.wikimedia.org/wiki/Commons:Featured_pictures",
    "https://unsplash.com/",
)
PROVIDERS = ("google", "dropbox", "onedrive", "local")
ACTIONS = ("right-click", "screenshot")
PRESETS = {
    f"C{i * 3 + j + 1:02}": (u, p)
    for i, u in enumerate(SITES)
    for j, p in enumerate(PROVIDERS[:3])
}
SWITCHES = {
    "all",
    "drive",
    "google-drive",
    *PROVIDERS,
    *ACTIONS,
    "url",
    "global",
    "next",
    "max-attempts",
    "max-source-failures",
    "export",
    "total-seconds",
}
DEFAULTS = dict(
    count=2,
    seed=13,
    navigation="automatic",
    max_source_failures=5,
    max_retries=2,
    delay=0,
    timeout=10,
    max_seconds=None,
    format="all",
    sequential=False,
    **{k: seconds(v) for k, v in TIMES.items()},
)
DEFAULTS.update(history_timeout=150, output_timeout=30)
SENSITIVE = re.compile(
    r"token|secret|sig(?:nature)?|credential|password|passwd|session|auth|email|user|account|signed|key|nonce|x-amz|x-goog|id$|^s$|^se$|^sp$|^jwt$|^access$|hash|security|^code$|^policy$|cookie|bearer|private|expires",
    re.I,
)
OPAQUE = re.compile(r"[\w~-]{32,}|@|\d{12,}|://|%[\da-fA-F]{2}")


def digest(s):
    return hashlib.sha256(s.encode()).hexdigest()


def safe(raw):
    if not raw:
        return {"status": "unavailable"}
    result = dict(status="observed", correlation=digest(raw))
    try:
        u = urlsplit(raw)
        host = u.hostname or ""
        if (
            u.scheme not in ("http", "https")
            or not host
            or re.search(
                r"^localhost$|\.(?:lan|internal|local)$|:|^(?:10|127|192\.168|172\.(?:1[6-9]|2\d|3[01]))\.",
                host,
            )
        ):
            return dict(result, redacted=True)
        path = []
        for s in u.path.split("/"):
            val = unquote(s)
            if OPAQUE.search(val) or re.match(
                r"^(?:token|sig|secret|key|password|private|auth|signed|accounts?|users?|share)(?:[=.~-]|$)",
                val,
                re.I,
            ):
                path.append("REDACTED")
                break
            path.append(s)
        query = []
        for part in u.query.split("&"):
            key = unquote(part.split("=", 1)[0])
            if not SENSITIVE.search(key) and not OPAQUE.search(unquote(part)):
                query.append(part)
        url = u._replace(
            netloc=u.netloc.split("@")[-1],
            path="/".join(path),
            query="&".join(query),
            fragment="",
        ).geturl()
        if len(url) > 1024:
            url = urlsplit(url)._replace(path="/", query="").geturl()
        return dict(result, url=url, redacted=url != raw)
    except ValueError:
        return dict(result, redacted=True)


def selected(argv):
    return bool(
        argv
        and (
            argv[0] == "campaigns"
            or argv[0] == "run"
            and any(
                t.partition("=")[0] in {"--" + x for x in SWITCHES} for t in argv[1:]
            )
        )
    )


class Options(argparse.ArgumentParser):
    def error(self, message):
        raise ValueError("INVALID_CAMPAIGN_ARGUMENTS")


def url(raw):
    try:
        u = urlsplit(raw)
        raw.encode("utf8")
        if (
            u.scheme in ("http", "https")
            and u.hostname
            and u.username is None
            and u.port != 0
            and not re.search(r'[\s\\\x00-\x1f<>"\x7f]', raw)
            and "%" not in u.netloc
            and not u.netloc.endswith(":")
        ):
            return raw
    except ValueError:
        pass
    raise ValueError("INVALID_URL")


def scope(args):
    if not args:
        raise ValueError("EMPTY_GROUP")
    q = Options(allow_abbrev=False, add_help=False, argument_default=argparse.SUPPRESS)
    for name in (*PROVIDERS, "all", *ACTIONS):
        flags = ["--" + name] + (
            ["--drive", "--google-drive"] if name == "google" else []
        )
        q.add_argument(
            *flags,
            action="append_const",
            const=name,
            dest="actions" if name in ACTIONS else "providers",
        )
    q.add_argument("--provider", choices=(*PROVIDERS, "all"))
    q.add_argument("--action", choices=(*ACTIONS, "all"))
    q.add_argument("--route", choices=ROUTES)
    q.add_argument("--format", choices=("all", "jpeg", "webp", "png"))
    q.add_argument("--sequential", action="store_true")
    q.add_argument("--url", action="append", type=url, dest="urls")
    q.add_argument("--navigation", choices=("automatic", "manual"))
    bounds = dict(
        count=(1, MAX),
        max_attempts=(1, MAX),
        max_source_failures=(1, MAX),
        seed=(0, MAX),
        max_retries=(0, MAX),
    )
    for key in bounds:
        q.add_argument("--" + key.replace("_", "-"), type=int)
    for key in (*TIMES, "timeout", "delay", "max_seconds"):
        q.add_argument("--" + key.replace("_", "-"), type=seconds)
    seen = set()
    for arg in args:
        flag = arg.partition("=")[0]
        if flag.startswith("--") and flag[2:] not in (
            "url",
            "all",
            "drive",
            "google-drive",
            *PROVIDERS,
            *ACTIONS,
        ):
            if flag in seen:
                raise ValueError("DUPLICATE_OPTION")
            seen.add(flag)
    d = vars(q.parse_args(args))
    for key, n in d.items():
        if key in bounds:
            if not bounds[key][0] <= n <= bounds[key][1]:
                raise ValueError("NUMBER_RANGE")
        elif isinstance(n, float) and (
            not math.isfinite(n)
            or n > MAX
            or n < 0
            or n == 0
            and key not in (*OPTIONAL, "delay", "retry")
        ):
            raise ValueError("DURATION_RANGE")
    for key, order in (("provider", PROVIDERS), ("action", ACTIONS)):
        if key in d:
            if key + "s" in d:
                raise ValueError("MIXED_SELECTORS")
            d[key + "s"] = [d.pop(key)]
        if key + "s" in d:
            names = set(d[key + "s"])
            if "all" in names:
                names.update(order[:3])
            d[key + "s"] = [v for v in order if v in names]
    if "route" in d:
        provider = ROUTES[d["route"]].provider
        if d.setdefault("providers", [provider]) != [provider]:
            raise ValueError("ROUTE_CONFLICT")
    return d


# Only policy values are persisted. Mode and reclaim permission are run-local.
LIMITS = dict(
    report_limit="unlimited",
    event_limit="unlimited",
    detail_limit="unlimited",
    recording_hours="unlimited",
    finalization_timeout=120,
)
FIXED = dict(
    report_limit=8,
    event_limit=20000,
    detail_limit=16000,
    recording_hours=4,
    finalization_timeout=15,
)
BUDGETS = dict(
    max_sites="unlimited",
    screenshots_per_site=2,
    max_screenshots=18,
    diagnostic_screenshots_per_site=0,
    max_diagnostic_screenshots=18,
    scroll_distance=1.25,
    scroll_timeout=90,
    scroll_settle=2,
    max_scans=60,
    no_progress_limit=3,
    min_width=72,
    min_height=60,
    max_groups="unlimited",
    max_lanes="unlimited",
    max_operations="unlimited",
)
POOLS = dict(
    screenshot_providers="google,dropbox,onedrive", provider_order="round-robin"
)
MODES = ("discover_only", "discover_and_save_screenshots")
SWITCHES.update(
    k.replace("_", "-")
    for k in (
        *LIMITS,
        *BUDGETS,
        *MODES,
        *POOLS,
        "auto_archive",
        "screenshot_target",
        "scroll_pixels",
        "scroll_count",
        "pairing",
        "vision",
    )
)
MAX = 2**53 - 1


def cap(value):
    return math.inf if value == "unlimited" else value


def number(key):
    def convert(value):
        if value == "unlimited" and key not in (
            "screenshots_per_site",
            "diagnostic_screenshots_per_site",
            "scroll_distance",
            "scroll_pixels",
            "scroll_settle",
            "min_width",
            "min_height",
        ):
            return value
        n = (
            float(value)
            if key
            in (
                "scroll_distance",
                "scroll_pixels",
                "scroll_timeout",
                "scroll_settle",
                "recording_hours",
                "finalization_timeout",
            )
            else int(value)
        )
        if (
            not math.isfinite(n)
            or n > MAX
            or n < 0
            or (
                not n
                and "screenshot" not in key
                and key not in ("scroll_count", "scroll_settle")
            )
        ):
            raise ValueError(key)
        if key in ("recording_hours", "finalization_timeout"):
            if not 1 <= n * (3600000 if key == "recording_hours" else 1000) <= 8.63e15:
                raise ValueError(key)
        return n

    return convert


def pool(value):
    names = value.split(",")
    if len(set(names)) != len(names) or not set(names) <= set(PROVIDERS):
        raise ValueError("INVALID_POOL")
    return value


def policy(args):
    q = Options(add_help=False, allow_abbrev=False, argument_default=argparse.SUPPRESS)
    for key in (*BUDGETS, *LIMITS, "scroll_count", "scroll_pixels"):
        q.add_argument("--" + key.replace("_", "-"), type=number(key))
    for key in (*MODES, "auto_archive"):
        q.add_argument("--" + key.replace("_", "-"), action="store_true")
    q.add_argument("--screenshot-target", choices=("image", "viewport", "prefer-image"))
    q.add_argument("--pairing", choices=("paired", "independent"))
    q.add_argument("--vision", choices=("auto", "always", "off"))
    q.add_argument("--provider-order", choices=("round-robin",))
    q.add_argument("--screenshot-providers", type=pool)
    flags = [
        a.split("=")[0] for a in args if a.split("=")[0] in q._option_string_actions
    ]
    if len(set(flags)) != len(flags):
        raise ValueError("DUPLICATE_OPTION")
    ns, rest = q.parse_known_args(args)
    if hasattr(ns, "scroll_pixels") and hasattr(ns, "scroll_distance"):
        raise ValueError("SCROLL_UNIT_CONFLICT")
    return vars(ns), rest


def workload(rest):
    d = scope(rest) if rest else {}
    if not d.keys() <= DEFAULTS.keys() | {"max_attempts"} or "navigation" in d:
        raise ValueError("UNSAFE_DEFAULTS")
    return d


def options(args, home):
    path = home / "campaign-defaults.json"
    stored = json.loads(path.read_bytes()) if path.exists() else []
    saved, unused = policy(stored)
    base = workload(unused)
    if any(k in saved for k in (*MODES, "auto_archive")):
        raise ValueError("UNSAFE_DEFAULTS")
    explicit, rest = policy(args)
    discover, combined = (explicit.get(m, False) for m in MODES)
    if discover and combined:
        raise ValueError("MODE_CONFLICT")
    if (
        not discover
        and not combined
        and any(
            k in explicit
            for k in ("max_sites", "screenshots_per_site", "max_screenshots")
        )
    ):
        raise ValueError("MULTISITE_ONLY")
    if not combined:
        for k in (
            *POOLS,
            "diagnostic_screenshots_per_site",
            "max_diagnostic_screenshots",
        ):
            if k in explicit:
                raise ValueError("COMBINED_ONLY")
            saved.pop(k, None)
    if discover:
        if any(k in explicit for k in (*LIMITS, "auto_archive")):
            raise ValueError("DISCOVERY_CONFLICT")
        for k in LIMITS:
            saved.pop(k, None)
    if (
        not discover
        and BUILD == "0.1.17"
        and LIMITS.keys() & (saved.keys() | explicit.keys())
    ):
        raise ValueError("LIMIT_OVERRIDE_REQUIRES_RECORDER_VARIANT")
    values = dict(BUDGETS, **(POOLS if combined else {}))
    if not discover:
        values.update(FIXED if BUILD == "0.1.17" else LIMITS)
    values.update(
        screenshot_target="viewport" if combined or discover else "image",
        vision="auto",
        pairing="paired" if os.getenv("REDOWN_PAIR_IMAGES") == "1" else "independent",
    )
    values["workload"] = base
    values.update(saved)
    if "scroll_distance" in explicit:
        values.pop("scroll_pixels", None)
    values.update(explicit)
    if "scroll_pixels" in values:
        values.pop("scroll_distance", None)
    return values, rest


def schedule(plan):
    settings = plan["settings"]
    providers = settings.get("screenshot_providers", "").split(",")
    i = 0
    for lane in plan["lanes"]:
        lane["firstSlot"] = i
        n = min(settings["screenshots_per_site"], cap(settings["max_screenshots"]) - i)
        lane["captures"] = n
        if plan["mode"] == "combined":
            lane["rotation"] = [
                providers[(i + j) % len(providers)]
                for j in range(min(n, len(providers)))
            ]
            lane["planned"] = n
        i += n
    plan["planned"] = i if plan["mode"] == "combined" else 0
    plan["diagnosticPlanned"] = (
        i
        if plan["mode"] == "discover"
        else min(
            len(plan["lanes"]) * settings["diagnostic_screenshots_per_site"],
            cap(settings["max_diagnostic_screenshots"]),
        )
    )
    if max(i, plan["diagnosticPlanned"]) > MAX or plan["planned"] > cap(
        settings["max_operations"]
    ):
        raise ValueError("PLAN_LIMIT")


def parse(argv, home=None):
    if home is None:
        import research

        home = research.HOME
    args = argv[1:]
    if argv[0] == "campaigns":
        if args == ["list"]:
            return dict(presets=PRESETS)
        if len(args) == 2 and args[0] == "export":
            if not re.fullmatch(r"latest|[0-9]{8}-[0-9]{6}-[0-9a-f]{8}", args[1]):
                raise ValueError("INVALID_RUN")
            return dict(reexport=args[1])
        if args[:1] == ["defaults"]:
            change = args[1:]
            if change == ["reset"]:
                change = []
            elif not change:
                return dict(showDefaults=True)
            values, rest = policy(change)
            if any(k in values for k in (*MODES, "auto_archive")):
                raise ValueError("UNSAFE_DEFAULTS")
            base = workload(rest)
            if base.get("max_attempts", MAX) < base.get("count", DEFAULTS["count"]):
                raise ValueError("ATTEMPT_LIMIT_BELOW_COUNT")
            if BUILD == "0.1.17" and LIMITS.keys() & values.keys():
                raise ValueError("LIMIT_OVERRIDE_REQUIRES_RECORDER_VARIANT")
            return dict(saveDefaults=change)
        if args == ["help"]:
            return dict(help=True)
        if len(args) == 2 and args[0] == "reconcile":
            if not re.fullmatch(r"[0-9]{8}-[0-9]{6}-[0-9a-f]{8}", args[1]):
                raise ValueError("INVALID_RUN")
            return dict(parse(["campaigns", "status"], home), reconcile=args[1])
        if args == ["status"]:
            return dict(
                parse(["run", "--local", "--right-click"], home), statusOnly=True
            )
        if len(args) < 2 or args[0] != "run" or args[1] not in (*PRESETS, "all"):
            raise ValueError("UNKNOWN_CAMPAIGN")
        preset = args[1]
        args = args[2:]
        if preset != "all":
            site, provider = PRESETS[preset]
            if any(
                t.partition("=")[0]
                in {
                    "--" + x
                    for x in (
                        *PROVIDERS,
                        "url",
                        "provider",
                        "drive",
                        "google-drive",
                        "all",
                        "next",
                        "global",
                    )
                }
                for t in args
            ):
                raise ValueError("PRESET_CONFLICT")
            args = ["--url", site, "--" + provider, *args]
        elif not any(t.partition("=")[0] == "--provider" for t in args):
            args = ["--all", *args]
    # Simple-Start is intentionally run-only: the operator configures the
    # extension and Python observes its own attempts plus rendered History.
    if args.count("--simple-start") > 1 or args.count("--verify-history") > 1:
        raise ValueError("DUPLICATE_OPTION")
    simple_start = "--simple-start" in args
    verify_history = "--verify-history" in args or simple_start
    args = [a for a in args if a not in ("--simple-start", "--verify-history")]
    settings, args = options(args, home)
    multi = any(settings.get(k) for k in MODES)
    if simple_start and multi:
        raise ValueError("SIMPLE_START_IMAGES_ONLY")
    if multi and any(
        t.partition("=")[0]
        in {
            "--" + k
            for k in (
                *ACTIONS,
                *PROVIDERS,
                "all",
                "drive",
                "google-drive",
                "provider",
                "route",
                "action",
                "navigation",
                "next",
                "global",
            )
        }
        for t in args
    ):
        raise ValueError("MODE_CONFLICT")
    global_block = args[:1] == ["--global"]
    args = args[int(global_block) :]
    preview = "--preview" in args
    ceiling = None
    blocks = [[]]
    it = iter(args)
    for t in it:
        if t in ("--preview", "--export"):
            continue
        if t.partition("=")[0] == "--total-seconds":
            if ceiling is not None:
                raise ValueError("DUPLICATE_OPTION")
            ceiling = seconds(t.partition("=")[2] if "=" in t else next(it, ""))
            if not 0 < ceiling <= MAX:
                raise ValueError("DURATION_RANGE")
        elif t == "--next":
            blocks.append([])
        else:
            blocks[-1].append(t)
    if len(blocks) > cap(settings["max_groups"]):
        raise ValueError("GROUP_LIMIT")
    defaults = scope(blocks.pop(0)) if global_block and len(blocks) > 1 else {}
    lanes = []
    total = 0
    for group, block in enumerate(blocks, 1):
        local = scope(block) if block or not multi else {}
        values = {**DEFAULTS, **settings["workload"], **defaults, **local}
        sites = values.pop("urls", SITES)
        providers = values.pop("providers", PROVIDERS[:3])
        actions = values.pop("actions", ACTIONS)
        if multi:
            providers = ["rotation" if settings.get(MODES[1]) else "none"]
            actions = ["screenshot"] if settings.get(MODES[1]) else []
        if "route" in values and providers != [ROUTES[values["route"]].provider]:
            raise ValueError("ROUTE_CONFLICT")
        values.setdefault(
            "max_attempts", values["count"] * values["max_source_failures"]
        )
        if values["max_attempts"] < values["count"]:
            raise ValueError("ATTEMPT_LIMIT_BELOW_COUNT")
        if values["max_attempts"] > MAX:
            raise ValueError("ATTEMPT_LIMIT_RANGE")
        values["discovery_budget"] = settings["max_scans"]
        for site in dict.fromkeys(sites):
            for provider in providers:
                key = next(
                    (k for k, pair in PRESETS.items() if pair == (site, provider)),
                    f"U{len(lanes) + 1:03}",
                )
                planned = len(actions) * values["count"]
                total += planned
                if (
                    not multi and total > min(MAX, cap(settings["max_operations"]))
                ) or len(lanes) >= cap(settings["max_lanes"]):
                    raise ValueError("PLAN_LIMIT")
                lanes.append(
                    dict(
                        group=group,
                        campaign=key,
                        provider=provider,
                        actions=list(actions),
                        site=dict(
                            version=1,
                            mode="photo-v2" if site == SITES[0] else "web",
                            requested=safe(site),
                        ),
                        _url=site,
                        planned=planned,
                        **values,
                    )
                )
    plan = dict(
        mode=(
            ("combined" if settings.get(MODES[1]) else "discover")
            if multi
            else "images"
        ),
        settings=settings,
        schema="image-plan/1",
        kit=KIT,
        build=BUILD,
        planned=total,
        lanes=lanes,
        totalSeconds=ceiling,
        execute=not preview,
        automaticExport=True,
        simpleStart=simple_start,
        verifyHistory=verify_history,
    )

    if multi:
        n = settings["max_sites"]
        if n != "unlimited":
            plan["omittedSites"] = max(0, len(lanes) - n)
            del lanes[n:]
        schedule(plan)
    if (
        multi
        and plan["mode"] == "combined"
        and not plan["planned"]
        and settings.get("auto_archive")
    ):
        raise ValueError("NO_SAVE_ARCHIVE")
    return plan


def public(plan):
    return dict(
        plan,
        lanes=[
            {k: v for k, v in lane.items() if k != "_url"} for lane in plan["lanes"]
        ],
    )


def dispatch(lab, plan, notify, accepted):
    if "saveDefaults" in plan or plan.get("showDefaults"):
        import acquire

        path = lab.HOME / "campaign-defaults.json"
        if "saveDefaults" in plan:
            lab.HOME.mkdir(mode=0o700, parents=True, exist_ok=True)
            acquire.durable(path, plan["saveDefaults"])
        return dict(
            saved=json.loads(path.read_bytes()) if path.exists() else [],
            effective=options([], lab.HOME)[0],
        )
    if plan.get("help"):
        return dict(reference=(lab.HERE / "INSTRUMENT.md").read_text(encoding="utf8"))
    if plan.get("presets"):
        return plan
    if plan.get("reexport") or plan["execute"]:
        import experiment

        return experiment.run(lab, plan, notify, accepted)
    return public(plan)
