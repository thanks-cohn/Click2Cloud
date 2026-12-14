"""Shared desktop campaign runner. No alternate path to an extension action."""

import datetime, hashlib, json, os, platform, re, shutil, time, uuid
from collections import Counter
from pathlib import Path
import psutil
import evidence as ev
import photos, witness
from routes import Abort, error, Transitions, route, ROUTES, duration
from plan14 import KIT, plan
from windows14 import Physical, attributed
from windows14 import inspect as desktop_inspect
import math, sys, subprocess, itertools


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
    mid = json.loads(path.read_bytes())
    if not isinstance(mid, str) or not re.fullmatch("[0-9a-f]{32}", mid):
        raise ValueError("MACHINE_IDENTITY_INVALID")
    return mid


def receipt(lab):
    root = lab.HERE.parents[2]
    packaged = root / "build-receipt.json"
    if packaged.is_file():
        return packaged
    return lab.HERE.parent / "evidence/diagnostics-export/build-receipt.json"


def preview(lab, args):
    return plan(args, lab.config(), receipt(lab), lab.HOME)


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


def handoff(a, attempt, wait, interval=0.3, initial=True):
    if not math.isfinite(a.delay) or a.delay < 0 or a.timeout <= 0:
        raise ValueError("INVALID_TIME")
    if initial:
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
            wait(min(interval, max(0, until - time.monotonic())))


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
    # Interleave the three formats without cycling a short group early.
    groups = [
        g[(p["seed"] + number * p["count"]) % len(g) :]
        + g[: (p["seed"] + number * p["count"]) % len(g)]
        for g in groups
    ]
    pool = (row for batch in itertools.zip_longest(*groups) for row in batch if row)
    yield from itertools.islice(pool, p["count"])


def workload(kinds, menu, screens, p, index, journey=None):
    for k in kinds:
        if (
            p["profile"] == "rounded"
            and index >= 2
            and k == ("screenshot" if index % 2 else "thumbnail")
        ):
            continue
        if journey == "SWEEP" or (
            journey in ("J07", "J08", "J14") and k != "screenshot"
        ):
            for key in screens if k == "screenshot" else menu:
                yield k, [key]
        elif k == "screenshot":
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
        self.tx = Transitions(ui, plan["timing"], self.checkpoint, wait, log)
        self.limit = duration(plan["timing"]["history_timeout"])
        self.tick = duration(plan["timing"]["poll_interval"])
        self.output_limit = duration(plan["timing"]["output_timeout"])
        self.outstanding = []
        self.settling = False
        self.history_ids = set()
        self.owned = None
        self.transition = None
        self.selection_error = None
        self.snapshots = {}
        self.baseline = None
        self.actions = report["actions"]
        self.seen = set()

    campaign = None
    admit = staticmethod(lambda *args: None)
    changed = False

    def checkpoint(self, **changes):
        if changes["transition"] == "checkbox":
            self.transition = sorted(set(changes["previous"]) ^ {changes["row"]})
        elif changes["transition"] == "readback":
            self.owned = set(changes["observed"])
            self.transition = None
        self.save(
            baseline=sorted(self.baseline),
            mode=self.mode,
            selection=sorted(self.owned),
            changingTo=self.transition,
            vision=self.vision,
            expanded=self.expanded,
            **changes,
        )

    def selection(self, desired):
        if self.selection_error or self.mode not in ("saved", "paused"):
            raise ValueError(self.selection_error or "IMPORTED_RULES")
        actual = self.ui.read()
        if self.ui.mode != self.mode or (
            actual != self.owned
            and (self.transition is None or sorted(actual) != self.transition)
        ):
            self.selection_error = "SETTINGS_CHANGED"
            raise ValueError(self.selection_error)
        if self.transition is not None and actual == self.owned:
            # No proof an interrupted checkbox write failed. Never toggle it again.
            raise ValueError("WRITE_UNCERTAIN")
        self.owned = actual
        self.transition = None
        if (actual ^ set(desired)) - getattr(self.ui, "available", set(ROUTES)):
            raise ValueError("CONTROL_DISABLED")
        if actual != set(desired):
            self.owned = self.tx.apply(actual, set(desired))
            if self.ui.mode != self.mode:
                self.selection_error = "MODE_CHANGED"
                raise ValueError(self.selection_error)
        return self.owned

    def start(self, prior=None):
        ui = self.ui
        self.vision = ui.base()
        self.settings = ui.settings()
        self.expanded = ui.expansion()
        try:
            self.baseline = ui.read()
            self.mode, self.revision = ui.mode, ui.revision
        except Abort:
            raise
        except Exception as ex:
            self.baseline, self.mode, self.revision = set(), "unknown", None
            self.log("selection-unobserved", reason=error(ex))
        self.owned = self.baseline.copy()
        if prior:
            self.vision = prior.get("vision", self.vision)
            self.changed = prior.get("expanded", self.expanded) != self.expanded
            self.expanded = prior.get("expanded", self.expanded)
            if "baseline" in prior and prior.get("mode") != "unknown":
                self.baseline = set(prior["baseline"])
                self.owned = set(
                    prior.get(
                        "selection",
                        prior.get("observed", prior.get("previous", prior["baseline"])),
                    )
                )
                self.transition = prior.get("changingTo")
                if (
                    "changingTo" not in prior
                    and prior.get("transition") == "checkbox"
                    and prior.get("row")
                ):
                    self.transition = sorted(self.owned ^ {prior["row"]})
                if self.mode != prior.get("mode", self.mode):
                    self.selection_error = "MODE_CHANGED"
                if (
                    self.owned != self.baseline
                    or self.transition is not None
                    or self.selection_error
                ):
                    try:
                        self.selection(self.baseline)
                    except Abort:
                        raise
                    except Exception as ex:
                        self.selection_error = error(ex)
                        self.log("selection-pending", reason=self.selection_error)
            self.report["recoveredFrom"] = prior["run"]
        self.report.update(
            observed=sorted(self.baseline),
            settings=self.settings,
            vision=self.vision,
            mode=self.mode,
            revision=self.revision,
            expanded=self.expanded,
            baselineConfirmed=self.mode != "unknown" and not self.selection_error,
        )
        self.notify(
            f"Menu {self.settings['menu']} · Screenshots {self.mode} {sorted(self.baseline)}"
        )
        if self.settings.get("shelfFallback"):
            self.notify(
                "Ctrl+Shift+H unavailable · using the ReDown toolbar and native close"
            )
        if self.plan["profile"] != "recovery":
            self.discover()
        if self.outstanding or any(
            c["steps"] and c["id"] != "J33" for c in self.plan["cases"]
        ):
            try:
                ui.open()
                ui.tab("Settings")
                if not ui.expansion():
                    self.checkpoint(transition="expand")
                    self.changed = True
                    ui.expansion(True)
                self.history_ids = ui.history()
                self.reconcile()
            except Abort:
                raise
            except Exception as ex:
                self.log("history-preflight", reason=error(ex))
        ui.close()

    def discover(self):
        self.menu = []
        self.denied = set()
        observed = {}
        self.screens = []
        for key in ROUTES:
            if not ROUTES[key].enabled:
                continue
            provider = route(key).provider
            try:
                if provider not in observed:
                    observed[provider] = self.tx.ready(key, self.ui.provider)
                status = observed[provider]
            except Abort:
                raise
            except Exception as ex:
                self.log("provider-unobserved", route=key, reason=error(ex))
                status = "unknown"
            if route(key).provider == "google" and status == "not-authorized":
                self.denied.add(key)
                self.log("route-unavailable", route=key, reason="NOT_AUTHORIZED")
            else:
                if key in self.settings["menu"]:
                    self.menu.append(key)
                if (
                    key in getattr(self.ui, "available", ROUTES)
                    and self.mode in ("saved", "paused")
                    and (
                        provider == "local"
                        or status == "ready"
                        or key in self.baseline
                        or key in self.settings["menu"]
                    )
                ):
                    self.screens.append(key)
        if self.report.get("campaigns"):
            self.report["campaigns"][-1]["providers"] = observed
        self.report["unavailable"] = sorted(self.denied)
        self.report["enabledMenu"] = list(self.settings["menu"])

    def restore_screens(self):
        if (
            self.selection_error
            or self.owned != self.baseline
            or self.transition is not None
        ):
            self.selection(self.baseline)
        self.ui.close()

    def restore(self):
        if self.baseline is None:
            self.report["cleanup"] = "CHECK_SHELF" if self.ui._in_panel else "UNCHANGED"
            return "UNCHANGED"
        ui = self.ui
        failures = []

        def expansion():
            if self.changed:
                ui.open()
                ui.tab("Settings")
                if ui.expansion(self.expanded) != self.expanded:
                    raise ValueError("EXPANSION_MISMATCH")
                self.changed = False

        def catalog():
            ui.close()
            ui.escape(filtered=True)
            ui.clear_search()
            ui.vision(self.vision, lambda **kw: None)
            if ui.base() != self.vision:
                raise ValueError("RESTORE_MISMATCH")

        for fn in (self.restore_screens, expansion, catalog):
            try:
                fn()
            except Exception as ex:
                failures.append(error(ex))
                self.log("restore-failed", stage=fn.__name__, reason=error(ex))
        self.report["cleanup"] = ", ".join(failures) or "VERIFIED"
        resolved = not failures and not self.outstanding
        self.checkpoint(
            transition="restored" if resolved else "unresolved",
            resolved=resolved,
            pending=self.outstanding[-1] if self.outstanding else None,
        )
        return "VERIFIED" if resolved else "RESTORE_PENDING"

    def reconcile(self):
        """Review late receipts without dispatching. Keep uncertain writes isolated."""
        records = getattr(self.ui, "records", {})
        for action in self.outstanding[:]:
            if not action.get("start") or not action.get("stem"):
                continue
            try:
                record = action.get("receipt") or attributed(
                    list(records.values()), action
                )
                if record["state"] not in ("complete", "partial", "failed", "rejected"):
                    continue
                if not record["outputs"] and not action.get("operationId"):
                    continue
                if (
                    sum(
                        self.conflict(a, action["stem"], action["routes"])
                        for a in self.outstanding
                    )
                    > 1
                ):
                    continue
                self.history_ids.add(record["operationId"])
                action.update(
                    operationId=record["operationId"],
                    receipt=record,
                    history=record["state"].upper(),
                )
                before = self.snapshots.get(action.get("actionId"))
                if before is not None:
                    self.finish(action, record, before, action)
                else:
                    # Older checkpoints have no before snapshot. Preserve the
                    # receipt, and never promote an unpaired Local file to PASS.
                    items = outcome(action, record)
                    for item in items:
                        key = item["destination"]
                        if route(key).provider == "local" and "local" in self.witnesses:
                            local = self.witnesses["local"]
                            rows = [
                                o
                                for o in local.snapshot(action["stem"])["objects"]
                                if o["name"] == item["name"] and o["destination"] == key
                            ]
                            if len(rows) == 1:
                                evidence = witness.reconcile(
                                    local, rows[0], action, key
                                )
                                self.log("prior-output", item=evidence)
                    self.outstanding.remove(action)
                    self.log("prior-history", action=action)
            except Abort:
                raise
            except Exception as ex:
                self.log("reconcile-pending", reason=error(ex))

    @staticmethod
    def conflict(action, stem, targets):
        routes = action.get("routes", [])
        return action.get("stem", stem) == stem and (
            not routes
            or "manifest" in routes
            or "manifest" in targets
            or bool(set(routes) & set(targets))
        )

    def settle(self, targets, stem, before, expected, operation):
        if not targets:
            return []
        deadline = time.monotonic() + (self.output_limit)
        previous = None
        while time.monotonic() < deadline:
            self.wait(min(self.tick, max(0, deadline - time.monotonic())))
            try:
                now = {p: self.witnesses[p].snapshot(stem) for p in before}
            except ValueError as ex:
                if str(ex) != "DOWNLOAD_PENDING":
                    raise
                previous = None
                continue
            rows = [
                r
                for p in before
                for r in witness.delta(before[p], now[p])
                if witness.output(r["name"]).rsplit("-", 1)[0] == operation
            ]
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
        expected = photos.representation(row, kind, self.plan["site"])
        stem = "Screenshot" if kind == "screenshot" else row["source_image_id"]
        ui = self.ui
        if any(self.conflict(a, stem, targets) for a in self.outstanding):
            raise ValueError("PENDING_SAME_OUTPUT")
        self.admit(targets)
        potential = list(ROUTES) if targets == ["manifest"] else targets
        live = set()
        for k in potential:
            provider = route(k).provider
            if provider not in self.witnesses:
                if provider == "local" and targets != ["manifest"]:
                    raise ValueError("DOWNLOADS_DIRECTORY")
                continue
            try:
                self.witnesses[provider].preflight(k)
                live.add(provider)
            except Abort:
                raise
            except Exception as ex:
                if provider != "google":
                    raise
                self.log("witness-unavailable", route=k, reason=error(ex))
                live.discard(provider)
                self.witnesses.pop(provider, None)
        before = {}
        for provider in list(live):
            try:
                before[provider] = self.witnesses[provider].snapshot(stem)
            except Abort:
                raise
            except Exception as ex:
                if provider != "google":
                    raise
                live.remove(provider)
                self.log("witness-unavailable", provider=provider, reason=error(ex))
        self.log(
            "before", snapshots={p: witness.manifest(v) for p, v in before.items()}
        )
        clean = self.plan["clean"] and kind == "screenshot"
        if clean:
            ui.vision(False, self.checkpoint)
        state = ui.os.title()
        if kind != "thumbnail" and (
            state.fixture != row["id"]
            or state.state != "READY"
            or (clean and state.vision)
        ):
            raise ValueError("TAB_CHANGED")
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
        if kind == "screenshot":
            action["visual"] = "NOT_CHECKED"

        def commit():
            self.admit(targets)
            if ui.os.title() != state:
                raise ValueError("TAB_CHANGED")
            action["start"] = ev.stamp()
            self.actions.append(action)
            self.outstanding.append(action)
            self.snapshots[action["actionId"]] = before
            self.checkpoint(transition="capture", pending=action)
            ui.expected_action = action
            self.log("intent", action=action)
            # Native commit is the final callback inside the confirmed menu
            # leaf dispatch. A Stop on its return must allow bounded readback.
            if kind != "screenshot":
                self.settling = True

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
        self.settling = True
        self.wait(
            duration(
                self.plan["timing"][
                    "screenshot_settle" if kind == "screenshot" else "ui_settle"
                ],
                True,
            )
        )
        try:
            action["feedback"] = ui.feedback()
        except Abort:
            raise
        except Exception as ex:
            action.update(feedback=[], feedbackError=error(ex))
        record = ui.history(self.history_ids, self.limit)
        self.finish(action, record, before, expected)
        self.reconcile()
        ui.close()
        self.notify(
            f"{len(self.actions)} · {row['id']} {kind} {action['routes']} {action['verdict']}"
        )

    def finish(self, action, record, before, expected):
        targets, stem, kind = action["routes"], action["stem"], action["kind"]
        live = set(before)
        action.update(
            operationId=record["operationId"],
            receipt=record,
            history=record["state"].upper(),
        )
        self.save(transition="history", pending=action)
        if record["state"] not in ("complete", "partial", "failed", "rejected") or (
            record["kind"] != ("screenshot" if kind == "screenshot" else "native")
            or record["started"] < action["start"]["epochMs"] - 1
        ):
            raise ValueError("HISTORY_ID_MISMATCH")
        self.history_ids.add(record["operationId"])
        if targets == ["manifest"]:
            action["routes"] = [i["destination"] for i in record["outputs"]] or targets
        outputs = []
        action["outputs"] = outputs
        try:
            completed = outcome(action, record)
            if record["outputs"] and Counter(action["routes"]) != Counter(
                i["destination"] for i in record["outputs"]
            ):
                raise ValueError("WRONG_ROUTE")
            independent = [
                i for i in completed if route(i["destination"]).provider in live
            ]
            try:
                items = self.settle(
                    [i["destination"] for i in independent],
                    stem,
                    before,
                    expected,
                    record["operationId"],
                )
            except ValueError as ex:
                if "google" not in live or error(ex) not in {
                    "GRANT_EXPIRED",
                    "SCOPE_DENIED",
                    "NOT_VISIBLE",
                    "RATE_LIMIT",
                    "DRIVE_UNAVAILABLE",
                    "PARTIAL_LISTING",
                    "OUTPUT_UNVERIFIED",
                }:
                    raise
                self.log("witness-unavailable", provider="google", reason=error(ex))
                before = {p: b for p, b in before.items() if p != "google"}
                live.remove("google")
                items = self.settle(
                    [
                        i["destination"]
                        for i in independent
                        if route(i["destination"]).provider in live
                    ],
                    stem,
                    before,
                    expected,
                    record["operationId"],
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
                if {
                    r["objectId"]
                    for r in witness.delta(before[p], final)
                    if witness.output(r["name"]).rsplit("-", 1)[0]
                    == record["operationId"]
                } != {r["objectId"] for r in items if r["provider"] == p}:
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
                    representation="PNG" if kind == "screenshot" else "BYTES",
                )
        except Exception as ex:
            action.update(verdict="FAIL", reason=error(ex))
            raise
        finally:
            # Terminal History is durable even when independent verification fails.
            action["end"] = ev.stamp()
            self.log(
                "verified" if action["verdict"] == "PASS" else "terminal", action=action
            )
            self.outstanding.remove(action)
            self.snapshots.pop(action["actionId"], None)
            self.checkpoint(
                transition="settled",
                pending=self.outstanding[-1] if self.outstanding else None,
                lastOutputs=outputs,
                resolved=False,
            )

    def reorient(self):
        ui = self.ui
        try:
            ui.close()
            ui.escape(filtered=True)
            ui.clear_search()
            ui.base()
        except Abort:
            raise
        except Exception as ex:
            self.log("interrupted", reason=error(ex))
            self.reconnect()
            ui.close()
            ui.base()
        if self.outstanding:
            try:
                ui.history()
                self.reconcile()
            except Abort:
                raise
            except Exception as ex:
                self.log("history-pending", reason=error(ex))
            ui.close()
        self.log("reoriented", journey=ui.journey)

    def execute(self, case, rows, number, result):
        j = self.ui.journey = case["id"]
        ui = self.ui
        if j == "J15":
            if not self.actions:
                raise ValueError("NO_HISTORY_OUTPUTS")
            result["notification"] = (
                "observed" if self.actions[-1].get("feedback") else "absent"
            )
            self.log("notification", observed=result["notification"])
            if self.actions[-1]["history"] == "UNKNOWN":
                raise ValueError("HISTORY_UNKNOWN")
        if j in ("J00", "J36", "J38"):
            ui.base()
        if j == "J28":
            if ui.settings() != self.settings:
                raise ValueError("SETTINGS_CHANGED")
            ui.close()
        if j == "J32" and not self.report.get("installedKit"):
            raise ValueError("CLEAN_INSTALL_REQUIRED")
        if j == "J33":
            status = ui.provider("general-cloud")
            ui.close()
            if status != "ready":
                raise ValueError(
                    "NOT_AUTHORIZED"
                    if status == "not-authorized"
                    else "PROVIDER_UNCONFIRMED"
                )
            return
        if j == "J06":
            if (
                self.baseline
                or self.mode not in ("saved", "paused")
                or self.selection_error
            ):
                raise ValueError("REQUIRES_ALL_OFF")
            if not self.settings.get("shortcut"):
                raise ValueError("ALT_Q_UNASSIGNED")
            if self.selection(set()):
                raise ValueError("SETTINGS_CHANGED")
            previous = ui.history()
            ui.close()
            ui.base()
            ui.os.key_safe()
            self.admit()
            probe = dict(
                kind="screenshot",
                stem="Screenshot",
                routes=[],
                start=ev.stamp(),
                journey=j,
            )
            self.outstanding.append(probe)
            self.checkpoint(transition="capture", pending=probe)
            ui.expected_action = probe
            ui.key("all-off", "alt+q")
            try:
                self.settling = True
                record = ui.history(previous, self.limit)
            finally:
                self.settling = False
            self.history_ids.add(record["operationId"])
            result["offCode"] = record["code"]
            self.log("all-off", receipt=record)
            self.outstanding.remove(probe)
            self.checkpoint(transition="settled", pending=None, resolved=False)
            ui.close()
            if (
                record["state"] != "rejected"
                or record["code"] != "SCREENSHOT_DESTINATION_DISABLED"
                or record["outputs"]
            ):
                raise ValueError("ALL_OFF_UNCONFIRMED")
        if not case["steps"]:
            return
        step = case["steps"][0]
        kinds = step["kinds"]
        menu = [k for k in (step["routes"] or self.menu) if k in self.menu]
        if j == "A14" and not step["routes"]:
            menu = [k for k in menu if route(k).provider == "local"]
        if menu:
            shift = number % len(menu)
            menu = menu[shift:] + menu[:shift]
        screens = sorted(self.baseline) if self.mode != "imported" else ["manifest"]
        missing = []
        if j == "SWEEP":
            screens = [k for k in (step["routes"] or self.screens) if k in self.screens]
            if self.mode == "imported":
                missing.append("IMPORTED_RULES")
            if set(step["routes"] or ROUTES) - set(screens):
                missing.append("SCREENSHOT_ROUTE_UNAVAILABLE")
        if "screenshot" in kinds:
            if self.selection_error or self.mode == "unknown":
                screens = []
                missing.append(self.selection_error or "SCREENSHOT_SELECTION_UNKNOWN")
            if screens and set(screens) <= self.denied:
                screens = []
                missing.append("NOT_AUTHORIZED")
            if not self.settings.get("shortcut", "Alt+Q"):
                self.notify("Alt+Q unavailable. Check chrome://extensions/shortcuts.")
                screens = []
                missing.append("ALT_Q_UNASSIGNED")
            if not screens and not missing:
                missing.append("SCREENSHOTS_OFF")
        if any(k != "screenshot" for k in kinds):
            if not menu:
                missing.append(
                    "NO_AVAILABLE_LEAF" if self.settings["menu"] else "MENU_DISABLED"
                )
            if set(step["routes"] or self.settings["menu"]) - set(menu) and j != "A14":
                missing.append("ROUTE_NOT_ENABLED")
        if j in ("J03", "J04", "J05"):
            providers = {route(k).provider for k in screens if k != "manifest"}
            if (
                j == "J05"
                and len(screens) != 4
                or j == "J03"
                and "local" not in providers
                or j == "J04"
                and "google" not in providers
            ):
                raise ValueError("SCREENSHOT_SELECTION_MISMATCH")
        photoset = list(sample(rows, self.plan, number))
        result.update(
            missing=missing,
            menu=menu,
            screens=screens,
            completedPhotos=0,
            images=[r["id"] for r in photoset],
            cursor=0,
        )
        if len(photoset) < self.plan["count"]:
            missing.append("INSUFFICIENT_DISTINCT_IMAGES")
        if not any(workload(kinds, menu, screens, self.plan, 0, j)):
            raise ValueError(missing[0] if missing else "NO_DESTINATIONS")

        def failure(ex, stage, row=None, targets=None):
            if (
                isinstance(ex, (Abort, MemoryError))
                or type(ex).__name__ == "FailSafeException"
            ):
                raise ex
            reason = error(ex)
            missing.append(reason)
            detail = dict(
                id=row["id"] if row else None,
                stage=stage,
                reason=reason,
                routes=targets,
            )
            result.setdefault("failures", []).append(detail)
            self.log("experiment-failed", campaignId=self.campaign, journey=j, **detail)

        for i, row in enumerate(photoset):
            tasks = list(workload(kinds, menu, screens, self.plan, i, j))
            searched = False
            for kind, targets in tasks:
                task_index = result["cursor"]
                self.admit(targets)
                self.notify(
                    f"Pass {number+1} · {j} · {i+1}/{len(photoset)} {row['id']} · {kind} {targets} · "
                    f"{result['cursor']} processed · {len(result.get('failures',[]))} failed · {len(self.outstanding)} pending"
                )
                for attempt in range(self.plan["timing"]["max_retries"] + 1):
                    offset = len(self.actions)
                    try:
                        if not searched:
                            ui.search(row)
                            searched = True
                        if kind == "screenshot":
                            if self.mode == "imported":
                                ui.read()
                                if (
                                    j == "SWEEP"
                                    or ui.mode != self.mode
                                    or ui.revision != self.revision
                                ):
                                    raise ValueError("IMPORTED_RULES")
                            else:
                                self.selection(
                                    targets if j == "SWEEP" else self.baseline
                                )
                            ui.close()
                        state = ui.os.title()
                        if kind == "thumbnail":
                            ui.escape(filtered=True)
                            try:
                                geometry = ui.card(row)
                            except ValueError as ex:
                                if str(ex) != "CARD_NEEDS_VISION":
                                    raise
                                ui.vision(True, self.checkpoint)
                                geometry = ui.card(row)
                        else:
                            if not state.fixture:
                                ui.select(row, 1, 1)
                            if kind == "screenshot":
                                geometry = ui.viewer(row, 1, 1)
                            else:
                                try:
                                    geometry = ui.expanded(row, 1, 1)
                                except ValueError as ex:
                                    if str(ex) != "ORIGINAL_NEEDS_VISION":
                                        raise
                                    ui.vision(True, self.checkpoint)
                                    geometry = ui.expanded(row, 1, 1)
                        self.log(
                            "render",
                            expected=row["id"],
                            observed=vars(ui.os.title()),
                            geometry=geometry,
                        )
                        self.capture(row, kind, targets, geometry, 1, 1)
                        break
                    except Exception as ex:
                        self.settling = False
                        if len(self.actions) != offset:
                            # A stop during reorientation must not describe
                            # an already issued action as work to retry.
                            result["cursor"] = task_index + 1
                        if (
                            isinstance(ex, (Abort, MemoryError))
                            or type(ex).__name__ == "FailSafeException"
                        ):
                            raise
                        dispatched = len(self.actions) != offset
                        retry = (
                            not dispatched
                            and attempt < self.plan["timing"]["max_retries"]
                            and not self.transition
                            and error(ex)
                            in {
                                "MENU_MISSING",
                                "MENU_CHANGED",
                                "MENU_AMBIGUOUS",
                                "TARGET_CHANGED",
                                "NOT_CHROME",
                                "NO_WINDOW",
                                "TAB_CHANGED",
                                "DOCUMENT_MISSING",
                                "FOCUS_CHANGED",
                                "STALE_FRAME",
                                "FOCUS_UNKNOWN",
                                "OCCLUDED",
                                "CHROME_ACCESSIBILITY_UNAVAILABLE",
                            }
                        )
                        if not retry:
                            if dispatched and "returned" not in self.actions[-1]:
                                self.actions[-1].update(
                                    returned=ev.stamp(), dispatchError=error(ex)
                                )
                            failure(ex, kind, row, targets)
                        searched = False
                        try:
                            self.reorient()
                        except Exception as exhausted:
                            failure(exhausted, "reorient", row, targets)
                        if not retry:
                            break
                        self.log(
                            "retry", stage=kind, reason=error(ex), attempt=attempt + 1
                        )
                        self.wait(duration(self.plan["timing"]["retry"]))
                    finally:
                        self.settling = False
                result["cursor"] = task_index + 1
            try:
                ui.close()
                ui.escape(filtered=True)
            except Exception as ex:
                failure(ex, "reset", row)
            result["completedPhotos"] += 1
        ui.clear_search()


class Start:
    """Identity and stop latch shared across GUI handoff and the run lock."""

    def __init__(self, plan=None):
        import threading

        self.stop = threading.Event()
        self.run = (
            time.strftime("%Y%m%d-%H%M%S", time.gmtime()) + "-" + uuid.uuid4().hex[:8]
        )
        self.start = ev.stamp()
        self.plan = plan


def run(lab, a, notify, token=None, accepted=None):
    import threading
    from desktop import control_keys

    ticket = accepted or Start()
    root = lab.RUNS / ticket.run
    with lab.lock():
        root.mkdir(parents=True, mode=0o700)
        active = lab.CONTROL / "active.json"
        state = dict(
            run=ticket.run,
            start=ticket.start,
            kit=KIT,
            build=lab.BUILD,
            restoration="UNKNOWN",
        )
        streams = []
        finished = threading.Event()

        def watch():
            while not finished.wait(0.08):
                try:
                    if control_keys()[0]:
                        ticket.stop.set()
                        return
                except Exception:
                    return

        monitor = threading.Thread(target=watch, daemon=True)
        try:
            durable(root / "start.json", state)
            durable(lab.HOME / "latest-start.json", state)
            ev.write(active, dict(run=ticket.run, state="Starting"))
            monitor.start()
            return _run(lab, a, notify, token, ticket, root, state, streams)
        except (Exception, KeyboardInterrupt) as exc:
            # Never label this snapshot as a validated report. Even when the
            # last write fails the original start and separate streams survive.
            state.update(
                finalizationError=lab.error(exc), partial=True, finalizedAt=ev.stamp()
            )
            try:
                durable(root / "partial.json", state)
                path = root / "partial.json"
            except Exception as write_error:
                state["storageError"] = lab.error(write_error)
                path = root / "start.json"
            if not path.is_file():
                raise ValueError("RUN_STORAGE_UNAVAILABLE") from exc
            return dict(
                run=ticket.run,
                report=str(path),
                partial=True,
                blocker=state.get("blocker") or state["finalizationError"],
                finalizationError=state["finalizationError"],
                storageError=state.get("storageError"),
                restoration=state.get("restoration", "UNKNOWN"),
            )
        finally:
            finished.set()
            if monitor.is_alive():
                monitor.join(0.3)
            for stream in streams:
                if not stream.out.closed:
                    try:
                        stream.out.close()
                    except Exception:
                        pass
            try:
                ev.write(active, dict(state="idle"))
            except OSError:
                pass


def _run(lab, a, notify, token, ticket, root, state, streams):
    from desktop import control_keys

    runid = ticket.run
    p = ticket.plan or preview(lab, a)
    cfg = lab.config()
    cfg["downloads"] = str(a.downloads or cfg.get("downloads") or downloads())
    ev.write(root / "plan.json", p)
    if not (lab.HOME / "machine.json").exists() and (
        any(d != root and (d / "report.json").exists() for d in lab.RUNS.iterdir())
    ):
        raise ValueError("MACHINE_IDENTITY_MISSING")
    mid = machine(lab.HOME)
    stream = ev.Stream(root / "actions.jsonl", "driver")
    streams.append(stream)
    files = ev.Stream(root / "files.jsonl", "witness")
    streams.append(files)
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
    report = state
    report.update(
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
        start=ticket.start,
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
        stream.campaign_id = cid
        report["campaigns"].append(
            dict(id=cid, sequence=len(report["campaigns"]) + 1, start=ev.stamp())
        )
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
    total_pause = 0
    stop_deadline = None
    cleaning = stopped = pause_down = False
    next_key = 0

    def log(phase, **kw):
        kw.setdefault("campaignId", cid)
        if current:
            kw.setdefault("journey", current["id"])
        return (files if phase in ("before", "after") else stream).log(phase, **kw)

    def update(msg):
        ev.write(active, dict(run=runid, state=msg))
        notify(msg)

    def save(**changes):
        if changes["transition"] in ("capture", "checkbox", "expand", "vision"):
            changes["resolved"] = False
        if operator:
            changes["outstanding"] = operator.outstanding
            if operator.outstanding:
                changes.update(resolved=False, pending=operator.outstanding[-1])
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
        nonlocal stopped, next_key, paused, pause_down, total_pause, stop_deadline
        report["peakRSS"] = max(report["peakRSS"], process.memory_info().rss)
        if cleaning:
            if time.monotonic() > cleanup_deadline:
                raise Abort("CLEANUP_TIMEOUT")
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
                        lab.dispatch(["resume" if prior_intent == "pause" else "pause"])
                pause_down = hold
            intent = (
                json.loads(control.read_bytes())["command"]
                if control.exists()
                else None
            )
            stopped = stopped or ticket.stop.is_set() or intent == "stop"
            if stopped and stop_deadline is None:
                stop_deadline = time.monotonic() + 8
                report["stopObserved"] = ev.stamp()
                notify("Stopping · settling issued operations")
                log("stop-observed")
            # Only observing a previously dispatched action may outlast admission.
            if (
                operator
                and operator.settling
                and (not stopped or time.monotonic() < stop_deadline)
            ):
                return
            if stopped:
                raise lab.Abort("STOPPED")
            if (
                started
                and p["durationBudget"] is not None
                and time.monotonic() - started - paused >= p["durationBudget"]
            ):
                raise lab.Abort("ACTIVE_LIMIT")
            if intent != "pause":
                return
            pause_start = time.monotonic()
            time.sleep(0.15)
            delta = time.monotonic() - pause_start
            total_pause += delta
            if started:
                paused += delta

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
            artifactBytes=sum(f.stat().st_size for f in root.iterdir() if f.is_file()),
            availableRAM=psutil.virtual_memory().available,
            freeBytes=shutil.disk_usage(root).free,
        )

    def admit(targets=()):
        guard()
        usage()
        reserved = sum(
            len(a.get("routes", []))
            for a in operator.outstanding
            if a in report["actions"] and not a.get("receipt")
        )
        if (
            p["fileLimit"]
            and resources["files"] + reserved + len(targets) > p["fileLimit"]
        ):
            raise lab.Abort("FILE_LIMIT")
        if (
            p["diskLimit"]
            and resources["localBytes"] + resources["artifactBytes"] >= p["diskLimit"]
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
        guard()
        prior = json.loads(marker.read_bytes()) if marker.exists() else None
        if prior and prior["resolved"]:
            prior = None
        if prior and a.command == "recover" and prior["run"] != a.review:
            raise ValueError("RESTORE_PENDING")
        if a.command == "recover" and not prior:
            raise ValueError("NO_PENDING_RECOVERY")
        if prior and a.command == "recover" and prior.get("pending") and not a.resolved:
            raise ValueError("RECONCILE_FIRST")
        if prior:
            durable(root / "prior-restore.json", prior)
            cp.update(
                recoveredFrom=prior["run"],
                priorPending=prior.get("pending"),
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
            try:
                witnesses["google"] = preflight_drive(cfg, token, on_request=request)
                report["drive"] = "live where authorized, otherwise retrospective"
            except ValueError as ex:
                log("witness-unavailable", provider="google", reason=error(ex))

        def site_request():
            guard()
            request()

        recovering = a.command == "recover"
        rows = [] if recovering else photos.verify(log, site_request, site=p["site"])
        p["release"] = p["site"].get("releaseSha256")
        durable(root / "plan.json", p)
        update("Preparing Chrome and Bungle · F8 stops · F9 pauses or resumes")
        session = {
            k: os.environ.get("REDOWN_" + k.upper().replace("-", "_"))
            for k in ("user-data-dir", "profile-directory")
        }
        tick = duration(p["timing"]["poll_interval"])

        def connect(initial=False):
            guard()
            return handoff(
                a,
                lambda: Physical(
                    p["site"],
                    lab.HOME / "anchors",
                    stream,
                    guard,
                    wait,
                    p,
                    session,
                ),
                wait,
                tick,
                initial,
            )

        ui = connect(True)

        def read_console(stage):
            if not hasattr(ui, "target") or (operator and operator.outstanding):
                return
            from console14 import observe

            try:
                seen = observe(ui, settled=True, scroll=True)
                if seen:
                    # Attach only known operation identities to visible rows.
                    # Text is supplemental, never evidence of a verified file.
                    links = {}
                    for action in report["actions"]:
                        op = action.get("operationId")
                        if op:
                            links[op] = (action["actionId"], action["campaignId"])
                    for page in seen["samples"]:
                        for _, seq, _, _, detail in page:
                            for token in detail.split():
                                if token in links:
                                    aid, cid = links[token]
                                    log(
                                        "console-linked",
                                        actionId=aid,
                                        operationId=token,
                                        campaignId=cid,
                                        consoleSequence=int(seq),
                                    )
                    log("console-observed", stage=stage, **seen)
            except Abort:
                raise
            except Exception as ex:
                log("console-unavailable", reason=lab.error(ex))
                ui.focus()
                ui.address()
                ui.viewport()

        read_console("start")

        def reconnect():
            guard()
            session.pop("navigating", None)
            fresh = connect()
            fresh.journey = ui.journey
            ui.__dict__.update(fresh.__dict__)
            current_settings = ui.settings()
            if (
                operator.baseline is not None
                and current_settings["menu"] != operator.settings["menu"]
            ):
                operator.settings = current_settings
                operator.discover()
            ui.close()

        report.update(
            dpi=ui.os.dpi,
            resolution=list(ui.size),
            capabilities=ui.capabilities,
            chrome=cfg.get("chrome", "unknown"),
        )
        operator = Operator(ui, p, report, log, save, wait, update, witnesses)
        operator.admit = admit
        operator.reconnect = reconnect
        if prior and not recovering:
            operator.outstanding = prior.get("outstanding") or (
                [prior["pending"]] if prior.get("pending") else []
            )
        try:
            operator.start(prior)
        except ValueError as ex:
            if (
                operator.baseline is not None
                or error(ex)
                not in {
                    "TAB_CHANGED",
                    "FOCUS_CHANGED",
                    "NOT_CHROME",
                    "NO_WINDOW",
                    "DOCUMENT_MISSING",
                    "CHROME_ACCESSIBILITY_UNAVAILABLE",
                    "TARGET_CHANGED",
                    "LOADING",
                }
                or not p["timing"]["max_retries"]
            ):
                raise
            log("startup-retry", reason=error(ex))
            reconnect()
            operator.start(prior)
        if not recovering:
            started = time.monotonic()
            report["activeStart"] = ev.stamp()
            for number in itertools.count():
                if p["campaigns"] is not None and number >= p["campaigns"]:
                    break
                guard()
                if number:
                    cid = campaign()
                report["campaigns"][-1]["activeStart"] = ev.stamp()
                operator.campaign = cid
                if number:
                    try:
                        operator.discover()
                        ui.close()
                    except Abort:
                        raise
                    except Exception as ex:
                        log("observation-failed", reason=error(ex))
                cases = p["cases"]
                skipped = sum(bool(c["prerequisite"]) for c in cases)
                for idx, (case, current) in enumerate(
                    zip(cases, report["cases"][-len(cases) :])
                ):
                    if case["prerequisite"]:
                        current = None
                        continue
                    admit()
                    current.update(attempted=True, start=ev.stamp())
                    offset = len(operator.actions)
                    try:
                        update(f"Pass {number+1} · {case['id']} · {case['title']}")
                        operator.execute(case, rows, number, current)
                        if case["id"] == "SWEEP":
                            operator.restore_screens()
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
                    except Exception as ex:
                        if (
                            isinstance(ex, (Abort, MemoryError))
                            or type(ex).__name__ == "FailSafeException"
                        ):
                            raise
                        current.update(status="BLOCKED", reason=lab.error(ex))
                        log("case-failed", journey=case["id"], reason=lab.error(ex))
                        try:
                            operator.reorient()
                            if case["id"] == "SWEEP":
                                operator.restore_screens()
                        except Abort:
                            raise
                        except Exception as cleanup:
                            log("cleanup-failed", reason=lab.error(cleanup))
                    current["end"] = ev.stamp()
                    next_case = next(
                        (c["id"] for c in cases[idx + 1 :] if not c["prerequisite"]),
                        "end of pass",
                    )
                    update(
                        f"{case['id']} · {current['status']} · {current['reason']} · "
                        f"{len(operator.outstanding)} pending · {skipped} skipped/pass · next {next_case}"
                    )
                    current = None
                report["campaigns"][-1]["end"] = ev.stamp()
                guard()
                if operator.actions and not operator.outstanding:
                    read_console("pass-end")
                if all(c["prerequisite"] for c in p["cases"]):
                    break
                if not any(
                    c["status"] in ("PASS", "REVIEW_PENDING", "PARTIAL")
                    for c in report["cases"][-len(p["cases"]) :]
                ) and (p["campaigns"] is None or number + 1 < p["campaigns"]):
                    wait(duration(p["timing"]["retry"]))
                    operator.reorient()
    except (Exception, KeyboardInterrupt) as ex:
        reason = lab.error(ex)
        if reason == "ACTIVE_LIMIT":
            report["endReason"] = reason
            log("duration-complete")
        else:
            report["blocker"] = reason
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
                    "DISK_RESERVE",
                    "MEMORY_RESERVE",
                )
                else (
                    "FAIL"
                    if reason in ("WRONG_ROUTE", "DUPLICATE") or "MISMATCH" in reason
                    else "BLOCKED"
                )
            )
            case.update(status=status, reason=reason, end=ev.stamp())
    finally:
        cleaning = True
        cleanup_deadline = time.monotonic() + 35
        report.update(restorationStart=ev.stamp(), pausedSeconds=round(total_pause, 3))
        notify("Finalizing · checking outstanding operations and restoration")
        if started:
            elapsed = round(time.monotonic() - started - paused, 3)
            report.update(
                activeSeconds=min(elapsed, p["durationBudget"] or elapsed),
                activePauseSeconds=round(paused, 3),
                overrunSeconds=max(0, elapsed - (p["durationBudget"] or elapsed)),
                restorationStart=ev.stamp(),
            )
        if operator and operator.baseline is not None and operator.outstanding:
            # Re-read visible History once, retaining the original snapshots.
            # Give restoration its own part of the same bounded cleanup.
            end = cleanup_deadline
            cleanup_deadline = min(end, time.monotonic() + 9)
            try:
                operator.ui.history()
                operator.reconcile()
            except Exception as ex:
                report["settlementError"] = lab.error(ex)
            finally:
                cleanup_deadline = end
        if operator:
            try:
                report["restoration"] = operator.restore()
            except Exception as ex:
                report["cleanup"] = lab.error(ex)
                report["restoration"] = "RESTORE_PENDING"
        if operator:
            report["unresolvedOperations"] = len(operator.outstanding)
        if ticket.stop.is_set() and not report.get("stopObserved"):
            report["stopObserved"] = ev.stamp()
            report["blocker"] = report["blocker"] or "STOPPED"
            log("stop-observed", stage="cleanup")
        try:
            pending_restore = (
                marker.exists() and not json.loads(marker.read_bytes())["resolved"]
            )
        except Exception as ex:
            report["markerError"] = lab.error(ex)
            pending_restore = True
        if pending_restore or report["restoration"] == "RESTORE_PENDING":
            report["restoration"] = "RESTORE_PENDING"
            report["blocker"] = report["blocker"] or "RESTORE_PENDING"
            update("RESTORE_PENDING · check private/restore.json")
        if (
            a.command == "recover"
            and report["restoration"] == "VERIFIED"
            and not report["blocker"]
        ):
            report["cases"][0].update(status="PASS", reason="READBACK", attempted=True)
        if current and "images" in current:
            spec = next(c for c in p["cases"] if c["id"] == current["id"])
            todo = (
                dict(id=photo, kind=k, routes=targets)
                for i, photo in enumerate(current["images"])
                for k, targets in workload(
                    spec["steps"][0]["kinds"],
                    current["menu"],
                    current["screens"],
                    p,
                    i,
                    current["id"],
                )
            )
            current["remaining"] = list(itertools.islice(todo, current["cursor"], None))
        try:
            usage()
        except Exception as ex:
            report["resourceError"] = lab.error(ex)
        report["end"] = ev.stamp()
        report["wallSeconds"] = (
            report["end"]["monotonicNs"] - ticket.start["monotonicNs"]
        ) / 1e9
        report["campaigns"][-1].setdefault("end", report["end"])
        log(
            "finalization",
            restoration=report["restoration"],
            pending=report.get("unresolvedOperations", 0),
        )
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
                {
                    "image/" + fmt
                    for fmt in p["site"].get("manifest", {}).get("formats", {})
                }
                - {a["mime"] for a in report["actions"] if a["kind"] == "original"}
            ),
        )
        report["reportBytes"] = sum(
            f.stat().st_size for f in root.iterdir() if f.is_file()
        )
        report["diagnostics"] = ev.diagnostics(ev.lines(stream.path))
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
            {str(n): durations[(len(durations) - 1) * n // 100] for n in (50, 95, 99)}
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
    return dict(
        run=runid,
        report=str(root / "report.json"),
        counts=report["counts"],
        totals=report["totals"],
        blocker=report["blocker"],
        restoration=report["restoration"],
        drive=report["drive"],
    )
