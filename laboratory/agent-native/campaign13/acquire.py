"""Shared desktop campaign runner. No alternate path to an extension action."""

import datetime, hashlib, json, os, platform, re, shutil, time, uuid
from collections import Counter
from pathlib import Path
import psutil
import evidence as ev
import photos, witness
from routes import Transitions, route, ROUTES, duration
from plan14 import KIT, plan
from windows14 import Physical, find
from windows14 import inspect as desktop_inspect
import math, sys, subprocess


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
    if packaged.is_file():
        return packaged
    return lab.HERE.parent / "evidence/simplify4gui/build-receipt.json"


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


def downloads():
    if sys.platform == "linux":
        try:
            path = subprocess.check_output(
                ["xdg-user-dir", "DOWNLOAD"], text=True
            ).strip()
            if path and Path(path).is_absolute():
                return Path(path)
        except (OSError, subprocess.SubprocessError):
            pass
    if sys.platform == "win32":
        import winreg

        try:
            with winreg.OpenKey(
                winreg.HKEY_CURRENT_USER,
                r"Software\Microsoft\Windows\CurrentVersion\Explorer\User Shell Folders",
            ) as k:
                return Path(
                    os.path.expandvars(
                        winreg.QueryValueEx(
                            k, "{374DE290-123F-4565-9164-39C4925E467B}"
                        )[0]
                    )
                )
        except OSError:
            pass
    return Path.home() / "Downloads"


def handoff(a, attempt, wait):
    if not math.isfinite(a.delay) or a.delay < 0 or a.timeout <= 0:
        raise ValueError("INVALID_TIME")
    wait(a.delay)
    until = time.monotonic() + a.timeout
    while True:
        try:
            return attempt()
        except ValueError as e:
            if time.monotonic() >= until or str(e) not in {
                "WRONG_ADDRESS",
                "DOCUMENT_MISSING",
                "TAB_CHANGED",
                "NOT_CHROME",
                "NO_WINDOW",
                "FOCUS_CHANGED",
                "CHROME_ACCESSIBILITY_UNAVAILABLE",
                "CONTROL_UNKNOWN",
            }:
                raise
            wait(0.3)


def inspect_desktop(a):
    try:
        return handoff(a, desktop_inspect, time.sleep)
    except Exception as ex:
        return dict(
            chrome="unknown",
            catalog="unknown",
            shelf="unknown",
            tab="unknown",
            expanded="unknown",
            controls={},
            reason=str(ex) if isinstance(ex, ValueError) else type(ex).__name__,
        )


def preflight_drive(cfg, token, limit=None, on_request=lambda: None):
    return witness.Drive(cfg, witness.client(token, limit, on_request))


def bindings(cfg, machine_id, p):
    # Keep target identity comparable on this installation without exporting
    # a Windows path, account or Drive folder ID.
    ids = cfg.get("witness", {})
    result = {}
    for k, r in ROUTES.items():
        target = (
            [str(Path(cfg["downloads"]).resolve() / r.parent)]
            if r.provider == "local"
            else [ids.get("account"), ids.get(r.parent)]
        )
        result[k] = hashlib.sha256(
            json.dumps([machine_id, k, target]).encode()
        ).hexdigest()
    return result


def sample(rows, p, number):
    """Space successive samples across each format and cycle only as needed."""
    formats = [p["format"]] if p["format"] != "all" else ["jpeg", "png", "webp"]
    groups = [[r for r in rows if r["format"] == fmt] for fmt in formats]
    groups = [group for group in groups if group]
    if not groups:
        raise ValueError("FORMAT_UNAVAILABLE")
    for i in range(p["count"]):
        n = number * p["count"] + i
        group = groups[n % len(groups)]
        yield group[(p["seed"] + n // len(groups)) % len(group)]


def workload(kinds, menu, screens, p, index):
    for k in kinds:
        if (
            p["profile"] == "rounded"
            and index >= 2
            and k == ("screenshot" if index % 2 else "thumbnail")
        ):
            continue
        if k == "screenshot":
            if screens:
                yield k, list(screens)
        elif menu:
            pos = index if p["profile"] == "rounded" else index // 2
            if k == "thumbnail" and "original" in kinds:
                pos += 2 if p["profile"] == "rounded" else 1
            yield k, [menu[pos % len(menu)]]


def outcome(action, record):
    """A durable terminal observation settles the attempt, never a toast."""
    if record["state"] not in ("complete", "failed", "partial", "rejected"):
        raise ValueError("OUTPUT_UNVERIFIED")
    if (
        record["kind"] != ("screenshot" if action["kind"] == "screenshot" else "native")
        or record["started"] < action["start"]["epochMs"] - 1
    ):
        raise ValueError("HISTORY_ID_MISMATCH")
    items = record["outputs"]
    if (
        (record["state"] == "complete" and not items)
        or record["count"] != len(items)
        or any(i["state"] not in ("complete", "failed", "rejected") for i in items)
    ):
        raise ValueError("OUTPUT_UNVERIFIED")
    if len({i["outputId"] for i in items}) != len(items):
        raise ValueError("DUPLICATE")
    for i in items:
        if (
            not i["name"].startswith(action["stem"] + "-")
            or witness.output(i["name"]) != i["outputId"]
            or i["outputId"].rsplit("-", 1)[0] != record["operationId"]
        ):
            raise ValueError("HISTORY_ID_MISMATCH")
    return [i for i in items if i["state"] == "complete"]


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

    campaign = None
    admit = staticmethod(lambda *args: None)
    changed = False

    def start(self, prior=None):
        ui = self.ui
        self.vision = ui.base()
        self.settings = ui.settings()
        self.expanded = ui.expansion()
        self.baseline = ui.read()
        self.mode = ui.mode
        self.revision = ui.revision
        self.report.update(
            observed=sorted(self.baseline),
            settings=self.settings,
            vision=self.vision,
            mode=self.mode,
            revision=self.revision,
            expanded=self.expanded,
            baselineConfirmed=True,
        )
        self.notify(
            f"Menu {self.settings['menu']} · Screenshots {self.mode} {sorted(self.baseline)}"
        )
        if prior:
            self.vision = prior.get("vision", self.vision)
            self.expanded = prior.get("expanded", self.expanded)
            self.changed = True
            if (
                prior.get("transition") in ("checkbox", "readback")
                and set(prior["baseline"]) != self.baseline
            ):
                self.tx.apply(self.baseline, set(prior["baseline"]))
                self.baseline = set(prior["baseline"])
            return
        self.menu = []
        for key in ROUTES:
            if key not in self.settings["menu"]:
                continue
            try:
                if not self.settings["menuReady"]:
                    raise ValueError("MENU_DISABLED")
                self.tx.ready(key, ui.provider)
                self.menu.append(key)
            except ValueError as e:
                if str(e) not in (
                    "MENU_DISABLED",
                    "PROVIDER_UNAVAILABLE",
                    "READINESS_TIMEOUT",
                ):
                    raise
                self.report["unavailable"].append(key)
                self.log("route-unavailable", route=key, reason=str(e))
        self.report["enabledMenu"] = self.menu
        if any(c["steps"] and c["id"] != "J33" for c in self.plan["cases"]):
            if not self.expanded:
                ui.tab("Settings")
                self.save(
                    transition="expand",
                    expanded=False,
                    vision=self.vision,
                    baseline=sorted(self.baseline),
                )
                self.changed = True
                ui.expansion(True)
            self.history_ids = ui.history()
        ui.close()

    def restore(self):
        if self.baseline is None:
            self.report["cleanup"] = "CHECK_SHELF" if self.ui._in_panel else "UNCHANGED"
            return "UNCHANGED"
        if self.pending or self.uncertain:
            return "RESTORE_PENDING"
        ui = self.ui
        if self.changed:
            ui.open()
            ui.tab("Settings")
            ui.expansion(self.expanded)
            self.changed = False
        self.save(transition="restored", resolved=True, pending=None)
        try:
            ui.close()
            ui.escape(filtered=True)
            ui.clear_search()
            ui.vision(self.vision, lambda **kw: None)
            if ui.base() != self.vision:
                raise ValueError("RESTORE_MISMATCH")
            self.report["cleanup"] = "VERIFIED"
        except Exception as ex:
            self.report["cleanup"] = (
                str(ex) if re.fullmatch("[A-Z][A-Z_]+", str(ex)) else type(ex).__name__
            )
        return "VERIFIED"

    def settle(self, targets, stem, before, expected, reference):
        if not targets:
            return []
        deadline = time.monotonic() + self.limit
        previous = None
        while time.monotonic() < deadline:
            self.wait(0.35 if "google" not in before else 2)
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
        ui = self.ui
        self.admit(targets)
        potential = list(ROUTES) if targets == ["manifest"] else targets
        live = set()
        for k in potential:
            provider = route(k).provider
            if provider not in self.witnesses:
                if provider == "local" and targets != ["manifest"]:
                    raise ValueError("DOWNLOADS_DIRECTORY")
                continue
            w = self.witnesses[provider]
            if (
                provider == "google"
                and kind == "screenshot"
                and not w.ids.get("content")
            ):
                continue
            w.preflight(k)
            live.add(provider)
        before = {p: self.witnesses[p].snapshot(stem) for p in live}
        self.log(
            "before", snapshots={p: witness.manifest(v) for p, v in before.items()}
        )
        clean = self.plan["clean"] and kind == "screenshot"
        if clean:
            ui.vision(False, self.save)
        state = ui.os.title()
        if kind != "thumbnail" and (
            state.fixture != row["id"]
            or state.state != "READY"
            or state.vision == clean
        ):
            raise ValueError("TAB_CHANGED")
        reference = ui.reference(geometry) if kind == "screenshot" else None
        action = dict(
            **expected,
            actionId=uuid.uuid4().hex,
            campaignId=self.campaign,
            stem=stem,
            routes=targets,
            geometry=geometry,
            observed=vars(state),
            position=pos,
            total=total,
            journey=ui.journey,
            semantic=photos.score(row, None),
            verdict="PENDING",
            history="UNKNOWN",
            vision=state.vision,
            attempts=1,
        )
        if state.vision:
            action["markerMask"] = ui.marker_evidence(geometry, action["actionId"])

        def commit():
            self.admit(targets)
            if ui.os.title() != state:
                raise ValueError("TAB_CHANGED")
            action["start"] = ev.stamp()
            self.actions.append(action)
            self.pending = True
            self.save(
                transition="capture",
                pending=action,
                baseline=sorted(self.baseline),
                vision=self.vision,
                expanded=self.expanded,
            )
            self.log("intent", action=action)

        if kind == "screenshot":
            ui.os.key_safe()
            commit()
            ui.key("screenshot", "alt+q")
        else:
            if (
                ui.card(row) if kind == "thumbnail" else ui.expanded(row, pos, total)
            ) != geometry:
                raise ValueError("STALE_FRAME")
            ui.native_photo(geometry, targets[0], self.menu, commit)
        action["returned"] = ev.stamp()
        action["feedback"] = ui.feedback()
        record = ui.history(self.history_ids, self.limit)
        action.update(
            operationId=record["operationId"],
            receipt=record,
            history=record["state"].upper(),
        )
        self.save(transition="history", pending=action)
        completed = outcome(action, record)
        self.history_ids.add(record["operationId"])
        if targets == ["manifest"]:
            action["routes"] = [i["destination"] for i in record["outputs"]] or targets
        outputs = []
        action["outputs"] = outputs
        try:
            if record["outputs"] and Counter(action["routes"]) != Counter(
                i["destination"] for i in record["outputs"]
            ):
                raise ValueError("WRONG_ROUTE")
            independent = [
                i for i in completed if route(i["destination"]).provider in live
            ]
            items = self.settle(
                [i["destination"] for i in independent],
                stem,
                before,
                expected,
                reference,
            )
            for i in completed:
                k = i["destination"]
                provider = route(k).provider
                if provider in live:
                    item = next(
                        (o for o in items if o["outputId"] == i["outputId"]), None
                    )
                    if not item or (
                        item["destination"],
                        item["sha256"],
                        item["bytes"],
                        item["name"],
                    ) != (k, i["sourceSha256"], i["bytes"], i["name"]):
                        raise ValueError("RECEIPT_MISMATCH")
                    if provider == "google" and (
                        item["objectId"] != i["objectId"]
                        or i["parentId"] not in (item["parentId"], "root")
                    ):
                        raise ValueError("IDENTITY_MISMATCH")
                    item["verification"] = "INDEPENDENT"
                elif provider == "google":
                    item = dict(
                        i,
                        provider=provider,
                        verification="REVIEW_PENDING",
                        method="extension-history",
                    )
                    if expected["sha256"] and (
                        expected["sha256"],
                        expected["bytes"],
                    ) != (i["sourceSha256"], i["bytes"]):
                        raise ValueError("SOURCE_MISMATCH")
                else:
                    raise ValueError("DOWNLOADS_DIRECTORY")
                if item.get("objectId"):
                    identity = (provider, item["objectId"])
                    if identity in self.seen:
                        raise ValueError("DUPLICATE")
                    self.seen.add(identity)
                outputs.append(item)
            for p in before:
                final = self.witnesses[p].snapshot(stem)
                if {r["objectId"] for r in witness.delta(before[p], final)} != {
                    r["objectId"] for r in items if r["provider"] == p
                }:
                    raise ValueError("LATE_OR_DUPLICATE")
            if record["state"] != "complete" or not outputs:
                action.update(
                    verdict="FAIL",
                    reason=(
                        record["code"]
                        if record["code"] != "OK"
                        else next(
                            (
                                i["code"]
                                for i in record["outputs"]
                                if i["state"] != "complete"
                            ),
                            "SAVE_FAILED",
                        )
                    ),
                )
            elif any(i["verification"] == "REVIEW_PENDING" for i in outputs):
                action.update(verdict="REVIEW_PENDING", routeProof="EXTENSION_REPORTED")
            else:
                action.update(
                    verdict="PASS",
                    routeProof="VERIFIED",
                    representation="PIXELS" if reference else "BYTES",
                )
        except ValueError as ex:
            action.update(verdict="FAIL", reason=str(ex))
            raise
        finally:
            # Terminal History is durable even when independent verification fails.
            action["end"] = ev.stamp()
            self.log(
                "verified" if action["verdict"] == "PASS" else "terminal", action=action
            )
            self.save(
                transition="settled",
                pending=None,
                lastOutputs=outputs,
                resolved=not self.changed,
            )
            self.pending = False
        ui.close()
        if clean:
            ui.vision(True, self.save)
        self.notify(
            f"{len(self.actions)} · {row['id']} {kind} {action['routes']} {action['verdict']}"
        )

    def execute(self, case, rows, number, result):
        j = self.ui.journey = case["id"]
        ui = self.ui
        if j == "J15":
            if not self.actions:
                raise ValueError("NO_HISTORY_OUTPUTS")
            if not self.actions[-1]["feedback"]:
                raise ValueError("NOTIFICATION_UNOBSERVED")
        if j == "J28":
            if ui.settings() != self.settings:
                raise ValueError("SETTINGS_CHANGED")
            ui.close()
        if j == "J32" and not self.report.get("installedKit"):
            raise ValueError("CLEAN_INSTALL_REQUIRED")
        if j == "J33":
            if ui.provider("general-cloud") != "ready":
                raise ValueError("PROVIDER_UNAVAILABLE")
            ui.close()
            return
        if not case["steps"]:
            return
        step = case["steps"][0]
        kinds = step["kinds"]
        menu = [k for k in (step["routes"] or self.menu) if k in self.menu]
        if j == "A14" and not step["routes"]:
            menu = [k for k in menu if route(k).provider == "local"][:1]
        screens = sorted(self.baseline) if self.mode != "imported" else ["manifest"]
        missing = []
        if "screenshot" in kinds and not self.settings.get("shortcut", "Alt+Q"):
            screens = []
            missing.append("ALT_Q_UNASSIGNED")
        if any(k != "screenshot" for k in kinds):
            if not menu:
                missing.append("MENU_DISABLED")
            if set(step["routes"]) - set(menu):
                missing.append("ROUTE_NOT_ENABLED")
        if "screenshot" in kinds and not screens:
            missing.append("SCREENSHOTS_OFF")
        if j in ("J03", "J04", "J05") and self.mode != "imported":
            providers = {route(k).provider for k in screens}
            if (
                j == "J05"
                and len(screens) != 4
                or j == "J03"
                and "local" not in providers
                or j == "J04"
                and "google" not in providers
            ):
                raise ValueError("SCREENSHOT_SELECTION_MISMATCH")
        result.update(missing=missing, menu=menu, screens=screens, completedPhotos=0)
        if not any(workload(kinds, menu, screens, self.plan, 0)):
            raise ValueError("NO_DESTINATIONS")
        ui.vision(True, self.save)
        for i, row in enumerate(sample(rows, self.plan, number)):
            self.admit()
            tasks = list(workload(kinds, menu, screens, self.plan, i))
            if not tasks:
                result["completedPhotos"] += 1
                continue
            ui.search(row)
            for kind, targets in tasks:
                self.admit(targets)
                self.notify(
                    f"Campaign {number+1} · photo {i+1}/{self.plan['count']} · {row['id']} · {kind}"
                )
                try:
                    if kind == "thumbnail":
                        ui.escape(filtered=True)
                        geometry = ui.card(row)
                    elif not ui.os.title().fixture:
                        geometry = ui.select(row, 1, 1)
                    else:
                        geometry = ui.expanded(row, 1, 1)
                    self.log(
                        "render",
                        expected=row["id"],
                        observed=vars(ui.os.title()),
                        geometry=geometry,
                    )
                    self.capture(row, kind, targets, geometry, 1, 1)
                except ValueError as ex:
                    if self.pending or str(ex) not in (
                        "SOURCE_UNAVAILABLE",
                        "DOWNLOADS_DIRECTORY",
                    ):
                        raise
                    missing.append(str(ex))
                    self.log("unavailable", id=row["id"], kind=kind, reason=str(ex))
            ui.escape(filtered=True)
            result["completedPhotos"] += 1
        ui.clear_search()


def run(lab, a, notify, token=None):
    from desktop import control_keys

    p = preview(lab, a)
    cfg = lab.config()
    cfg["downloads"] = str(a.downloads or cfg.get("downloads") or downloads())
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
            resolved=True,
            timing=p["timing"],
            profile=p["profile"],
        )
        resources = dict(
            requests=0, files=0, localBytes=0, reportedCloudBytes=0, artifactBytes=0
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
            resources=resources,
            localStart=datetime.datetime.now().astimezone().isoformat(),
            start=ev.stamp(),
            tier="physical",
            actions=[],
            cases=[],
            campaigns=[],
            unavailable=[],
            blocker=None,
            restoration="UNCHANGED",
            internal="Recorder owner controlled, coverage unknown until paired",
            drive="retrospective",
            artifacts={},
            peakRSS=0,
            activeSeconds=0,
        )

        def campaign():
            cid = uuid.uuid4().hex
            report["campaigns"].append(dict(id=cid, start=ev.stamp()))
            report["cases"].extend(
                dict(
                    id=c["id"],
                    campaignId=cid,
                    attempted=False,
                    status="NOT_RUN",
                    reason=c["prerequisite"] or "UNSTARTED",
                )
                for c in p["cases"]
            )
            return cid

        cid = campaign()
        operator = current = None
        process = psutil.Process()
        started = None
        paused = 0
        cleaning = stopped = pause_down = False
        next_key = 0

        def log(phase, **kw):
            return (files if phase in ("before", "after") else stream).log(phase, **kw)

        def update(msg):
            ev.write(active, dict(run=runid, state=msg))
            notify(msg)

        def save(**changes):
            if changes["transition"] in ("capture", "checkbox", "expand"):
                changes["resolved"] = False
            cp.update(changes, at=ev.stamp())
            if (
                not cp["resolved"]
                or marker.exists()
                and json.loads(marker.read_bytes()).get("run")
                in (runid, cp.get("recoveredFrom"))
            ):
                durable(marker, cp)
            durable(root / "checkpoint.json", cp)
            log("checkpoint", transition=cp["transition"])

        def guard():
            nonlocal stopped, next_key, paused, pause_down
            report["peakRSS"] = max(report["peakRSS"], process.memory_info().rss)
            if cleaning:
                return
            while True:
                if time.monotonic() > next_key:
                    next_key = time.monotonic() + 0.15
                    try:
                        stop, hold = control_keys()
                    except Exception:
                        stop, hold = False, False
                    stopped = stopped or stop
                    if hold and not pause_down:
                        prior_intent = (
                            json.loads(control.read_bytes())["command"]
                            if control.exists()
                            else None
                        )
                        if prior_intent != "stop":
                            lab.dispatch(
                                ["resume" if prior_intent == "pause" else "pause"]
                            )
                    pause_down = hold
                intent = (
                    json.loads(control.read_bytes())["command"]
                    if control.exists()
                    else None
                )
                stopped = stopped or intent == "stop"
                if operator and operator.pending:
                    return
                if stopped:
                    raise lab.Abort("STOPPED")
                if (
                    started
                    and time.monotonic() - started - paused >= p["durationBudget"]
                ):
                    raise lab.Abort("ACTIVE_LIMIT")
                if intent != "pause":
                    return
                pause_start = time.monotonic()
                time.sleep(0.15)
                if started:
                    paused += time.monotonic() - pause_start

        def wait(seconds):
            until = time.monotonic() + seconds
            while True:
                guard()
                left = until - time.monotonic()
                if left <= 0:
                    return
                time.sleep(min(0.15, left))

        def request():
            if p["requestLimit"] and resources["requests"] >= p["requestLimit"]:
                raise lab.Abort("REQUEST_LIMIT")
            resources["requests"] += 1

        def usage():
            items = [
                o
                for act in report["actions"]
                for o in act.get("receipt", {}).get("outputs", [])
                if o["state"] == "complete"
            ]
            resources.update(
                files=len(items),
                localBytes=sum(
                    i["bytes"]
                    for i in items
                    if i["destination"] in ("redown", "general", "legacy")
                ),
                reportedCloudBytes=sum(
                    i["bytes"]
                    for i in items
                    if i["destination"] in ("redown-folder", "general-cloud")
                ),
                artifactBytes=sum(
                    f.stat().st_size for f in root.iterdir() if f.is_file()
                ),
                availableRAM=psutil.virtual_memory().available,
                freeBytes=shutil.disk_usage(root).free,
            )

        def admit(targets=()):
            guard()
            usage()
            if p["fileLimit"] and resources["files"] + len(targets) > p["fileLimit"]:
                raise lab.Abort("FILE_LIMIT")
            if (
                p["diskLimit"]
                and resources["localBytes"] + resources["artifactBytes"]
                >= p["diskLimit"]
            ):
                raise lab.Abort("DISK_LIMIT")
            if resources["freeBytes"] <= p["reserve"]:
                raise lab.Abort("DISK_RESERVE")
            if resources["availableRAM"] <= p["reserve"]:
                raise lab.Abort("MEMORY_RESERVE")
            if (
                "local" in witnesses
                and set(targets) & {"general", "redown", "manifest"}
                and shutil.disk_usage(witnesses["local"].root).free <= p["reserve"]
            ):
                raise lab.Abort("DISK_RESERVE")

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
                cp.update(
                    recoveredFrom=prior["run"],
                    operatorReviewedPending=prior.get("pending"),
                )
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
            witnesses = {}
            if Path(cfg["downloads"]).is_dir():
                witnesses["local"] = witness.Local(cfg["downloads"])
            report["bindings"] = bindings(cfg, mid, p)
            if a.drive_witness:
                witnesses["google"] = preflight_drive(cfg, token, on_request=request)
                report["drive"] = "live where authorized, otherwise retrospective"

            def site_request():
                guard()
                request()

            rows = photos.verify(log, site_request) if not prior else []
            update(
                "Focus the unlocked photo catalog · hold F8 to stop · F9 pauses or resumes"
            )
            ui = handoff(
                a,
                lambda: Physical(
                    photos.PROFILE, lab.HOME / "anchors", stream, guard, wait
                ),
                wait,
            )
            report.update(
                dpi=ui.os.dpi,
                resolution=list(ui.size),
                capabilities=ui.capabilities,
                chrome=cfg.get("chrome", "unknown"),
            )
            operator = Operator(ui, p, report, log, save, wait, update, witnesses)
            operator.admit = admit
            operator.start(prior)
            if not prior:
                started = time.monotonic()
                report["activeStart"] = ev.stamp()
                for number in range(p["campaigns"]):
                    guard()
                    if number:
                        cid = campaign()
                    report["campaigns"][-1]["activeStart"] = ev.stamp()
                    operator.campaign = cid
                    for case, current in zip(
                        p["cases"], report["cases"][-len(p["cases"]) :]
                    ):
                        if case["prerequisite"]:
                            continue
                        admit()
                        current.update(attempted=True, start=ev.stamp())
                        offset = len(operator.actions)
                        try:
                            operator.execute(case, rows, number, current)
                            actions = operator.actions[offset:]
                            if case["maxFiles"] and not actions:
                                raise ValueError("NO_ACQUISITIONS")
                            verdicts = {act["verdict"] for act in actions}
                            status = (
                                "FAIL"
                                if "FAIL" in verdicts
                                else (
                                    "PARTIAL"
                                    if current.get("missing")
                                    else (
                                        "REVIEW_PENDING"
                                        if "REVIEW_PENDING" in verdicts
                                        else "PASS"
                                    )
                                )
                            )
                            current.update(
                                status=status,
                                reason={
                                    "PASS": "OBSERVED",
                                    "FAIL": "SAVE_FAILED",
                                    "PARTIAL": "COVERAGE_GAP",
                                    "REVIEW_PENDING": "EXTERNAL_REVIEW",
                                }[status],
                            )
                        except ValueError as ex:
                            if operator.pending or str(ex) not in {
                                "NO_HISTORY_OUTPUTS",
                                "NOTIFICATION_UNOBSERVED",
                                "CLEAN_INSTALL_REQUIRED",
                                "PROVIDER_UNAVAILABLE",
                                "NO_ACQUISITIONS",
                                "NO_DESTINATIONS",
                                "SCREENSHOT_SELECTION_MISMATCH",
                            }:
                                raise
                            current.update(status="BLOCKED", reason=lab.error(ex))
                        current["end"] = ev.stamp()
                        current = None
                    report["campaigns"][-1]["end"] = ev.stamp()
        except (Exception, KeyboardInterrupt) as ex:
            reason = report["blocker"] = lab.error(ex)
            log("blocked", reason=reason)
            if current is not None or not started:
                case = current or report["cases"][0]
                status = (
                    "PARTIAL"
                    if reason
                    in (
                        "ACTIVE_LIMIT",
                        "STOPPED",
                        "FILE_LIMIT",
                        "REQUEST_LIMIT",
                        "DISK_LIMIT",
                        "MEMORY_RESERVE",
                    )
                    else (
                        "FAIL"
                        if reason in ("WRONG_ROUTE", "DUPLICATE")
                        or "MISMATCH" in reason
                        else "BLOCKED"
                    )
                )
                case.update(status=status, reason=reason, end=ev.stamp())
        finally:
            cleaning = True
            if started:
                elapsed = round(time.monotonic() - started - paused, 3)
                report.update(
                    activeSeconds=min(elapsed, p["durationBudget"]),
                    pausedSeconds=round(paused, 3),
                    overrunSeconds=max(0, elapsed - p["durationBudget"]),
                    restorationStart=ev.stamp(),
                )
            if operator:
                try:
                    report["restoration"] = operator.restore()
                except Exception as ex:
                    report["cleanup"] = lab.error(ex)
            if marker.exists() and not json.loads(marker.read_bytes())["resolved"]:
                report["restoration"] = "RESTORE_PENDING"
                report["blocker"] = report["blocker"] or "RESTORE_PENDING"
                update("RESTORE_PENDING · check private/restore.json")
            if (
                a.command == "recover"
                and report["restoration"] == "VERIFIED"
                and not report["blocker"]
            ):
                report["cases"][0].update(
                    status="PASS", reason="READBACK", attempted=True
                )
            usage()
            report["end"] = ev.stamp()
            report["campaigns"][-1].setdefault("end", report["end"])
            report["coverage"] = dict(
                kinds=dict(Counter(act["kind"] for act in report["actions"])),
                formats=sorted({act["mime"] for act in report["actions"]}),
                native=sorted(
                    {
                        k
                        for act in report["actions"]
                        if act["kind"] != "screenshot"
                        for k in act["routes"]
                    }
                ),
                screenshots=sorted(
                    {
                        k
                        for act in report["actions"]
                        if act["kind"] == "screenshot"
                        for k in act["routes"]
                    }
                ),
                verdicts=dict(Counter(act["verdict"] for act in report["actions"])),
                requestedCampaigns=p["campaigns"],
                startedCampaigns=sum("activeStart" in c for c in report["campaigns"]),
                nativeNotReached=sorted(
                    set(report.get("enabledMenu", []))
                    - {
                        k
                        for act in report["actions"]
                        if act["kind"] != "screenshot"
                        for k in act["routes"]
                    }
                ),
                formatsNotReached=sorted(
                    {"image/jpeg", "image/webp", "image/png"}
                    - {a["mime"] for a in report["actions"] if a["kind"] == "original"}
                ),
            )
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
