"""Offline daily summaries. Export by rebuilding a small allowlist, never copying traces."""

import json, re, hashlib
import witness
from collections import Counter
from pathlib import Path
from datetime import datetime
from plan14 import KIT, DAILY, LEGACY_SITES
from routes import route, ROUTES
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
    if p.get("focused"):
        workload.update(provider=p["provider"], action=p["action"], kind=p["kind"])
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
        ],
    )


def merge(paths):
    runs = {}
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
            c["id"] not in {*REGISTRY, "A14", "RESTORE", "ROUND", "SWEEP"}
            or c["status"]
            not in {
                "PASS",
                "BLOCKED",
                "FAIL",
                "SKIPPED",
                "NOT_RUN",
                "PARTIAL",
                "REVIEW_PENDING",
            }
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
        for case in data["cases"]:
            name = "/".join([data["machine"], data["day"], case["id"]])
            stats.setdefault(name, Counter())[case["status"]] += 1
            if case["status"] == "FAIL":
                first.setdefault(case["id"], [data["kit"], data["hash"], data["day"]])
    return dict(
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
            site = photos.resolve(lab.HOME)
            return dict(
                photos=len(photos.verify(stream.log, site=site)),
                release=site["releaseSha256"],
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
        site = dict(report["plan"]["site"], releaseSha256=report["plan"]["release"])
        if report["kit"] in LEGACY_SITES:
            site.update(historical=report["kit"])
        rows = [
            r
            for r in photos.verify(lambda *args, **kw: None, site=site)
            if r["id"] in ids
        ]
        if c == "blind":
            result = photos.blind(rows, site)
        else:
            observations = {r["id"]: r for r in json.loads(a.input.read_bytes())}
            result = [photos.score(r, observations.get(r["id"])) for r in rows]
    dest = a.report.parent / (c + "-" + __import__("uuid").uuid4().hex[:10] + ".json")
    ev.write(dest, result)
    return dict(file=str(dest))


def validate(report, path):
    import jsonschema
    from sites import HERE
    from routes import route, ROUTES
    import plan14, acquire, research

    jsonschema.validate(
        report, json.loads((HERE / "acquisition.schema.json").read_bytes())
    )
    if (
        report["kit"] != report["plan"]["kit"]
        or report["build"] != report["plan"]["build"]
    ):
        raise ValueError("BUILD_MISMATCH")
    plan14.check_identity(report["plan"], acquire.receipt(research))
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
    from acquire import workload

    p = report["plan"]
    if report["kit"] in ("0.1.18", "0.1.19", "0.1.20", "0.1.21", KIT) and p.get("focused"):
        if (report["coverage"]["destinations"] != acquire.denominators(report)
                or report["coverage"].get("actionTotals") != acquire.focused_totals(report)):
            raise ValueError("ACTION_TOTALS")
    ids = [c["id"] for c in report["campaigns"]]
    if len(ids) != len(set(ids)) or (
        p["campaigns"] is not None and len(ids) > p["campaigns"]
    ):
        raise ValueError("CAMPAIGN_ID")
    expected = [(cid, c["id"]) for cid in ids for c in p["cases"]]
    if [(r["campaignId"], r["id"]) for r in report["cases"]] != expected:
        raise ValueError("CASE_MISMATCH")
    by_case = {key: [] for key in expected}
    seen = set()
    for action in report["actions"]:
        key = (action["campaignId"], action["journey"])
        if key not in by_case or action["actionId"] in seen:
            raise ValueError("UNPLANNED_ACTION")
        if report["kit"] in ("0.1.16", "0.1.17", "0.1.18", "0.1.19", "0.1.20", "0.1.21", KIT) and p.get("focused"):
            step = next(
                c["steps"][0] for c in p["cases"] if c["id"] == action["journey"]
            )
            targets = action["routes"]
            if (
                len(targets) != 1
                or targets[0] not in step["routes"]
                or action["kind"] not in step["kinds"]
                or action["kind"] not in plan14.FILTERS[p["action"]]
                or p["provider"] not in ("all", route(targets[0]).provider)
            ):
                raise ValueError("OUT_OF_SCOPE")
        seen.add(action["actionId"])
        by_case[key].append(action)
    for key, result in zip(expected, report["cases"]):
        if result["status"] not in ("PASS", "REVIEW_PENDING"):
            continue
        entry = next(c for c in p["cases"] if c["id"] == result["id"])
        if entry["prerequisite"] or not result["attempted"]:
            raise ValueError("UNATTEMPTED")
        observed = by_case[key]
        if entry["maxFiles"]:
            if (
                not observed
                or result.get("completedPhotos") != p["count"]
                or result.get("missing")
            ):
                raise ValueError("INCOMPLETE_CASE")
            if report["kit"] in ("0.1.16", "0.1.17", "0.1.18", "0.1.19", "0.1.20", "0.1.21", KIT) and p.get("focused"):
                step = entry["steps"][0]
                for kind in step["kinds"]:
                    selected = result["screens" if kind == "screenshot" else "menu"]
                    if sorted(selected) != sorted(step["routes"]):
                        raise ValueError("INCOMPLETE_CASE")
            planned = [
                (kind, targets)
                for i in range(p["count"])
                for kind, targets in workload(
                    entry["steps"][0]["kinds"],
                    result["menu"],
                    result["screens"],
                    p,
                    i,
                    entry["id"] if report["kit"] in ("0.1.14", "0.1.15", "0.1.16", "0.1.17", "0.1.18", "0.1.19", "0.1.20", "0.1.21", KIT) else None,
                )
            ]
            if report["kit"] in ("0.1.14", "0.1.15", "0.1.16", "0.1.17", "0.1.18", "0.1.19", "0.1.20", "0.1.21", KIT):
                ids_seen = result.get("images", [])
                expected_ids = [
                    photo
                    for i, photo in enumerate(ids_seen)
                    for _ in workload(
                        entry["steps"][0]["kinds"],
                        result["menu"],
                        result["screens"],
                        p,
                        i,
                        entry["id"],
                    )
                ]
                if len(set(ids_seen)) != p["count"] or expected_ids != [
                    a["id"] for a in observed
                ]:
                    raise ValueError("IMAGE_MISMATCH")
            if len(planned) != len(observed) or any(
                k != a["kind"] or (t != ["manifest"] and t != a["routes"])
                for (k, t), a in zip(planned, observed)
            ):
                raise ValueError("INCOMPLETE_CASE")
            verdicts = {a["verdict"] for a in observed}
            if not verdicts <= {"PASS", "REVIEW_PENDING"} or (
                "REVIEW_PENDING" in verdicts
            ) != (result["status"] == "REVIEW_PENDING"):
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
            if row["phase"] in ("verified", "terminal"):
                proofs[row["action"]["actionId"]] = row["action"]
    known = set()
    for a in report["actions"]:
        if a["verdict"] not in ("PASS", "REVIEW_PENDING"):
            continue
        if (
            a.get("history") != "COMPLETE"
            or not a.get("outputs")
            or (a["verdict"] == "REVIEW_PENDING")
            != any(o.get("verification") == "REVIEW_PENDING" for o in a["outputs"])
        ):
            raise ValueError("MISSING_PROOF")
        if a.get("markerMask") and a["markerMask"] not in report["artifacts"]:
            raise ValueError("MISSING_MARKER")
        if proofs.get(a["actionId"]) != a:
            raise ValueError("MISSING_PROOF")
        if sorted(a["routes"]) != sorted(o["destination"] for o in a["outputs"]):
            raise ValueError("ROUTE_MISMATCH")
        for o in a["outputs"]:
            if o["outputId"].rsplit("-", 1)[0] != a["operationId"]:
                raise ValueError("RECEIPT_MISMATCH")
            if o["provider"] == "onedrive":
                witness.onedrive_receipt(o)
                if o.get("verification") != "REVIEW_PENDING":
                    raise ValueError("CLOUD_PROOF")
            if o.get("verification") == "REVIEW_PENDING":
                if (
                    route(o["destination"]).provider not in ("google", "dropbox", "onedrive")
                    or o["provider"] != route(o["destination"]).provider
                    or not o.get("sourceSha256")
                    or "sha256" in o
                ):
                    raise ValueError("CLOUD_PROOF")
                continue
            key = o["provider"], o["objectId"]
            if key in known or o["provider"] != route(o["destination"]).provider:
                raise ValueError("AMBIGUOUS")
            known.add(key)
            if a["kind"] == "screenshot":
                receipt = next(
                    (
                        i
                        for i in a["receipt"]["outputs"]
                        if i["outputId"] == o["outputId"]
                    ),
                    None,
                )
                if (
                    not receipt
                    or o["mime"] != "image/png"
                    or o["bytes"] <= 0
                    or (o["destination"], o["name"], o["bytes"], o["sha256"])
                    != (
                        receipt["destination"],
                        receipt["name"],
                        receipt["bytes"],
                        receipt["sourceSha256"],
                    )
                ):
                    raise ValueError("SCREENSHOT_PROOF")
                if (
                    report["kit"] in ("0.1.13", "0.1.14", "0.1.15", "0.1.16", "0.1.17", "0.1.18", "0.1.19", "0.1.20", "0.1.21", KIT)
                    and o["provider"] == "local"
                    and not o.get("dimensions")
                ):
                    raise ValueError("PNG_DIMENSIONS")
            elif (o["bytes"], o["sha256"], o["mime"]) != (
                a["bytes"],
                a["sha256"],
                a["mime"],
            ):
                raise ValueError("BYTE_MISMATCH")


# Only these fields from private streams are candidates for a shareable trace.
# In particular do not copy UI strings, account data, paths or URLs.
EVENT_FIELDS = set(
    "phase sequence consoleSequence run utc epochMs monotonicNs producer context campaignId journey actionId operationId outputId id stage reason code status provider destination kind verdict pending transition restoration attempt success count size revision sha256 bytes verification http mode".split()
)


def diagnostic_events(root, partial=False):
    events = []
    gaps = []
    for name in ("actions.jsonl", "files.jsonl"):
        try:
            with (root / name).open("rb") as f:
                for n, line in enumerate(f, 1):
                    try:
                        row = json.loads(line)
                        if row["run"] != root.name or row["sequence"] != n:
                            raise ValueError("STREAM_GAP")
                        event = {
                            k: v
                            for k, v in row.items()
                            if k in EVENT_FIELDS
                            and (
                                isinstance(v, (int, float, bool))
                                or isinstance(v, str)
                                and re.fullmatch(r"[\w.+: -]{1,128}", v)
                            )
                        }
                        if row["phase"] == "attempt" and row.get("target") in (
                            "History",
                            "Settings",
                            "Screenshots",
                            "Providers",
                        ):
                            event["stage"] = row["target"]
                        if row["phase"] in ("selection", "native-selection"):
                            event["topology"] = [
                                k for k in row.get("topology", []) if k in ROUTES
                            ]
                            event["choices"] = row.get("choices")
                            event["observed"] = [
                                k
                                for k in row.get("observed", [])
                                if k
                                in (
                                    "general",
                                    "redown",
                                    "dropbox-root",
                                    "dropbox-folder",
                                    "onedrive-root",
                                    "onedrive-folder",
                                    "general-cloud",
                                    "redown-folder",
                                )
                            ]
                        if row["phase"] == "prior-output":
                            item = row["item"]
                            event.update(
                                {
                                    k: item[k]
                                    for k in (
                                        "outputId",
                                        "bytes",
                                        "sha256",
                                        "method",
                                        "destination",
                                        "mime",
                                        "provider",
                                        "dimensions",
                                    )
                                    if k in item
                                }
                            )
                        act = row.get("action")
                        if isinstance(act, dict):
                            for k in (
                                "campaignId",
                                "actionId",
                                "id",
                                "operationId",
                                "kind",
                                "verdict",
                                "journey",
                            ):
                                if k in act:
                                    event[k] = act[k]
                            event["routes"] = act.get("routes", [])
                            event["outputIds"] = [
                                o.get("outputId") for o in act.get("outputs", [])
                            ]
                        elif isinstance(act, int):
                            event["actionSequence"] = act
                        if row["phase"] == "console-observed":
                            event["samples"] = [
                                [r[:4] for r in page] for page in row["samples"]
                            ]
                        if isinstance(row.get("observed"), str) and re.fullmatch(
                            "[a-f0-9]{64}", row["observed"]
                        ):
                            event["observedSha256"] = row["observed"]
                        events.append(event)
                    except (KeyError, TypeError, ValueError):
                        if not partial:
                            raise
                        gaps.append(dict(stream=name, line=n))
        except OSError as exc:
            if not partial:
                raise
            gaps.append(dict(stream=name, error=type(exc).__name__))
    return dict(events=events, streamGaps=gaps)


def publish(path, result):
    """Atomic create without replacement, including two writers racing."""
    import tempfile, os

    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as tmp:
        temp = Path(tmp.name)
    try:
        with temp.open("w", encoding="utf8") as f:
            json.dump(result, f, indent=2, allow_nan=False)
            f.write("\n")
            f.flush()
            os.fsync(f.fileno())
        checksum = ev.digest(temp)
        try:
            os.link(temp, path)
        except FileExistsError as exc:
            raise ValueError("EXPORT_EXISTS") from exc
        return dict(file=str(path), sha256=checksum)
    finally:
        temp.unlink(missing_ok=True)


def locate(folder):
    return next(
        (
            folder / n
            for n in ("report.json", "partial.json", "start.json")
            if (folder / n).is_file()
        ),
        None,
    )


def history(lab):
    rows = []
    if not lab.RUNS.is_dir():
        return rows
    for folder in lab.RUNS.iterdir():
        if not folder.is_dir() or folder.is_symlink():
            continue
        path = locate(folder)
        row = dict(
            run=folder.name, path=path, time="unknown", status="MISSING", campaigns=0
        )
        if path:
            try:
                r = json.loads(path.read_bytes())
                if r["run"] != folder.name:
                    raise ValueError("RUN_MISMATCH")
                row.update(
                    time=r["start"]["utc"], campaigns=len(r.get("campaigns", []))
                )
                if path.name == "report.json":
                    lab.dispatch(["validate", str(path)])
                    status = r.get("blocker") or r.get("endReason") or str(r["counts"])
                else:
                    status = "PARTIAL · " + r.get(
                        "finalizationError", "start record only"
                    )
                row.update(status=status)
            except Exception:
                row.update(status="INVALID", path=None)
        rows.append(row)
    return sorted(rows, key=lambda r: (r["time"], r["run"]), reverse=True)


def latest(lab):
    pointer = lab.HOME / "latest-start.json"
    if pointer.exists():
        run = json.loads(pointer.read_bytes())["run"]
        if not re.fullmatch(r"\d{8}-\d{6}-[a-f0-9]{8}", run):
            raise ValueError("RUN_MISMATCH")
        return locate(lab.RUNS / run)
    return next(iter(sorted(lab.RUNS.glob("*/report.json"), reverse=True)), None)


def snapshot(path, expected=None):
    if path is None:
        raise ValueError("NO_REPORT")
    r = json.loads(path.read_bytes())
    if r["run"] != path.parent.name or expected is not None and expected != r["run"]:
        raise ValueError("RUN_MISMATCH")
    if path.name not in ("report.json", "partial.json", "start.json"):
        raise ValueError("INVALID_REPORT")
    return r


def partial_export(lab, path, r, dest):
    if lab.state().get("run") == r["run"]:
        raise ValueError("STILL_FINALIZING")
    if path.name == "partial.json" and r.get("partial") is not True:
        raise ValueError("INVALID_PARTIAL")
    result = {
        k: r[k]
        for k in (
            "run",
            "start",
            "end",
            "kit",
            "build",
            "blocker",
            "restoration",
            "cleanup",
            "finalizationError",
            "finalizedAt",
            "counts",
            "stopObserved",
            "markerError",
            "settlementError",
            "resourceError",
            "unresolvedOperations",
            "campaigns",
            "wallSeconds",
            "pausedSeconds",
        )
        if k in r
    }
    result.update(
        partial=True,
        validatedReport=False,
        review="redacted",
        source=path.name,
        warning="Incomplete diagnostic evidence. Outcome and coverage are unverified.",
        **diagnostic_events(path.parent, True),
    )
    result["cases"] = [
        {
            k: v
            for k, v in c.items()
            if k
            in (
                "id",
                "campaignId",
                "attempted",
                "status",
                "reason",
                "start",
                "end",
                "images",
                "cursor",
                "failures",
            )
        }
        for c in r.get("cases", [])
    ]
    result["actions"] = [
        {
            k: v
            for k, v in act.items()
            if k
            in (
                "campaignId",
                "journey",
                "actionId",
                "operationId",
                "id",
                "start",
                "end",
                "returned",
                "kind",
                "history",
                "routes",
                "verdict",
                "reason",
                "sha256",
                "bytes",
            )
        }
        for act in r.get("actions", [])
    ]
    result["site"] = r.get("plan", {}).get("site")
    result["artifactsAvailable"] = [
        n
        for n in (
            "actions.jsonl",
            "files.jsonl",
            "checkpoint.json",
            "plan.json",
            "prior-restore.json",
        )
        if (path.parent / n).is_file()
    ]
    if snapshot(path, r["run"]) != r:
        raise ValueError("REPORT_CHANGED")
    return dict(publish(dest, result), partial=True)


def export(lab, a):
    import uuid

    path = a.report or latest(lab)
    r = snapshot(path)
    original = ev.digest(path)
    partial = path.name != "report.json"
    stem = "partial" if partial else "drive-review" if a.targeted else "research"
    dest = a.out or path.parent / (stem + "-" + uuid.uuid4().hex[:12] + ".json")
    if partial:
        return partial_export(lab, path, r, dest)
    lab.dispatch(["validate", str(path)])
    result = summary(r)
    result.update(
        **diagnostic_events(path.parent),
        website=r["plan"]["site"],
        release=r["plan"]["release"],
        wallSeconds=r.get("wallSeconds"),
        markerError=r.get("markerError"),
        resourceError=r.get("resourceError"),
        recoveredFrom=r.get("recoveredFrom"),
        settlementError=r.get("settlementError"),
        stopObserved=r.get("stopObserved"),
        activeStart=r.get("activeStart"),
        restorationStart=r.get("restorationStart"),
        tier=r["tier"],
        end=r["end"]["utc"],
        activeSeconds=r["activeSeconds"],
        activeBudgetSeconds=r["plan"]["durationBudget"],
        startupDelay=r["plan"]["delay"],
        handoffTimeout=r["plan"]["timeout"],
        pausedSeconds=r.get("pausedSeconds", 0),
        overrunSeconds=r.get("overrunSeconds", 0),
        host=dict(
            platform=r["os"].split("-")[0],
            resolution=r.get("resolution"),
            dpi=r.get("dpi"),
        ),
        unresolvedOperations=r.get("unresolvedOperations", r["totals"]["pending"]),
        baselineConfirmed=r.get("baselineConfirmed", False),
        originalExpansion=r.get("expanded"),
        blocker=r["blocker"],
        endReason=r.get("endReason") or r["blocker"] or "PLAN_COMPLETE",
        cleanup=r.get("cleanup", "not needed"),
        scope={
            k: r["plan"].get(k)
            for k in (
                "provider",
                "action",
                "focused",
                "routes",
                "kind",
                "count",
                "format",
                "replayKit",
            )
        },
        domains={
            k: {
                field: v.get(field)
                for field in ("baseline", "owned", "pending", "restoration", "conflict")
            }
            for k, v in r.get("domains", {}).items()
            if k in ("native", "screenshot")
        },
        coverage=r["coverage"],
        totals=r["totals"],
        counts=r["counts"],
        counters=r["counters"],
        diagnostics=r["diagnostics"],
        campaigns=r["campaigns"],
        cases=[
            {
                k: c[k]
                for k in (
                    "id",
                    "campaignId",
                    "start",
                    "end",
                    "attempted",
                    "status",
                    "reason",
                    "missing",
                    "failures",
                    "menu",
                    "screens",
                    "topology",
                    "authorized",
                    "intended",
                    "unavailable",
                    "unselected",
                    "formats",
                    "completedPhotos",
                    "images",
                    "cursor",
                    "notification",
                    "offCode",
                    "remaining",
                )
                if k in c
            }
            for c in r["cases"]
        ],
        settings=r.get("settings"),
        observed=r.get("observed"),
        mode=r.get("mode"),
        resources=r["resources"],
        unavailable=r["unavailable"],
        artifacts=r["artifacts"],
        reportSha256=ev.digest(path),
        actions=[],
        review="targeted private" if a.targeted else "redacted",
        recorder=dict(
            status="UNKNOWN",
            warning="Owner recording is separate. Default 4 hours, 8 retained sessions, 20000 events, reduced detail after 16000.",
        ),
    )
    events = {}
    proofs = {}
    if a.session:
        data = json.loads(a.session.read_bytes())
        rows = ev.validate_session(data)
        session = data["session"]
        if session["build"] != r["build"]:
            raise ValueError("SESSION_MISMATCH")
        for e in rows:
            key = (e.get("operationId"), e.get("outputId"))
            if e["phase"] == "output":
                events[key] = e
            if e["phase"] == "verified" and e["provider"] == "google":
                proofs[key] = e
        result["recorder"].update(
            status="PARTIAL",
            sessionId=session["sessionId"],
            gaps=session["gaps"],
            oldest=session.get("oldest", 1),
            newest=session.get("newest", session["count"]),
            evicted=session.get("evicted", 0),
            pending=session.get("pending", []),
            clockCandidates=ev.compare(result["events"], rows),
            count=session["count"],
            state=session["state"],
            coverage=session.get("coverage"),
            sha256=ev.digest(a.session),
            matched=0,
        )
    total = 0
    linked = set()
    for act in r["actions"]:
        fields = (
            "campaignId",
            "actionId",
            "journey",
            "id",
            "kind",
            "routes",
            "operationId",
            "verdict",
            "history",
            "visual",
            "feedback",
            "feedbackError",
            "dispatchError",
            "reason",
            "mime",
            "bytes",
            "sha256",
        )
        item = {k: act[k] for k in fields if k in act}
        item["sourceSha256"] = item.pop("sha256", None)
        from urllib.parse import urlsplit

        u = urlsplit(act.get("url", ""))
        if (
            not u.query
            and not u.fragment
            and not u.username
            and re.fullmatch(r"/[a-zA-Z0-9_./-]+", u.path)
        ):
            item["sourcePath"] = u.path
            item["sourceSameOrigin"] = (
                u.netloc == urlsplit(r["plan"]["site"]["url"]).netloc
            )
        item["outputs"] = []
        receipt = act.get("receipt", {})
        item["receiptCode"] = receipt.get("code")
        item["receipts"] = [
            {
                k: v
                for k, v in o.items()
                if k
                in ("outputId", "destination", "bytes", "state", "sourceSha256", "code")
                or a.targeted
                and k in ("objectId", "parentId", "name")
            }
            for o in receipt.get("outputs", [])
        ]
        for k in ("start", "end", "returned"):
            if k in act:
                item[k] = act[k]["utc"]
        result["actions"].append(item)
        for o in act.get("outputs", []):
            total += 1
            out = {
                k: o[k]
                for k in (
                    "outputId",
                    "destination",
                    "provider",
                    "bytes",
                    "verification",
                    "method",
                    "pixels",
                    "visual",
                    "dimensions",
                    "mime",
                    "sha256",
                    "sourceSha256",
                )
                if k in o
            }
            key = (act.get("operationId"), o["outputId"])
            row = events.get(key)
            if row:
                linked.add(key)
                out["observedSequence"] = row["sequence"]
            matched = (
                row
                and row.get("state") == "complete"
                and all(
                    row.get(k) == o[k] for k in ("bytes", "provider", "destination")
                )
                and row.get("sha256") == o.get("sha256", o.get("sourceSha256"))
                and (row.get("actual") or row.get("filename")) == o["name"]
                and (
                    o["provider"] not in ("google", "dropbox", "onedrive")
                    or row.get("objectId") == o.get("objectId")
                    and o.get("objectId")
                    and (o["provider"] != "onedrive" or
                         (row.get("parentId"), row.get("proof")) == (o.get("parentId"), o.get("proof")))
                )
            )
            if matched:
                out["recorderSequence"] = row["sequence"]
                result["recorder"]["matched"] += 1
            if o["provider"] == "local":
                out["name"] = o["name"]
            if a.targeted and o["provider"] == "onedrive":
                out.update({k: o[k] for k in ("name", "objectId", "parentId", "driveId", "rev", "proof", "observedPath")})
            if a.targeted and o["provider"] == "dropbox":
                out.update({k: o[k] for k in ("name", "objectId", "parentId", "rev", "dropboxContentHash", "observedPath")})
            if a.targeted and o["provider"] == "google":
                out.update(
                    name=o["name"],
                    objectId=o.get("objectId"),
                    parentId=o.get("parentId"),
                )
                proof = proofs.get(key)
                if (
                    matched
                    and proof
                    and proof.get("objectId") == out["objectId"]
                    and proof.get("sha256") == row["sha256"]
                    and proof.get("bytes") == o["bytes"]
                ):
                    out.update(
                        reportedParentId=proof.get("parentId"),
                        requestedParentId=row.get("parentId"),
                    )
            item["outputs"].append(out)
    if a.session:
        rec = result["recorder"]
        rec.update(
            identityMatches=len(linked),
            unlinkedOutputs=[
                {
                    k: row[k]
                    for k in (
                        "sequence",
                        "utc",
                        "operationId",
                        "outputId",
                        "state",
                        "code",
                        "destination",
                        "provider",
                    )
                    if k in row
                }
                for key, row in events.items()
                if key not in linked
            ],
        )
        if (
            total
            and total == rec["matched"]
            and data["complete"]
            and not session["gaps"]
            and not session["pending"]
            and not r["totals"]["pending"]
        ):
            try:
                witness.correlate(
                    data, [o for act in r["actions"] for o in act.get("outputs", [])]
                )
            except ValueError as ex:
                rec["warning"] = lab.error(ex)
            else:
                rec.update(
                    status="MATCHED",
                    warning="Recorder corroboration only. Cloud review remains independent.",
                )
    if ev.digest(path) != original or json.loads(path.read_bytes()) != r:
        raise ValueError("REPORT_CHANGED")
    return dict(
        publish(dest, result), actions=len(r["actions"]), recorder=result["recorder"]
    )
