"""One bounded runner. Physical actions are committed once, before observation."""

import json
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
    slots = [s for l in lanes for s in l["slots"]]
    attempts = [a for l in lanes for a in l["attempts"]]
    rc = [a for a in attempts if a["action"] == "right-click"]
    states = Counter(s["state"] for s in slots)

    def rates(rows):
        n = len(rows)
        return dict(
            attempted=n,
            acquisition=sum(a.get("acquired") is True for a in rows) / n if n else None,
            delivery=sum(a["state"] == "verified" for a in rows) / n if n else None,
        )

    photos = [l["viewport"] for l in lanes if "viewport" in l]
    shots = Counter(a["state"] for p in photos for a in p["attempts"])
    viewport = dict(
        successful=shots["verified"], failed=shots["failed"], unresolved=shots["unknown"],
        interrupted=sum(p.get("stop") in (None, "stagnant", "interrupted") for p in photos),
    )
    return dict(
        **({"viewport": viewport} if photos else {}),
        planned=len(slots),
        attempted=len(attempts),
        verified=states["verified"],
        attemptedSlots=sum(bool(s["attempts"]) for s in slots),
        unattempted=sum(not s["attempts"] for s in slots),
        failedSlots=states["failed"],
        receiptComplete=sum(a.get("journal") == "complete" for a in attempts),
        independent=sum(bool(a.get("independent")) for a in attempts),
        failedAttempts=sum(a["state"] == "failed" for a in attempts),
        rejectedSources=sum(bool(a.get("sourceRejected")) for a in attempts),
        replacements=sum(a["ordinal"] > 1 for a in attempts),
        uncertain=sum(a["state"] == "unknown" for a in attempts),
        blocked=states["blocked"],
        skipped=states["skipped"],
        untested=states["untested"],
        incomplete=len(slots) - states["verified"],
        completion=states["verified"] / len(slots) if slots else None,
        rightClickFirst=rates([a for a in rc if a["ordinal"] == 1]),
        rightClickAll=rates(rc),
    )


def fill(lane, reason, state="blocked", action=None):
    for slot in lane["slots"]:
        if slot["state"] == "untested" and (action is None or slot["action"] == action):
            slot.update(state=state, reason=reason)


def lane_record(l):
    row = dict(
        group=l["group"],
        campaign=l["campaign"],
        provider=l["provider"],
        site=l["site"],
        restoration="unchanged",
        attempts=[],
        slots=[
            dict(action=action, index=i + 1, state="untested", attempts=[])
            for action in l["actions"]
            for i in range(l["count"])
        ],
    )
    if l.get("viewport_screenshots") or l.get("viewport_after"):
        row["viewport"] = dict(
            attempts=[], reached=0, verifiedExtent=0, count=l.get("viewport_count"),
            bottomPage=l.get("bottom_page", False), distance=l.get("distance"),
            route=l.get("viewport_route", l.get("route")),
        )
    return row


def photograph(driver, lane, photo, save):
    ending = driver.view(freeze=True)
    distance = lane.get("distance")
    if lane.get("viewport_after"):
        photo.update(acquisitionEnd=ending["position"], acquisitionExtent=ending["furthest"])
        if distance is None and not lane.get("bottom_page"):
            distance = ending["furthest"]
    photo.update(distance=distance, height=ending["height"], nested=ending["nested"])
    original = driver.route
    driver.route = photo["route"]
    moved = False
    try:
        driver.configure("viewport")
        moved = True
        view = driver.view(0)
        photo.update(height=view["height"], possibleGaps=view["top"] > 0)
        if view["position"] != 0:
            raise ValueError("TOP_UNREACHABLE")
        while True:
            driver.guard()
            top, height = view["top"], view["height"]
            step = lane["scroll_distance"] or height
            if step > height or top > photo["reached"]:
                photo["possibleGaps"] = True
            entry = dict(
                id=uuid4().hex, action="viewport", top=top, height=height,
                route=driver.route, state="unknown",
            )
            photo["attempts"].append(entry)

            def commit():
                driver.guard()
                entry["started"] = now()
                save()

            start = time.monotonic()
            try:
                driver.act(None, entry, commit)
            except Exception as exc:
                entry["code"] = error(exc)
                if "started" not in entry:
                    entry["state"] = "failed"
                    if error(exc) != "LAYOUT_CHANGED":
                        raise
                else:
                    entry["reconciliation"] = "review required"
            finally:
                entry["durationMs"] = round(1000 * (time.monotonic() - start))
                photo["reached"] = max(photo["reached"], top + height)
                if entry["state"] == "verified":
                    photo["verifiedExtent"] = max(photo["verifiedExtent"], top + height)
                save()
            driver.guard()
            current = driver.view()
            if current["size"] != view["size"]:
                photo["contentHeightChanged"] = True
            if photo["count"] and len(photo["attempts"]) >= photo["count"]:
                return "count"
            if distance is not None and top + height >= distance:
                return "distance"
            # Allow the same two stagnant scrolls as discovery, without
            # photographing the unchanged position or following pagination.
            stagnant = 0
            while True:
                nxt = driver.view(view["position"] + step)
                if nxt["size"] != current["size"]:
                    photo["contentHeightChanged"] = True
                if nxt["top"] > top:
                    view = nxt
                    break
                stagnant = 0 if nxt["size"] > current["size"] else stagnant + 1
                if stagnant >= 2:
                    return "exhausted" if nxt["bottom"] else "stagnant"
                current = nxt
    finally:
        try:
            if moved and driver.continuous:
                photo["positionRestored"] = False
                restored = driver.view(ending["position"], restoring=True)
                if abs(restored["position"] - ending["position"]) > 1:
                    raise ValueError("POSITION_NOT_RESTORED")
                photo["positionRestored"] = True
        finally:
            try:
                driver.restore()
            finally:
                driver.route = original


def execute(plan, report, driver, save, notify=lambda _: None):
    unsafe = None
    end = min(
        getattr(driver, "deadline", float("inf")),
        time.monotonic() + (plan["totalSeconds"] or float("inf")),
    )
    previous = None
    for l, row in zip(plan["lanes"], report["lanes"]):
        if previous != l["group"]:
            previous = l["group"]
            deadline = min(end, time.monotonic() + (l["max_seconds"] or float("inf")))
        driver.deadline = deadline

        def guard():
            if time.monotonic() >= deadline:
                raise ValueError("TIME_LIMIT")
            driver.guard()

        photo = row.get("viewport")
        tracking = False
        try:
            if unsafe:
                raise ValueError(unsafe)
            guard()
            notify(f"Group {previous} · {l['campaign']} · {l['provider']}")
            driver.prepare(l, row)
            if photo:
                photo["route"] = photo["route"] or row["route"]
                try:
                    driver.track_viewport()
                    tracking = True
                except Exception as exc:
                    photo.update(stop="interrupted", blocker=error(exc))
            targets = []
            for action in l["actions"]:
                try:
                    guard()
                    driver.configure(action)
                    failures = used = 0
                    for slot in [s for s in row["slots"] if s["action"] == action]:
                        while True:
                            guard()
                            if action == "right-click" and used >= l["max_attempts"]:
                                raise ValueError("ATTEMPT_LIMIT_REACHED")
                            if used == len(targets):
                                targets.append(driver.candidate(used))
                            target = targets[used]
                            used += 1
                            if target is None:
                                raise ValueError("CANDIDATE_EXHAUSTED")
                            entry = dict(
                                schema="image-attempt/1",
                                id=uuid4().hex,
                                action=action,
                                slot=slot["index"],
                                ordinal=len(slot["attempts"]) + 1,
                                image=target["identity"],
                                requested=l["site"]["requested"],
                                state="unknown",
                                recorder="unavailable",
                                mechanism="unavailable",
                            )
                            if targets[slot["index"] - 1]:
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
                                    code = error(ex)
                                    if code in ("IMAGE_ANCHOR_CHANGED", "TARGET_CHANGED", "LAYOUT_CHANGED"):
                                        row.setdefault("rejectedTargets", []).append(
                                            dict(
                                                slot=slot["index"],
                                                action=action,
                                                image=target["identity"],
                                                code=code,
                                            )
                                        )
                                        save()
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
                            break
                except Exception as ex:
                    if error(ex) == "SOURCE_FAILURE_LIMIT_REACHED":
                        row["limitReached"] = True
                    fill(row, error(ex), action=action)
                finally:
                    driver.restore()
            if tracking:
                try:
                    guard()
                    photo["stop"] = photograph(driver, l, photo, save)
                except Exception as exc:
                    photo.update(stop="interrupted", blocker=error(exc))
        except Exception as ex:
            reason = error(ex)
            fill(
                row,
                reason,
                "skipped" if reason == "PROVIDER_UNAVAILABLE" else "blocked",
            )
            row["blocker"] = reason
        finally:
            if tracking:
                driver.release_viewport()
            if photo and photo.get("positionRestored") is False:
                unsafe = "POSITION_NOT_RESTORED"
            if row["restoration"] == "pending":
                unsafe = "RESTORE_PENDING"
            save()


def candidate_totals(driver, lanes):
    states = Counter(driver.outcomes.values())
    # Compare distinct sources within an action, ignoring destination replays.
    deliveries = {
        (a["action"], a["sha256"], a["image"]["id"])
        for lane in lanes
        for a in lane["attempts"]
        if a["state"] == "verified" and a.get("sha256")
    }
    return dict(
        discovered=len(driver.outcomes),
        pending=states["pending"],
        verified=states["verified"],
        excluded=states["excluded"],
        unresolved=states["unresolved"],
        repeatedSources=len(driver.repeated_sources),
        duplicateDeliveries=len(deliveries) - len({d[:2] for d in deliveries}),
    )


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
    completion = f"{totals['completion']:.1%}" if totals["planned"] else "n/a"
    lines = [
        f"# Mini {BUILD} · Kit {KIT} · {report['run']}",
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
            f"Completion {completion} · {totals['rejectedSources']} confirmed source failures · {totals['replacements']} replacement attempts · {totals['skipped']} skipped · {totals['blocked']} blocked",
        ]
    )
    if "candidates" in report:
        c = report["candidates"]
        lines.append(
            f"Sources · {c['discovered']} discovered · {c['pending']} pending · "
            f"{c['verified']} verified · {c['excluded']} excluded · {c['unresolved']} unresolved · "
            f"{c['repeatedSources']} seen again · {c['duplicateDeliveries']} duplicate deliveries"
        )
    for row in lanes:
        if "viewport" not in row:
            continue
        p = row["viewport"]
        counts = row["totals"]["viewport"]
        targets = []
        if p["distance"] is not None:
            targets.append(f"{p['distance']} px from top")
        if p["bottomPage"]:
            targets.append("bottom of page")
        if p["count"]:
            targets.append(f"{p['count']} screenshots")
        lines.extend([
            "",
            f"Viewport · group {row['group']} · {row['campaign']} · {p['route']}",
            f"Visible height {p.get('height', '—')} px · requested {', '.join(targets) or 'acquisition extent'} · "
            f"reached {p['reached']} px · "
            f"furthest verified edge {p['verifiedExtent']} px",
            f"{counts['successful']} verified · {counts['failed']} failed · "
            f"{counts['unresolved']} unresolved · "
            f"{p.get('blocker') or p.get('stop') or row.get('blocker') or 'not started'}",
        ])
        if p.get("nested"):
            lines.append("Coverage follows the selected nested scroll container.")
        if p.get("possibleGaps") or counts["failed"] or counts["unresolved"]:
            lines.append("Coverage may contain gaps.")
        if p.get("contentHeightChanged"):
            lines.append("Page height changed. Dynamic or virtualized content may differ.")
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
    return result_for(report)


def result_for(report):
    totals = report["totals"]
    shots = totals.get("viewport", {})
    return dict(
        run=report["run"],
        totals=totals,
        **({"candidates": report["candidates"]} if "candidates" in report else {}),
        restoration=report["restoration"],
        exports=[
            f"image-runs/{report['run']}/{name}"
            for name in ("report.json", "summary.md", "attempts.jsonl")
        ],
        blocker=report.get("blocker")
        or report.get("cleanupError")
        or (
            "RESTORE_PENDING"
            if report["restoration"] == "RESTORE_PENDING"
            else "INCOMPLETE"
            if totals["incomplete"] or any(shots.get(k) for k in ("failed", "unresolved", "interrupted"))
            else None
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
        for shot in row.get("viewport", {}).get("attempts", []):
            if shot["id"] in ids or shot["action"] != "viewport" or (
                shot["state"] == "verified" and not (
                    shot.get("outputId") and shot.get("sha256") and shot.get("proof")
                    and shot["route"] == row["viewport"]["route"]
                )
            ):
                raise ValueError("VIEWPORT_PROOF_INVALID")
            ids.add(shot["id"])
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
            if a["state"] == "verified" and not (
                a.get("recorder") == "matched"
                and a.get("outputId")
                and a.get("sha256")
                and a.get("proof")
                and a.get("route") == row["route"]
            ):
                raise ValueError("PROOF_INVALID")
        if [i for s in row["slots"] for i in s["attempts"]] != [
            a["id"] for a in row["attempts"]
        ]:
            raise ValueError("ATTEMPT_ORDER")


def run(lab, plan, notify, ticket):
    import chrome_images

    with lab.lock():
        root = lab.HOME / "image-runs"
        if plan.get("reexport"):
            run_id = json.loads((root / "latest.json").read_bytes())
            if (
                not isinstance(run_id, str)
                or Path(run_id).name != run_id
                or ".." in run_id
            ):
                raise ValueError("INVALID_RUN")
            folder = root / run_id
            data = json.loads((folder / "report.json").read_bytes())
            if data["run"] != run_id or data["plan"]["kit"] != KIT:
                raise ValueError("REPORT_IDENTITY")
            if (
                data["schema"] != "image-report/1"
                or data["totals"] != summary(data["lanes"])
                or (
                    data["plan"]["planned"] != data["totals"]["planned"]
                    or data["plan"]["build"] != BUILD
                )
            ):
                raise ValueError("REPORT_INVALID")
            if not all(
                (folder / name).is_file() for name in ("summary.md", "attempts.jsonl")
            ):
                raise ValueError("PARTIAL_EXPORT")
            validate_export(data)
            return result_for(data)
        ticket = ticket or acquire.Start()
        folder = root / ticket.run
        folder.mkdir(parents=True, mode=0o700)
        report = dict(
            schema="image-report/1",
            run=ticket.run,
            started=now(),
            plan=public(plan),
            restoration="unchanged",
            recorder=dict(state="unavailable"),
            lanes=[lane_record(l) for l in plan["lanes"]],
        )
        logged = {}
        ledger = folder / "attempts.jsonl"
        ledger.touch(mode=0o600)

        def save():
            with ledger.open("a", encoding="utf8") as f:
                for i, row in enumerate(report["lanes"]):
                    for entry in row["attempts"] + row.get("viewport", {}).get("attempts", []):
                        snapshot = json.dumps(dict(lane=i, **entry))
                        if logged.get(entry["id"]) != snapshot:
                            print(snapshot, file=f)
                            logged[entry["id"]] = snapshot
                f.flush()
                os.fsync(f.fileno())
            acquire.durable(folder / "partial.json", report)

        save()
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
            execute(plan, report, driver, save, notify)
        except (Exception, KeyboardInterrupt) as exc:
            report["blocker"] = error(exc)
            for row in report["lanes"]:
                fill(row, error(exc))
        finally:
            try:
                driver.close()
            except Exception as exc:
                report["cleanupError"] = error(exc)
                report["restoration"] = "RESTORE_PENDING"
            if driver.exhaustive:
                report["candidates"] = candidate_totals(driver, report["lanes"])
            report["ended"] = now()
            if any(l["restoration"] == "pending" for l in report["lanes"]):
                report["restoration"] = "RESTORE_PENDING"
            save()
            result = export(folder, report)
            acquire.durable(root / "latest.json", ticket.run)
        return result
