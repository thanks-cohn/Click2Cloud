"""Current operational plan. Keep the XIII registry as the ID and assertion authority."""

import json, math
from pathlib import Path
from journeys import REGISTRY, PROFILES
from photos import PROFILE, PIN
from routes import route, timing, duration, ROUTES
from evidence import digest

KIT = "0.1.11"
MIB = 1024**2
KINDS = ["original", "thumbnail", "screenshot"]
DAILY = ["J00", "J36", "J38", "J28", "J07", "J03"]
GATED = {
    "J01": "DISPOSABLE_CONSENT",
    "J02": "RESTART_OPERATOR",
    "J06": "OFF_NEGATIVE_OPERATOR",
    "J09": "STRESS_ONLY",
    "J10": "STRESS_ONLY",
    "J11": "DISPOSABLE_MANIFEST",
    "J12": "FAULT_ONLY",
    "J13": "FAULT_ONLY",
    "J14": "STRESS_ONLY",
    "J16": "RATE_RESET_OPERATOR",
    "J17": "STRESS_ONLY",
    "J18": "STRESS_ONLY",
    "J19": "STRESS_ONLY",
    "J20": "RECORDER_PERMISSION",
    "J21": "EXPIRY_OPERATOR",
    "J22": "PRESSURE_ONLY",
    "J24": "ATTACH_AFTER_RUN",
    "J30": "BENCHMARK_ONLY",
    "J31": "RECORDER_PERMISSION",
    "J34": "DISPOSABLE_RECONNECT",
    "J35": "AUTH_FAULT_ONLY",
    "J40": "OWNER_EXPORT_REQUIRED",
}
READS = {"J00", "J28", "J33", "J36", "J38", "J15", "J32"}
ACTIONS = {
    "J03": ["screenshot"],
    "J04": ["screenshot"],
    "J05": ["screenshot"],
    "J07": KINDS[:2],
    "J08": KINDS,
}


def add_flags(q):
    q.add_argument("--retry")
    q.add_argument("--readiness-timeout")
    q.add_argument("--max-retries", type=int)
    q.add_argument("--route", action="append")
    q.add_argument("--count", type=int)
    q.add_argument("--kind", choices=KINDS + ["all"])
    q.add_argument("--format", choices=["all", "jpeg", "png", "webp"])
    q.add_argument("--sequential", action="store_true")
    q.add_argument("--clean", action="store_true")
    q.add_argument("--match-start", action="store_true")
    q.add_argument("--preview", action="store_true")
    q.add_argument("--daily", action="store_true")
    q.add_argument("--cap", type=int, default=10)
    q.add_argument("--approve-volume", action="store_true")
    q.add_argument("--max-seconds", type=int, default=14400)
    q.add_argument("--reserve-mib", type=int, default=192)
    q.add_argument("--disk-mib", type=int, default=512)
    q.add_argument("--requests", type=int, default=512)
    q.add_argument("--smoke", type=Path, action="append")
    q.add_argument("--review", help="reviewed interrupted run ID")
    q.add_argument("--drive-witness", action="store_true")


def plan(a, cfg, receipt):
    old = {}
    if a.replay or a.remaining:
        data = json.loads((a.replay or a.remaining).read_bytes())
        old = data if a.replay else data["plan"]
        if old.get("kit") != KIT or old["site"] != PROFILE:
            raise ValueError("REPLAY_VERSION")
        if a.remaining and (
            a.review != data["run"] or data["restoration"] != "VERIFIED"
        ):
            raise ValueError("REVIEW_REQUIRED")
    policy = timing(a, cfg, old.get("timing"))
    interval, limit = duration(policy["retry"]), duration(policy["readiness_timeout"])
    count = a.count if a.count is not None else old.get("count", 2)
    if (
        not math.isfinite(a.delay)
        or not 0 <= a.delay <= 3600
        or not 1 <= a.timeout <= 300
    ):
        raise ValueError("INVALID_TIME")
    if not 2 <= count <= a.cap <= 50 or (
        count not in (2, 5, 10) and not a.approve_volume
    ):
        raise ValueError("COUNT_LIMIT")
    if not (
        64 <= a.reserve_mib <= 65536
        and 1 <= a.disk_mib <= 4096
        and 1 <= a.requests <= 4096
        and 1 <= a.max_seconds <= 43200
    ):
        raise ValueError("RESOURCE_LIMIT")
    keys = a.route or old.get("routes") or ["general"]
    if len(set(keys)) != len(keys):
        raise ValueError("DUPLICATE_ROUTE")
    for k in keys:
        route(k)
    kind = a.kind or old.get("kind") or "all"
    fmt = a.format or old.get("format") or "all"
    if count > 21 and fmt in ("png", "webp"):
        raise ValueError("COUNT_LIMIT")
    profile = (
        "all"
        if a.all
        else "daily" if a.daily or a.command == "daily" else a.profile or "standard"
    )
    if a.command == "acquire" or a.sequential or a.command == "plan" and a.kind:
        profile = "acquire"
    if (
        not set(keys) <= set(ROUTES)
        or kind not in KINDS + ["all"]
        or fmt not in ("all", "jpeg", "png", "webp")
    ):
        raise ValueError("INVALID_REPLAY")
    if a.command == "recover":
        ids = ["RESTORE"]
        profile = "recovery"
    elif old:
        profile = old["profile"]
        ids = [c["id"] for c in old["cases"]]
        if a.remaining:
            ids = [
                x["id"]
                for x in data["cases"]
                if not x["attempted"] and x["status"] == "NOT_RUN"
            ]
    elif profile == "acquire":
        if a.all or a.journey or a.daily or a.profile:
            raise ValueError("CONFLICTING_PLAN")
        ids = ["A14"]
    elif a.journey:
        ids = a.journey
    elif a.tag:
        ids = [k for k, r in REGISTRY.items() if r["tier"] == a.tag]
    elif profile in ("standard", "daily"):
        ids = list(DAILY)
        if any(route(k).provider == "google" for k in keys):
            ids.append("J04")
        if not any(route(k).provider == "local" for k in keys):
            ids.remove("J03")
    else:
        ids = ["J%02d" % i for i in PROFILES[profile]]
    if a.command == "daily" and (
        a.all or a.journey or a.profile or a.tag or a.sequential or old
    ):
        raise ValueError("CONFLICTING_PLAN")
    if not ids or len(ids) != len(set(ids)):
        raise ValueError("NO_UNSTARTED_CASES")
    baseline = sorted(cfg.get("routes", []))
    for k in baseline:
        route(k)
    cases = []
    write = (policy["max_retries"] + 1) * (limit + interval + 20)
    restore = 50 + len(ROUTES) * write
    last = set(baseline)
    for j in ids:
        if j not in ("A14", "RESTORE") and j not in REGISTRY:
            raise ValueError("UNKNOWN_JOURNEY")
        kinds = (
            (KINDS if kind == "all" else [kind]) if j == "A14" else ACTIONS.get(j, [])
        )
        reason = (
            None
            if kinds or j in READS or j == "RESTORE"
            else GATED.get(j, "CONTROLLED_ONLY")
        )
        groups = [keys]
        if j in ("J03", "J04"):
            p = "local" if j == "J03" else "google"
            groups = [
                [k]
                for k, r in ROUTES.items()
                if r.enabled
                and r.provider == p
                and (
                    profile == "all"
                    or not a.route
                    and not old
                    and a.journey
                    or k in keys
                )
            ]
            if not groups:
                reason = "ROUTE_NOT_SELECTED"
        if j == "J05":
            groups = [list(ROUTES)]
            if not a.approve_volume:
                reason = "FOUR_WAY_OPT_IN"
        if len(keys) > 1 and any(k != "screenshot" for k in kinds) and j == "A14":
            raise ValueError("NATIVE_SINGLE_ROUTE")
        if j in ("J07", "J08"):
            groups = [[k] for k in keys]
        if j == "J33":
            groups = [["general-cloud"]]
        if old and not a.route and j in ("J03", "J04"):
            prior = next(c for c in old["cases"] if c["id"] == j)
            groups = [s["routes"] for s in prior["steps"]]
            if any(len(g) != 1 or route(g[0]).provider != p for g in groups):
                raise ValueError("REPLAY_ROUTE")
            reason = None if groups else "ROUTE_NOT_SELECTED"
        if not kinds and j != "J33":
            groups = []
        steps = []
        seconds = 45 + (limit if j == "J33" else 0)
        files = 0
        for group in groups:
            providers = sorted({route(k).provider for k in group})
            if kinds and not reason:
                if "screenshot" in kinds:
                    seconds += len(last ^ set(group)) * write
                    last = set(group)
                seconds += count * len(kinds) * (100 + limit) + len(group) * limit
                files += count * len(kinds) * len(group)
            steps.append(dict(routes=group, providers=providers, kinds=kinds))
        cases.append(
            dict(
                id=j,
                title=(
                    REGISTRY[j]["title"]
                    if j in REGISTRY
                    else (
                        "Baseline recovery"
                        if j == "RESTORE"
                        else "Sequential acquisition"
                    )
                ),
                steps=steps,
                prerequisite=reason,
                timeout=math.ceil(seconds),
                maxFiles=files,
            )
        )
    files = sum(c["maxFiles"] for c in cases)
    # Bound each storage representation separately. Native size <= 2 MiB from v2.
    outputs = [
        (k, kind_)
        for c in cases
        if not c["prerequisite"]
        for s in c["steps"]
        for k in s["routes"]
        for kind_ in s["kinds"]
    ]
    size = lambda k: 32 if k == "screenshot" else 2
    drive = (
        sum(size(t) for k, t in outputs if route(k).provider == "google") * count * MIB
    )
    total = (16 + count * sum(size(t) for k, t in outputs)) * MIB
    requests = 32 + files * 12
    seconds = math.ceil(
        a.delay
        + a.timeout
        + 360
        + restore
        + sum(c["timeout"] for c in cases if not c["prerequisite"])
        + (len(ROUTES) * write if a.match_start else 0)
    )
    if seconds > a.max_seconds or total > a.disk_mib * MIB or requests > a.requests:
        raise ValueError("PLAN_OVER_BUDGET")
    return dict(
        schemaVersion=1,
        kit=KIT,
        build="0.1.10",
        buildHash=digest(receipt) if receipt.is_file() else None,
        site=PROFILE,
        profile=profile,
        connection=a.connection_mode,
        navigation=a.navigation,
        delay=a.delay,
        timeout=a.timeout,
        seed=a.seed,
        routes=keys,
        count=count,
        kind=kind,
        format=fmt,
        clean=a.clean or old.get("clean", False),
        cases=cases,
        files=files,
        maxBytes=total,
        driveBytes=drive,
        requestEstimate=requests,
        requestLimit=a.requests,
        durationBudget=seconds,
        restoreBudget=math.ceil(restore),
        reserve=a.reserve_mib * MIB,
        customHash=None,
        minimize=not a.no_minimize,
        timing=policy,
        replayedTiming=old.get("timing"),
        baseline=baseline,
        confirmed=cfg.get("confirmed") is True,
        mode=cfg.get("mode", "unknown"),
        alignment=a.match_start,
        recorderOwner="owner",
        evidence="history + independent observations",
        release=PIN["releaseSha256"],
    )
