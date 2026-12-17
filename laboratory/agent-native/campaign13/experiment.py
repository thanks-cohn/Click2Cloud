"""One bounded runner. Physical actions are committed once, before observation."""

import json, zipfile
import os
import time
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4
import acquire
import evidence
from campaigns import public, BUILD, KIT
from routes import error

STAGES = {
    "selection",
    "address",
    "permission",
    "fetch",
    "redirect",
    "headers",
    "body",
    "validation",
}


def now():
    return datetime.now(timezone.utc).isoformat()


def summary(lanes):
    states = Counter()
    totals = Counter()
    for lane in lanes:
        for slot in lane["slots"]:
            states[slot["state"]] += 1
            totals["attemptedSlots"] += bool(slot["attempts"])
        for a in lane["attempts"]:
            totals["attempted"] += 1
            totals["receiptComplete"] += a.get("journal") == "complete"
            totals["independent"] += bool(a.get("independent"))
            totals["failedAttempts"] += a["state"] == "failed"
            totals["uncertain"] += a["state"] == "unknown"
            totals["rejectedSources"] += bool(a.get("sourceRejected"))
            totals["replacements"] += a["ordinal"] > 1
            if a["action"] == "right-click":
                for kind in ("all", "first") if a["ordinal"] == 1 else ("all",):
                    totals[kind] += 1
                    totals[kind + "A"] += a.get("acquired") is True
                    totals[kind + "D"] += a["state"] == "verified"

    def rates(kind):
        n = totals[kind]
        return dict(
            attempted=n,
            acquisition=totals[kind + "A"] / n if n else None,
            delivery=totals[kind + "D"] / n if n else None,
        )

    n = sum(states.values())
    return dict(
        planned=n,
        verified=states["verified"],
        unattempted=n - totals["attemptedSlots"],
        failedSlots=states["failed"],
        blocked=states["blocked"],
        skipped=states["skipped"],
        untested=states["untested"],
        incomplete=n - states["verified"],
        completion=states["verified"] / n if n else 0,
        rightClickFirst=rates("first"),
        rightClickAll=rates("all"),
        **{
            k: totals[k]
            for k in (
                "attempted",
                "attemptedSlots",
                "receiptComplete",
                "independent",
                "failedAttempts",
                "uncertain",
                "rejectedSources",
                "replacements",
            )
        },
    )


def fill(lane, reason, state="blocked", action=None):
    for slot in lane["slots"]:
        if slot["state"] == "untested" and (action is None or slot["action"] == action):
            slot.update(state=state, reason=reason)


def lane_record(l):
    return dict(
        group=l["group"],
        campaign=l["campaign"],
        provider=l["provider"],
        site=l["site"],
        restoration="unchanged",
        attempts=[],
        slots=[
            dict(action=action, index=i + 1, state="untested", attempts=[])
            for action in l["actions"]
            for i in range(l.get("planned", 0) if "captures" in l else l["count"])
        ],
    )


def execute(plan, report, driver, save, notify=lambda _: None):
    unsafe = None
    end = min(
        getattr(driver, "deadline", float("inf")),
        time.monotonic() + (plan["totalSeconds"] or float("inf")),
    )
    previous = None
    for l, row in zip(plan["lanes"], report["lanes"]):
        driver.row = row
        if previous != l["group"]:
            previous = l["group"]
            deadline = min(end, time.monotonic() + (l["max_seconds"] or float("inf")))
        driver.deadline = deadline

        def guard():
            if time.monotonic() >= deadline:
                raise ValueError("TIME_LIMIT")
            driver.guard()

        try:
            if unsafe or getattr(driver, "fatal", None):
                raise ValueError(unsafe or driver.fatal)
            guard()
            notify(f"Group {previous} · {l['campaign']} · {l['provider']}")
            driver.prepare(l, row)
            targets = []
            for action in l["actions"]:
                try:
                    guard()
                    driver.configure(action)
                    failures = used = 0
                    for slot in (s for s in row["slots"] if s["action"] == action):
                        while True:
                            guard()
                            if action == "right-click" and used >= l["max_attempts"]:
                                raise ValueError("ATTEMPT_LIMIT_REACHED")
                            policy = (
                                plan["settings"]["screenshot_target"]
                                if action == "screenshot"
                                else "image"
                            )
                            if (
                                policy == "viewport"
                                or policy == "prefer-image"
                                and not targets
                                and not driver.candidates
                                and not driver.scan_count
                            ):
                                from discovery import target_for

                                if policy == "prefer-image":
                                    driver.scan()
                                target = target_for(driver, policy)
                            else:
                                if used == len(targets):
                                    targets.append(driver.candidate(used))
                                target = targets[used]
                                used += 1
                                if target is None:
                                    if policy != "prefer-image":
                                        raise ValueError("CANDIDATE_EXHAUSTED")
                                    from discovery import target_for

                                    target = target_for(driver, policy)
                            entry = dict(
                                schema="image-attempt/1",
                                id=uuid4().hex,
                                action=action,
                                slot=slot["index"],
                                ordinal=len(slot["attempts"]) + 1,
                                image=target.get("identity"),
                                viewport=target.get("viewport"),
                                targetPolicy=policy,
                                requested=l["site"]["requested"],
                                state="unknown",
                                recorder="unavailable",
                                mechanism="unavailable",
                            )
                            if (
                                len(targets) >= slot["index"]
                                and targets[slot["index"] - 1]
                            ):
                                slot["initial"] = targets[slot["index"] - 1]["identity"]

                            def commit():
                                guard()
                                entry["started"] = now()
                                row["attempts"].append(entry)
                                slot["attempts"].append(entry["id"])
                                save()

                            start = time.monotonic()
                            try:
                                driver.act(target, entry, commit)
                            except Exception as ex:
                                if entry.get("started") is None:
                                    from chrome_images import REPLACEABLE

                                    if (
                                        error(ex) in REPLACEABLE
                                        and "src" in target
                                        and plan["settings"]["pairing"] == "independent"
                                        and used < l["max_attempts"]
                                    ):
                                        notify(
                                            "Replacing image before commit: "
                                            + error(ex)
                                        )
                                        continue
                                    raise
                                entry.update(state="unknown", code=error(ex))
                                entry.setdefault("reconciliation", "review required")
                            if "started" not in entry:
                                raise ValueError("GESTURE_MISSING")
                            entry["durationMs"] = round(
                                1000 * (time.monotonic() - start)
                            )
                            if entry.get("acquired"):
                                failures = 0
                            if action == "right-click" and entry.get("sourceRejected"):
                                failures += 1
                                entry["consecutive"] = failures
                                save()
                                if failures >= l["max_source_failures"]:
                                    raise ValueError("SOURCE_FAILURE_LIMIT_REACHED")
                                continue
                            slot.update(state=entry["state"], reason=entry.get("code"))
                            save()
                            if entry["state"] == "unknown":
                                raise ValueError("RECONCILIATION_REQUIRED")
                            break
                except Exception as ex:
                    if error(ex) in (
                        "FOCUS_CHANGED",
                        "PROFILE_CHANGED",
                        "BROWSER_WINDOW_UNAVAILABLE",
                        "BROWSER_WINDOW_AMBIGUOUS",
                        "CHROME_ACCESSIBILITY_UNAVAILABLE",
                    ):
                        driver.fatal = error(ex)
                    notify(error(ex))
                    if getattr(driver, "outstanding", False) or getattr(
                        driver, "fatal", None
                    ):
                        unsafe = (
                            getattr(driver, "fatal", None) or "RECONCILIATION_REQUIRED"
                        )
                        fill(row, unsafe)
                        break
                    if error(ex) == "SOURCE_FAILURE_LIMIT_REACHED":
                        row["limitReached"] = True
                    fill(row, error(ex), action=action)
                finally:
                    driver.restore()
        except Exception as ex:
            reason = error(ex)
            fill(
                row,
                reason,
                "skipped" if reason == "PROVIDER_UNAVAILABLE" else "blocked",
            )
            if reason in (
                "FOCUS_CHANGED",
                "PROFILE_CHANGED",
                "BROWSER_WINDOW_UNAVAILABLE",
                "BROWSER_WINDOW_AMBIGUOUS",
                "CHROME_ACCESSIBILITY_UNAVAILABLE",
            ):
                unsafe = reason
            row["blocker"] = reason
            notify(reason)
        finally:
            if row["restoration"] == "pending":
                unsafe = "RESTORE_PENDING"
            save()


def export(folder, report):
    lanes = report["lanes"]
    if report["schema"] != "image-report/1" or report["plan"]["planned"] != sum(
        len(r["slots"]) for r in lanes
    ):
        raise ValueError("REPORT_INVALID")
    groups = {}
    for row in lanes:
        row["totals"] = summary([row])
        groups.setdefault(row["group"], []).append(row)
    report.update(
        totals=summary(lanes), groups={k: summary(v) for k, v in groups.items()}
    )
    acquire.durable(folder / "report.json", report)
    totals = report["totals"]
    lines = [
        f"# Mini {report['plan']['build']} · Kit {report['plan']['kit']} · {report['run']}",
        report["started"],
        f"{totals['verified']} of {totals['planned']} verified · {totals['attempted']} attempts · {totals['failedAttempts']} failed · {totals['uncertain']} uncertain · {totals['independent']} independently checked",
        f"Restoration {report['restoration']} · recorder {report['recorder'].get('state')}",
        "",
        "|Group|ID|Provider|Route|Verified / planned|Attempts|Failures and open reasons|",
        "|---|---|---|---|---|---|---|",
    ]
    for r in lanes:
        reasons = ", ".join(
            sorted(
                {
                    s.get("reason") or s["state"]
                    for s in r["slots"]
                    if s["state"] != "verified"
                }
                | {
                    a.get("code") or a["state"]
                    for a in r["attempts"]
                    if a["state"] != "verified"
                }
            )
        )
        t = r["totals"]
        lines.append(
            f"|{r['group']}|{r['campaign']}|{r['provider']}|{r.get('route', '—')}|{t['verified']} / {t['planned']}|{t['attempted']}|{reasons}|"
        )
    lines.extend(
        [
            "",
            f"Completion {totals['completion']:.1%} · {totals['rejectedSources']} confirmed source failures · {totals['replacements']} replacement attempts · {totals['skipped']} skipped · {totals['blocked']} blocked",
        ]
    )
    for name, key in (("First", "rightClickFirst"), ("All", "rightClickAll")):
        rates = totals[key]
        if rates["attempted"]:
            lines.extend(
                [
                    "",
                    f"{name} right-click attempts ({rates['attempted']}) · confirmed acquisition {rates['acquisition']:.1%} · verified delivery {rates['delivery']:.1%}",
                ]
            )
    (folder / "summary.md").write_text(
        "\n\n".join(lines[:5]) + "\n" + "\n".join(lines[5:]) + "\n", encoding="utf-8"
    )
    if report.get("mode") in ("discover", "combined"):
        with (folder / "summary.md").open("a", encoding="utf8") as f:
            print(
                "\nMode",
                report["mode"],
                "· diagnostic files",
                report["diagnosticCount"],
                "· physical attempts",
                totals["attempted"],
                file=f,
            )
            for i, row in enumerate(lanes, 1):
                print(
                    f"\nSite {i} · {row.get('outcome',row.get('blocker'))} · {row.get('unique',0)} unique · {row.get('scans',0)} scans · {row.get('diagnostics',0)} captures",
                    file=f,
                )
    bundle(folder)
    return result_for(report)


def bundle(folder):
    tmp = folder / "bundle.partial"
    with zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED, allowZip64=True) as z:
        for path in folder.iterdir():
            if (
                path.is_file()
                and not path.is_symlink()
                and path.suffix in (".json", ".jsonl", ".md", ".png")
                and (
                    path.name != "partial.json" or not (folder / "report.json").exists()
                )
            ):
                z.write(path, path.name)
    os.replace(tmp, folder / (folder.name + "-PRIVATE.zip"))


def result_for(report):
    totals = report["totals"]
    return dict(
        run=report["run"],
        mode=report.get("mode", "images"),
        diagnosticCount=report.get("diagnosticCount", 0),
        recorder=report["recorder"],
        privateBundle=report["run"] + "-PRIVATE.zip",
        totals=totals,
        restoration=report["restoration"],
        exports=[
            f"image-runs/{report['run']}/{name}"
            for name in ("report.json", "summary.md", "attempts.jsonl")
        ],
        blocker=report.get("blocker")
        or report.get("cleanupError")
        or report["recorder"].get("reason")
        or (
            "RESTORE_PENDING"
            if report["restoration"] == "RESTORE_PENDING"
            else "INCOMPLETE" if totals["incomplete"] else None
        ),
    )


def validate_export(data):
    plan, lanes = data["plan"], data["lanes"]
    if (
        plan["schema"] != "image-plan/1"
        or len(plan["lanes"]) != len(lanes)
        or any("_url" in lane for lane in plan["lanes"])
    ):
        raise ValueError("REPORT_INVALID")
    ids = set()
    for spec, row in zip(plan["lanes"], lanes):
        if (
            row["totals"] != summary([row])
            or len(row["slots"]) != spec["planned"]
            or any(spec[k] != row[k] for k in ("group", "provider", "site", "campaign"))
        ):
            raise ValueError("LANE_INVALID")
        for a in row["attempts"]:
            if (
                a["schema"] != "image-attempt/1"
                or a["id"] in ids
                or a["action"] not in spec["actions"]
            ):
                raise ValueError("ATTEMPT_INVALID")
            ids.add(a["id"])
            if "provenance" in a:
                evidence.validate_provenance(a["provenance"])
            if a.get("sourceRejected") and not (
                a["action"] == "right-click"
                and a["state"] == "failed"
                and a.get("recorder") == "matched"
                and a.get("journal") == "rejected"
                and a.get("stage") in STAGES
                and a.get("code") == a.get("acquisitionCode")
                and a.get("operationId")
                and a.get("gestureId")
                and not a.get("outputId")
            ):
                raise ValueError("REJECTION_INVALID")
            history_pass = (
                plan.get("simpleStart", False)
                and a.get("recorder") == "not-requested"
                and a.get("historyVerification") == "HISTORY_VERIFIED"
            )
            if a["state"] == "verified" and plan.get("verifyHistory", False) and (
                a.get("historyVerification") != "HISTORY_VERIFIED"
            ):
                raise ValueError("HISTORY_PROOF_INVALID")
            if a["state"] == "verified" and not (
                (a.get("recorder") == "matched" or history_pass)
                and a.get("outputId")
                and a.get("sha256")
                and a.get("proof")
                and a.get("route")
                == (
                    row["slots"][a["slot"] - 1]["route"]
                    if row["provider"] == "rotation"
                    else row["route"]
                )
            ):
                raise ValueError("PROOF_INVALID")
        if [i for s in row["slots"] for i in s["attempts"]] != [
            a["id"] for a in row["attempts"]
        ]:
            raise ValueError("ATTEMPT_ORDER")


def run(lab, plan, notify, ticket):
    import chrome_images

    with lab.lock():
        if plan.get("statusOnly"):
            ticket = acquire.Start()
            report = dict(plan=plan, recorder={})
            driver = chrome_images.Driver(lab, ticket, report, lambda: None, notify)
            try:
                acquire.verify_build(lab)
                driver.start(plan)
                driver.preflight(driver.call("status"), inspect=True)
                if plan.get("reconcile"):
                    from recording import reconcile

                    folder = lab.HOME / "image-runs" / plan["reconcile"]
                    if folder.is_symlink():
                        raise ValueError("INVALID_RUN")
                    result = reconcile(driver, folder)
                    bundle(folder)
                    return result
                return dict(
                    report["recorder"],
                    settings=plan["settings"],
                    providers=report["providerStates"],
                )
            finally:
                driver.close()
        root = lab.HOME / "image-runs"
        if plan.get("reexport"):
            run_id = (
                json.loads((root / "latest.json").read_bytes())
                if plan["reexport"] == "latest"
                else plan["reexport"]
            )
            if (
                not isinstance(run_id, str)
                or Path(run_id).name != run_id
                or ".." in run_id
            ):
                raise ValueError("INVALID_RUN")
            folder = root / run_id
            if (
                not (folder / "report.json").exists()
                and (folder / "partial.json").exists()
            ):
                bundle(folder)
                return dict(
                    run=run_id,
                    blocker="INTERRUPTED",
                    privateBundle=run_id + "-PRIVATE.zip",
                )
            data = json.loads((folder / "report.json").read_bytes())
            if data["run"] != run_id or (
                data["plan"]["kit"],
                data["plan"]["build"],
            ) not in {(KIT, BUILD), ("0.1.20", "0.1.17"), ("0.1.21", "0.1.17")}:
                raise ValueError("REPORT_IDENTITY")
            if (
                data["schema"] != "image-report/1"
                or data["totals"] != summary(data["lanes"])
                or (data["plan"]["planned"] != data["totals"]["planned"])
            ):
                raise ValueError("REPORT_INVALID")
            if not all(
                (folder / name).is_file() for name in ("summary.md", "attempts.jsonl")
            ):
                raise ValueError("PARTIAL_EXPORT")
            validate_export(data)
            bundle(folder)
            return result_for(data)
        ticket = ticket or acquire.Start()
        # Check materialized v1 slot records against the actual host budget before input.
        import psutil

        available = psutil.virtual_memory().available
        limit = Path("/sys/fs/cgroup/memory.max")
        if limit.exists() and limit.read_text().strip().isdigit():
            available = min(
                available,
                int(limit.read_text())
                - int(limit.with_name("memory.current").read_text()),
            )
        if plan["planned"] * 2048 > available:
            raise ValueError("PLAN_MEMORY_UNAVAILABLE")
        folder = root / ticket.run
        folder.mkdir(parents=True, mode=0o700)
        report = dict(
            schema="image-report/1",
            mode=plan["mode"],
            diagnosticCount=0,
            run=ticket.run,
            started=now(),
            plan=public(plan),
            restoration="unchanged",
            recorder=dict(state="unavailable"),
            lanes=[lane_record(l) for l in plan["lanes"]],
        )
        ledger = folder / "attempts.jsonl"
        ledger.touch(mode=0o600)
        acquire.durable(folder / "partial.json", report)
        acquire.durable(root / "latest.json", ticket.run)
        indices = {id(row): i for i, row in enumerate(report["lanes"])}
        last = None

        def save():
            nonlocal last
            row = getattr(driver, "row", None)
            if row and row["attempts"]:
                snapshot = json.dumps(
                    dict(lane=indices[id(row)], **row["attempts"][-1])
                )
                if snapshot != last:
                    with ledger.open("a", encoding="utf8") as f:
                        print(snapshot, file=f)
                        f.flush()
                        os.fsync(f.fileno())
                    last = snapshot
            acquire.durable(
                folder / "checkpoint.json",
                dict(
                    run=ticket.run,
                    recorder=report["recorder"],
                    lane=indices.get(id(row)),
                    restoration=report["restoration"],
                ),
            )

        driver = chrome_images.Driver(lab, ticket, report, save, notify)
        try:
            acquire.verify_build(lab)
            receipt = acquire.receipt(lab)
            packaged = lab.HERE.parents[2] / "kit.json"
            if packaged.is_file():
                identity = json.loads(packaged.read_bytes())
                if (
                    identity["version"] != KIT
                    or identity["extension"] != BUILD
                    or identity["buildHash"] != evidence.digest(receipt)
                    or any(
                        evidence.digest(packaged.parent / n) != h
                        for n, h in identity["files"].items()
                    )
                ):
                    raise ValueError("KIT_MISMATCH")
                report["kitSource"] = identity["source"]
            report.update(
                source=json.loads(receipt.read_bytes())["git"]["revision"],
                buildHash=evidence.digest(receipt),
                extensionId=lab.IDENTITY,
            )
            driver.start(plan)
            if plan["mode"] == "images":
                execute(plan, report, driver, save, notify)
            else:
                import discovery

                discovery.execute(plan, report, driver, save, notify)
        except (Exception, KeyboardInterrupt) as exc:
            report["blocker"] = error(exc)
            notify(error(exc))
            for row in report["lanes"]:
                fill(row, error(exc))
        finally:
            try:
                driver.close()
            except Exception as exc:
                report["cleanupError"] = error(exc)
                report["restoration"] = "RESTORE_PENDING"
            report["ended"] = now()
            if any(l["restoration"] == "pending" for l in report["lanes"]):
                report["restoration"] = "RESTORE_PENDING"
            save()
            if driver.fatal:
                report.setdefault("blocker", driver.fatal)
            result = export(folder, report)
            acquire.durable(root / "latest.json", ticket.run)
        return result
