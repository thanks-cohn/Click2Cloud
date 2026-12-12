"""Offline daily summaries. Export by rebuilding a small allowlist, never copying traces."""

import json, re, hashlib
from collections import Counter
from pathlib import Path
from datetime import datetime
from plan14 import KIT, DAILY
from routes import route
from journeys import REGISTRY
import evidence as ev


def summary(r):
    start = r["start"]["utc"]
    p = r["plan"]
    targets = p["routes"]
    for key in targets:
        route(key)
    workload = dict(
        routes=targets, count=p["count"], format=p["format"], clean=p["clean"]
    )
    build = r.get("installedKit", {}).get("manifest")
    # Keep field values that may identify a host or account out of the export.
    series = hashlib.sha256(
        json.dumps(
            [
                r["machine"],
                build,
                p["buildHash"],
                p["release"],
                r.get("bindings"),
                workload,
                p["mode"],
                p["baseline"],
                p["timing"],
                r.get("chrome"),
                r.get("dpi"),
                r.get("resolution"),
            ],
            sort_keys=True,
        ).encode()
    ).hexdigest()
    common = dict(
        version=2,
        series=series,
        package=build,
        workload=workload,
        pending=r["totals"]["pending"],
        interrupted=bool(r["blocker"]),
        physical=r["tier"] == "physical",
        kit=r["kit"],
        extension=r["build"],
        machine=r["machine"],
        run=r["run"],
        day=start[:10],
        start=start,
        profile=r["plan"]["profile"],
        site=r["plan"]["site"]["revision"],
        hash=r["plan"]["buildHash"],
        restoration=r["restoration"],
        ramMiB=r["physicalRAM"] // 1048576,
        peakMiB=r["peakRSS"] // 1048576,
        elapsedMs=round(r["end"]["epochMs"] - r["start"]["epochMs"]),
        verified=len([a for a in r["actions"] if a["verdict"] == "PASS"]),
        timing=r["plan"]["timing"],
    )
    if not re.fullmatch("[0-9a-f]{32}", common["machine"]) or not re.fullmatch(
        r"\d{8}-\d{6}-[a-f0-9]{8}", common["run"]
    ):
        raise ValueError("PRIVATE_ID")
    return dict(
        **common,
        cases=[
            dict(id=c["id"], status=c["status"], reason=c["reason"]) for c in r["cases"]
        ]
    )


def baseline(data):
    # A comparable two-photo day requires the complete safe suite, including
    # two native actions and one capture per photo for each selected route.
    if (
        data["version"] != 2
        or data["profile"] != "daily"
        or not data["physical"]
        or data["pending"]
        or data["interrupted"]
        or data["restoration"] != "VERIFIED"
        or not data["package"]
        or data["elapsedMs"] < 0
        or data["workload"]["count"] != 2
    ):
        return False
    targets = data["workload"]["routes"]
    providers = {route(k).provider for k in targets}
    expected = list(DAILY)
    if "google" in providers:
        expected.append("J04")
    if "local" not in providers:
        expected.remove("J03")
    return (
        bool(targets)
        and len(targets) == len(set(targets))
        and data["verified"] == 6 * len(targets)
        and [c["id"] for c in data["cases"]] == expected
        and all(c["status"] == "PASS" for c in data["cases"])
    )


def merge(paths):
    runs = {}
    series = {}
    for path in paths:
        data = json.loads(path.read_bytes())
        if (
            data.get("version") not in (1, 2)
            or "actions" in data
            or not re.fullmatch("[a-f0-9]{32}", data["machine"])
        ):
            raise ValueError("SANITIZED_REPORT_REQUIRED")
        if data["day"] != datetime.fromisoformat(data["start"]).date().isoformat():
            raise ValueError("DAY_MISMATCH")
        if any(
            c["id"] not in {*REGISTRY, "A14", "RESTORE"}
            or c["status"] not in {"PASS", "BLOCKED", "FAIL", "SKIPPED", "NOT_RUN"}
            for c in data["cases"]
        ):
            raise ValueError("UNKNOWN_CASE")
        key = (data["machine"], data["run"])
        if key in runs and data != runs[key]:
            raise ValueError("CONFLICTING_REPORT")
        runs[key] = data
    stats = {}
    first = {}
    for key, data in sorted(runs.items(), key=lambda p: p[1]["start"]):
        if data["version"] == 2 and data["profile"] == "daily":
            sid = data["series"]
            if not re.fullmatch("[a-f0-9]{64}", sid):
                raise ValueError("SERIES")
            day = data["day"]
            table = series.setdefault(data["machine"] + "/" + sid, {})
            table[day] = table.get(day, True) and baseline(data)
        for case in data["cases"]:
            name = "/".join([data["machine"], data["day"], case["id"]])
            stats.setdefault(name, Counter())[case["status"]] += 1
            if case["status"] == "FAIL":
                first.setdefault(case["id"], [data["kit"], data["hash"], data["day"]])
    streaks = {}
    for key, table in series.items():
        previous = None
        consecutive = longest = 0
        for day, passed in sorted(table.items()):
            ordinal = datetime.fromisoformat(day).toordinal()
            if not passed or previous != ordinal - 1:
                consecutive = 0
            consecutive += int(passed)
            longest = max(longest, consecutive)
            previous = ordinal
        streaks[key] = dict(
            completedDays=sum(table.values()),
            lastStreak=consecutive,
            longestStreak=longest,
            byDay=table,
        )
    return dict(
        dailyBaselines=streaks,
        interpretation="UTC dates include blocked attempts. Baselines are per workload. Review original evidence before qualification.",
        runs=len(runs),
        days=len({r["day"] for r in runs.values()}),
        byMachineDayJourney=stats,
        firstFailure=first,
    )


def commands(sub):
    for n in [
        "pin",
        "witness",
        "lookup",
        "blind",
        "score",
        "reconcile",
        "sanitize",
        "merge",
    ]:
        q = sub.add_parser(n, allow_abbrev=False)
        if n == "lookup":
            q.add_argument("term")
        if n in ["blind", "score", "reconcile", "sanitize"]:
            q.add_argument("report", type=Path)
        if n in ["score", "reconcile"]:
            q.add_argument("input", type=Path)
        if n == "merge":
            q.add_argument("paths", type=Path, nargs="+")


def dispatch(lab, a, token):
    import acquire, photos, witness

    c = a.command
    if c == "lookup":
        import knowledge

        return knowledge.lookup(a.term)
    if c == "merge":
        return merge(a.paths)
    if c == "witness":
        cfg = lab.config()
        w = acquire.preflight_drive(cfg, token)
        for k in w.parents:
            w.preflight(k)
        if not w.parents:
            raise ValueError("PARENT_REQUIRED")
        return dict(
            status="visible",
            account=hashlib.sha256(w.ids["account"].encode()).hexdigest()[:10],
            routes=list(w.parents),
            content=w.ids.get("content", False),
        )
    if c == "pin":
        lab.HOME.mkdir(parents=True, exist_ok=True)
        stream = ev.Stream(
            lab.HOME / ("pin-" + __import__("uuid").uuid4().hex + ".jsonl"), "pin"
        )
        try:
            return dict(
                photos=len(photos.verify(stream.log)),
                release=photos.PIN["releaseSha256"],
            )
        finally:
            stream.close()
    lab.dispatch(["validate", str(a.report)])
    report = json.loads(a.report.read_bytes())
    actions = report["actions"]
    if c == "reconcile":
        import jsonschema
        from sites import HERE

        raw = a.input.read_bytes()
        data = json.loads(raw)
        jsonschema.validate(
            data, json.loads((HERE / "session.schema.json").read_bytes())
        )
        if (
            data["session"]["build"] != report["build"]
            or data["session"]["state"] != "Completed"
        ):
            raise ValueError("SESSION_MISMATCH")
        links = witness.correlate(
            data, [i for act in actions for i in act.get("outputs", [])]
        )
        # J24 describes possible associations on independent clocks. Exact
        # receipt joins above never depend on the diagnostic time window.
        driver = list(ev.lines(a.report.parent / "actions.jsonl"))
        internal = [
            e
            for e in data["events"]
            if report["start"]["epochMs"] - 5
            <= e["epochMs"]
            <= report["end"]["epochMs"] + 250
        ]
        comparison = ev.compare(driver, internal)
        result = dict(
            journey="J24",
            run=report["run"],
            sessionSha256=hashlib.sha256(raw).hexdigest(),
            reportSha256=ev.digest(a.report),
            links=links,
            comparison=comparison,
            caveat="Time candidates cannot establish causation. No automatic verdict promotion.",
        )
        dest = a.report.parent / (
            "reconcile-" + __import__("uuid").uuid4().hex + ".json"
        )
        ev.write(dest, result)
        return dict(file=str(dest), links=links, joins=comparison["joins"])
    if c == "sanitize":
        result = summary(report)
    else:
        ids = {
            act["id"]
            for act in actions
            if act["verdict"] == "PASS" and act["kind"] == "original"
        }
        if not ids:
            raise ValueError("ORIGINAL_REQUIRED")
        rows = [r for r in photos.verify(lambda *args, **kw: None) if r["id"] in ids]
        if c == "blind":
            result = photos.blind(rows)
        else:
            observations = {r["id"]: r for r in json.loads(a.input.read_bytes())}
            result = [photos.score(r, observations.get(r["id"])) for r in rows]
    dest = a.report.parent / (c + "-" + __import__("uuid").uuid4().hex[:10] + ".json")
    ev.write(dest, result)
    return dict(file=str(dest))


def validate(report, path):
    import jsonschema
    from sites import HERE
    from routes import route
    from photos import PIN, PROFILE

    jsonschema.validate(
        report, json.loads((HERE / "acquisition.schema.json").read_bytes())
    )
    if (
        report["plan"]["site"] != PROFILE
        or report["plan"]["release"] != PIN["releaseSha256"]
    ):
        raise ValueError("PIN_MISMATCH")
    if report["counts"] != Counter(c["status"] for c in report["cases"]):
        raise ValueError("TOTALS")
    expected_totals = dict(
        planned=len(report["cases"]),
        attempted=sum(c["attempted"] for c in report["cases"]),
        verified=report["counts"].get("PASS", 0),
        pending=sum(a["verdict"] == "PENDING" for a in report["actions"]),
    )
    if report["totals"] != expected_totals:
        raise ValueError("TOTALS")
    by_case = {c["id"]: c for c in report["cases"]}
    seen = set()
    for action in report["actions"]:
        if action["journey"] not in by_case or action["actionId"] in seen:
            raise ValueError("UNPLANNED_ACTION")
        seen.add(action["actionId"])
    for entry in report["plan"]["cases"]:
        result = by_case[entry["id"]]
        if result["status"] != "PASS":
            continue
        if entry["prerequisite"] or not result["attempted"]:
            raise ValueError("UNATTEMPTED")
        expected = [
            (k, sorted(step["routes"]), n + 1)
            for step in entry["steps"]
            for n in range(report["plan"]["count"])
            for k in step["kinds"]
        ]
        observed = [a for a in report["actions"] if a["journey"] == entry["id"]]
        if (
            [(a["kind"], sorted(a["routes"]), a["position"]) for a in observed]
            != expected
            or any(a["verdict"] != "PASS" for a in observed)
            or (
                expected and len({a["id"] for a in observed}) != report["plan"]["count"]
            )
        ):
            raise ValueError("INCOMPLETE_CASE")
    if report["plan"] != json.loads((path.parent / "plan.json").read_bytes()):
        raise ValueError("PLAN_CHANGED")
    if not {"actions.jsonl", "files.jsonl", "plan.json"} <= set(report["artifacts"]):
        raise ValueError("MISSING_STREAM")
    schema = json.loads((HERE / "stream.schema.json").read_bytes())
    validator = jsonschema.Draft202012Validator(schema)
    proofs = {}
    for name in ("actions.jsonl", "files.jsonl"):
        for n, row in enumerate(ev.lines(path.parent / name), 1):
            validator.validate(row)
            if row["sequence"] != n or row["run"] != report["run"]:
                raise ValueError("STREAM_GAP")
            if row["phase"] == "verified":
                proofs[row["action"]["actionId"]] = row["action"]
    known = set()
    for a in report["actions"]:
        if a["verdict"] != "PASS":
            continue
        if a.get("vision") and a.get("markerMask") not in report["artifacts"]:
            raise ValueError("MISSING_MARKER")
        if proofs.get(a["actionId"]) != a:
            raise ValueError("MISSING_PROOF")
        if sorted(a["routes"]) != sorted(o["destination"] for o in a["outputs"]):
            raise ValueError("ROUTE_MISMATCH")
        for o in a["outputs"]:
            key = o["provider"], o["objectId"]
            if key in known or o["provider"] != route(o["destination"]).provider:
                raise ValueError("AMBIGUOUS")
            known.add(key)
            if a["kind"] == "screenshot":
                if "pixels" not in o or o["mime"] != "image/png":
                    raise ValueError("MISSING_PIXELS")
            elif (o["bytes"], o["sha256"], o["mime"]) != (
                a["bytes"],
                a["sha256"],
                a["mime"],
            ):
                raise ValueError("BYTE_MISMATCH")
