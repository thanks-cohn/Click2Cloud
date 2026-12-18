"""Finite image experiments. The legacy rotation planner is never expanded here."""

import argparse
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
    "scroll-distance",
    "scroll-delay",
    "min-delay",
    "max-delay",
    "continuation",
    "continuous",
    "exhaustive",
    "viewport-screenshots",
    "viewport-after",
    "viewport-route",
    "distance",
    "bottom-page",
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
    scroll_distance=None,
    scroll_delay=None,
    continuation="none",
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
        if message.startswith(("argument --min-delay:", "argument --max-delay:")):
            raise ValueError("INVALID_DELAY_SECONDS")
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
    q.add_argument("--viewport-screenshots", action="store_true")
    q.add_argument("--viewport-after", action="store_true")
    q.add_argument("--viewport-route", choices=ROUTES)
    q.add_argument("--distance", type=int)
    q.add_argument("--bottom-page", action="store_true")
    q.add_argument("--format", choices=("all", "jpeg", "webp", "png"))
    q.add_argument("--sequential", action="store_true")
    q.add_argument("--url", action="append", type=url, dest="urls")
    q.add_argument("--navigation", choices=("automatic", "manual"))
    q.add_argument("--scroll-distance", type=int)
    q.add_argument("--scroll-delay", type=seconds)
    q.add_argument("--min-delay", type=seconds)
    q.add_argument("--max-delay", type=seconds)
    q.add_argument("--continuation", choices=("none", "load-more", "next-page", "auto"))
    q.add_argument("--count", type=int)
    bounds = dict(
        max_attempts=(1, 10000),
        max_source_failures=(1, 100),
        seed=(0, 2**32 - 1),
        max_retries=(0, 20),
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
        if key in ("scroll_distance", "distance", "count"):
            if n <= 0:
                raise ValueError("NUMBER_RANGE")
        elif key in bounds:
            if not bounds[key][0] <= n <= bounds[key][1]:
                raise ValueError("NUMBER_RANGE")
        elif key in ("min_delay", "max_delay"):
            if not math.isfinite(n) or n < 0:
                raise ValueError("DELAY_MUST_BE_FINITE_AND_NONNEGATIVE")
        elif isinstance(n, float) and (
            not math.isfinite(n)
            or n > 86400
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


def parse(argv):
    args = argv[1:]
    if argv[0] == "campaigns":
        if args == ["list"]:
            return dict(presets=PRESETS)
        if args == ["export", "latest"]:
            return dict(reexport=True)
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
    continuous = "--continuous" in args
    if continuous:
        args = [t for t in args if t != "--continuous"]
    exhaustive = "--exhaustive" in args
    if exhaustive:
        args = [t for t in args if t != "--exhaustive"]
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
            if not 0 < ceiling <= 86400:
                raise ValueError("DURATION_RANGE")
        elif t == "--next":
            blocks.append([])
        else:
            blocks[-1].append(t)
    if len(blocks) > 257:
        raise ValueError("GROUP_LIMIT")
    defaults = scope(blocks.pop(0)) if global_block and len(blocks) > 1 else {}
    lanes = []
    total = 0
    for group, block in enumerate(blocks, 1):
        local = scope(block)
        values = {**DEFAULTS, **defaults, **local}
        if ("min_delay" in values) != ("max_delay" in values):
            raise ValueError("MIN_AND_MAX_DELAY_REQUIRED")
        if "min_delay" in values and values["min_delay"] > values["max_delay"]:
            raise ValueError("MIN_DELAY_EXCEEDS_MAX_DELAY")
        sites = values.pop("urls", SITES)
        providers = values.pop("providers", PROVIDERS[:3])
        actions = values.pop("actions", None)
        standalone = values.get("viewport_screenshots")
        after = values.get("viewport_after")
        if standalone and (after or actions):
            raise ValueError("VIEWPORT_ACTION_CONFLICT")
        if standalone or after:
            if standalone:
                actions = ()
                if "viewport_route" in values:
                    values["route"] = values["viewport_route"]
                    providers = [ROUTES[values["route"]].provider]
            else:
                actions = actions or ["right-click"]
            explicit = "count" in defaults or "count" in local
            count_only = standalone and not (values.get("distance") or values.get("bottom_page"))
            if explicit or count_only:
                values["viewport_count"] = values["count"]
        elif any(k in values for k in ("viewport_route", "distance", "bottom_page")):
            raise ValueError("VIEWPORT_MODE_REQUIRED")
        else:
            actions = actions or ACTIONS
        if not standalone and values["count"] > 100:
            raise ValueError("NUMBER_RANGE")
        if "route" in values and providers != [ROUTES[values["route"]].provider]:
            raise ValueError("ROUTE_CONFLICT")
        values.setdefault(
            "max_attempts", values["count"] * values["max_source_failures"]
        )
        if not standalone and values["max_attempts"] < values["count"]:
            raise ValueError("ATTEMPT_LIMIT_BELOW_COUNT")
        values["discovery_budget"] = None
        for site in dict.fromkeys(sites):
            for provider in providers:
                key = next(
                    (k for k, pair in PRESETS.items() if pair == (site, provider)),
                    f"U{len(lanes) + 1:03}",
                )
                planned = len(actions) * values["count"]
                total += planned
                if total > 10000 or len(lanes) >= 1000:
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
    return dict(
        schema="image-plan/1",
        kit=KIT,
        build=BUILD,
        planned=total,
        lanes=lanes,
        totalSeconds=ceiling,
        execute=not preview,
        automaticExport=True,
        **({"continuous": True} if continuous else {}),
        **({"exhaustive": True} if exhaustive else {}),
    )


def public(plan):
    return dict(
        plan,
        lanes=[
            {k: v for k, v in lane.items() if k != "_url"} for lane in plan["lanes"]
        ],
    )


def dispatch(lab, plan, notify, accepted):
    if plan.get("presets"):
        return plan
    if plan.get("reexport") or plan["execute"]:
        import experiment

        return experiment.run(lab, plan, notify, accepted)
    return public(plan)
