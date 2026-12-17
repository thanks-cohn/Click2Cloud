"""Current operational plan. Keep the XIII registry as the ID and assertion authority."""

import json, math
from pathlib import Path
from journeys import REGISTRY, PROFILES
import photos
from routes import ROUTES, route, timing, seconds, TIMES, OPTIONAL
from evidence import digest

KIT = "0.1.22"
BUILD = "0.1.18"
LEGACY_SITES = ("0.1.12", "0.1.13", "0.1.14")
HISTORICAL = (*LEGACY_SITES, "0.1.15", "0.1.16", "0.1.17", "0.1.18", "0.1.19", "0.1.20", "0.1.21")
DIAGNOSTICS_RECEIPT = "7157c3f57b972ee87d987e38d122d43ddf4af1d95a46184639b7f3269a11d9bb"
OLD_RECEIPT = "c8e01e1cdc2fc13a37e66bb64fbc27c839261cfc1eff35cb8c4238b8300273a4"
INSTRUMENT_RECEIPT = "1c4ef2efb7acfea0d524b905ef2a73c0b6c55d2607a669ce55b6cbbec3f6e65c"


# Internal 0.1.13 observations before the console refresh repair. Retain
# the exact pin for their private reports and recovery across that update.
ISOLATION_INSTRUMENT = "922fb685ca357bddb0670c95e3cd0ec1b7fbd319e24baa22b9f85bf034de423f"


def check_identity(p, receipt):
    if p["kit"] in LEGACY_SITES:
        site, release = photos.historical(p["kit"])
        if (p["build"], p["buildHash"], p["site"], p["release"]) != (
            "0.1.11",
            OLD_RECEIPT,
            site,
            release,
        ):
            raise ValueError("PIN_MISMATCH")
    elif (
        p["kit"] == "0.1.15"
        and p["build"] == "0.1.12"
        and p["buildHash"] in (DIAGNOSTICS_RECEIPT, INSTRUMENT_RECEIPT)
    ):
        photos.check_site(p["site"], p["release"])
    elif (
        p["kit"] == "0.1.16"
        and p["build"] == "0.1.13"
        and p["buildHash"] in (ISOLATION_INSTRUMENT, "82695406b623e7bb56e1d5771ae3125b8b8aab74244c195794ea7f0814e77d5a")
    ):
        photos.check_site(p["site"], p["release"])
    elif (
        p["kit"] == "0.1.17" and p["build"] == "0.1.14"
        and p["buildHash"] == "a354c2adb80d9de1d820cc2ab1781c2f250648cc4fad470b0400659bc1d66862"
    ):
        photos.check_site(p["site"], p["release"])
    elif (
        p["kit"] == "0.1.18" and p["build"] == "0.1.15"
        and p["buildHash"] == "622b9558ec8442437b98258bbc7c6b29fcd4a0607b4292427db05f544c910471"
    ):
        photos.check_site(p["site"], p["release"])
    elif (
        p["kit"] == "0.1.19" and p["build"] == "0.1.16"
        and p["buildHash"] == "22e4204785e24ac5814f071852cc194db3d2185982c9d7bc580fe9453e24ee24"
    ):
        photos.check_site(p["site"], p["release"])
    elif (
        p["kit"] in ("0.1.20","0.1.21") and p["build"] == "0.1.17" and p["buildHash"] == "5e2493a5c82e2c4e61ed1fdf183b60177885dbb8f015a0a887ff234b93a7eb8e"
    ):
        photos.check_site(p["site"], p["release"])
    elif (
        p["kit"] == KIT
        and p["build"] == BUILD
        and p["buildHash"] == digest(receipt)
    ):
        photos.check_site(p["site"], p["release"])
    else:
        raise ValueError("BUILD_MISMATCH")


MIB = 1024**2
KINDS = ["original", "thumbnail", "screenshot"]
DAILY = ["J00", "J36", "J38", "J28", "J07", "J03"]
READS = {"J06", "J00", "J28", "J33", "J36", "J38", "J15", "J32"}
ACTIONS = {
    "SWEEP": ["original", "screenshot"],
    "J03": ["screenshot"],
    "J04": ["screenshot"],
    "J05": ["screenshot"],
    "J07": KINDS[:2],
    "J08": KINDS,
    "J14": KINDS,
}


FILTERS = {"all": KINDS, "right-click": KINDS[:2], **{k: [k] for k in KINDS}}
PROVIDERS = {"All": "all", "Local": "local", "Google Drive": "google", "Dropbox": "dropbox", "OneDrive": "onedrive"}
LABELS = {
    "All": "all",
    "Right-click only": "right-click",
    "Screenshots only": "screenshot",
    "Originals only": "original",
    "Thumbnails only": "thumbnail",
}


def route_scope(kit):
    width = 6 if kit == "0.1.17" else 4 if kit in HISTORICAL and kit not in ("0.1.18", "0.1.19", "0.1.20", "0.1.21") else len(ROUTES)
    return list(ROUTES)[:width]


def filtered(a):
    return a.provider != "all" or a.action != "all"


def add_flags(q):
    q.add_argument("--provider", choices=PROVIDERS.values(), default="all")
    q.add_argument("--action", choices=FILTERS, default="all")
    for key, default in TIMES.items():
        q.add_argument(
            "--" + key.replace("_", "-"),
            help=f"{key.replace('_',' ')} in ms or s (default {default}"
            + (", zero allowed)" if key in OPTIONAL else ")"),
        )
    q.add_argument(
        "--max-retries", type=int, help="safe retries after first attempt (default 2)"
    )
    q.add_argument("--route", action="append")
    q.add_argument(
        "--count",
        type=int,
        help="images per applicable journey (default 5), one pass unless timed",
    )
    q.add_argument("--kind", choices=KINDS + ["all"])
    q.add_argument("--format", choices=["all", "jpeg", "png", "webp"])
    q.add_argument("--sequential", action="store_true")
    q.add_argument("--clean", action="store_true")
    q.add_argument("--match-start", action="store_true")
    q.add_argument("--preview", action="store_true")
    q.add_argument("--daily", action="store_true")
    q.add_argument(
        "--campaigns", type=int, help="catalog passes, no implicit time limit"
    )
    q.add_argument("--cap", type=int, help="legacy flag, ignored")
    q.add_argument("--approve-volume", action="store_true")
    q.add_argument(
        "--max-seconds",
        type=seconds,
        help="active seconds (also accepts ms or s), default continuous rotation 7200s",
    )
    q.add_argument("--reserve-mib", type=int, default=192)
    q.add_argument("--disk-mib", type=int)
    q.add_argument("--max-files", type=int)
    q.add_argument("--requests", type=int)
    q.add_argument("--downloads", type=Path)
    q.add_argument("--smoke", type=Path, action="append")
    q.add_argument("--review", help="reviewed interrupted run ID")
    q.add_argument("--drive-witness", action="store_true")
    q.add_argument(
        "--retrospective", action="store_true", help="use History, the default"
    )


def plan(a, cfg, receipt, home=None):
    if a.drive_witness and a.retrospective:
        raise ValueError("CONFLICTING_EVIDENCE_MODE")
    if filtered(a) and (a.replay or a.remaining or a.command == "recover"):
        raise ValueError("FILTER_CONFLICT_REPLAY_OR_RECOVERY")
    if (a.replay or a.remaining) and (
        a.kind or a.route or a.format or a.sequential or a.count is not None
    ):
        raise ValueError("REPLAY_SCOPE_CONFLICT")
    old = {}
    if a.replay or a.remaining:
        data = json.loads((a.replay or a.remaining).read_bytes())
        old = data if a.replay else data["plan"]
        if old.get("kit") not in (*HISTORICAL, KIT):
            raise ValueError("REPLAY_VERSION")
        check_identity(old, receipt)
        site = dict(old["site"])
        if old["kit"] in LEGACY_SITES:
            site.update(
                contract="photo-v2", historical=old["kit"], releaseSha256=old["release"]
            )
        if a.remaining and data["restoration"] == "RESTORE_PENDING":
            raise ValueError("RESTORE_PENDING")
    if not old:
        site = photos.resolve(home or photos.HERE, getattr(a, "website", None))
    policy = timing(a, cfg, old.get("timing"))
    profile = (
        "all"
        if a.all
        else (
            "daily"
            if a.daily or a.command == "daily"
            else a.profile or ("selected" if a.journey or a.tag else "rotation")
        )
    )
    if (
        a.command == "acquire"
        or a.sequential
        or (a.kind and not (a.journey or a.profile))
    ):
        profile = "acquire"
    if old:
        profile = old["profile"]
    count = a.count if a.count is not None else old.get("count", 5)
    seconds = a.max_seconds if a.max_seconds is not None else old.get("durationBudget")
    campaigns = a.campaigns
    if (
        profile == "rotation"
        and a.command != "recover"
        and not old
        and campaigns is None
        and seconds is None
        and a.count is None
    ):
        seconds = 7200
    if campaigns is None:
        campaigns = old.get("campaigns", None if seconds is not None else 1)
    if a.command == "recover":
        campaigns = 1
    if campaigns is None and seconds is None:
        campaigns = 1
    if (
        not math.isfinite(a.delay)
        or a.delay < 0
        or not math.isfinite(a.timeout)
        or a.timeout <= 0
        or (seconds is not None and not math.isfinite(seconds))
    ):
        raise ValueError("INVALID_TIME")
    if (
        count <= 0
        or any(v is not None and v <= 0 for v in (campaigns, seconds))
        or a.reserve_mib < 0
        or any(x is not None and x <= 0 for x in [a.disk_mib, a.requests, a.max_files])
    ):
        raise ValueError("INVALID_LIMIT")
    keys = a.route or old.get("routes", [])
    provider = old.get("provider", a.provider)
    action = old.get("action", a.action)
    focused = provider != "all" or action != "all"
    if (
        provider not in PROVIDERS.values()
        or action not in FILTERS
        or (old and old["kit"] in (*LEGACY_SITES, "0.1.15") and focused)
    ):
        raise ValueError("INVALID_REPLAY")
    if len(set(keys)) != len(keys):
        raise ValueError("DUPLICATE_ROUTE")
    replay = old.get("replayKit") or old.get("kit")
    allowed = route_scope(replay)
    for k in keys:
        route(k)
        if k not in allowed:
            raise ValueError("INVALID_REPLAY")
    if focused:
        keys = [k for k in (keys or allowed) if provider in ("all", route(k).provider)]
        if not keys:
            raise ValueError("FILTER_CONFLICT_DESTINATION")
    kind = a.kind or old.get("kind", "all")
    fmt = a.format or old.get("format", "all")
    if kind not in KINDS + ["all"] or fmt not in ("all", "jpeg", "png", "webp"):
        raise ValueError("INVALID_REPLAY")
    if a.command == "daily" and (
        a.all or a.journey or a.profile or a.tag or a.sequential or old
    ):
        raise ValueError("CONFLICTING_PLAN")
    if a.command == "recover":
        ids = ["RESTORE"]
        profile = "recovery"
    elif old:
        ids = [c["id"] for c in old["cases"]]
        if a.remaining:
            ids = list(
                dict.fromkeys(
                    c["id"]
                    for c in data["cases"]
                    if not c["attempted"] and c["status"] == "NOT_RUN"
                )
            )
    elif profile == "acquire":
        ids = ["A14"]
    elif a.journey:
        ids = a.journey
    elif a.tag:
        ids = [k for k, r in REGISTRY.items() if r["tier"] == a.tag]
    elif profile == "rotation" and focused:
        ids = ["FOCUS"]
    elif profile == "rotation":
        ids = ["SWEEP", "J07", "J03", "J04", "J05", "J06", "J08"]
        ids += [j for j in REGISTRY if j not in ids]
    elif profile == "rounded":
        ids = ["ROUND"]
    elif profile == "daily":
        ids = list(DAILY)
        if any(route(k).provider == "google" for k in keys):
            ids.append("J04")
        if keys and not any(route(k).provider == "local" for k in keys):
            ids.remove("J03")
    else:
        ids = ["J%02d" % i for i in PROFILES[profile]]
    if not ids or len(ids) != len(set(ids)):
        raise ValueError("NO_UNSTARTED_CASES")
    cases = []
    for j in ids:
        titles = {
            "FOCUS": "Individual photo destinations",
            "SWEEP": "Original saves and individual screenshots",
            "ROUND": "Rounded Campaign",
            "A14": "Sequential acquisition",
            "RESTORE": "Baseline recovery",
        }
        if j == "FOCUS" and not focused:
            raise ValueError("INVALID_REPLAY")
        if j not in titles and j not in REGISTRY:
            raise ValueError("UNKNOWN_JOURNEY")
        kinds = (
            (KINDS if kind == "all" else [kind])
            if j in ("ROUND", "A14", "FOCUS")
            else ACTIONS.get(j, [])
        )
        destinations = keys
        if focused:
            kinds = [k for k in kinds if k in FILTERS[action] and kind in ("all", k)]
            required = {"J03": "local", "J04": "google"}.get(j)
            destinations = [
                key for key in keys if not required or route(key).provider == required
            ]
            if not kinds or not destinations or j == "J05":
                if a.journey or old or j in ("A14", "FOCUS", "ROUND"):
                    raise ValueError("FILTER_CONFLICT_" + j)
                continue
        reason = (
            None if kinds or j in READS or j == "RESTORE" else "NO_PHYSICAL_HANDLER"
        )
        steps = [dict(routes=destinations, kinds=kinds)] if kinds or j == "J33" else []
        capacity = len(allowed)
        width = len(destinations) or capacity
        files = count * sum(
            (
                width
                if focused
                or j == "SWEEP"
                or (j in ("J07", "J08", "J14") and t != "screenshot")
                else capacity if t == "screenshot" else 1
            )
            for t in kinds
        )
        if not focused and j == "ROUND" and len(kinds) == 3:
            extra = max(0, count - 2)
            files -= (capacity + 1) * (extra // 2) + extra % 2
            if capacity > 4 and extra:
                files += 1
            if capacity > 6 and extra >= 2:
                files += capacity  # Fourth screenshot before alternating omissions.
        cases.append(
            dict(
                id=j,
                title=titles.get(j) or REGISTRY[j]["title"],
                steps=steps,
                prerequisite=reason,
                timeout=None,
                maxFiles=files,
            )
        )
    if not cases:
        raise ValueError("FILTER_CONFLICT_NO_COMPATIBLE_PHOTO_JOURNEY")
    if old:
        recorded = {c["id"]: c["steps"] for c in old["cases"]}
        if any(c["steps"] != recorded[c["id"]] for c in cases):
            raise ValueError("INCOMPATIBLE_REPLAY_STEPS")
    files = sum(c["maxFiles"] for c in cases) * (campaigns or 1)
    return dict(
        schemaVersion=1,
        kit=KIT,
        build=BUILD,
        buildHash=digest(receipt) if receipt.is_file() else None,
        site=site,
        profile=profile,
        connection=a.connection_mode,
        navigation=a.navigation,
        delay=a.delay,
        timeout=a.timeout,
        seed=old.get("seed", a.seed),
        provider=provider,
        action=action,
        focused=focused,
        replayKit=old.get("replayKit") or old.get("kit"),
        routes=keys,
        count=count,
        campaigns=campaigns,
        kind=kind,
        format=fmt,
        clean=a.clean or old.get("clean", False),
        cases=cases,
        files=files,
        estimateScope="session" if campaigns else "campaign",
        maxBytes=files * 32 * MIB,
        requestEstimate=2,
        requestLimit=a.requests,
        fileLimit=a.max_files,
        diskLimit=a.disk_mib * MIB if a.disk_mib else None,
        durationBudget=seconds,
        reserve=a.reserve_mib * MIB,
        customHash=None,
        minimize=not a.no_minimize,
        timing=policy,
        baseline=None,
        mode="observe",
        recorderOwner="owner",
        evidence=(
            "OneDrive History with external review" if provider == "onedrive" else
            "Dropbox History with external review" if provider == "dropbox" else
            "independent Local + " + ("live Drive" if a.drive_witness else "retrospective Drive")
            + (", Dropbox and OneDrive History with external review" if provider == "all" else "")
        ),
        release=site.get("releaseSha256"),
    )
