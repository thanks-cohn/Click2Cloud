"""Campaign XIV command runner. No alternate path to an extension action."""

import datetime, hashlib, json, os, platform, re, shutil, time, uuid
from collections import Counter
from pathlib import Path
import psutil
import evidence as ev
import photos, witness
from routes import Transitions, route, ROUTES, duration
from plan14 import KIT, plan
from windows14 import Physical, find
from vision import adjacent


def durable(path, state):
    tmp = path.with_suffix("." + uuid.uuid4().hex)
    with tmp.open("x") as f:
        json.dump(state, f, allow_nan=False)
        f.flush()
        os.fsync(f.fileno())
    os.replace(tmp, path)


def machine(home):
    path = home / "machine.json"
    if not path.exists():
        durable(path, uuid.uuid4().hex)
    return json.loads(path.read_bytes())


def receipt(lab):
    root = lab.HERE.parents[2]
    packaged = root / "build-receipt.json"
    return (
        packaged
        if packaged.is_file()
        else lab.HERE.parent / "evidence/campaign-xiii/build-receipt.json"
    )


def preview(lab, args):
    return plan(args, lab.config(), receipt(lab))


def verify_build(lab):
    source = lab.HERE.parents[2] / "redown-mini/src"
    data = json.loads(receipt(lab).read_bytes())
    if (
        data["version"] != lab.BUILD
        or data["extensionId"] != lab.IDENTITY
        or not data["members"]
    ):
        raise ValueError("BUILD_MISMATCH")
    for r in data["members"]:
        if ev.digest(source / r["path"]) != r["sha256"]:
            raise ValueError("BUILD_MISMATCH")


def disk(plan, home, local):
    for path in (home, local):
        if (
            shutil.disk_usage(path).free
            < plan["reserve"] + plan["maxBytes"] - plan["driveBytes"]
        ):
            raise ValueError("DISK_RESERVE")


def preflight_drive(cfg, token, limit=256):
    if not cfg.get("drive"):
        raise ValueError("DRIVE_NOT_CONFIGURED")
    return witness.Drive(cfg, witness.client(token, limit))


def bindings(cfg, machine_id, p):
    # Keep target identity comparable on this installation without exporting
    # a Windows path, account or Drive folder ID.
    ids = cfg.get("witness", {})
    result = {}
    for case in p["cases"]:
        for step in case["steps"]:
            for k in step["routes"]:
                r = route(k)
                if r.provider == "local":
                    target = [str(Path(cfg["downloads"]).resolve() / r.parent)]
                elif r.provider == "google":
                    target = [ids.get("account"), ids.get(r.parent)]
                else:
                    raise ValueError("UNKNOWN_PROVIDER")
                result[k] = hashlib.sha256(
                    json.dumps([machine_id, k, target]).encode()
                ).hexdigest()
    return result


def approve_smoke(lab, args, p, machine_id, targets, package):
    if p["count"] == 2 and not any(
        c["id"] == "J05" and not c["prerequisite"] for c in p["cases"]
    ):
        return
    if not args.smoke:
        raise ValueError("VERIFIED_SMOKE_REQUIRED")
    actions = []
    for path in args.smoke:
        lab.dispatch(["validate", str(path)])
        data = json.loads(path.read_bytes())
        if (
            data.get("machine") != machine_id
            or data.get("tier") != "physical"
            or data["plan"]["buildHash"] != p["buildHash"]
            or data["plan"]["site"] != p["site"]
            or data["plan"]["count"] != 2
            or data["plan"]["format"] != p["format"]
            or data.get("installedKit", {}).get("manifest") != package
            or data["restoration"] != "VERIFIED"
            or data["blocker"]
        ):
            raise ValueError("SMOKE_MISMATCH")
        actions.extend(
            a
            for a in data["actions"]
            if all(
                data.get("bindings", {}).get(k) == targets.get(k) and k in targets
                for k in a["routes"]
            )
            and (a["kind"] != "screenshot" or data["plan"]["clean"] == p["clean"])
        )
    for case in p["cases"]:
        if case["prerequisite"]:
            continue
        for step in case["steps"]:
            for key in step["routes"]:
                for kind in step["kinds"]:
                    if (
                        len(
                            {
                                a["id"]
                                for a in actions
                                if key in a["routes"]
                                and a["kind"] == kind
                                and a["verdict"] == "PASS"
                            }
                        )
                        < 2
                    ):
                        raise ValueError("SMOKE_MISMATCH")


class Operator:
    def __init__(self, ui, plan, report, log, save, wait, notify, witnesses):
        self.ui, self.plan, self.report = ui, plan, report
        self.log, self.save, self.wait, self.notify = log, save, wait, notify
        self.witnesses = witnesses
        self.tx = Transitions(ui, plan["timing"], save, wait, log)
        self.limit = duration(plan["timing"]["readiness_timeout"])
        self.baseline = None
        self.pending = False
        self.uncertain = False
        self.actions = report["actions"]
        self.last = 0
        self.seen = set()

    def switch(self, desired):
        if self.pending:
            raise ValueError("OUTPUT_PENDING")
        if self.ui.read() != self.current:
            raise ValueError("SETTINGS_CHANGED")
        self.uncertain = True
        self.current = self.tx.apply(self.current, set(desired))
        self.uncertain = False
        self.report["current"] = sorted(self.current)
        self.notify("Confirmed screenshot destinations " + str(sorted(self.current)))

    def start(self, prior=None):
        vision = self.ui.base()
        self.settings = self.ui.settings()
        selected = self.ui.read(reopen=True)
        baseline = set(self.plan["baseline"])
        self.mode = self.ui.mode
        self.revision = self.ui.revision
        self.current = selected
        self.vision = vision if not prior else prior["vision"]
        self.report.update(
            observed=sorted(selected),
            settings=self.settings,
            vision=vision,
            mode=self.mode,
            revision=self.revision,
            differences=sorted(selected ^ baseline),
            match=selected == baseline,
        )
        self.notify(
            f"Declared {sorted(baseline)} · observed {sorted(selected)} · {self.mode}"
        )
        if self.plan["mode"] != self.mode:
            raise ValueError("ROUTING_MODE_MISMATCH")
        if prior and (
            prior["settings"] != self.settings
            or prior["mode"] != self.mode
            or prior["baseline"] != sorted(baseline)
            or prior["revision"] != self.revision
        ):
            raise ValueError("RECOVERY_STATE_CHANGED")
        if selected != baseline and not (prior or self.plan["alignment"]):
            raise ValueError("START_MISMATCH")
        self.baseline = baseline
        self.save(
            original=sorted(selected),
            baseline=sorted(baseline),
            settings=self.settings,
            mode=self.mode,
            revision=self.revision,
            vision=self.vision,
            transition="baseline",
            observed=sorted(selected),
            pending=None,
        )
        if selected != baseline:
            self.switch(baseline)
        self.ui.close()
        self.report["baselineConfirmed"] = True

    def restore(self):
        if self.baseline is None:
            self.ui.close()
            return "UNCHANGED"
        if self.pending or self.uncertain:
            return "RESTORE_PENDING"
        self.ui.focus()
        self.ui.escape(filtered=self.plan["format"] != "all")
        if self.plan["format"] != "all":
            self.ui.control(find(self.ui.nodes(), "All formats", "button"))
            self.ui.poll(self.ui.base)
        if self.ui.settings() != self.settings:
            raise ValueError("UNRELATED_SETTING_CHANGED")
        if self.current != self.baseline:
            self.switch(self.baseline)
        if (
            self.ui.read(reopen=True) != self.baseline
            or self.ui.mode != self.mode
            or self.ui.revision != self.revision
        ):
            raise ValueError("RESTORE_MISMATCH")
        self.ui.close()
        self.ui.vision(self.vision, self.save)
        if self.ui.base() != self.vision:
            raise ValueError("RESTORE_MISMATCH")
        self.save(transition="restored", resolved=True)
        return "VERIFIED"

    def settle(self, targets, stem, before, expected, reference):
        deadline = time.monotonic() + self.limit
        previous = None
        while time.monotonic() < deadline:
            self.wait(1 if "google" not in before else 2)
            try:
                now = {p: self.witnesses[p].snapshot(stem) for p in before}
            except ValueError as ex:
                if str(ex) != "DOWNLOAD_PENDING":
                    raise
                previous = None
                continue
            rows = [r for p in before for r in witness.delta(before[p], now[p])]
            if not rows:
                continue
            if any(not item["name"].startswith(stem + "-") for item in rows):
                raise ValueError("OUTSIDE_ACTIVITY")
            if any(r["destination"] not in targets for r in rows):
                raise ValueError("WRONG_ROUTE")
            if len({r["destination"] for r in rows}) != len(rows):
                raise ValueError("DUPLICATE")
            if rows == previous and len(rows) == len(targets):
                self.log(
                    "after",
                    snapshots={p: witness.manifest(v) for p, v in now.items()},
                    objects=rows,
                )
                items = [
                    witness.reconcile(
                        self.witnesses[r["provider"]],
                        r,
                        expected,
                        r["destination"],
                        reference,
                    )
                    for r in rows
                ]
                if (
                    len({i["outputId"].rsplit("-", 1)[0] for i in items}) != 1
                    or len({i["sha256"] for i in items}) != 1
                ):
                    raise ValueError("AMBIGUOUS")
                return items
            previous = rows
        raise ValueError("OUTPUT_UNVERIFIED")

    def capture(self, row, kind, targets, geometry, pos, total):
        expected = photos.representation(row, kind)
        stem = "Screenshot" if kind == "screenshot" else row["source_image_id"]
        self.wait(max(0, self.last + 1 - time.monotonic()))
        providers = {route(k).provider for k in targets}
        before = {p: self.witnesses[p].snapshot(stem) for p in providers}
        self.log(
            "before", snapshots={p: witness.manifest(v) for p, v in before.items()}
        )
        clean = self.plan["clean"] and kind == "screenshot"
        if clean:
            self.ui.vision(False, self.save)
        self.ui.address()
        if kind == "thumbnail":
            if self.ui.card(row) != geometry:
                raise ValueError("STALE_CARD")
        elif not clean:
            if self.ui.expanded(row, pos, total) != geometry:
                raise ValueError("STALE_FRAME")
        state = self.ui.os.title()
        if kind != "thumbnail" and (
            state.fixture != row["id"]
            or state.state != "READY"
            or state.vision == clean
        ):
            raise ValueError("TAB_CHANGED")
        reference = self.ui.reference(geometry) if kind == "screenshot" else None
        action = dict(
            **expected,
            actionId=uuid.uuid4().hex,
            routes=targets,
            geometry=geometry,
            observed=vars(state),
            position=pos,
            total=total,
            journey=self.ui.journey,
            semantic=photos.score(row, None),
            verdict="PENDING",
            start=ev.stamp(),
            history="UNKNOWN",
            navigation="VERIFIED",
            confidence="two stable samples",
            vision=state.vision,
            attempts=1,
        )
        if state.vision:
            action["markerMask"] = self.ui.marker_evidence(geometry, action["actionId"])
        self.actions.append(action)
        self.pending = True
        self.save(transition="capture", pending=action, attempted=sorted(self.seen))
        self.log("intent", action=action)
        if self.ui.os.title() != state:
            raise ValueError("TAB_CHANGED")
        if kind == "screenshot":
            self.ui.os.key_safe()
            self.ui.key("screenshot", "alt+q")
        else:
            self.ui.native_photo(geometry, targets[0], self.settings["menu"])
        self.last = time.monotonic()
        action["returned"] = ev.stamp()
        action["feedback"] = self.ui.feedback()
        items = self.settle(targets, stem, before, expected, reference)
        if any(i["objectId"] in self.seen for i in items):
            raise ValueError("DUPLICATE")
        self.seen.update(i["objectId"] for i in items)
        action.update(
            outputs=items,
            routeProof="VERIFIED",
            representation="PIXELS" if reference else "BYTES",
        )
        self.save(transition="observed", pending=action)
        self.ui.history(items)
        for p in providers:
            final = self.witnesses[p].snapshot(stem)
            if {r["objectId"] for r in witness.delta(before[p], final)} != {
                r["objectId"] for r in items if r["provider"] == p
            }:
                raise ValueError("LATE_OR_DUPLICATE")
        action.update(history="COMPLETE", verdict="PASS", end=ev.stamp())
        self.log("verified", action=action)
        self.save(transition="settled", pending=None, lastOutputs=items)
        self.pending = False
        if clean:
            self.ui.vision(True, self.save)
        self.notify(
            f"{row['id']} {kind} {targets} verified · {len(self.actions)} actions"
        )

    def step(self, step, rows):
        targets = step["routes"]
        kinds = step["kinds"]
        if any(k != "screenshot" for k in kinds):
            if not self.settings["menuReady"] or not set(targets) <= set(
                self.settings["menu"]
            ):
                raise ValueError("MENU_DISABLED")
        for k in targets:
            self.witnesses[route(k).provider].preflight(k)
        if "screenshot" in kinds:
            self.switch(targets)
        for key in targets:
            self.tx.ready(key, self.ui.provider)
            self.witnesses[route(key).provider].preflight(key)
        if not kinds:
            self.ui.close()
            return
        self.ui.close()
        self.ui.base()
        self.ui.vision(True, self.save)
        fmt = self.plan["format"]
        if fmt != "all":
            self.save(transition="filter", target=fmt)
            self.ui.control(find(self.ui.nodes(), fmt.upper(), "button"))
            rows = [r for r in rows if r["format"] == fmt]
        ids = [r["id"] for r in rows]
        visited = set()
        for i, row in enumerate(rows[: self.plan["count"]]):
            if i and adjacent(ids, ids[i - 1], 1, visited) != row["id"]:
                raise ValueError("REVISIT")
            visited.add(row["id"])
            advance = i > 0 and self.ui.os.title().fixture == ids[i - 1]
            view = self.ui.select(row, i + 1, len(rows), advance)
            self.log(
                "render",
                expected=row["id"],
                observed=vars(self.ui.os.title()),
                geometry=view,
            )
            for kind in kinds:
                self.notify(
                    f"{i+1}/{self.plan['count']} {row['id']} {kind} {targets} pending"
                )
                if kind == "thumbnail":
                    self.ui.escape(filtered=fmt != "all")
                    geometry = self.ui.card(row)
                else:
                    if not self.ui.os.title().fixture:
                        view = self.ui.select(row, i + 1, len(rows))
                    geometry = self.ui.expanded(row, i + 1, len(rows))
                self.capture(row, kind, targets, geometry, i + 1, len(rows))
        self.ui.escape(filtered=fmt != "all")
        if fmt != "all":
            self.ui.control(find(self.ui.nodes(), "All formats", "button"))
            self.ui.poll(self.ui.base)

    def execute(self, case, rows):
        j = case["id"]
        self.ui.journey = j
        if j == "J15":
            if not self.actions:
                raise ValueError("NO_HISTORY_OUTPUTS")
            self.ui.history(self.actions[-1]["outputs"])
            last = self.actions[-1]
            if (
                "Screenshot saved." if last["kind"] == "screenshot" else "File saved."
            ) not in last["feedback"]:
                raise ValueError("NOTIFICATION_UNOBSERVED")
        if j == "J28":
            if self.ui.settings() != self.settings:
                raise ValueError("SETTINGS_CHANGED")
            self.ui.close()
        if j == "J32" and not self.report.get("installedKit"):
            raise ValueError("CLEAN_INSTALL_REQUIRED")
        if not case["steps"]:
            self.ui.base()
        for step in case["steps"]:
            self.step(step, rows)


def run(lab, a, notify, token=None):
    p = preview(lab, a)
    cfg = lab.config()
    with lab.lock():
        runid = (
            time.strftime("%Y%m%d-%H%M%S", time.gmtime()) + "-" + uuid.uuid4().hex[:8]
        )
        root = lab.RUNS / runid
        root.mkdir(parents=True, mode=0o700)
        ev.write(root / "plan.json", p)
        mid = machine(lab.HOME)
        stream = ev.Stream(root / "actions.jsonl", "driver")
        files = ev.Stream(root / "files.jsonl", "witness")
        control = lab.CONTROL / (runid + ".json")
        active = lab.CONTROL / "active.json"
        marker = lab.HOME / "restore.json"
        cp = dict(
            run=runid,
            machine=mid,
            resolved=False,
            timing=p["timing"],
            profile=p["profile"],
        )
        report = dict(
            schemaVersion=1,
            run=runid,
            machine=mid,
            kit=KIT,
            build=lab.BUILD,
            plan=p,
            os=platform.platform(),
            physicalRAM=psutil.virtual_memory().total,
            localStart=datetime.datetime.now().astimezone().isoformat(),
            start=ev.stamp(),
            tier="physical",
            actions=[],
            cases=[
                dict(
                    id=c["id"],
                    attempted=False,
                    status="NOT_RUN",
                    reason=c["prerequisite"] or "UNSTARTED",
                )
                for c in p["cases"]
            ],
            blocker=None,
            restoration="UNCHANGED",
            internal="History, recorder unchanged",
            drive="not configured",
            artifacts={},
            peakRSS=0,
        )
        end = time.monotonic() + p["durationBudget"]
        deadline = end - p["restoreBudget"]
        process = psutil.Process()
        operator = None
        current = None

        def log(phase, **kw):
            return (files if phase in ("before", "after") else stream).log(phase, **kw)

        def update(msg):
            ev.write(active, dict(run=runid, state=msg))
            notify(msg)

        def save(**changes):
            cp.update(changes, at=ev.stamp())
            durable(marker, cp)
            durable(root / "checkpoint.json", cp)
            log("checkpoint", transition=cp["transition"])
            update(" · ".join([runid, cp["transition"]]))

        def guard():
            report["peakRSS"] = max(report["peakRSS"], process.memory_info().rss)
            while True:
                if time.monotonic() > deadline:
                    raise TimeoutError("RUN_TIMEOUT")
                if not control.is_file():
                    return
                intent = json.loads(control.read_bytes())["command"]
                if intent == "stop":
                    raise lab.Abort("STOPPED")
                if intent != "pause":
                    return
                time.sleep(0.2)

        def wait(seconds):
            until = time.monotonic() + seconds
            while True:
                guard()
                left = until - time.monotonic()
                if left <= 0:
                    return
                time.sleep(min(0.2, left))

        try:
            update("Checking installation")
            prior = json.loads(marker.read_bytes()) if marker.exists() else None
            if prior and prior["resolved"]:
                prior = None
            if prior and (a.command != "recover" or prior["run"] != a.review):
                raise ValueError("RESTORE_PENDING")
            if a.command == "recover" and not prior:
                raise ValueError("NO_PENDING_RECOVERY")
            if prior and prior.get("pending") and not a.resolved:
                raise ValueError("RECONCILE_FIRST")
            if prior:
                cp["recoveredFrom"] = prior["run"]
                cp["operatorReviewedPending"] = prior.get("pending")
                cp["lastOutputs"] = prior.get("lastOutputs", [])
            if not (
                cfg.get("dedicated")
                and cfg.get("version") == lab.BUILD
                and cfg.get("identity") == lab.IDENTITY
            ):
                raise ValueError("CONFIRM_DEDICATED_INSTALL")
            if not p["confirmed"] or p["mode"] not in ("saved", "paused"):
                raise ValueError("CONFIRM_START_STATE")
            if a.connection_mode != "already-connected" or a.navigation != "manual":
                raise ValueError("EXISTING_TAB_REQUIRED")
            verify_build(lab)
            kit = lab.HERE.parents[2] / "kit.json"
            if kit.is_file():
                identity = json.loads(kit.read_bytes())
                if identity["version"] != KIT or any(
                    ev.digest(kit.parent / n) != h for n, h in identity["files"].items()
                ):
                    raise ValueError("KIT_CHANGED")
                report["installedKit"] = dict(
                    source=identity["source"],
                    files=len(identity["files"]),
                    python=platform.python_version(),
                    manifest=ev.digest(kit),
                )
            local = witness.Local(cfg["downloads"])
            disk(p, lab.HOME, local.root)
            report["bindings"] = bindings(cfg, mid, p)
            approve_smoke(
                lab,
                a,
                p,
                mid,
                report["bindings"],
                report.get("installedKit", {}).get("manifest"),
            )
            rows = photos.verify(log, guard)
            witnesses = {"local": local}
            report["drive"] = "GRANT_REQUIRED"
            if a.drive_witness:
                try:
                    witnesses["google"] = preflight_drive(cfg, token, a.requests - 32)
                    report["drive"] = "preflight required"
                except ValueError as ex:
                    report["drive"] = lab.error(ex)
            update("Focus the unlocked dedicated Chrome photo tab")
            wait(a.delay)
            handoff = time.monotonic() + a.timeout
            while True:
                try:
                    ui = Physical(
                        photos.PROFILE, lab.HOME / "anchors", stream, guard, wait
                    )
                    break
                except ValueError as ex:
                    if (
                        str(ex) not in ("NOT_CHROME", "NO_WINDOW")
                        or time.monotonic() > handoff
                    ):
                        raise
                    wait(0.5)
            report.update(
                dpi=ui.os.dpi,
                resolution=list(ui.size),
                chrome=cfg.get("chrome", "owner-unreported"),
                freeBytes=shutil.disk_usage(local.root).free,
            )
            operator = Operator(ui, p, report, log, save, wait, update, witnesses)
            operator.start(prior)
            if prior:
                for result in report["cases"]:
                    result["reason"] = "RECOVERY_ONLY"
            else:
                for case, current in zip(p["cases"], report["cases"]):
                    if case["prerequisite"]:
                        continue
                    if case["id"] == "J33" and not cfg.get("drive"):
                        current.update(status="BLOCKED", reason="DRIVE_NOT_CONFIGURED")
                        continue
                    guard()
                    disk(p, lab.HOME, local.root)
                    cloud = {
                        k
                        for step in case["steps"]
                        for k in step["routes"]
                        if route(k).provider == "google"
                    }
                    if cloud:
                        try:
                            if "google" not in witnesses:
                                raise ValueError(report["drive"])
                            if cfg.get("driveFreeBytes", 0) < p["driveBytes"]:
                                raise ValueError("DRIVE_CAPACITY")
                            for k in cloud:
                                witnesses["google"].preflight(k)
                            if any(
                                "screenshot" in s["kinds"] for s in case["steps"]
                            ) and not cfg["witness"].get("content"):
                                raise ValueError("CONTENT_SCOPE_REQUIRED")
                            report["drive"] = "visible"
                        except ValueError as ex:
                            current.update(status="BLOCKED", reason=lab.error(ex))
                            continue
                    current.update(attempted=True, start=ev.stamp())
                    ui.deadline = time.monotonic() + case["timeout"]
                    try:
                        operator.execute(case, rows)
                        current.update(status="PASS", reason="OBSERVED")
                    except ValueError as ex:
                        if str(ex) not in (
                            "NO_HISTORY_OUTPUTS",
                            "NOTIFICATION_UNOBSERVED",
                            "CLEAN_INSTALL_REQUIRED",
                            "MENU_DISABLED",
                        ):
                            raise
                        current.update(status="BLOCKED", reason=lab.error(ex))
                    current["end"] = ev.stamp()
                    ui.deadline = float("inf")
                    current = None
        except Exception as ex:
            reason = report["blocker"] = lab.error(ex)
            log("blocked", reason=reason)
            if current is not None:
                current.update(
                    status=(
                        "FAIL"
                        if reason
                        in (
                            "WRONG_ROUTE",
                            "BYTE_MISMATCH",
                            "PIXEL_MISMATCH",
                            "DUPLICATE",
                            "MIME_MISMATCH",
                        )
                        else "BLOCKED"
                    ),
                    reason=reason,
                )
            elif report["cases"]:
                report["cases"][0].update(status="BLOCKED", reason=reason)
        finally:
            deadline = end
            if operator:
                operator.ui.deadline = end
                try:
                    report["restoration"] = operator.restore()
                except Exception as ex:
                    report.update(
                        restoration="RESTORE_PENDING", restoreError=lab.error(ex)
                    )
            if marker.exists() and not json.loads(marker.read_bytes())["resolved"]:
                report["restoration"] = "RESTORE_PENDING"
            if report["restoration"] == "RESTORE_PENDING":
                report["remainingDifferences"] = sorted(
                    set(report.get("current", report.get("observed", [])))
                    ^ set(p["baseline"])
                )
                report["differencesConfidence"] = "last observed only"
                report["blocker"] = report["blocker"] or "RESTORE_PENDING"
                update("RESTORE_PENDING · review private/restore.json before recovery")
            report["end"] = ev.stamp()
            if a.command == "recover" and report["restoration"] == "VERIFIED":
                report["cases"] = [
                    dict(id="RESTORE", status="PASS", reason="READBACK", attempted=True)
                ]

            report["reportBytes"] = sum(
                f.stat().st_size for f in root.iterdir() if f.is_file()
            )
            report["diagnostics"] = ev.diagnostics(list(ev.lines(stream.path)))
            report["counters"] = dict(
                skipped=sum(c["status"] == "NOT_RUN" for c in report["cases"]),
                duplicates=sum(c["reason"] == "DUPLICATE" for c in report["cases"]),
                mismatches=sum("MISMATCH" in c["reason"] for c in report["cases"]),
            )
            report["counts"] = dict(Counter(c["status"] for c in report["cases"]))
            report["totals"] = dict(
                planned=len(report["cases"]),
                attempted=sum(c["attempted"] for c in report["cases"]),
                verified=report["counts"].get("PASS", 0),
                pending=sum(x["verdict"] == "PENDING" for x in report["actions"]),
            )
            durations = sorted(
                (r["end"]["epochMs"] - r["start"]["epochMs"])
                for r in report["actions"]
                if "end" in r
            )
            report["latencyMs"] = (
                {
                    str(n): durations[(len(durations) - 1) * n // 100]
                    for n in (50, 95, 99)
                }
                if durations
                else {}
            )
            report["perMinute"] = (
                60000
                * len(durations)
                / max(1, report["end"]["epochMs"] - report["start"]["epochMs"])
            )
            stream.close()
            files.close()
            report["artifacts"] = {
                f.name: ev.digest(f) for f in root.iterdir() if f.is_file()
            }
            ev.write(root / "report.json", report)
            ev.write(active, dict(state="idle"))
        return dict(
            report=str(root / "report.json"),
            counts=report["counts"],
            totals=report["totals"],
            blocker=report["blocker"],
            restoration=report["restoration"],
            drive=report["drive"],
        )
