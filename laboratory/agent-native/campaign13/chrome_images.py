"""Chrome attachment, website discovery and observation. Only Desktop sends save gestures."""

import json
import os
from pathlib import Path
import random
import re
import time
from urllib.parse import urlsplit

import psutil
from PIL import Image
import acquire
import desktop
import evidence
import photos
from campaigns import BUILD, digest, safe
from routes import TIMES, error
from windows14 import Physical, observer, prepare
from experiment import STAGES


# A context menu opened by the browser is outside the page DOM. Use the existing
# OS observer, hit checks, exact leaf names and physical mouse/keyboard methods.
class Input(Physical):
    def __init__(self, driver):
        self.driver = driver
        self.in_menu = False
        self.orienting = True
        self.wait = driver.wait
        self.log = driver.log
        desktop.focus_verified_browser(driver.pid, driver.pid_created, driver.guard, driver.wait)
        desktop.Desktop.__init__(self, None, None, driver, driver.guard, expected_pid=driver.pid)
        if self.target[2] != driver.pid_created:
            raise ValueError("PROFILE_CHANGED")
        self.os = observer(self.target)
        self.times = {key: driver.lane[key] for key in TIMES}
        self.tick = self.times["poll_interval"]
        self.action_delay = 0 if "min_delay" in driver.lane else self.times["action_delay"]
        self.settle = self.times["ui_settle"]

    def point(self, name, xy, button="left", roles=(), **kwargs):
        # Wait before the fresh hit checks and the irreversible leaf callback.
        action = "menu-hover" if kwargs.get("hover") else "menu-select"
        self.driver.pace("right-click" if name == "resource" else action)
        if name == "resource":
            # Empty-alt images can be omitted from the accessibility tree.
            # Use the OS document hit only after a fresh DOM pixel check.
            if self.driver.locate(self.selected, verify_hit=False) != xy:
                raise ValueError("TARGET_CHANGED")
            roles = (*roles, "document", "group", "text")
        return super().point(name, xy, button, roles, **kwargs)


# currentSrc is the displayed responsive image, never infer an original from a link.
SCAN = """() => Array.from(document.images).filter(e=>{
 const b=e.getBoundingClientRect(), style=getComputedStyle(e);
 return e.complete && e.naturalWidth && b.width>=72 && b.height>=60 &&
 b.top<innerHeight && b.bottom>0 && b.right>0 && b.left<innerWidth &&
 style.visibility==='visible' && Number(style.opacity)>0 && !e.closest('[aria-hidden=true]') &&
 !/\\b(ads?|advertisement|sponsor(ed)?|logo|avatar|icon|tracking)\\b/i.test([e.alt,e.className,e.id].join(' ')) &&
 /^https?:/.test(e.currentSrc)
}).map(e=>e.currentSrc)"""
# Local visual proposals; DOM and native hit checks retain click authority.
def visual_points(png):
    import cv2
    import numpy as np

    image = cv2.imdecode(np.frombuffer(png, dtype=np.uint8), cv2.IMREAD_COLOR)
    if image is None:
        raise ValueError("VISION_DECODE_FAILED")
    h, w = image.shape[:2]
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    edges = cv2.Canny(gray, 40, 100)
    proposals = []
    step = max(48, min(96, round(min(w, h) / 10)))
    for y in range(0, h, step):
        for x in range(0, w, step):
            g = gray[y:y+step, x:x+step]
            e = edges[y:y+step, x:x+step]
            if min(g.shape) < 20:
                continue
            contrast = float(g.std())
            density = float((e > 0).mean())
            if contrast < 8 or density < .015:
                continue
            proposals.append((contrast * min(density, .25), [x + g.shape[1]//2, y + g.shape[0]//2]))
    proposals.sort(key=lambda p: p[0], reverse=True)
    return [point for _, point in proposals[:160]]


VISION_HITS = """points=>{
 const sources=new Set();
 for(const [x,y] of points){
   const e=document.elementFromPoint(x,y);
   if(!e || e.tagName!=='IMG' || !e.complete || !e.naturalWidth ||
      !/^https?:/.test(e.currentSrc)) continue;
   const b=e.getBoundingClientRect(), style=getComputedStyle(e);
   if(b.width<72 || b.height<60 || style.visibility!=='visible' ||
      Number(style.opacity)<=0 || e.closest('[aria-hidden=true]') ||
      /\\b(ads?|advertisement|sponsor(ed)?|logo|avatar|icon|tracking)\\b/i.test([e.alt,e.className,e.id].join(' '))) continue;
   sources.add(e.currentSrc);
 }
 return [...sources];
}"""


POINT = """e=>{
 const b=e.getBoundingClientRect(), style=getComputedStyle(e);
 const result={url:e.currentSrc,visible:false};
 if(!e.complete || !e.naturalWidth || !b.width || !b.height ||
    style.visibility!=='visible' || Number(style.opacity)<=0) return result;
 const l=Math.max(1,b.left), t=Math.max(1,b.top),
       r=Math.min(innerWidth-1,b.right), d=Math.min(innerHeight-1,b.bottom);
 if(r-l<4 || d-t<4) return result;
 // Try the visible center, then a grid covering the visible image.
 const fractions=[.5,.25,.75,.1,.9,.375,.625];
 for(const fy of fractions) for(const fx of fractions){
   const x=l+(r-l)*fx,y=t+(d-t)*fy;
   if(document.elementFromPoint(x,y)===e)
     return {...result,visible:true,x,y,fx:(x-b.left)/b.width,fy:(y-b.top)/b.height};
 }
 return result;
}"""


def correlate(data, op, target, action):
    if data["session"]["build"] != BUILD:
        raise ValueError("SESSION_MISMATCH")
    events = evidence.validate_session(data)
    gid = op.get("gestureId")
    if not gid:
        return {}
    rows = [r for r in events if r.get("gestureId") == gid]
    inputs = [r for r in rows if r["phase"] == "input"]
    if len(inputs) != 1:
        return {}
    gesture = inputs[0]
    if not any(
        r["phase"] == "attempt" and r.get("operationId") == op["id"] for r in rows
    ):
        return {}
    acquisitions = [
        r
        for r in rows
        if r["phase"] == "acquisition" and r.get("operationId") == op["id"]
    ]
    obs = acquisitions[0] if len(acquisitions) == 1 else gesture
    prov = obs.get("provenance", {})
    source = prov.get("sourceUrl", {})

    # Chrome's recorder uses a bounded correlation even when it redacts the URL.
    def same(value, raw):
        return value.get("url") == raw or value.get("correlation") == correlation(raw)

    matches = same(prov.get("topUrl", {}), target["top"])
    if action == "right-click":
        matches = (
            matches
            and same(source, target["src"])
            and gesture.get("sourceKind") == "image"
        )
    else:
        matches = matches and gesture.get("kind") == "screenshot"
    return dict(
        recorder="matched" if matches else "mismatch",
        provenance=prov,
        sourceKind=gesture.get("sourceKind"),
        mechanism=gesture.get("mechanism"),
        http=obs.get("http"),
        stage=obs.get("stage"),
        event=obs.get("sequence"),
        acquisitionCode=obs.get("code"),
        acquired=obs.get("state") == "acquired" if acquisitions else None,
    )


def correlation(raw):
    units = raw.encode("utf-16-le")
    h = 2166136261
    for i in range(0, min(len(units), 32768), 2):
        h = ((h ^ (units[i] + 256 * units[i + 1])) * 16777619) & 0xFFFFFFFF
    return format(h, "x")


class Driver:
    deadline = float("inf")
    pw = shelf = page = session = None
    changed_debug = False
    changed = False
    sequence = 0

    def __init__(self, lab, ticket, report, save, notify):
        self.lab, self.ticket, self.report, self.save, self.notify = (
            lab,
            ticket,
            report,
            save,
            notify,
        )
        self.pairs = {}
        self.exhaustive = report.get("plan", {}).get("exhaustive", False)
        if self.exhaustive:
            self.outcomes = {}
            self.repeated_sources = set()
        self.marker = lab.HOME / "image-restore.json"
        self._timings = {}

    def _record(self, name, elapsed):
        row = self._timings.setdefault(name, [0, 0.0])
        row[0] += 1
        row[1] += elapsed

    def log(self, *args, **kwargs):
        self.sequence += 1
        return {"sequence": self.sequence}

    def guard(self):
        if self.ticket.stop.is_set() or desktop.control_keys()[0]:
            self.ticket.stop.set()
            raise ValueError("STOPPED")
        if time.monotonic() >= self.deadline:
            raise ValueError("TIME_LIMIT")

    def wait(self, seconds):
        until = time.monotonic() + seconds
        while True:
            self.guard()
            left = until - time.monotonic()
            if left <= 0:
                return
            time.sleep(min(left, 0.15))

    def pace(self, action):
        if "min_delay" not in self.lane:
            return
        sample = self.timing_rng.uniform(self.lane["min_delay"], self.lane["max_delay"])
        event = dict(action=action, sampledSeconds=sample)
        self.row.setdefault("pacing", []).append(event)
        start = time.monotonic()
        try:
            self.wait(min(sample, max(0, self.deadline - start)))
        except (Exception, KeyboardInterrupt) as exc:
            event["interrupted"] = error(exc)
            raise
        finally:
            event["elapsedSeconds"] = time.monotonic() - start

    def call(self, operation, **params):
        t0 = time.perf_counter()
        try:
            result = self.shelf.evaluate(
                """async msg=>Promise.race([chrome.runtime.sendMessage(msg),
                new Promise((_,reject)=>setTimeout(()=>reject(Error('TIMEOUT')),15000))])""",
                dict(version=1, operation=operation, params=params),
            )
            if not result["ok"]:
                raise ValueError(result["code"])
            return result["value"]
        finally:
            self._record(f"call:{operation}", time.perf_counter() - t0)

    def recording(self, action):
        response = self.shelf.evaluate(
            "m=>chrome.runtime.sendMessage(m)",
            dict(
                channel="mini-settings-v1",
                action=action,
                options=dict(mode="heavy", name=self.ticket.run),
            ),
        )
        if response.get("error"):
            raise ValueError(response["error"])
        return response["value"]

    def start(self, plan):
        from playwright.sync_api import sync_playwright

        prepare()
        prior = self.lab.HOME / "restore.json"
        if (
            self.marker.exists()
            or prior.exists()
            and not json.loads(prior.read_bytes()).get("resolved")
        ):
            raise ValueError("RESTORE_PENDING")
        raw = os.environ.get("REDOWN_USER_DATA_DIR")
        if not raw or not Path(raw).is_absolute():
            raise ValueError("DEDICATED_PROFILE_REQUIRED")
        profile = Path(raw).resolve()
        self.profile = profile
        first = plan["lanes"][0]
        self.deadline = time.monotonic() + (plan["totalSeconds"] or float("inf"))
        self.wait(first["delay"])
        self.first_group = first["group"]
        self.continuous = plan.get("continuous", False)
        self.prepared_lane = None
        end = min(self.deadline, time.monotonic() + first["timeout"])
        while True:
            try:
                port, path = (profile / "DevToolsActivePort").read_text().splitlines()
                if (
                    not re.fullmatch(r"/devtools/browser/[\w-]+", path)
                    or not 0 < int(port) < 65536
                ):
                    raise ValueError("DEBUG_ENDPOINT_INVALID")
                break
            except OSError:
                if time.monotonic() >= end:
                    raise ValueError("PROFILE_ENDPOINT_UNAVAILABLE")
                self.wait(0.2)
        self.pw = sync_playwright().start()
        b = self.pw.chromium.connect_over_cdp(
            f"ws://127.0.0.1:{port}{path}",
            no_defaults=True,
            timeout=max(1, (end - time.monotonic()) * 1000),
        )
        self.report["chrome"] = b.version
        if len(b.contexts) != 1:
            raise ValueError("PROFILE_AMBIGUOUS")
        self.context = b.contexts[0]
        system = b.new_browser_cdp_session()
        self.pid = next(
            r["id"]
            for r in system.send("SystemInfo.getProcessInfo")["processInfo"]
            if r["type"] == "browser"
        )
        process = psutil.Process(self.pid)
        self.pid_created = process.create_time()
        opts = process.cmdline()
        if not any(
            a.startswith("--user-data-dir=")
            and Path(a.split("=", 1)[1]).resolve() == profile
            for a in opts
        ):
            raise ValueError("PROFILE_MISMATCH")
        expected = os.getenv("REDOWN_PROFILE_DIRECTORY")
        if expected and "--profile-directory=" + expected not in opts:
            raise ValueError("PROFILE_MISMATCH")
        self.shelf = self.context.new_page()
        self.shelf.goto(
            "chrome-extension://" + self.lab.IDENTITY + "/shelf.html",
            timeout=first["shelf_timeout"] * 1000,
        )
        receipt = json.loads(acquire.receipt(self.lab).read_bytes())
        verified = self.shelf.evaluate(
            """async rows=>{
          for(const row of rows){
            const buf=await (await fetch(chrome.runtime.getURL(row.path))).arrayBuffer();
            const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buf)),
              b=>b.toString(16).padStart(2,'0')).join('');
            if(hash!==row.sha256)return false;
          } return true;
        }""",
            receipt["members"],
        )
        state = self.call("status")
        if not verified or state["version"] != BUILD:
            raise ValueError("INSTALLED_BUILD_MISMATCH")
        self.report["installedVerified"] = True
        self.report["readyRoutes"] = [p["id"] for p in state["positions"] if p["ready"]]
        self.report["providerStates"] = {
            key: state[key]["state"] for key in ("google", "dropbox", "onedrive")
        }
        self.save()

    def begin_recording(self, state):
        if self.session or self.report["recorder"].get("reason"):
            return
        try:
            if not state["debug"]:
                self.call("debug.set", enabled=True, confirmed=True)
                self.changed_debug = True
            self.session = self.recording("start")["current"]["sessionId"]
            self.report["recorder"] = dict(state="recording", session=self.session)
        except Exception as exc:
            self.report["recorder"]["reason"] = error(exc)

    def events(self):
        if not self.session:
            return None
        status = self.recording("status")
        session = next(s for s in status["reports"] if s["sessionId"] == self.session)
        self.report["recorder"].update(
            gaps=session["gaps"], events=session["count"], state=session["state"]
        )
        return self.shelf.evaluate(
            """async s=>JSON.parse(await (await (await import(
          chrome.runtime.getURL('recorder.mjs'))).exportReport(s,'json')).text())""",
            session,
        )

    def prepare(self, l, row):
        previous, self.prepared_lane = self.prepared_lane, None
        self.lane, self.row = l, row
        if "min_delay" in l:
            self.timing_rng = random.Random(f"pacing:{l['seed']}")
        if self.first_group != l["group"]:
            self.first_group = l["group"]
            self.wait(l["delay"])
        self.changed = False
        state = self.call("status")
        positions = [
            p
            for p in state["positions"]
            if p["provider"] == l["provider"] and p["ready"]
        ]
        if not positions:
            raise ValueError("PROVIDER_UNAVAILABLE")
        route = l.get("route", positions[-1]["id"])
        if route not in [p["id"] for p in positions]:
            raise ValueError("ROUTE_UNAVAILABLE")
        row["route"] = route
        self.route = route
        self.begin_recording(state)
        self.manual = l["navigation"] == "manual"
        self.shelf.set_default_timeout(l["shelf_timeout"] * 1000)
        self.inventory = {}
        if l["site"]["mode"] == "photo-v2" and not l.get("viewport_screenshots"):
            site = photos.resolve(self.lab.HOME, "photo-v2")
            catalog = photos.verify(self.log, self.guard, site=site)
            photos.check_site(site, site["releaseSha256"])
            row["release"] = site["releaseSha256"]
            for photo in catalog:
                for kind in ("original", "thumbnail"):
                    rep = photos.representation(photo, kind, site)
                    self.inventory[rep["url"]] = rep
        reuse = (
            self.continuous
            and previous is not None
            and previous["_url"] == l["_url"]
            and not self.page.is_closed()
        )
        if reuse:
            self.page.set_default_timeout(l["view_timeout"] * 1000)
            self.page.bring_to_front()
        else:
            self._open_page(l, row)
        self._prepare_input(row)
        self._last_located = None
        if reuse:
            self.check_page()
            if previous["format"] != l["format"]:
                # Rescan pending images under the new filter at the current position.
                if self.exhaustive:
                    self.candidates.extend(self.deferred)
                    self.deferred.clear()
                self.seen.difference_update(t["src"] for t in self.candidates)
                self.candidates.clear()
                self.initial_scan_done = False
            self.prepared_lane = l
            return
        self.candidates = []
        if self.exhaustive:
            self.deferred = []
            self.rescan_due = False
        self.seen = set()
        self.vision_disabled = False
        self.scan_count = 0
        self.discovery_rejections = {}
        self.rng = random.Random(l["seed"])
        # Dynamic websites may change their feed between provider runs.
        # Default to independent targets; exact cross-provider pairing is
        # opt-in for controlled comparisons only.
        self.key = (l["group"], l["_url"], l["seed"])
        if os.environ.get("REDOWN_PAIR_IMAGES") != "1":
            self.key += (l["campaign"], l["provider"], self.route)
        self.initial_scan_done = False
        self.visited_pages = {self.top}
        self._doc_cache = None
        self.prepared_lane = l

    def _open_page(self, l, row):
        if self.page and not self.page.is_closed():
            self.page.close()
        self.page = self.context.new_page()
        self.page.set_default_timeout(l["view_timeout"] * 1000)
        self.page.bring_to_front()
        for retry in range(l["max_retries"] + 1):
            self.guard()
            self.pace("navigate")
            try:
                response = self.page.goto(
                    l["_url"],
                    wait_until="domcontentloaded",
                    timeout=1000
                    * min(l["readiness_timeout"], self.deadline - time.monotonic()),
                )
                if response and not response.ok:
                    row["siteHttp"] = response.status
                    raise ValueError("SITE_HTTP_ERROR")
                break
            except Exception as e:
                if retry == l["max_retries"] or isinstance(e, ValueError):
                    raise
                self.wait(l["retry"])
        self.wait(l["ui_settle"])
        if self.inventory:
            for name in ("Images", "All formats"):
                button = self.page.get_by_role("button", name=name, exact=True)
                button.wait_for(state="visible", timeout=l["view_timeout"] * 1000)
                if button.get_attribute("aria-pressed") != "true":
                    self.pace("filter-click")
                    button.click()
        self.top = self.page.url
        self.document = self.page.evaluate("performance.timeOrigin")
        if not self.top.startswith(("http://", "https://")):
            raise ValueError("SITE_UNAVAILABLE")

    def _prepare_input(self, row):
        row["actualTop"] = safe(self.top)
        self.ui = Input(self)
        orig_nodes = self.ui.nodes
        orig_hit = self.ui.os.hit

        def timed_nodes(*args, **kwargs):
            t0 = time.perf_counter()
            try:
                return orig_nodes(*args, **kwargs)
            finally:
                self._record("a11y.nodes", time.perf_counter() - t0)

        def timed_hit(*args, **kwargs):
            t0 = time.perf_counter()
            try:
                return orig_hit(*args, **kwargs)
            finally:
                self._record("a11y.hit", time.perf_counter() - t0)

        self.ui.nodes = timed_nodes
        self.ui.os.hit = timed_hit
        if self.ui.target[1] != self.pid:
            raise ValueError("PROFILE_CHANGED")

    def check_page(self):
        self.ui.focus()
        if self.top != self.page.url or not self.page.evaluate(
            "t=>performance.timeOrigin===t && document.visibilityState==='visible'",
            self.document,
        ):
            raise ValueError("DOCUMENT_CHANGED")

    @staticmethod
    def choices(state, kind):
        return {
            p["id"]: p["enabled"]
            for p in state["positions" if kind == "menu" else "screenshotPositions"]
        }

    def write(self, key, enabled):
        state = self.call("status")
        if self.choices(state, self.kind) != self.expected:
            raise ValueError("CHOICES_CHANGED")
        cfg = state["config"][self.kind]
        params = dict(
            kind=self.kind,
            provider=acquire.ROUTES[key].provider,
            id=key,
            enabled=enabled,
            revision=cfg["revision"],
            confirmed=True,
        )
        if self.kind == "screenshot":
            params.update(choiceRevision=cfg["choiceRevision"])
        self.call("destinations.set", **params)
        self.expected[key] = enabled
        if self.choices(self.call("status"), self.kind) != self.expected:
            raise ValueError("WRITE_UNCONFIRMED")

    def configure(self, action):
        state = self.call("status")
        self.kind = kind = "menu" if action == "right-click" else "screenshot"
        if kind == "screenshot":
            if not state["config"][kind]["providerDefaults"]:
                raise ValueError("IMPORTED_RULES")
            if not any(a["shortcut"] == "Alt+Q" for a in state["assignments"]):
                raise ValueError("SHORTCUT_UNAVAILABLE")
        self.original = self.choices(state, kind)
        if action == "viewport" and self.route not in self.original:
            raise ValueError("ROUTE_UNAVAILABLE")
        self.expected = self.original.copy()
        desired = (
            dict(self.original)
            if kind == "menu"
            else dict.fromkeys(self.original, False)
        )
        desired[self.route] = True
        if desired != self.original:
            if state["config"][kind].get("preview"):
                raise ValueError("PREVIEW_PENDING")
            acquire.durable(
                self.marker,
                dict(
                    run=self.ticket.run,
                    kind=kind,
                    original=self.original,
                    desired=desired,
                ),
            )
            self.changed = True
            self.row["restoration"] = "pending"
            for key, v in desired.items():
                if self.expected[key] != v:
                    self.guard()
                    self.write(key, v)
            self.wait(self.lane["settings_settle"])
        if kind == "menu":
            self.call("menu.reconcile")
        self.ready()

    def ready(self):
        t0 = time.perf_counter()
        try:
            state = self.call("status")
            if self.choices(state, self.kind) != self.expected:
                raise ValueError("CHOICES_CHANGED")
            if not any(p["id"] == self.route and p["ready"] for p in state["positions"]):
                raise ValueError("PROVIDER_UNAVAILABLE")
            self.enabled = state["config"]["menu"]["topology"] or []
            if self.kind == "menu" and self.route not in self.enabled:
                raise ValueError("MENU_PENDING")
            if self.kind == "screenshot" and (
                not state["config"]["screenshot"]["providerDefaults"]
                or not any(a["shortcut"] == "Alt+Q" for a in state["assignments"])
            ):
                raise ValueError("SCREENSHOT_ROUTE_CHANGED")
            return {r["id"] for r in state["operations"]}
        finally:
            self._record("Driver.ready", time.perf_counter() - t0)

    def restore(self):
        if not self.changed:
            return
        for key, v in self.original.items():
            if self.expected[key] != v:
                self.write(key, v)
        state = self.call("status")
        if self.choices(state, self.kind) != self.original:
            raise ValueError("RESTORE_PENDING")
        self.row["restoration"] = "verified"
        self.report["restoration"] = "verified"
        self.marker.unlink()
        self.changed = False

    def scan(self, new_view=False):
        self.check_page()
        batch = []
        vision = []
        if not self.manual and not self.vision_disabled:
            try:
                png = self.page.screenshot(type="png", scale="css", timeout=3000)
                points = visual_points(png)
                self.check_page()
                vision = self.page.main_frame.evaluate(VISION_HITS, points)
            except Exception as exc:
                self.vision_disabled = True
                self.notify("Vision unavailable; continuing DOM discovery: " + type(exc).__name__)
        self.check_page()
        self.scan_count += 1
        observed = 0
        for frame in self.page.frames:
            try:
                sources = frame.evaluate(SCAN)
                if frame == self.page.main_frame:
                    sources = list(dict.fromkeys(sources + vision))
                observed += len(sources)
                for src in sources:
                    if self.exhaustive:
                        source_id = digest(src)
                        if source_id in self.outcomes:
                            self.repeated_sources.add(source_id)
                        else:
                            self.outcomes[source_id] = "excluded"
                    if src in self.seen or self.inventory and src not in self.inventory:
                        continue
                    if self.lane["format"] != "all":
                        ext = urlsplit(src).path.rsplit(".", 1)[-1].lower()
                        if ("jpeg" if ext == "jpg" else ext) != self.lane["format"]:
                            continue
                    self.seen.add(src)
                    if self.exhaustive and self.outcomes[source_id] == "excluded":
                        self.outcomes[source_id] = "pending"
                    batch.append(
                        dict(
                            src=src,
                            frame=frame,
                            top=self.top,
                            host=frame.url,
                            identity=dict(
                                id=source_id if self.exhaustive else digest(src),
                                displayed=safe(src),
                                host=safe(frame.url),
                                frame=safe(
                                    frame.url if frame != self.page.main_frame else None
                                ),
                            ),
                        )
                    )
            except Exception as exc:
                self.notify("Image frame scan failed: " + type(exc).__name__)
                continue
        if not self.lane["sequential"]:
            self.rng.shuffle(batch)
            visible = set(vision)
            batch.sort(key=lambda target: target["src"] not in visible)
        self.candidates.extend(batch)
        if self.exhaustive:
            self.rescan_due = new_view or bool(batch)
        self.row["discovery"] = dict(scans=self.scan_count, visualMatches=len(vision),
                                     domObserved=observed, newCandidates=len(batch),
                                     rejected=dict(self.discovery_rejections))
        if self.scan_count <= 3 or batch or self.scan_count % 5 == 0:
            self.notify(f"Discovery {self.scan_count}: vision={len(vision)}, images={observed}, new={len(batch)}")
        return len(batch)

    def locate(self, target, scroll=False, verify_hit=True):
        t0 = time.perf_counter()
        try:
            return self._locate_impl(target, scroll, verify_hit)
        finally:
            self._record("Driver.locate", time.perf_counter() - t0)

    def _locate_impl(self, target, scroll=False, verify_hit=True):
        self.check_page()
        frame = target["frame"]
        if frame.url != target["host"]:
            raise ValueError("FRAME_CHANGED")
        handle = frame.evaluate_handle(
            "src=>{const point=(" + POINT + ");"
            "const matches=Array.from(document.images).filter(i=>i.currentSrc===src);"
            "return matches.find(i=>point(i).visible)||matches.find(i=>i.getClientRects().length);}",
            target["src"],
        ).as_element()
        if not handle:
            raise ValueError("IMAGE_CHANGED")
        try:
            check = handle.evaluate(POINT)
            reposition = scroll and not check["visible"]
            if reposition:
                if self.exhaustive:
                    before = handle.bounding_box()
                self.pace("scroll-to-image")
                handle.scroll_into_view_if_needed(
                    timeout=self.lane["view_timeout"] * 1000
                )
                self.wait(self.lane["ui_settle"])
                check = handle.evaluate(POINT)
            b = handle.bounding_box()
            if self.exhaustive and reposition and before != b:
                self.rescan_due = True
            if not b or not check["visible"] or check["url"] != target["src"]:
                raise ValueError("TARGET_CHANGED")
            x = b["x"] + b["width"] * check["fx"]
            y = b["y"] + b["height"] * check["fy"]
            # Also check overlays in ancestors of a nested document.
            current = frame
            while current.parent_frame:
                container = current.frame_element()
                parent = current.parent_frame
                ancestor = (
                    parent.frame_element().bounding_box()
                    if parent.parent_frame
                    else {"x": 0, "y": 0}
                )
                if not container.evaluate(
                    "(e,p)=>document.elementFromPoint(...p)===e",
                    [x - ancestor["x"], y - ancestor["y"]],
                ):
                    raise ValueError("FRAME_OCCLUDED")
                current = parent
            dims = self.page.evaluate(
                "()=>[innerWidth,innerHeight,devicePixelRatio,screenX,screenY,outerWidth,outerHeight]"
            )
            w, h, scale, sx, sy, ow, oh = dims
            if not (0 < x < w and 0 < y < h):
                raise ValueError("TARGET_OUTSIDE")
            # The content rectangle excludes Chrome UI and matches the actual viewport.
            cache_key = (self.ui.target, w, h, scale, sx, sy, ow, oh)
            if self._doc_cache and self._doc_cache[0] == cache_key:
                left, top = self._doc_cache[1]
            else:
                docs = [
                    n.box
                    for n in self.ui.nodes("window")
                    if n.role == "document"
                    and not n.offscreen
                    and abs(n.box[2] - n.box[0] - w * scale) <= 3
                    and abs(n.box[3] - n.box[1] - h * scale) <= 3
                ]
                if len(docs) == 1:
                    left, top = docs[0][:2]
                    self._doc_cache = (cache_key, (left, top))
                else:
                    left, top = (
                        (sx + (ow - w) / 2) * scale,
                        (sy + oh - h - (ow - w) / 2) * scale,
                    )
                    self._doc_cache = None
            xy = round(left + x * scale), round(top + y * scale)
            if not self.ui.in_menu:
                if verify_hit:
                    self.ui.os.hit(*xy, ("image", "link", "document", "group", "text"))
                self.image_anchor = (frame, target["src"], (check["x"], check["y"]),
                                     frame.evaluate("()=>performance.timeOrigin"))
            return xy
        finally:
            handle.dispose()

    def selected_target(self, target):
        # A failed locate or an interrupted gesture must still have an outcome.
        if self.exhaustive:
            key = target["identity"]["id"]
            if self.outcomes[key] != "verified":
                self.outcomes[key] = "unresolved"
        return target

    def candidate(self, index):
        # Continuous lanes consume the next image instead of replaying paired targets.
        paired = [] if self.continuous else self.pairs.setdefault(self.key, [])
        if self.manual:
            self.notify("Point at the next distinct image in Chrome and hold F9")
            end = time.monotonic() + self.lane["readiness_timeout"]
            while desktop.control_keys()[1]:
                self.wait(0.1)
            while not desktop.control_keys()[1]:
                if time.monotonic() >= end:
                    raise ValueError("MANUAL_TIMEOUT")
                self.wait(0.1)
            self.scan()
            x, y = self.ui.gui.position()

            def distance(t):
                try:
                    px, py = self.locate(t)
                    return abs(x - px) + abs(y - py)
                except Exception:
                    return float("inf")

            self.candidates.sort(key=distance)
            if not self.candidates or distance(self.candidates[0]) > 48:
                raise ValueError("POINT_AT_IMAGE_CENTER")
            return self.selected_target(self.candidates.pop(0))
        while True:
            self.guard()
            if index < len(paired):
                target = next(
                    (t for t in self.candidates if t["src"] == paired[index]), None
                )
            else:
                target = self.candidates[0] if self.candidates else None
            recovering = False
            if target:
                self.candidates.remove(target)
            elif self.exhaustive and self.initial_scan_done:
                if self.rescan_due:
                    if self.scan():
                        self.stagnant_scrolls = 0
                    continue
                if self.deferred and index >= len(paired):
                    target = self.deferred.pop(0)
                    recovering = True
            if target:
                self.selected_target(target)
                try:
                    # Delay scroll-into-view recovery until visible work is drained.
                    scroll = not self.exhaustive or recovering or index < len(paired)
                    xy = self.locate(target, scroll, verify_hit=False)
                except Exception as exc:
                    code = error(exc)
                    if code in ("STOPPED", "TIME_LIMIT"):
                        raise
                    if not scroll and code in ("TARGET_CHANGED", "IMAGE_CHANGED"):
                        self.deferred.append(target)
                        continue
                    self.discovery_rejections[code] = self.discovery_rejections.get(code, 0) + 1
                    self.row.setdefault("discovery", {})["rejected"] = dict(self.discovery_rejections)
                    if self.discovery_rejections[code] <= 2:
                        self.notify("Image candidate rejected before click: " + code)
                    if index < len(paired):
                        raise ValueError("PAIRED_TARGET_CHANGED")
                    continue
                if index >= len(paired):
                    paired.append(target["src"])
                self._last_located = (target["src"], target["host"], self.document, xy, self.image_anchor)
                return target
            if not self.initial_scan_done:
                self.initial_scan_done = True
                self.stagnant_scrolls = 0
                self.scan(new_view=True)
                continue
            moved = self.scroll_step()
            new_count = self.scan(new_view=moved)
            if moved or new_count > 0:
                self.stagnant_scrolls = 0
                continue
            self.stagnant_scrolls = getattr(self, "stagnant_scrolls", 0) + 1
            if self.stagnant_scrolls < 2:
                continue
            if self.continue_discovery(self.lane.get("continuation", "none")):
                self.stagnant_scrolls = 0
                self.scan(new_view=True)
                continue
            if index < len(paired):
                raise ValueError("PAIRED_TARGET_UNAVAILABLE")
            return None

    def track_viewport(self):
        self.check_page()
        # Keep the handle in this document's execution context. A navigation
        # invalidates it even if acquisition follows a same-URL pagination link.
        self.viewport = self.page.evaluate_handle("""() => {
            const root = document.scrollingElement || document.documentElement;
            let el = root, furthest = 0;
            function visible(e) {
                if (e === root) return {height: root.clientHeight, inset: 0};
                const r = e.getBoundingClientRect(), top = r.top + e.clientTop;
                const inset = Math.max(0, -top);
                return {height: Math.min(e.clientHeight, innerHeight - top) - inset, inset};
            }
            if (root.scrollHeight <= root.clientHeight + 1) {
                let area = 0;
                for (const e of document.querySelectorAll('*')) {
                    if (e.scrollHeight <= e.clientHeight + 1 ||
                        !/(auto|scroll)/.test(getComputedStyle(e).overflowY)) continue;
                    const r = e.getBoundingClientRect();
                    const size = visible(e).height *
                        Math.max(0, Math.min(innerWidth, r.right) - Math.max(0, r.left));
                    if (size > area) { area = size; el = e; }
                }
            }
            function measure() {
                if (!el.isConnected) return null;
                const {height, inset} = visible(el);
                const top = el.scrollTop + inset;
                furthest = Math.max(furthest, top + height);
                return {top, height, position: el.scrollTop, furthest,
                        size: el.scrollHeight, nested: el !== root,
                        bottom: el.scrollTop + el.clientHeight >= el.scrollHeight - 1};
            }
            function track(event) {
                const target = event.target === document ? root : event.target;
                if (target !== root && target !== el && target.scrollTop > 0 &&
                    (target.dataset?.redownScrollTarget === '1' ||
                     (el === root && root.scrollHeight <= root.clientHeight + 1))) {
                    el = target;
                    furthest = 0;
                }
                if (target === el) measure();
            }
            measure();
            document.addEventListener('scroll', track, true);
            return (position, freeze) => {
                if (freeze) document.removeEventListener('scroll', track, true);
                if (position !== null && el.isConnected)
                    el.scrollTo({top: position, behavior: 'instant'});
                return measure();
            };
        }""")

    def view(self, position=None, freeze=False, *, restoring=False):
        if position is not None and not restoring:
            self.pace("viewport-scroll")
        self.guard()
        self.check_page()
        try:
            current = self.viewport.evaluate(
                "(read, args) => read(...args)", [position, freeze]
            )
        except Exception as exc:
            raise ValueError("DOCUMENT_CHANGED") from exc
        if not current or current["height"] <= 0:
            raise ValueError("SCROLL_CONTAINER_UNAVAILABLE")
        if position is not None:
            self.settle_scroll()
            return self.view()
        return current

    def release_viewport(self):
        try:
            self.viewport.evaluate("read => read(null, true)")
        except Exception:
            pass  # The document may already have been destroyed.
        finally:
            self.viewport.dispose()

    def settle_scroll(self):
        delay = self.lane.get("scroll_delay")
        self.wait(delay if delay is not None else max(0.25, self.lane["ui_settle"]))

    def scroll_step(self):
        self.pace("scroll")
        distance = self.lane.get("scroll_distance")
        before = self.page.evaluate(
            """dist => {
                const dy = dist || Math.max(1, Math.round(window.innerHeight * 0.72));
                const state = {
                    winY: window.scrollY,
                    winH: document.documentElement ? document.documentElement.scrollHeight : 0,
                    nested: false,
                    nestTop: 0,
                    nestH: 0,
                };
                window.scrollBy(0, dy);
                if (window.scrollY === state.winY) {
                    let best = null;
                    let bestArea = 0;
                    for (const el of document.querySelectorAll('*')) {
                        const style = getComputedStyle(el);
                        if (!/(auto|scroll)/.test(style.overflowY)) continue;
                        if (el.scrollHeight <= el.clientHeight + 2) continue;
                        if (el.scrollTop + el.clientHeight >= el.scrollHeight - 1) continue;
                        const rect = el.getBoundingClientRect();
                        const area = rect.width * rect.height;
                        if (area > bestArea) {
                            bestArea = area;
                            best = el;
                        }
                    }
                    if (best) {
                        state.nested = true;
                        state.nestTop = best.scrollTop;
                        state.nestH = best.scrollHeight;
                        best.dataset.redownScrollTarget = '1';
                        best.scrollTop += dy;
                    }
                }
                return state;
            }""",
            distance,
        )
        self.settle_scroll()
        return bool(
            self.page.evaluate(
                """before => {
                    const winH = document.documentElement ? document.documentElement.scrollHeight : 0;
                    if (window.scrollY !== before.winY || winH > before.winH) return true;
                    if (before.nested) {
                        const el = document.querySelector('[data-redown-scroll-target="1"]');
                        if (el) {
                            delete el.dataset.redownScrollTarget;
                            return el.scrollTop !== before.nestTop || el.scrollHeight > before.nestH;
                        }
                    }
                    return false;
                }""",
                before,
            )
        )

    def continue_discovery(self, mode):
        if mode == "none":
            return False
        kinds = ["load-more", "next-page"] if mode == "auto" else [mode]
        for kind in kinds:
            paced = "min_delay" in self.lane
            evaluate = self.page.evaluate_handle if paced else self.page.evaluate
            clicked = evaluate(
                """([kind, paced]) => {
                    const re = kind === 'load-more'
                        ? /\\b(load\\s*more|show\\s*more|more\\s*results|view\\s*more|see\\s*more)\\b/i
                        : /\\b(next(\\s*page)?|older)\\b|^[›»]$/i;
                    const candidates = Array.from(document.querySelectorAll(
                        'button, a, [role="button"], [role="link"]'
                    ));
                    for (const el of candidates) {
                        if (el.disabled || el.getAttribute('aria-disabled') === 'true') continue;
                        const rect = el.getBoundingClientRect();
                        const style = getComputedStyle(el);
                        if (rect.width < 8 || rect.height < 8 || style.visibility !== 'visible' || Number(style.opacity) <= 0) continue;
                        const label = (el.innerText || el.getAttribute('aria-label') || '').trim();
                        const isNextRel = kind === 'next-page' && el.getAttribute('rel') === 'next';
                        if (isNextRel || re.test(label)) {
                            if (paced) return el;
                            el.scrollIntoView({block: 'center'});
                            el.click();
                            return true;
                        }
                    }
                    return false;
                }""",
                [kind, paced],
            )
            if paced:
                # No sample for an unsuccessful continuation lookup.
                try:
                    if not clicked.as_element():
                        continue
                    self.pace("continuation-scroll")
                    clicked.evaluate("el => el.scrollIntoView({block:'center'})")
                    self.pace(kind)
                    clicked.evaluate("el => el.click()")
                finally:
                    clicked.dispose()
            if clicked:
                self.settle_scroll()
                new_url = self.page.url
                if new_url != self.top:
                    if new_url in self.visited_pages:
                        return False
                    self.visited_pages.add(new_url)
                    self.top = new_url
                    self.document = self.page.evaluate("performance.timeOrigin")
                return True
        return False

    def act(self, target, entry, commit):
        lane = self.lane
        rc = entry["action"] == "right-click"
        cached = self._last_located
        self._last_located = None
        if target is None:
            self.wait(lane["screenshot_settle"])
        elif cached and cached[:3] == (target["src"], target["host"], self.document):
            xy, self.image_anchor = cached[3], cached[4]
        else:
            xy = self.locate(target, True, verify_hit=not rc)
        if not rc and target is not None:
            self.wait(lane["screenshot_settle"])
            if self.locate(target, verify_hit=False) != xy:
                raise ValueError("LAYOUT_CHANGED")
        before = self.ready()

        # Before opening the native menu we already verified the physical
        # resource click. Native popup accessibility geometry can differ from
        # the page geometry; do not remap the original screen point afterward.
        anchor = self.image_anchor if rc else None

        def authorize():
            if self.ready() != before:
                raise ValueError("OPERATIONS_CHANGED")
            if rc:
                self.check_page()
                frame, src, point, document = anchor
                if frame.url != target["host"] or not frame.evaluate(
                    """a=>{const e=document.elementFromPoint(...a.point);
                    return performance.timeOrigin===a.document && e &&
                    e.tagName==='IMG' && e.complete && e.currentSrc===a.src;}""",
                    dict(point=point, document=document, src=src),
                ):
                    raise ValueError("IMAGE_ANCHOR_CHANGED")
                # Physical.point has freshly validated the exact enabled leaf
                # and its native popup before invoking this callback.
            elif target is None:
                view = self.view()
                if view["top"] != entry["top"] or view["height"] != entry["height"]:
                    raise ValueError("LAYOUT_CHANGED")
            elif self.locate(target) != xy:
                raise ValueError("LAYOUT_CHANGED")
            if target is not None:
                entry["point"] = xy
            entry.update(actualTop=safe(self.top), route=self.route)
            commit()

        if rc:
            x, y = xy
            self.ui.selected = target
            t0 = time.perf_counter()
            try:
                self.ui.native_photo(
                    dict(viewport=(0, 0), card=(x - 1, y - 1, x + 1, y + 1)),
                    self.route,
                    self.enabled,
                    authorize,
                )
            finally:
                self._record("dispatch.right-click", time.perf_counter() - t0)
        else:
            self.pace("viewport-shortcut" if target is None else "screenshot-shortcut")
            self.ui.os.key_safe()
            authorize()
            if target is None:
                # Persisting the attempt can take time on long runs.
                self.guard()
                self.check_page()
            t0 = time.perf_counter()
            try:
                self.ui.key("screenshot", "alt+q")
            finally:
                self._record("dispatch.screenshot", time.perf_counter() - t0)
        end = min(self.deadline, time.monotonic() + lane["history_timeout"])
        extensionKind = "native" if rc else "screenshot"
        op = None
        checked_denial = False
        denial_check = time.monotonic() + 1
        poll_t0 = time.perf_counter()
        try:
            while True:
                rows = [r for r in self.call("operations.list") if r["id"] not in before]
                if len(rows) > 1 or rows and rows[0]["kind"] != extensionKind:
                    raise ValueError("OPERATION_AMBIGUOUS")
                if rows:
                    op = rows[0]
                    entry.update(operationId=op["id"], gestureId=op.get("gestureId"))
                    if op["state"] in ("complete", "failed", "rejected", "partial"):
                        break
                if time.monotonic() >= end:
                    settled = [
                        r
                        for r in self.call("operations.reconcile")
                        if r["id"] not in before
                    ]
                    if (
                        len(settled) == 1
                        and settled[0]["kind"] == extensionKind
                        and settled[0]["state"] in ("complete", "failed", "rejected")
                    ):
                        op = settled[0]
                        entry.update(operationId=op["id"], gestureId=op.get("gestureId"))
                        break
                    entry["reconciliation"] = "pending after refresh"
                    raise ValueError("OBSERVATION_TIMEOUT")
                time.sleep(min(lane["poll_interval"], max(0, end - time.monotonic())))
                if self.ticket.stop.is_set() or desktop.control_keys()[0]:
                    self.ticket.stop.set()
                    end = time.monotonic()
        finally:
            self._record("operation.poll", time.perf_counter() - poll_t0)
        entry.update(
            journal=op["state"], code=op["code"], stage=op.get("stage", "delivery")
        )
        matched = entry.get("recorder") == "matched"
        if op["state"] == "rejected" and not op["outputs"]:
            entry.update(
                state="failed",
                sourceRejected=bool(
                    rc
                    and matched
                    and op.get("stage") in STAGES
                    and op["stage"] == entry.get("stage")
                    and op["code"] == entry.get("acquisitionCode")
                    and (op["code"] or "").startswith("SOURCE_")
                ),
            )
            return
        if len(op["outputs"]) != 1:
            raise ValueError("OUTPUT_AMBIGUOUS")
        out = op["outputs"][0]
        provider = acquire.ROUTES[self.route].provider if target is None else lane["provider"]
        if out["position"] != self.route or out["provider"] != provider:
            raise ValueError("DESTINATION_MISMATCH")
        entry.update(
            sha256=out["sha256"],
            bytes=out["bytes"],
            proof=out["evidence"],
            outputId=out["id"],
            deliveryStage=out.get("providerStage", "delivery"),
        )
        if out["state"] != "complete":
            entry.update(state="failed", code=out["code"])
            return
        if rc and self.inventory:
            rep = self.inventory[target["src"]]
            entry.update(inventoryId=rep["id"], representation=rep["kind"])
            if out["sha256"] != rep["sha256"]:
                entry.update(state="failed", code="INVENTORY_MISMATCH")
                return
        if provider == "local":
            if not out["targetMatches"] or not out["actualBasename"]:
                raise ValueError("LOCAL_PATH_UNCONFIRMED")
            base = Path(
                os.environ.get("REDOWN_DOWNLOADS")
                or self.lab.config().get("downloads")
                or acquire.downloads()
            )
            path = base / acquire.ROUTES[self.route].parent / out["actualBasename"]
            until = time.monotonic() + lane["output_timeout"]
            while not path.is_file() and time.monotonic() < until:
                self.wait(lane["poll_interval"])
            if (
                not path.is_file()
                or path.is_symlink()
                or not path.resolve().is_relative_to(base.resolve())
                or path.stat().st_size != out["bytes"]
                or evidence.digest(path) != out["sha256"]
            ):
                raise ValueError("LOCAL_PROOF_UNAVAILABLE")
            if not rc:
                with Image.open(path) as image:
                    entry.update(dimensions=list(image.size))
                    if image.format != "PNG":
                        raise ValueError("SCREENSHOT_INVALID")
                    image.verify()
            entry["independent"] = True
        elif not out["objectId"] or out["evidence"] not in (
            "provider-checksum",
            "provider-content-readback",
        ):
            raise ValueError("PROVIDER_PROOF_UNAVAILABLE")
        else:
            entry.update(independent=False, objectCorrelation=digest(out["objectId"]))
        entry["state"] = "verified"
        if self.exhaustive and target is not None:
            self.outcomes[target["identity"]["id"]] = "verified"

    def close(self):
        try:
            if self.session:
                try:
                    if (self.recording("status").get("current") or {}).get(
                        "sessionId"
                    ) == self.session:
                        self.recording("stop")
                    data = self.events()
                    evidence.validate_session(data)
                    self.report["recorder"]["complete"] = data["complete"]
                    acquire.durable(
                        self.lab.HOME
                        / "image-runs"
                        / self.ticket.run
                        / "recorder.private.json",
                        data,
                    )
                except Exception as exc:
                    self.report["recorder"]["gap"] = error(exc)
        finally:
            try:
                if self.changed_debug:
                    self.call("debug.set", enabled=False, confirmed=True)
                    if self.call("status")["debug"]:
                        raise ValueError("DEBUG_RESTORE_PENDING")
            finally:
                try:
                    for p in (self.shelf, self.page):
                        if p and not p.is_closed():
                            p.close()
                finally:
                    if self.pw:
                        self.pw.stop()
                    if self._timings:
                        print("Timing breakdown:")
                        for name, (count, total) in sorted(self._timings.items(), key=lambda kv: -kv[1][1]):
                            print(f"  {name}: {total:.3f}s ({count} calls)")
