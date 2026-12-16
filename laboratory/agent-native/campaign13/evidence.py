"""Offline evidence. Neither this module nor the verifier schedules gestures."""

import collections
import datetime as dt
import hashlib
import json
import os
import re
import threading
import time
import uuid
from pathlib import Path


def stream_digest(f):
    value = hashlib.sha256()
    for chunk in iter(lambda: f.read(1024 * 1024), b""):
        value.update(chunk)
    return value.hexdigest()


def digest(path):
    with Path(path).open("rb") as f:
        return stream_digest(f)


def stamp():
    a = time.monotonic_ns()
    wall = time.time_ns()
    b = time.monotonic_ns()
    return dict(
        utc=dt.datetime.fromtimestamp(wall / 1e9, dt.timezone.utc).isoformat(
            timespec="microseconds"
        ),
        epochMs=wall / 1e6,
        monotonicNs=a,
        uncertaintyNs=b - a,
        precisionNs=time.get_clock_info("time").resolution * 1e9,
    )


def write(path, data):
    temp = path.with_name("." + uuid.uuid4().hex)
    temp.write_text(
        json.dumps(data, ensure_ascii=True, indent=2, allow_nan=False) + "\n",
        encoding="utf8",
    )
    os.replace(temp, path)


class Stream:
    def __init__(self, path, producer):
        self.path = path
        self.out = path.open("x", encoding="utf8", buffering=1)
        self.seq = 0
        self.context = uuid.uuid4().hex
        self.producer = producer

    def log(self, phase, **fields):
        self.seq += 1
        row = dict(
            schemaVersion=1,
            producer=self.producer,
            context=self.context,
            sequence=self.seq,
            run=self.path.parent.name,
            phase=phase,
            **stamp(),
            **fields,
        )
        if hasattr(self, "campaign_id"):
            row.setdefault("campaignId", self.campaign_id)
        print(json.dumps(row), file=self.out)
        return row

    def close(self):
        self.out.close()


class Files:
    pattern = re.compile(r"^[\w.-]+-[0-9a-f-]{36}-\d+(?: \(\d+\))?(?:\.\w+)?$")

    def __init__(self, root, stream):
        self.root = Path(root).resolve(strict=True)
        self.stream = stream
        self.stop = threading.Event()
        self.seen = set(self.paths())
        self.rows = []
        self.thread = threading.Thread(target=self.watch, daemon=True)
        self.thread.start()

    def paths(self):
        for folder in [self.root, self.root / "ReDown", self.root / "ReDown-Mini"]:
            if folder.is_symlink() or not folder.is_dir() or folder.resolve() != folder:
                continue
            for path in folder.iterdir():
                if (
                    self.pattern.fullmatch(path.name)
                    and not path.is_symlink()
                    and path.is_file()
                ):
                    yield path

    def watch(self):
        while not self.stop.wait(0.2):
            try:
                for path in self.paths():
                    if path in self.seen:
                        continue
                    first = stamp()
                    stat = path.stat()
                    if stat.st_size > 32 * 1024**2:
                        self.stream.log("oversize")
                        self.seen.add(path)
                        continue
                    sha = digest(path)
                    if path.stat().st_mtime_ns != stat.st_mtime_ns:
                        continue
                    self.seen.add(path)
                    self.rows.append(
                        self.stream.log(
                            "file",
                            first=first,
                            name=path.name,
                            bytes=stat.st_size,
                            destination=(
                                "general"
                                if path.parent == self.root
                                else path.parent.name.lower()
                            ),
                            sha256=sha,
                        )
                    )
            except OSError:
                self.stream.log("gap")

    def close(self):
        self.stop.set()
        self.thread.join(3)
        if self.thread.is_alive():
            raise RuntimeError("VERIFIER_BUSY")


def lines(path):
    with path.open(encoding="utf8") as f:
        for line in f:
            if line.strip():
                yield json.loads(line)


def diagnostics(rows):
    last = {}
    gaps = []
    for r in rows:
        key = r["context"]
        if key in last:
            prev = last[key]
            if prev["sequence"] + 1 != r["sequence"]:
                gaps.append(["sequence", r["sequence"]])

            def mono(x):
                return (
                    x["monotonicMs"] if "monotonicMs" in x else x["monotonicNs"] / 1e6
                )

            drift = (r["epochMs"] - prev["epochMs"]) - (mono(r) - mono(prev))
            if abs(drift) > 100:
                gaps.append(["clock", r["sequence"], drift])
        last[key] = r
    return dict(contexts=len(last), gaps=gaps)


def validate_provenance(p):
    def valid(value):
        return isinstance(value,dict) and set(value)<= {"status","url","redacted","correlation"} and (
            value.get("status") in ("unavailable","observed")
            and isinstance(value.get("redacted",False),bool)
            and ("url" not in value or isinstance(value["url"],str)
                 and len(value["url"])<=1024 and re.fullmatch(r"https?://[^/@\s]+(?:/[^\s]*)?",value["url"]))
            and ("correlation" not in value or re.fullmatch("[a-f0-9]{1,8}",value["correlation"])))
    keys=("sourceUrl","hostUrl","frameUrl","topUrl","finalUrl")
    if (not isinstance(p,dict) or p.get("version")!=1 or set(p)!={*keys,"version","redirects"}
        or not isinstance(p.get("redirects"),list) or len(p["redirects"])>5
        or not all(valid(p[k]) for k in keys) or not all(map(valid,p["redirects"]))):
        raise ValueError("INVALID_PROVENANCE")


def validate_session(data):
    s = data["session"]
    events = data["events"]
    first = s.get("oldest", 1)
    console = s.get("console") is True
    if (not console and first != 1) or (
        console
        and (
            first < 1
            or s.get("evicted") != first - 1
            or s.get("newest") != first + len(events) - 1
            or data.get("complete")
            and (s.get("evicted") or s["gaps"] or s["state"] != "Completed")
        )
    ):
        raise ValueError("INVALID_RANGE")
    if (
        s["schemaVersion"] != 1
        or s["mode"] not in (["CAPPED", "UNCAPPED"] if console else ["light", "heavy"])
        or len(events) != s["count"]
        or any(
            e["sequence"] != i
            or e["sessionId"] != s["sessionId"]
            or e["schemaVersion"] != 1
            or e["provider"] not in ["global", *s["adapters"]]
            for i, e in enumerate(events, first)
        )
    ):
        raise ValueError("INVALID_SESSION")
    for event in events:
        if "provenance" in event:
            validate_provenance(event["provenance"])
        if "gestureId" in event and not re.fullmatch(r"[a-z0-9-]{1,80}",event["gestureId"]):
            raise ValueError("INVALID_GESTURE")
    for key, n in data["outputs"].items():
        if not first <= n < first + len(events):
            raise ValueError("OUTPUT_REFERENCE")
        e = events[n - first]
        if (
            n < 1
            or e["phase"] != "output"
            or key != ":".join([e["provider"], e["operationId"], e["outputId"]])
        ):
            raise ValueError("OUTPUT_REFERENCE")
    return events


def compare(actions, events, window=250):
    external = [
        a
        for a in actions
        if a["phase"] == "attempt" and a.get("kind") in ["screenshot", "native"]
    ]
    inputs = [e for e in events if e["phase"] == "input"]
    candidates = [
        [
            e["sequence"]
            for e in inputs
            if e.get("kind") == a["kind"]
            and -5 <= e["epochMs"] - a["epochMs"] <= window
        ]
        for a in external
    ]
    counts = collections.Counter(n for c in candidates for n in c)
    joins = [
        dict(
            action=a["sequence"],
            possible=c,
            association=(
                "unmatched"
                if not c
                else "candidate" if len(c) == 1 and counts[c[0]] == 1 else "ambiguous"
            ),
        )
        for a, c in zip(external, candidates)
    ]
    durations = sorted(
        e["durationMs"]
        for e in events
        if e["phase"] == "terminal" and e.get("durationMs") is not None
    )
    return dict(
        joins=joins,
        windowMs=window,
        causality="unknown",
        internalInputs=len(inputs),
        unmatchedInternal=[e["sequence"] for e in inputs if not counts[e["sequence"]]],
        externalClock=diagnostics(actions),
        internalClock=diagnostics(events),
        latencyMs=(
            {
                str(p): durations[int((len(durations) - 1) * p / 100)]
                for p in [50, 95, 99]
            }
            if durations
            else {}
        ),
        peakDecodedBytes=max((e.get("decodedBytes", 0) for e in events), default=0),
        codes=dict(collections.Counter(e["code"] for e in events if e.get("code"))),
    )


def attach(run, path, drive=None):
    import shutil

    actions = list(lines(run / "actions.jsonl"))
    data = None
    if path.suffix == ".jsonl":
        events = list(lines(path))
    else:
        data = json.loads(path.read_bytes())
        events = validate_session(data)
    events = [
        e
        for e in events
        if actions[0]["epochMs"] - 5 <= e["epochMs"] <= actions[-1]["epochMs"] + 250
    ]
    analysis = compare(actions, events)
    local = list(lines(run / "files.jsonl"))
    remote = json.loads(drive.read_bytes()) if drive else []
    proof = {}
    parents = {
        e["outputId"]: e["parentId"]
        for e in events
        if e["phase"] == "verified" and e.get("parentId")
    }
    for e in events:
        if e["phase"] != "output":
            continue
        key = ":".join([e["provider"], e["operationId"], e["outputId"]])
        witness = local if e["provider"] == "local" else remote
        matches = [
            w
            for w in witness
            if w.get("name") == e.get("actual", e.get("filename"))
            and w.get("phase") != "gap"
        ]
        result = "UNVERIFIED"
        if len(matches) > 1:
            result = "DUPLICATE"
        if len(matches) == 1:
            w = matches[0]
            same = (
                w["sha256"] == e["sha256"]
                and w["bytes"] == e["bytes"]
                and w["destination"] == e["destination"]
            )
            if e["provider"] != "local":
                same = (
                    same
                    and w["provider"] == e["provider"]
                    and w["objectId"] == e.get("objectId")
                    and w["parentId"] == parents.get(e["outputId"], e.get("parentId"))
                )
                if not w.get("searchComplete") or not w.get("sha256"):
                    same = None
            result = (
                "UNVERIFIED" if same is None else "MATCH" if same else "CONTRADICTION"
            )
        proof[key] = dict(
            observed=result, state=e["state"], ref=e["sequence"], witnesses=matches
        )
    dest = run / ("attachment-" + uuid.uuid4().hex[:10])
    dest.mkdir()
    shutil.copyfile(path, dest / path.name)
    analysis.update(
        proof=proof,
        originalSha256=digest(path),
        sessionComplete=data and data["complete"],
        caveat="Independent clocks. Window includes possible unrelated activity. No verdict promotion.",
    )
    write(dest / "comparison.json", analysis)
    return analysis
