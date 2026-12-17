"""Incremental Mini recorder adapter. A receipt never substitutes for event proof."""

import json, os, re, sqlite3, time
from uuid import uuid4
import acquire, evidence
from campaigns import BUILD, LIMITS, cap
from routes import error

PAGE = 128
READ = """async ([id,a,b])=> (await import(chrome.runtime.getURL('recorder.mjs')))
    .readRange({sessionId:id},a,b)"""


def validate(s, event, seq):
    if (
        event["sequence"] != seq
        or event["sessionId"] != s["sessionId"]
        or event["schemaVersion"] != 1
        or event["provider"] not in ("global", *s["adapters"])
        or (
            "gestureId" in event
            and not re.fullmatch("[a-z0-9-]{1,80}", event["gestureId"])
        )
    ):
        raise ValueError("INVALID_SESSION")
    if "provenance" in event:
        evidence.validate_provenance(event["provenance"])


def pages(s, read, after=0):
    if (
        s.get("console")
        or s["schemaVersion"] != 1
        or s["count"] < after
        or not re.fullmatch("[a-z0-9-]+", s["sessionId"])
    ):
        raise ValueError("SESSION_MISMATCH")
    for first in range(after + 1, s["count"] + 1, PAGE):
        last = min(s["count"], first + PAGE - 1)
        rows = read(s["sessionId"], first, last)
        if len(rows) != last - first + 1:
            raise ValueError("REPORT_GAP")
        for i, e in enumerate(rows, first):
            validate(s, e, i)
        yield rows


class Index:
    def __init__(self, path):
        self.db = sqlite3.connect(path)
        self.db.executescript("""
          CREATE TABLE IF NOT EXISTS events(seq INTEGER PRIMARY KEY,g TEXT,op TEXT,data TEXT);
          CREATE INDEX IF NOT EXISTS gesture ON events(g);
          CREATE INDEX IF NOT EXISTS operation ON events(op);
          CREATE TABLE IF NOT EXISTS identity(id TEXT PRIMARY KEY);
        """)
        self.high = self.db.execute(
            "SELECT coalesce(max(seq),0) FROM events"
        ).fetchone()[0]
        self.queries = self.bytes = 0

    def sync(self, s, read):
        with self.db:
            if not self.high:
                self.db.execute(
                    "INSERT OR IGNORE INTO identity VALUES(?)", (s["sessionId"],)
                )
            if self.db.execute("SELECT id FROM identity").fetchall() != [
                (s["sessionId"],)
            ]:
                raise ValueError("SESSION_MISMATCH")
        for batch in pages(s, read, self.high):
            rows = [
                (
                    e["sequence"],
                    e.get("gestureId"),
                    e.get("operationId"),
                    json.dumps(e, separators=(",", ":")),
                )
                for e in batch
            ]
            with self.db:
                self.db.executemany("INSERT INTO events VALUES(?,?,?,?)", rows)
            self.high = rows[-1][0]
            self.queries += 1
            self.bytes += sum(len(r[-1]) for r in rows)

    def select(self, op, after):
        if op:
            cursor = self.db.execute(
                "SELECT data FROM events WHERE g=? OR op=? ORDER BY seq",
                (op.get("gestureId"), op["id"]),
            )
        else:
            cursor = self.db.execute("SELECT data FROM events WHERE seq>?", (after,))
        # Only proof rows cross into the live correlator. Duplicates fail closed.
        found = {}
        for (raw,) in cursor:
            e = json.loads(raw)
            phase = e["phase"]
            if phase == "output" and e.get("state") != "complete":
                continue
            if phase == "terminal" and e.get("state") == "uncertain":
                continue
            if phase in (
                "input",
                "attempt",
                "acquisition",
                "terminal",
                "denied",
                "output",
                "rejection",
            ):
                if phase in found or e["sequence"] <= after:
                    raise ValueError("EVENT_AMBIGUOUS")
                found[phase] = e
        return found


def export_session(root, s, batches):
    """Versioned JSONL. Manifest first, followed by every event in sequence."""
    root.mkdir(mode=0o700, parents=True, exist_ok=True)
    complete = (
        s["state"] == "Completed"
        and not s["gaps"]
        and not s["pending"]
        and bool(s["endedAt"])
    )
    meta = dict(
        schema="mini-session/2", session=s, complete=complete, snapshot=not s["endedAt"]
    )
    path = root / (s["sessionId"] + ".private.jsonl")
    tmp = root / (uuid4().hex + ".partial")
    import hashlib

    h = hashlib.sha256()
    with tmp.open("xb") as out:

        def write(row):
            data = (
                json.dumps(row, separators=(",", ":"), allow_nan=False) + "\n"
            ).encode()
            out.write(data)
            h.update(data)

        write(meta)
        for rows in batches:
            for e in rows:
                write(e)
        out.flush()
        os.fsync(out.fileno())
    if path.exists():
        if evidence.digest(path) != h.hexdigest():
            raise ValueError("ARCHIVE_CONFLICT")
        tmp.unlink()
    else:
        os.replace(tmp, path)
    count = 0
    with path.open("rb") as src:
        if json.loads(next(src)) != meta:
            raise ValueError("ARCHIVE_IDENTITY")
        for count, line in enumerate(src, 1):
            validate(s, json.loads(line), count)
    if count != s["count"] or evidence.digest(path) != h.hexdigest():
        raise ValueError("ARCHIVE_INTEGRITY")
    receipt = dict(
        file=path.name,
        sha256=h.hexdigest(),
        count=count,
        complete=complete,
        session=s["sessionId"],
    )
    record = path.with_suffix(".manifest.json")
    acquire.durable(record, receipt)
    if json.loads(record.read_bytes()) != receipt:
        raise ValueError("ARCHIVE_MANIFEST")
    if os.name == "posix":
        fd = os.open(root, os.O_RDONLY)
        try:
            os.fsync(fd)
        finally:
            os.close(fd)
    return receipt


class Recorder:
    def recording(self, action, **options):
        response = self.shelf.evaluate(
            "m=>chrome.runtime.sendMessage(m)",
            dict(channel="mini-settings-v1", action=action, options=options),
        )
        if not response or response.get("error"):
            raise ValueError((response or {}).get("error", "RECORDING_UNAVAILABLE"))
        return response["value"]

    def read(self, id, a, b):
        return self.shelf.evaluate(READ, [id, a, b])

    def status(self):
        status = self.recording("status", compact=True)
        if status["failure"]:
            raise ValueError(
                (status.get("current") or {}).get("storageError", "RECORDING_STORAGE")
            )
        return status

    def preflight(self, state, inspect=False):
        if not state["debug"]:
            self.call("debug.set", enabled=True, confirmed=True)
            self.changed_debug = True
            self.report["recorder"]["debugInitiallyOff"] = True
        status = self.status()
        reports = [s for s in status.get("reports", []) if not s.get("console")]
        current = status.get("current")
        active = current if current and not current["endedAt"] else None
        limits = {k: self.settings[k] for k in LIMITS}
        root = self.lab.HOME / "recorder-archives"
        info = self.report["recorder"]
        info.update(
            build=BUILD,
            limits=limits,
            reports=status.get("reportCount", len(reports)),
            sessionActive=active and active["sessionId"],
            events=(current or {}).get("count", 0),
            storage=self.shelf.evaluate(
                "async()=>{const {usage,quota}=await navigator.storage.estimate();return {usage,quota}}"
            ),
            archive=str(root),
        )
        if inspect:
            info["activeLimits"] = (active or {}).get("effective")
            return
        if active:
            raise ValueError("ACTIVE_RECORDING")
        if self.settings.get("auto_archive") and info["reports"] >= cap(
            limits["report_limit"]
        ):

            def eligible():
                if reports:
                    yield from reports
                    return
                after = None
                while True:
                    page = self.recording("status", after=after)
                    yield from page["reports"]
                    after = page.get("next")
                    if not after:
                        return

            for s in eligible():
                self.guard()
                if (
                    s.get("console")
                    or s["state"] != "Completed"
                    or not s["endedAt"]
                    or s["gaps"]
                    or s["pending"]
                ):
                    continue
                receipt = export_session(root, s, pages(s, self.read))
                if not receipt["complete"]:
                    raise ValueError("ARCHIVE_INCOMPLETE")
                again = self.recording("status", select=s["sessionId"])["reports"]
                if s not in again:
                    raise ValueError("ARCHIVE_CHANGED")
                self.guard()
                self.recording(
                    "forget", sessionId=s["sessionId"], confirmed=True, compact=True
                )
                info.setdefault("archived", []).append(receipt)
                info["reports"] -= 1
                if info["reports"] < cap(limits["report_limit"]):
                    break
        if info["reports"] >= cap(limits["report_limit"]):
            raise ValueError("REPORT_LIMIT")
        opts = dict(mode="heavy", name=self.ticket.run, compact=True)
        if BUILD != "0.1.17":
            opts["limits"] = limits
        s = self.recording("start", **opts)["current"]
        if s["name"] != self.ticket.run or s["build"] != BUILD or s["mode"] != "heavy":
            raise ValueError("SESSION_MISMATCH")
        self.session = s["sessionId"]
        self.index = Index(self.folder / "recorder.sqlite")
        info.update(state="recording", session=self.session)
        self.save()
        self.sync()

    def begin_recording(self, state):
        if self.session:
            return
        try:
            self.preflight(state)
        except Exception as e:
            self.fatal = self.report["recorder"]["reason"] = error(e)
            raise

    def sync(self, ending=False):
        s = self.status()["current"]
        if not s or s["sessionId"] != self.session or s["name"] != self.ticket.run:
            raise ValueError("SESSION_MISMATCH")
        self.index.sync(s, self.read)
        self.report["recorder"].update(
            state=s["state"],
            events=s["count"],
            gaps=s["gaps"],
            pending=s["pending"],
            queries=self.index.queries,
            encodedBytes=self.index.bytes,
        )
        if not ending:
            if s["gaps"] or s["state"] != "Recording":
                raise ValueError("RECORDING_COVERAGE_LOST")
            if s["pending"]:
                raise ValueError("RECONCILIATION_REQUIRED")
            if (
                BUILD != "0.1.17"
                and s.get("effective") != self.report["recorder"]["limits"]
            ):
                raise ValueError("LIMIT_MISMATCH")
            if s["count"] >= min(
                cap(self.settings[k]) for k in ("detail_limit", "event_limit")
            ):
                raise ValueError("RECORDING_CAPACITY")
        return s

    def events(self, op=None):
        s = self.sync(ending=True)
        if s["gaps"]:
            raise ValueError("REPORT_GAP")
        return s, self.index.select(op, self.before_event)

    def finish(self):
        s = self.sync(ending=True)
        if s["state"] == "Recording":
            self.recording("stop", sessionId=self.session, compact=True)
            s = self.sync(ending=True)
        while s["state"] == "Finalizing":
            if self.ticket.stop.is_set() or self.cancelled():
                break
            time.sleep(0.2)
            s = self.sync(ending=True)
        rows = self.index.db.execute("SELECT data FROM events ORDER BY seq")

        def batches():
            while chunk := rows.fetchmany(PAGE):
                yield [json.loads(r[0]) for r in chunk]

        receipt = export_session(self.folder, s, batches())
        self.report["recorder"].update(export=receipt, complete=receipt["complete"])
        if not receipt["complete"]:
            raise ValueError("RECORDING_INCOMPLETE")


def reconcile(driver, folder):
    """Observe the owned session and current journal without replay or changing old claims."""
    checkpoint = json.loads((folder / "checkpoint.json").read_bytes())
    sid = checkpoint["recorder"].get("session")
    if not sid or checkpoint["run"] != folder.name:
        raise ValueError("SESSION_MISMATCH")
    current = driver.recording("status", select=sid)
    session = next(
        (
            s
            for s in current["reports"]
            if s["sessionId"] == sid
            and s["name"] == folder.name
            and s["build"] == BUILD
        ),
        None,
    )
    if not session:
        raise ValueError("SESSION_MISMATCH")
    index = Index(folder / "recorder.sqlite")
    try:
        index.sync(session, driver.read)
        active = {r["id"]: r for r in driver.call("operations.list")}
        observed = folder / ("review-" + uuid4().hex + ".jsonl")
        count = 0
        with (folder / "attempts.jsonl").open("rb") as src, observed.open("x") as out:

            def emit(entry):
                if not entry or entry.get("state") != "unknown":
                    return 0
                operation = active.get(entry.get("operationId"))
                if operation and entry.get("gestureId") != operation.get("gestureId"):
                    raise ValueError("GESTURE_MISMATCH")
                proof = (
                    index.select(operation, entry["beforeEvent"]) if operation else {}
                )
                print(
                    json.dumps(
                        dict(
                            attempt=entry["id"],
                            dispatch=entry.get("dispatch"),
                            operation=entry.get("operationId"),
                            observed=operation and operation["state"],
                            rows={k: r["sequence"] for k, r in proof.items()},
                            reviewRequired=True,
                        )
                    ),
                    file=out,
                )
                return 1

            last = None
            for line in src:
                if not line.endswith(b"\n"):
                    raise ValueError("LEDGER_TRUNCATED")
                entry = json.loads(line)
                if entry.get("session") != sid:
                    raise ValueError("SESSION_MISMATCH")
                if last and last["id"] != entry["id"]:
                    count += emit(last)
                last = entry
            count += emit(last)
        return dict(
            session=sid,
            state=session["state"],
            pending=session["pending"],
            gaps=session["gaps"],
            events=index.high,
            unresolved=count,
            review=observed.name,
            gestures=0,
            blocker=(
                "REVIEW_REQUIRED" if count or session["state"] != "Completed" else None
            ),
        )
    finally:
        index.db.close()
