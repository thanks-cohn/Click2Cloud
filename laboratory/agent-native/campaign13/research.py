"""Campaign XIII / XIV command dispatcher. No GUI imports in the CLI."""

import argparse
import contextlib
import json
import math
import os
import platform
import re
import shlex
import shutil
import sys
import tempfile
import time
import uuid
from pathlib import Path
import custom
import plan14, daily14
from checks import controlled
import evidence as ev
import sites
from desktop import Desktop, recovery
from journeys import REGISTRY, PROFILES

HERE = sites.HERE
HOME = Path(os.getenv("REDOWN_LAB", HERE / "private")).resolve()
RUNS = HOME / "reports"
CONTROL = Path(tempfile.gettempdir()) / (
    "redown-xiii-" + str(getattr(os, "getuid", lambda: "desktop")())
)
BUILD = "0.1.10"
IDENTITY = "ajppphdiamdobknpamcheohmdbdbeoal"


class Abort(Exception):
    pass


def error(e):
    return str(e) if re.fullmatch("[A-Z][A-Z0-9_]{1,80}", str(e)) else type(e).__name__


@contextlib.contextmanager
def lock(name="run"):
    CONTROL.mkdir(mode=0o700, exist_ok=True)
    if CONTROL.is_symlink() or (
        os.name != "nt" and CONTROL.stat().st_uid != os.getuid()
    ):
        raise ValueError("LOCK_OWNER")
    with (CONTROL / name).open("a+b") as f:
        try:
            if os.name == "nt":
                import msvcrt

                f.seek(0)
                msvcrt.locking(f.fileno(), msvcrt.LK_NBLCK, 1)
            else:
                import fcntl

                fcntl.flock(f, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except OSError:
            raise ValueError("RUN_LOCKED")
        yield


def command(text):
    # Outside quotes backslashes are literal too, including Windows drive paths.
    lexer = shlex.shlex(text, posix=True)
    lexer.whitespace_split = True
    lexer.commenters = lexer.escape = ""
    return list(lexer)


class Parser(argparse.ArgumentParser):
    def error(self, message):
        raise ValueError("INVALID_ARGUMENTS")


def parser():
    p = Parser(prog="research", allow_abbrev=False)
    sub = p.add_subparsers(dest="command", required=True)
    for name in [
        "help",
        "status",
        "list-journeys",
        "controlled",
        "pause",
        "resume",
        "stop",
        "clear",
        "reports",
        "gui",
        "preflight",
    ]:
        sub.add_parser(name)
    daily14.commands(sub)
    for name in ["run", "plan", "acquire", "daily", "recover"]:
        q = sub.add_parser(name, allow_abbrev=False)
        plan14.add_flags(q)
        if name == "recover":
            q.add_argument("--resolved", action="store_true")
        group = q.add_mutually_exclusive_group()
        group.add_argument("--all", action="store_true")
        group.add_argument("--profile", choices=PROFILES)
        group.add_argument("--journey", action="append", choices=REGISTRY)
        group.add_argument("--custom", type=Path)
        group.add_argument("--remaining", type=Path)
        group.add_argument(
            "--tag", choices=["physical", "controlled", "separate qualification"]
        )
        group.add_argument("--replay", type=Path)
        q.add_argument("--trust")
        q.add_argument(
            "--connection-mode",
            choices=["already-connected", "fresh-connection"],
            default="already-connected",
        )
        q.add_argument(
            "--qualification",
            action="store_true",
            help="Isolated test profile, permit visible recording controls",
        )
        q.add_argument(
            "--navigation", choices=["manual", "automatic"], default="manual"
        )
        q.add_argument("--delay", type=float, default=30)
        q.add_argument("--timeout", type=int, default=45)
        q.add_argument("--website")
        q.add_argument("--approve-stress", action="store_true")
        q.add_argument("--seed", type=int, default=13)
        q.add_argument("--no-minimize", action="store_true")
    q = sub.add_parser("calibrate")
    q.add_argument("name")
    q.add_argument("rect", nargs=4, type=int)
    q.add_argument("--delay", type=int, default=10)
    q.add_argument("--website")
    q = sub.add_parser("website")
    q.add_argument(
        "op",
        choices=[
            "list",
            "add",
            "select",
            "edit",
            "remove",
            "validate",
            "show",
            "import",
        ],
    )
    q.add_argument("args", nargs="*")
    for name in ["load", "validate", "session", "setup"]:
        sub.add_parser(name).add_argument("path", type=Path)
    q = sub.add_parser("attach")
    q.add_argument("directory", type=Path)
    q.add_argument("session", type=Path)
    q.add_argument("--drive", type=Path)
    q = sub.add_parser("compare")
    q.add_argument("reports", nargs=2, type=Path)
    return p


def config():
    path = HOME / "setup.json"
    return json.loads(path.read_bytes()) if path.exists() else {}


def preflight():
    import importlib.util

    return dict(
        kit=plan14.KIT,
        version=BUILD,
        extensionId=IDENTITY,
        os=platform.system(),
        x11=bool(os.getenv("DISPLAY")) and not os.getenv("WAYLAND_DISPLAY"),
        setup=bool(config()),
        calibration=(HOME / "anchors/site.png").exists(),
        diskFree=shutil.disk_usage(HERE).free,
        toolkit={
            k: bool(importlib.util.find_spec(k))
            for k in ["tkinter", "pyautogui", "PIL", "psutil", "jsonschema"]
        },
        installed="owner confirmation required",
        oauth="independent proof required",
    )


def plan(a):
    if (
        not math.isfinite(a.delay)
        or not 0 <= a.delay <= 3600
        or not 1 <= a.timeout <= 300
    ):
        raise ValueError("INVALID_TIME")
    registry = sites.read(HOME)
    site = registry["sites"][a.website or registry["selected"]]
    profile = "all" if a.all else a.profile or "standard"
    info = None
    if a.custom:
        info = custom.inspect_script(a.custom)
        m = info["manifest"]
        if a.command == "run" and a.trust != info["sha256"]:
            raise ValueError("TRUST_REQUIRED")
        cases = [
            dict(
                id=m["id"],
                title=m["title"],
                action="custom",
                tier="trusted",
                timeout=m["timeout"],
                maxFiles=128 if set(m["actions"]) & {"native", "screenshot"} else 0,
                expectedFiles=None,
            )
        ]
        profile = "custom"
    else:
        ids = a.journey
        if a.tag:
            ids = [j for j, v in REGISTRY.items() if v["tier"] == a.tag]
        if a.replay:
            recorded = json.loads(a.replay.read_bytes())
            if (
                recorded["site"] != site
                or recorded["connection"] != a.connection_mode
                or recorded["qualification"] != a.qualification
            ):
                raise ValueError("REPLAY_CONFIGURATION")
            if recorded["profile"] in ("custom", "stress"):
                raise ValueError("EXPLICIT_REAPPROVAL_REQUIRED")
            ids = [row["id"] for row in recorded["cases"]]
            a.seed = recorded["seed"]
            a.delay = recorded["delay"]
            a.navigation = recorded["navigation"]
            if a.navigation not in ("manual", "automatic") or not 0 <= a.delay <= 3600:
                raise ValueError("INVALID_REPLAY")
        if a.remaining:
            prior = json.loads(a.remaining.read_bytes())
            ids = [
                r["id"]
                for r in prior["cases"]
                if r["status"] == "NOT_RUN" and r["reason"] == "INTERRUPTED"
            ]
            if not ids:
                raise ValueError("NO_REMAINING")
        if ids:
            profile = "selected"
        cases = [
            REGISTRY[j]
            for j in (
                dict.fromkeys(ids) if ids else ["J%02d" % i for i in PROFILES[profile]]
            )
        ]
    rows = []
    for item in cases:
        reason = None
        j = item["id"]
        if item["tier"] == "controlled":
            reason = "CONTROLLED_SUITE_REQUIRED"
        elif not site["artifacts"]:
            reason = "SITE_UNQUALIFIED"
        elif info and not set(m["fixtures"]) <= set(site["capabilities"]):
            reason = "SITE_CAPABILITY"
        elif not info and j not in site["bindings"]:
            reason = "SITE_INCOMPATIBLE"
        elif j == "J01" and a.connection_mode != "fresh-connection":
            reason = "FRESH_OPT_IN"
        elif j == "J20" and not a.qualification:
            reason = "OWNER_RECORDING_PRESERVED"
        elif j == "J14" and not a.approve_stress:
            reason = "STRESS_OPT_IN"
        elif j == "J33" and a.connection_mode != "already-connected":
            reason = "EXISTING_REQUIRED"
        elif j == "J24":
            reason = "ATTACH_AFTER_RUN"
        if a.qualification and j in ["J03", "J04"]:
            item = dict(item, maxFiles=12, timeout=360, expectedFiles=4)
        rows.append(dict(item, prerequisite=reason))
    files = sum(i["maxFiles"] for i in rows if not i["prerequisite"])
    if profile == "stress" and not a.approve_stress and a.command == "run":
        raise ValueError("STRESS_OPT_IN")
    receipt = HERE.parents[2] / "build-receipt.json"
    if not receipt.is_file():
        receipt = HERE.parents[2] / "redown-mini/dist/build-receipt.json"
    return (
        dict(
            schemaVersion=1,
            build=BUILD,
            extensionId=IDENTITY,
            buildHash=ev.digest(receipt) if receipt.exists() else None,
            site=site,
            profile=profile,
            connection=a.connection_mode,
            qualification=a.qualification,
            navigation=a.navigation,
            delay=a.delay,
            minimize=not a.no_minimize,
            timeout=a.timeout,
            seed=a.seed,
            customHash=info and info["sha256"],
            cases=rows,
            files=files,
            maxBytes=files * 32 * 1024**2,
            requestEstimate=files * 24,
            durationBudget=sum(i["timeout"] for i in rows) + a.timeout + a.delay + 120,
            recorderOwner="qualification" if a.qualification else "owner",
        ),
        info,
    )


def state():
    try:
        with lock():
            return {"state": "idle"}
    except ValueError:
        try:
            return json.loads((CONTROL / "active.json").read_bytes())
        except FileNotFoundError:
            return {"state": "arming"}


def run(a, notify):
    planrow, info = plan(a)
    with lock():
        runid = (
            time.strftime("%Y%m%d-%H%M%S", time.gmtime()) + "-" + uuid.uuid4().hex[:8]
        )
        root = RUNS / runid
        root.mkdir(parents=True, mode=0o700)
        ev.write(root / "plan.json", planrow)
        actions = ev.Stream(root / "actions.jsonl", "driver")
        files = ev.Stream(root / "files.jsonl", "filesystem")
        watch = None
        live = CONTROL / "active.json"
        control = CONTROL / (runid + ".json")
        status = dict(run=runid, state="arming")
        ev.write(live, status)

        def update(phase):
            status["state"] = phase
            ev.write(live, status)
            notify(phase)

        report = dict(
            schemaVersion=1,
            run=runid,
            build=BUILD,
            plan=planrow,
            os=platform.platform(),
            start=ev.stamp(),
            internal="external only",
            drive="independent evidence absent",
            tier="desktop attempt",
            cases=[],
            artifacts={},
            preflight=preflight(),
            blocker=None,
        )
        rows = report["cases"]
        test = config()

        def guard():
            if time.monotonic() > deadline:
                raise Abort("RUN_TIMEOUT")
            if not control.exists():
                return
            while True:
                intent = json.loads(control.read_bytes())["command"]
                if intent == "stop":
                    raise Abort("STOPPED")
                if intent != "pause":
                    return
                if time.monotonic() > deadline:
                    raise Abort("RUN_TIMEOUT")
                time.sleep(0.2)

        def wait(seconds):
            end = time.monotonic() + seconds
            while time.monotonic() < end:
                guard()
                time.sleep(min(0.1, max(0, end - time.monotonic())))

        def authorize():
            update(
                "Complete consent manually. Return to the same laboratory tab and confirm the intended test account with Resume."
            )
            ev.write(control, dict(command="consent"))
            limit = time.monotonic() + 120
            while time.monotonic() < limit:
                choice = json.loads(control.read_bytes())["command"]
                if choice == "stop":
                    raise Abort("STOPPED")
                if choice == "resume":
                    return
                time.sleep(0.25)
            raise Abort("CONSENT_TIMEOUT")

        deadline = time.monotonic() + planrow["durationBudget"]
        site = planrow["site"]
        owned = False
        desktop = None
        executing = None
        try:
            if (
                test.get("identity") != IDENTITY
                or test.get("version") != BUILD
                or not test.get("dedicated")
            ):
                raise ValueError("CONFIRM_DEDICATED_INSTALL")
            if a.qualification and not test.get("qualification"):
                raise ValueError("QUALIFICATION_PROFILE_REQUIRED")
            if planrow["files"]:
                download = Path(test["downloads"])
                if (
                    planrow["maxBytes"] + 100 * 1024**2
                    > shutil.disk_usage(download).free
                ):
                    raise ValueError("DISK_BUDGET")
                if (
                    test.get("drive", False)
                    and test.get("driveFreeBytes", 0) < planrow["maxBytes"]
                ):
                    raise ValueError("DRIVE_BUDGET")
                watch = ev.Files(download, files)
            if not site["artifacts"]:
                raise ValueError("SITE_UNQUALIFIED")
            armed = time.monotonic_ns()
            actions.log("armed", deadlineNs=armed + int(a.delay * 1e9))
            update("Click the Chrome window where ReDown is already connected.")
            wait(a.delay)
            sites.verify(site)
            start = time.monotonic()
            while time.monotonic() - start < a.timeout:
                guard()
                try:
                    desktop = Desktop(site, HOME / "anchors", actions, guard)
                    break
                except (ValueError, AttributeError, IndexError):
                    wait(0.3)
            if not desktop:
                raise ValueError("WINDOW_TIMEOUT")
            if a.navigation == "automatic":
                desktop.navigate()
            desktop.ready()
            report["activation"] = actions.log("activated", size=list(desktop.size))
            if a.qualification:
                desktop.deadline = time.monotonic() + 120
                desktop.record()
                owned = True
            for case in planrow["cases"]:
                guard()
                j = case["id"]
                reason = case["prerequisite"]
                result = dict(id=j, status="NOT_RUN", reason=reason, start=ev.stamp())
                if not reason:
                    update(j + " · " + case["title"])
                    desktop.journey = j
                    desktop.deadline = time.monotonic() + case["timeout"]
                    executing = j
                    actions.log("case-start", journey=j)
                    try:
                        result.update(
                            exercise(
                                case,
                                desktop,
                                watch,
                                test,
                                planrow,
                                info,
                                guard,
                                wait,
                                owned,
                                authorize,
                            )
                        )
                    except (ValueError, TimeoutError) as e:
                        result.update(status="BLOCKED", reason=error(e))
                        if error(e) in ["WRONG_ADDRESS", "FOCUS_CHANGED"]:
                            raise Abort(error(e))
                    except AssertionError:
                        result.update(status="FAIL", reason="ASSERTION")
                    except RuntimeError as e:
                        result.update(status="FAIL", reason=error(e))
                    actions.log("case-end", journey=j, status=result["status"])
                    executing = None
                elif reason not in [
                    "OWNER_RECORDING_PRESERVED",
                    "STRESS_OPT_IN",
                    "FRESH_OPT_IN",
                    "EXISTING_REQUIRED",
                ]:
                    result["status"] = "BLOCKED"
                result["end"] = ev.stamp()
                rows.append(result)
                ev.write(root / "checkpoint.json", rows)
            if owned:
                desktop.deadline = time.monotonic() + 40
                desktop.finalize()
                report["internal"] = (
                    "qualification export requested, attach for verification"
                )
        except (Exception, KeyboardInterrupt) as e:
            report["blocker"] = error(e)
            if owned:
                report["internal"] = "qualification recording may still be active"
        finally:
            for case in planrow["cases"][len(rows) :]:
                reason = case["prerequisite"] or report["blocker"] or "INTERRUPTED"
                if case["id"] == executing:
                    reason = "INTERRUPTED_CHECK_RECEIPTS"
                rows.append(
                    dict(
                        id=case["id"],
                        status=(
                            "NOT_RUN"
                            if reason
                            in [
                                "FRESH_OPT_IN",
                                "OWNER_RECORDING_PRESERVED",
                                "STRESS_OPT_IN",
                                "EXISTING_REQUIRED",
                                "STOPPED",
                            ]
                            else "BLOCKED"
                        ),
                        reason="INTERRUPTED" if reason == "STOPPED" else reason,
                    )
                )
            if watch:
                try:
                    watch.close()
                except RuntimeError:
                    report["blocker"] = "VERIFIER_BUSY"
            actions.log("finished", blocker=report["blocker"])
            actions.close()
            files.close()
            report["end"] = ev.stamp()
            report["counts"] = dict(ev.collections.Counter(c["status"] for c in rows))
            raw = list(ev.lines(root / "actions.jsonl"))
            report["clock"] = ev.diagnostics(raw)
            report["clock"]["wallMinusMonoMs"] = [
                r["epochMs"] - r["monotonicNs"] / 1e6 for r in (raw[0], raw[-1])
            ]
            report["clock"]["maxSamplingUncertaintyNs"] = max(
                r["uncertaintyNs"] for r in raw
            )
            report["attempts"] = dict(
                ev.collections.Counter(
                    r["kind"] for r in raw if r["phase"] == "attempt"
                )
            )
            for result in rows:
                observed = [
                    r
                    for r in raw
                    if r.get("journey") == result["id"]
                    and r["phase"] == "attempt"
                    and r.get("kind") in ("screenshot", "native")
                ]
                result["attemptSequences"] = [r["sequence"] for r in observed]
                result["intervalsMs"] = [
                    (b["monotonicNs"] - a["monotonicNs"]) / 1e6
                    for a, b in zip(observed, observed[1:])
                ]
                result["durationMs"] = (
                    (result["end"]["monotonicNs"] - result["start"]["monotonicNs"])
                    / 1e6
                    if "end" in result
                    else None
                )
            report["fileObservations"] = list(ev.lines(root / "files.jsonl"))
            report["calibration"] = {
                f.name: ev.digest(f)
                for f in (HOME / "anchors").glob("*.png")
                if not f.is_symlink()
            }
            report["preparedRoutes"] = test.get("routes", [])
            report["sessionLink"] = "attach later by time window"
            if (
                planrow["profile"] in ("all", "standard", "stress")
                and report["blocker"] != "STOPPED"
            ):
                report["generated"] = controlled(root, planrow["seed"])
            report["artifacts"] = {
                p.name: ev.digest(p) for p in root.iterdir() if p.is_file()
            }
            ev.write(root / "report.json", report)
            (root / "summary.txt").write_text(
                "\n".join(
                    [runid, str(report["counts"]), report["internal"]]
                    + [f"{c['id']} {c['status']} {c.get('reason') or ''}" for c in rows]
                )
                + "\n",
                encoding="utf8",
            )
            live.unlink(missing_ok=True)
            control.unlink(missing_ok=True)
        return dict(
            run=runid,
            report=str(root / "report.json"),
            counts=report["counts"],
            blocker=report["blocker"],
        )


def exercise(case, d, watch, test, planrow, info, guard, wait, owned, authorize):
    action = case["action"]

    def blocked(reason, **facts):
        return dict(status="BLOCKED", reason=reason, **facts)

    def passed(**facts):
        return dict(status="PASS", reason=None, **facts)

    d.ready()
    if action == "custom":
        handlers = dict(
            assert_site=d.ready,
            screenshot=lambda: d.shots(1, 0),
            native=d.native,
            settings=d.settings,
        )
        n = custom.execute(info, lambda name: handlers[name](), guard)
        return passed(sdkCalls=n, scope="SDK execution only")
    if action in ["handoff", "site", "registry", "bootstrap"]:
        return passed(scope="selected browser and fixture")
    if action == "ownership":
        return (
            passed(scope="no recorder mutation")
            if not planrow["qualification"]
            else blocked("OWNER_MODE_REQUIRED")
        )
    if action == "preflight":
        return blocked("INSTALL_OWNER_ATTESTED", verified="fixture only")
    if action == "shortcut":
        d.settings()
        d.settings()
        return passed(scope="Settings visible twice")
    if action == "record":
        return blocked("EXPORT_PENDING") if owned else blocked("NO_OWNED_SESSION")
    if action in ["shelf", "history"]:
        d.settings()
        d.click("history-tab")
        d.anchor("history")
        return blocked("RESTART_OR_RECEIPT_NOT_OBSERVED")
    if action in ["connect", "recover"]:
        if not test.get("qualification") or not planrow["qualification"]:
            return blocked("QUALIFICATION_PROFILE_REQUIRED")
        if action == "recover" and not recovery(
            test.get("authCode"), test.get("disconnected"), 1
        ):
            return blocked("NO_TERMINAL_AUTH")
        if test.get("_connected"):
            return blocked("AUTH_BUDGET")
        d.settings()
        d.click("providers-tab")
        d.anchor("disconnected")
        if action == "recover":
            d.anchor("auth-required")
        test["_connected"] = True
        x, y = d.anchor("connect")
        d.focus()
        d.stream.log("attempt", kind="connect", journey=d.journey, x=x, y=y)
        d.gui.click(x, y)
        d.stream.log("consent-pause")
        authorize()
        d.ready()
        d.anchor("connected")
        if "redown-folder" in test.get("routes", []):
            d.anchor("folder-ready")
        d.stream.log("authorized-ui")
        return blocked("UI_ONLY_ACCOUNT_OWNER_CONFIRMED")
    if action == "existing":
        if not test.get("drive"):
            return blocked("DRIVE_UNCONFIRMED")
        d.anchor("connected")
        return blocked("UI_READINESS_ONLY")
    if action in ["drive", "four"] and not test.get("drive"):
        return blocked("DRIVE_UNCONFIRMED")
    if owned and action in ["local", "drive", "four", "off"]:
        choices = {
            "local": {"general", "redown"},
            "drive": {"general-cloud", "redown-folder"},
            "four": {"general", "redown", "general-cloud", "redown-folder"},
            "off": set(),
        }[action]
        original = set(test["routes"])
        current = original
        test["_changing"] = True
        try:
            for choice in (
                [{k} for k in sorted(choices)] + [choices]
                if len(choices) == 2
                else [choices]
            ):
                d.routes(choice, current)
                current = choice
                d.stream.log("prepared", routes=sorted(choice), journey=d.journey)
                d.shots(1, 0)
                wait(3)
            d.routes(original, current)
            test["_changing"] = False
        except Exception:
            raise Abort("CHECK_ROUTE_RESTORATION")
        return blocked("RECONSTRUCT_ROUTE_VARIANTS")
    if action in ["local", "drive", "four", "off"]:
        selected = set(test["routes"])
        if action == "local" and (
            not selected or not selected <= {"general", "redown"}
        ):
            return blocked("PREPARE_LOCAL_ONLY")
        if action == "drive" and (
            not selected or not selected <= {"general-cloud", "redown-folder"}
        ):
            return blocked("PREPARE_DRIVE_ONLY")
        if action == "off" and selected:
            return blocked("PREPARE_ALL_OFF")
        if action == "four" and len(selected) != 4:
            return blocked("PREPARE_ALL_FOUR")
    if set(test.get("routes", [])) & {
        "general-cloud",
        "redown-folder",
    } and not test.get("drive"):
        return blocked("DRIVE_UNCONFIRMED")
    start = len(watch.rows)
    if action in ["native", "mixed"]:
        d.native()
    if action in ["local", "drive", "four", "off", "mixed"]:
        d.shots(1, 0)
    if action in ["burst", "quiet", "sustained"]:
        d.shots(5, 100 if action != "sustained" else 1000)
        if action == "quiet":
            wait(30)
            d.stream.log("quiet-end", journey=case["id"])
            d.shots(1, 0)
    wait(3)
    results = watch.rows[start:]
    if action == "local":
        if not results:
            return blocked("NO_FILE_OBSERVED")
        if (
            sorted(x["destination"] for x in results) != sorted(selected)
            or len({x["sha256"] for x in results}) != 1
        ):
            return dict(status="FAIL", reason="LOCAL_ROUTE_OR_DIGEST")
        if not test.get("markers"):
            return blocked("FRAME_MARKERS_REQUIRED", observed=results)
        from physical import verify

        for row in results:
            path = (
                Path(test["downloads"])
                / ("ReDown" if row["destination"] == "redown" else "")
                / row["name"]
            )
            verify(path, test, "binding-1")
        return passed(scope="physical files only", observed=results)
    if action == "native" and results and test.get("nativeSha256"):
        if len(results) != 1 or results[0]["sha256"] != test["nativeSha256"]:
            return dict(status="FAIL", reason="NATIVE_BYTES")
        return passed(scope="physical source bytes")
    if action == "off" and results:
        return dict(status="FAIL", reason="UNEXPECTED_FILE")
    return blocked("INDEPENDENT_RECONSTRUCTION_REQUIRED", observed=results)


def dispatch(argv, notify=lambda _: None, token=None):
    a = parser().parse_args(argv)
    c = a.command
    if c == "run" and a.preview:
        c = a.command = "plan"
    if c in ("run", "plan", "acquire", "daily", "recover") and a.custom:
        if c not in ("run", "plan"):
            raise ValueError("CUSTOM_PROFILE")
        if a.website == "photo-v2":
            raise ValueError("CUSTOM_REQUIRES_LEGACY_SITE")
    if c in ("run", "plan", "acquire", "daily", "recover") and not a.custom:
        import acquire

        legacy = a.website and a.website != "photo-v2"
        if a.replay or a.remaining:
            old = json.loads((a.replay or a.remaining).read_bytes())
            legacy = "kit" not in (old if a.replay else old["plan"])
        if legacy and (
            c not in ("run", "plan")
            or a.retry
            or a.readiness_timeout
            or a.route
            or a.count
            or a.kind
            or a.daily
            or a.match_start
            or a.max_retries is not None
        ):
            raise ValueError("LEGACY_PROFILE")
        if not legacy:
            if c == "plan" or a.preview:
                return acquire.preview(sys.modules[__name__], a)
            return acquire.run(sys.modules[__name__], a, notify, token)
    if c in (
        "pin",
        "witness",
        "lookup",
        "blind",
        "score",
        "reconcile",
        "sanitize",
        "merge",
    ):
        return daily14.dispatch(sys.modules[__name__], a, token)
    if c == "help":
        return {
            "usage": parser().format_help(),
            "acquisition": "acquire --sequential --count 2 --kind all --route general --retry=1000ms [--preview]",
            "daily": "daily --route general --readiness-timeout=120s --max-retries=2",
            "full": "run --all --retry=10s --readiness-timeout=120s --max-retries=2",
            "recovery": "recover --review RUN [--resolved] after independent review",
            "research": "pin | witness | reconcile REPORT SESSION | blind REPORT | score REPORT OBSERVATIONS | sanitize REPORT | merge FILE ... | lookup TERM",
            "run": "run --all | --journey J03 --journey J04 | --custom FILE --trust HASH",
            "schemaVersion": 1,
            "website": "website list | add NAME URL | select ID | import FILE | show ID | remove ID confirm",
        }
    if c == "controlled":
        folder = RUNS / ("controlled-" + uuid.uuid4().hex[:12])
        folder.mkdir(parents=True)
        result = controlled(folder, full=True)
        return dict(report=str(folder), counts={result["status"]: 1}, result=result)
    if c == "gui":
        import launcher

        launcher.main()
        return {}
    if c == "list-journeys":
        return list(REGISTRY.values())
    if c == "status":
        return state()
    if c == "preflight":
        return preflight()
    if c == "website" and a.op in ("show", "validate") and a.args == ["photo-v2"]:
        import photos

        return photos.PROFILE
    if c == "calibrate":
        from desktop import calibrate

        data = sites.read(HOME)
        with lock():
            HOME.mkdir(mode=0o700, exist_ok=True)
            stream = ev.Stream(
                HOME / ("calibrate-" + uuid.uuid4().hex + ".jsonl"), "driver"
            )
            try:
                return calibrate(
                    data["sites"][a.website or data["selected"]],
                    HOME / "anchors",
                    stream,
                    a.name,
                    a.rect,
                    a.delay,
                )
            finally:
                stream.close()
    if c == "reports":
        return {
            "folder": str(RUNS),
            "reports": [p.parent.name for p in sorted(RUNS.glob("*/report.json"))],
        }
    if c == "clear":
        return {}
    if c == "plan":
        return plan(a)[0]
    if c == "load":
        return custom.inspect_script(a.path)
    if c == "run":
        return run(a, notify)
    if c in ["pause", "resume", "stop"]:
        with lock("control"):
            active = state()
            if not re.fullmatch("[0-9]{8}-[0-9]{6}-[a-f0-9]{8}", active.get("run", "")):
                raise ValueError("NO_ACTIVE_RUN")
            path = CONTROL / (active["run"] + ".json")
            if path.exists() and json.loads(path.read_bytes())["command"] == "stop":
                raise ValueError("STOPPING")
            ev.write(path, dict(command=c))
            return {"requested": c}
    if c in ["website", "setup"]:
        if c == "website" and a.op in ["list", "show", "validate"]:
            return sites.website(HOME, a.op, a.args)
        with lock():
            HOME.mkdir(exist_ok=True, mode=0o700)
            if c == "website":
                return sites.website(HOME, a.op, a.args)
            data = json.loads(a.path.read_bytes())
            if (
                data["identity"] != IDENTITY
                or data["version"] != BUILD
                or data["dedicated"] is not True
            ):
                raise ValueError("CONFIRM_INSTALL")
            folder = Path(data["downloads"])
            if not folder.is_absolute() or not (folder / ".redown-test").is_file():
                raise ValueError("UNMARKED_DOWNLOADS")
            if not set(data["routes"]) <= {
                "general",
                "redown",
                "general-cloud",
                "redown-folder",
            }:
                raise ValueError("UNKNOWN_ROUTE")
            if set(data["routes"]) & {
                "general-cloud",
                "redown-folder",
            } and not data.get("drive"):
                raise ValueError("DRIVE_UNCONFIRMED")
            if data.get("confirmed"):
                plan14.timing(argparse.Namespace(), data)
                if data["mode"] not in ("saved", "paused", "imported", "unknown"):
                    raise ValueError("MODE_UNKNOWN")
                if set(data.get("witness", {})) - {
                    "root",
                    "folder",
                    "account",
                    "probe",
                    "exclusive",
                    "content",
                }:
                    raise ValueError("WITNESS_FIELDS")
            if set(data) - {
                "identity",
                "version",
                "dedicated",
                "downloads",
                "routes",
                "drive",
                "driveFreeBytes",
                "qualification",
                "confirmed",
                "mode",
                "timing",
                "witness",
                "chrome",
            }:
                raise ValueError("SETUP_FIELDS")
            ev.write(HOME / "setup.json", data)
            return {"setup": "saved"}
    if c == "attach":
        return ev.attach(a.directory, a.session, a.drive)
    if c == "compare":
        left, right = [json.loads(p.read_bytes()) for p in a.reports]

        def results(report):
            return {x["id"]: x["status"] for x in report["cases"]}

        old, new = results(left), results(right)
        return {
            "changes": {
                k: [old.get(k), new.get(k)]
                for k in old.keys() | new.keys()
                if old.get(k) != new.get(k)
            },
            "sameEnvironment": left["os"] == right["os"]
            and left["plan"] == right["plan"],
            "durationMs": [
                r["end"]["epochMs"] - r["start"]["epochMs"] for r in [left, right]
            ],
        }
    if c in ["validate", "session"]:
        import jsonschema

        data = json.loads(a.path.read_bytes())
        schema = json.loads(
            (
                HERE
                / ("session.schema.json" if c == "session" else "report.schema.json")
            ).read_bytes()
        )
        jsonschema.validate(data, schema)
        if c == "session":
            ev.validate_session(data)
        else:
            if [x["id"] for x in data["cases"]] != [
                x["id"] for x in data["plan"]["cases"]
            ]:
                raise ValueError("CASE_MISMATCH")
            if data.get("kit") == plan14.KIT:
                daily14.validate(data, a.path)
            for name, h in data["artifacts"].items():
                if Path(name).name != name or ev.digest(a.path.parent / name) != h:
                    raise ValueError("HASH_MISMATCH")
        return {"valid": True}
    raise ValueError("UNKNOWN_COMMAND")


if __name__ == "__main__":
    try:
        token = None
        if len(sys.argv) > 1 and (
            sys.argv[1] == "witness"
            or "--drive-witness" in sys.argv
            and sys.argv[1] != "plan"
            and "--preview" not in sys.argv
        ):
            import getpass

            if not sys.stdin.isatty():
                raise ValueError("INTERACTIVE_GRANT_REQUIRED")
            token = getpass.getpass(
                "Separate read-only Drive witness grant (never a Chrome token): "
            )
        result = dispatch(
            sys.argv[1:], lambda msg: print(msg, file=sys.stderr, flush=True), token
        )
        print(json.dumps(result, indent=2))
        counts = result.get("counts", {}) if isinstance(result, dict) else {}
        sys.exit(
            1
            if counts.get("FAIL")
            else (
                3
                if counts.get("BLOCKED")
                or counts.get("NOT_RUN")
                or isinstance(result, dict)
                and result.get("blocker")
                else 0
            )
        )
    except Exception as e:
        print(json.dumps(dict(error=error(e))), file=sys.stderr)
        sys.exit(2)
