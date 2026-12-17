"""One visit per site. The planner consumes slots even when a provider is offline."""

import json, time
from uuid import uuid4
from campaigns import cap
from routes import error
from experiment import now, fill
from evidence import digest

# Prefer the scrolling document, then the scrollable ancestor under the viewport centre.
GEOMETRY = """amount=>{
 let e=document.scrollingElement;
 if(e.scrollHeight<=e.clientHeight){
  for(let n=document.elementFromPoint(innerWidth/2,innerHeight/2);n;n=n.parentElement)
   if(n.scrollHeight>n.clientHeight && /auto|scroll/.test(getComputedStyle(n).overflowY)){e=n;break}
 }
 if(amount)e.scrollBy({top:amount,behavior:'instant'});
 return {width:innerWidth,height:innerHeight,scale:devicePixelRatio,x:e.scrollLeft,y:e.scrollTop,
   nested:e!==document.scrollingElement,extent:e.scrollHeight,view:e.clientHeight,
   images:document.images.length,loading:Array.from(document.images).some(i=>{
     if(i.complete)return false;const b=i.getBoundingClientRect();return b.bottom>0&&b.top<innerHeight})}
}"""


def geometry(d):
    return d.page.evaluate(GEOMETRY, 0)


def settle(d):
    end = min(d.scan_end, time.monotonic() + d.settings["scroll_settle"])
    last = geometry(d)
    stable = 0
    while time.monotonic() < end:
        d.wait(min(0.08, end - time.monotonic()))
        g = geometry(d)
        stable = stable + 1 if last == g and not g["loading"] else 0
        last = g
        if stable >= 2:
            break
    d.check_page()
    return last


def advance(d):
    d.check_page()
    before = geometry(d)
    pixels = (
        d.settings.get("scroll_pixels")
        or d.settings["scroll_distance"] * before["view"]
    )
    d.page.evaluate(GEOMETRY, pixels)
    after = settle(d)
    delta = after["y"] - before["y"]
    return dict(
        requested=pixels,
        delta=delta,
        progress="none" if delta <= 0 else "limited" if delta + 1 < pixels else "full",
    )


def target_for(d, policy):
    if policy != "viewport":
        for candidate in d.candidates:
            if d.ui:
                from chrome_images import REPLACEABLE

                try:
                    d.locate(candidate)
                except Exception as exc:
                    if error(exc) not in REPLACEABLE:
                        raise
                    continue
            return candidate
        if policy == "image":
            raise ValueError("NO_VISIBLE_IMAGE")
    return dict(viewport=geometry(d), top=d.top)


def shoot(d, l, row, slot, save):
    from chrome_images import Input

    if d.fatal or d.outstanding:
        raise ValueError(d.fatal or "RECONCILIATION_REQUIRED")
    lane = dict(l, provider=slot["provider"])
    d.route_for(lane, row)
    slot["route"] = d.route
    if not d.ui:
        d.ui = Input(d)
    policy = d.settings["screenshot_target"]
    target = target_for(d, policy)
    d.configure("screenshot")
    entry = dict(
        schema="image-attempt/1",
        id=uuid4().hex,
        action="screenshot",
        slot=slot["index"],
        ordinal=1,
        requested=l["site"]["requested"],
        state="unknown",
        recorder="unavailable",
        mechanism="unavailable",
        provider=lane["provider"],
        targetPolicy=policy,
        branch="image" if "src" in target else "viewport",
        viewport=geometry(d),
        image=target.get("identity"),
    )

    def commit():
        d.guard()
        entry["started"] = now()
        row["attempts"].append(entry)
        slot["attempts"].append(entry["id"])
        save()

    start = time.monotonic()
    try:
        d.act(target, entry, commit)
    except Exception as e:
        if not entry.get("started"):
            raise
        entry.update(code=error(e), reconciliation="review required")
    entry["durationMs"] = round(1000 * (time.monotonic() - start))
    slot.update(
        state=entry["state"],
        reason=entry.get("code"),
        actual=entry.get("actualProvider"),
        branch=entry["branch"],
    )
    if entry["state"] == "unknown":
        d.fatal = "RECONCILIATION_REQUIRED"
    save()


def visit(d, l, row, i, diagnostics, save, notify):
    cfg = d.settings
    requested = max(len(row["slots"]), diagnostics)
    row.update(scans=0, diagnostics=0, unique=0, scrolls=0)
    last = dict(delta=0, progress="initial")
    stagnant = 0
    steps = cap(cfg.get("scroll_count", "unlimited"))
    settle(d)
    while True:
        d.guard()
        n = row["scans"]
        if time.monotonic() >= d.scan_end:
            return "SCROLL_TIMEOUT"
        if n >= cap(cfg["max_scans"]):
            return "SCAN_LIMIT"
        if n:
            if n > steps:
                return "STEP_LIMIT"
            last = advance(d)
            row["scrolls"] += 1
            if time.monotonic() >= d.scan_end:
                return "SCROLL_TIMEOUT"
        d.candidates.clear()
        d.scan()
        row.update(scans=n + 1, unique=len(d.seen))
        scan = dict(
            site=i,
            ordinal=n + 1,
            observed=now(),
            viewport=geometry(d),
            scroll=last,
            **row["discovery"],
        )
        if n == 0:
            row["initial"] = row["unique"]
        row["afterScroll"] = row["unique"] - row["initial"]
        stagnant = (
            stagnant + 1
            if n and not scan["newCandidates"] and last["delta"] <= 0
            else 0
        )
        if n < diagnostics:
            try:
                target = target_for(d, cfg["screenshot_target"])
                name = f"site-{i:04}-view-{n+1:04}.png"
                path = d.folder / name
                d.check_page()
                with path.open("xb") as f:
                    f.write(
                        d.page.screenshot(scale="css", timeout=l["view_timeout"] * 1000)
                    )
                d.check_page()
                scan.update(
                    file=name,
                    sha256=digest(path),
                    branch="image" if "src" in target else "viewport",
                )
                d.report["diagnosticCount"] += 1
                row["diagnostics"] += 1
            except Exception as exc:
                scan["diagnosticBlocker"] = error(exc)
                notify(error(exc))
        with (d.folder / "views.private.jsonl").open("a") as f:
            print(json.dumps(scan), file=f)
        if n < len(row["slots"]):
            slot = row["slots"][n]
            slot["scroll"] = last
            try:
                shoot(d, l, row, slot, save)
            except Exception as exc:
                slot.update(
                    state="unknown" if slot["attempts"] else "blocked",
                    reason=error(exc),
                )
                if d.outstanding or error(exc) in (
                    "CHOICES_CHANGED",
                    "WRITE_UNCONFIRMED",
                    "RESTORE_PENDING",
                ):
                    d.fatal = error(exc)
            notify(
                f"Site {i} slot {n+1} {slot['provider']} {slot['state']} {slot.get('reason') or ''}"
            )
            if d.fatal:
                raise ValueError(d.fatal)
        if (
            "scroll_count" not in cfg
            and n + 1 >= requested
            and row["unique"] >= l["count"]
        ):
            return "TARGET_REACHED"
        if stagnant >= cap(cfg["no_progress_limit"]):
            return "NO_PROGRESS"
        if n >= steps:
            return "STEP_LIMIT"


def execute(plan, report, d, save, notify):
    cfg = d.settings
    combined = plan["mode"] == "combined"
    remaining = plan["diagnosticPlanned"]
    deadline = d.deadline
    for i, (l, row) in enumerate(zip(plan["lanes"], report["lanes"]), 1):
        start = time.monotonic()
        d.deadline = min(deadline, start + (l["max_seconds"] or float("inf")))
        diagnostics = min(
            remaining,
            cfg["diagnostic_screenshots_per_site"] if combined else l["captures"],
        )
        remaining -= diagnostics
        row["diagnosticRequested"] = diagnostics
        for j, slot in enumerate(row["slots"]):
            slot.update(
                provider=l["rotation"][j % len(l["rotation"])],
                number=l["firstSlot"] + j + 1,
            )
        try:
            if d.fatal:
                raise ValueError(d.fatal)
            d.guard()
            d.prepare(l, row)
            row["outcome"] = visit(d, l, row, i, diagnostics, save, notify)
            fill(row, row["outcome"])
        except Exception as exc:
            row["blocker"] = error(exc)
            fill(row, error(exc))
            if error(exc) in ("PROFILE_CHANGED", "FOCUS_CHANGED", "STOPPED"):
                d.fatal = error(exc)
        row["elapsedMs"] = round((time.monotonic() - start) * 1000)
        row["diagnosticMissing"] = diagnostics - row.get("diagnostics", 0)
        if row.get("blocker") or row["diagnosticMissing"]:
            report.setdefault("blocker", row.get("blocker", "DIAGNOSTICS_INCOMPLETE"))
        notify(
            f"Site {i} {row.get('outcome',row.get('blocker'))} · {row.get('unique',0)} unique"
        )
        save()
