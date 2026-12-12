"""Offline daily summaries. Export by rebuilding a small allowlist, never copying traces."""

import json, re, hashlib
from collections import Counter
from pathlib import Path
from datetime import datetime
from plan14 import KIT
from journeys import REGISTRY
import evidence as ev


def summary(r):
    start = r["start"]["utc"]
    common = dict(
        version=1,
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


def merge(paths):
    runs = {}
    for path in paths:
        data = json.loads(path.read_bytes())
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
        return dict(
            links=witness.correlate(
                json.loads(a.input.read_bytes()),
                [i for act in actions for i in act.get("outputs", [])],
            )
        )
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
