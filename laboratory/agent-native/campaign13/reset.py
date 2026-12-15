"""Reset the instrument through the existing operator. No save or auth commands."""

import contextlib
import json
import re
import time
import uuid
from collections import Counter
from types import SimpleNamespace

import acquire
import plan14
from routes import error, ROUTES, TIMES

RUN = re.compile(r"[0-9]{8}-[0-9]{6}-[0-9a-f]{8}")
GUIDE = {
    "PROFILE_REVIEW": "Confirm this private directory and original Chrome profile, site and accounts. Then retry Reset with --same-profile.",
    "RECONCILE_FIRST": "Open History, expand Save evidence and compare operation and output IDs with the original run. Do not repeat a save.",
    "WRITE_UNCERTAIN": "Review both selection domains and compare with the original checkpoint before manual recovery.",
    "OWNERSHIP_CONFLICT": "A selection or revision changed. Preserve newer choices and review the original report.",
    "SHELF_CLOSED": "Open ReDown in the same Chrome window.",
    "FOCUS_CHANGED": "Focus the original Chrome catalog window.",
    "DOCUMENT_MISSING": "Check browser accessibility and focus the research catalog with one visible ReDown panel.",
    "DOCUMENT_AMBIGUOUS": "Leave one visible catalog and one ReDown panel in the original Chrome window.",
    "SITE_MISSING": "Return to the original Bungle catalog, Images, All formats, clear search.",
    "SETTLEMENT_TIMEOUT": "Wait for the operator to finish and retry Reset.",
}


def read(path):
    if path.is_symlink() or path.stat().st_size > 32 * 1024 * 1024:
        raise ValueError("UNSAFE_CHECKPOINT")
    return json.loads(path.read_bytes())


@contextlib.contextmanager
def exclusive(lab, notify, timeout=35):
    """Stop only the active run proven to belong to this private directory."""
    deadline = time.monotonic() + timeout
    stopped = None
    with contextlib.ExitStack() as stack:
        while True:
            try:
                stack.enter_context(lab.lock())
                break
            except ValueError as ex:
                if error(ex) != "RUN_LOCKED":
                    raise
            if time.monotonic() >= deadline:
                raise ValueError("SETTLEMENT_TIMEOUT")
            if not stopped:
                with lab.lock("control"):
                    active = lab.state()
                    run = active.get("run", "")
                    if RUN.fullmatch(run):
                        start = lab.RUNS / run / "start.json"
                        if not start.is_file() or read(start).get("run") != run:
                            raise ValueError("OTHER_OPERATOR")
                        acquire.durable(
                            lab.CONTROL / (run + ".json"), {"command": "stop"}
                        )
                        stopped = run
                        notify("Recovering · settling " + run)
            time.sleep(0.1)
        yield stopped


def validate_marker(lab, marker):
    run = marker["run"]
    if not RUN.fullmatch(run) or marker.get("journalVersion") != 2:
        raise ValueError("RESTORE_MARKER_UNKNOWN")
    root = lab.RUNS / run
    if root.is_symlink() or read(root / "start.json")["run"] != run:
        raise ValueError("RUN_MISMATCH")
    mid = read(lab.HOME / "machine.json")
    if not re.fullmatch("[a-f0-9]{32}", mid) or marker["machine"] != mid:
        raise ValueError("MACHINE_MISMATCH")
    plan = read(root / "plan.json")
    plan14.check_identity(plan, acquire.receipt(lab))
    if (
        plan["build"] not in ("0.1.15", lab.BUILD)
        or plan["profile"] != marker["profile"]
    ):
        raise ValueError("PROFILE_MISMATCH")
    if marker.get("priorPending") or marker.get("priorOutstanding"):
        raise ValueError("RECONCILE_FIRST")
    if set(marker["domains"]) != {"native", "screenshot"}:
        raise ValueError("RESTORE_MARKER_UNKNOWN")
    if type(marker["expanded"]) is not bool or type(marker["vision"]) is not bool:
        raise ValueError("RESTORE_MARKER_UNKNOWN")
    if "outstanding" not in marker or not isinstance(marker["outstanding"], list):
        raise ValueError("RESTORE_MARKER_UNKNOWN")
    for name, domain in marker["domains"].items():
        if domain["restoration"] not in ("VERIFIED", "UNCHANGED", "RESTORE_PENDING"):
            raise ValueError("SELECTION_UNKNOWN")
        for field in ("baseline", "owned"):
            row = domain[field]
            if not row or row["mode"] not in (
                ("menu",) if name == "native" else ("saved", "paused")
            ):
                raise ValueError("SELECTION_UNKNOWN")
            if any(
                type(row[k]) is not int or row[k] < 0 for k in ("manifest", "revision")
            ):
                raise ValueError("REVISION_UNKNOWN")
            if (
                row["selected"] != sorted(set(row["selected"]))
                or set(row["selected"]) - ROUTES.keys()
            ):
                raise ValueError("SELECTION_UNKNOWN")
        if domain["baseline"]["mode"] != domain["owned"]["mode"] or (
            name == "screenshot"
            and domain["baseline"]["manifest"] != domain["owned"]["manifest"]
        ):
            raise ValueError("OWNERSHIP_CONFLICT")
        if domain["baseline"]["revision"] > domain["owned"]["revision"]:
            raise ValueError("REVISION_UNKNOWN")
    # Require the original checkpoint or an intact reset continuation. A torn pair is review-only.
    saved = read(root / "checkpoint.json")
    if marker != saved:
        token = marker.get("reset", "")
        if (
            not re.fullmatch("[a-f0-9]{32}", token)
            or read(root / ("reset-" + token) / "checkpoint.json") != marker
        ):
            raise ValueError("CHECKPOINT_MISMATCH")
    return root, plan


def target(lab, plan, stream, guard):
    """Bounded existing handoff, manual mode disallows navigation and relaunch."""

    def attempt():
        ui = acquire.Physical(
            plan["site"],
            lab.HOME / "anchors",
            stream,
            guard,
            time.sleep,
            dict(plan, navigation="manual", timing=dict(TIMES, max_retries=0)),
        )
        ui.base()
        if not ui.visible():
            raise ValueError("SHELF_CLOSED")
        return ui

    try:
        return acquire.handoff(SimpleNamespace(delay=3, timeout=6), attempt, time.sleep)
    except ValueError as ex:
        if error(ex) in (
            "WRONG_ADDRESS",
            "TAB_CHANGED",
            "START_IN_CATALOG",
            "CLEAR_SEARCH",
        ):
            raise ValueError("SITE_MISSING") from ex
        if error(ex) == "DOCUMENT_MISSING":
            from desktop import foreground
            from windows14 import observer

            docs = [
                n.name
                for n in observer(foreground()).nodes("window")
                if n.role == "document" and not n.offscreen
            ]
            if (
                sum(n.startswith("Bungle Research Lab |") for n in docs) > 1
                or docs.count("ReDown") > 1
            ):
                raise ValueError("DOCUMENT_AMBIGUOUS") from ex
        raise


def settle(ui, marker):
    """A saved reply alone cannot account for an outstanding dispatch."""
    actions = marker["outstanding"]
    if not isinstance(actions, list) or (
        marker.get("pending") and marker["pending"] not in actions
    ):
        raise ValueError("RECONCILE_FIRST")
    evidence = []
    seen = set()
    for action in actions:
        oid = action.get("operationId") or (action.get("receipt") or {}).get(
            "operationId"
        )
        record = ui.records.get(oid)
        if not oid or not record or oid in seen:
            raise ValueError("RECONCILE_FIRST")
        acquire.outcome(action, record)
        outputs = record["outputs"]
        ids = sorted(o["outputId"] for o in outputs)
        if (
            record["operationId"] != oid
            or not ids
            or Counter(o["destination"] for o in outputs) != Counter(action["routes"])
            or ids != sorted(f"{oid}-{i+1}" for i in range(len(outputs)))
        ):
            raise ValueError("HISTORY_ID_MISMATCH")
        if action.get("receipt") and action["receipt"] != record:
            raise ValueError("RECEIPT_CHANGED")
        seen.add(oid)
        evidence.append(
            dict(
                operationId=oid,
                outputs=ids,
                state=record["state"],
                review="REVIEW_PENDING",
            )
        )
    return evidence


def restore(lab, marker, root, plan, result, notify):
    token = uuid.uuid4().hex
    folder = root / ("reset-" + token)
    folder.mkdir(mode=0o700)
    result["evidence"] = str(folder)
    acquire.durable(folder / "prior-restore.json", marker)

    deadline = time.monotonic() + 100
    path = lab.HOME / "restore.json"
    expected = path.read_bytes()
    if json.loads(expected) != marker:
        raise ValueError("CHECKPOINT_CHANGED")

    def guard():
        if time.monotonic() > deadline:
            raise ValueError("RECOVERY_TIMEOUT")

    def save(**changes):
        nonlocal expected
        guard()
        if path.read_bytes() != expected:
            raise ValueError("CHECKPOINT_CHANGED")
        marker.update(changes, reset=token, at=acquire.ev.stamp())
        acquire.durable(folder / "checkpoint.json", marker)
        acquire.durable(path, marker)
        expected = path.read_bytes()

    stream = acquire.ev.Stream(folder / "reset.jsonl", "driver")
    try:
        notify("Recovering · focus Bungle with the original Shelf open")
        ui = target(lab, plan, stream, guard)
        ui.tab("Settings")
        if not any(
            n.name in (lab.BUILD, "0.1.15")
            or n.name.endswith((" " + lab.BUILD, " 0.1.15"))
            for n in ui.panel_nodes()
        ):
            raise ValueError("BUILD_MISMATCH")
        expanded = ui.expansion()
        ui.history()
        result["receipts"] = settle(ui, marker)
        operator = acquire.Operator(
            ui,
            dict(plan, timing=dict(TIMES, max_retries=0)),
            dict(actions=[]),
            stream.log,
            save,
            time.sleep,
            notify,
            {},
        )
        operator.vision, operator.expanded = marker["vision"], marker["expanded"]
        operator.changed = expanded != operator.expanded
        operator.baseline = set()
        for name, domain in operator.domains.items():
            domain.state = marker["domains"][name]
        result["domains"] = {}
        marker.update(
            pending=None,
            outstanding=[],
            resetReceipts=marker.get("resetReceipts", []) + result["receipts"],
        )
        save(transition="reset-reviewed")
        for name, domain in operator.domains.items():
            try:
                domain.read(reopen=True)
                domain.restore()
                current = domain.observe(reopen=True)
                if (
                    current != domain.state["owned"]
                    or current["selected"] != domain.state["baseline"]["selected"]
                ):
                    raise ValueError("READBACK_MISMATCH")
                result["domains"][name] = "VERIFIED"
            except Exception as ex:
                result["domains"][name] = error(ex)
        for state in result["domains"].values():
            if state != "VERIFIED":
                raise ValueError(state)
        # Reuse the existing expansion and catalog cleanup, verified readback and checkpoint.
        if operator.restore() != "VERIFIED":
            raise ValueError("RESTORE_PENDING")
        result["restoration"] = "VERIFIED"
        result["readiness"] = "CATALOG_VERIFIED"
    finally:
        stream.close()


def reset(lab, notify, same_profile=False):
    result = dict(
        state="Recovering", restoration="UNKNOWN", readiness="NOT_CHECKED", dispatches=0
    )
    try:
        with lab.lock("reset"), exclusive(lab, notify) as interrupted:
            result["interrupted"] = interrupted
            path = lab.HOME / "restore.json"
            if path.exists() or path.is_symlink():
                marker = read(path)
                if type(marker["resolved"]) is not bool:
                    raise ValueError("RESTORE_MARKER_UNKNOWN")
                if marker["resolved"] and (
                    marker.get("outstanding")
                    or marker.get("pending")
                    or any(
                        row.get("pending") or row.get("restoration") == "RESTORE_PENDING"
                        for row in marker.get("domains", {}).values()
                    )
                ):
                    result["restoration"] = "RESTORE_PENDING"
                    raise ValueError("RECONCILE_FIRST")
                if not marker["resolved"]:
                    result["restoration"] = "RESTORE_PENDING"
                    if isinstance(marker.get("run"), str) and RUN.fullmatch(
                        marker["run"]
                    ):
                        result["run"] = marker["run"]
                    root, plan = validate_marker(lab, marker)
                    if not same_profile:
                        raise ValueError("PROFILE_REVIEW")
                    restore(lab, marker, root, plan, result, notify)
                else:
                    result["restoration"] = "UNCHANGED"
            else:
                result["restoration"] = "UNCHANGED"
            result["state"] = "Ready"
    except Exception as ex:
        code = error(ex)
        result.update(
            state=(
                "Needs review"
                if result["restoration"] == "RESTORE_PENDING"
                else "Blocked"
            ),
            blocker=code,
            guidance=GUIDE.get(
                code,
                "Keep the original report and marker. Check Chrome, account, History and settings before retrying.",
            ),
        )
    return result
