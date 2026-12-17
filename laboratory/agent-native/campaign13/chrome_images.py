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
from campaigns import BUILD, digest, safe, cap
from recording import Recorder
import sys
from routes import TIMES, error
from windows14 import Physical, observer, prepare
from experiment import STAGES

REPLACEABLE = {
    "FRAME_CHANGED",
    "IMAGE_CHANGED",
    "TARGET_CHANGED",
    "FRAME_OCCLUDED",
    "TARGET_OUTSIDE",
    "LAYOUT_CHANGED",
    "IMAGE_ANCHOR_CHANGED",
    "HIT_MISMATCH",
}


# A context menu opened by the browser is outside the page DOM. Use the existing
# OS observer, hit checks, exact leaf names and physical mouse/keyboard methods.
class Input(Physical):
    def __init__(self, driver):
        self.driver = driver
        self.in_menu = False
        self.orienting = True
        self.wait = driver.wait
        self.log = driver.log
        desktop.focus_verified_browser(
            driver.pid, driver.pid_created, driver.guard, driver.wait
        )
        desktop.Desktop.__init__(
            self, None, None, driver, driver.guard, expected_pid=driver.pid
        )
        if self.target[2] != driver.pid_created:
            raise ValueError("PROFILE_CHANGED")
        self.os = observer(self.target)
        self.times = {key: driver.lane[key] for key in TIMES}
        self.tick = self.times["poll_interval"]
        self.action_delay = self.times["action_delay"]
        self.settle = self.times["ui_settle"]

    def point(self, name, xy, button="left", roles=(), **kwargs):
        if name == "resource":
            # Empty-alt images can be omitted from the accessibility tree.
            # Use the OS document hit only after a fresh DOM pixel check.
            if self.driver.locate(self.selected) != xy:
                raise ValueError("TARGET_CHANGED")
            roles = (*roles, "document", "group", "text")
        return super().point(name, xy, button, roles, **kwargs)


# currentSrc is the displayed responsive image, never infer an original from a link.
SCAN = """([W,H]) => Array.from(document.images).filter(e=>{
 const b=e.getBoundingClientRect(), style=getComputedStyle(e);
 return e.complete && e.naturalWidth && b.width>=W && b.height>=H &&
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
            g = gray[y : y + step, x : x + step]
            e = edges[y : y + step, x : x + step]
            if min(g.shape) < 20:
                continue
            contrast = float(g.std())
            density = float((e > 0).mean())
            if contrast < 8 or density < 0.015:
                continue
            proposals.append(
                (
                    contrast * min(density, 0.25),
                    [x + g.shape[1] // 2, y + g.shape[0] // 2],
                )
            )
    proposals.sort(key=lambda p: p[0], reverse=True)
    return [point for _, point in proposals[:160]]


VISION_HITS = """([points,W,H])=>{
 const sources=new Set();
 for(const [x,y] of points){
   const e=document.elementFromPoint(x,y);
   if(!e || e.tagName!=='IMG' || !e.complete || !e.naturalWidth ||
      !/^https?:/.test(e.currentSrc)) continue;
   const b=e.getBoundingClientRect(), style=getComputedStyle(e);
   if(b.width<W || b.height<H || style.visibility!=='visible' ||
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
    s, proof = data
    if s["build"] != BUILD:
        raise ValueError("SESSION_MISMATCH")
    gid = op.get("gestureId")
    if not gid or any(
        proof.get(k, {}).get("gestureId") != gid
        for k in ("input", "attempt", "terminal")
    ):
        return {}
    gesture = proof["input"]
    if (
        any(proof[k].get("operationId") != op["id"] for k in ("attempt", "terminal"))
        or proof["terminal"]["state"] != op["state"]
    ):
        return {}
    if op["state"] == "complete":
        if len(op["outputs"]) != 1:
            return {}
        out = op["outputs"][0]
        row = proof.get("output", {})
        if (
            row.get("operationId"),
            row.get("outputId"),
            row.get("sha256"),
            row.get("destination"),
            row.get("provider"),
            row.get("proof"),
        ) != (
            op["id"],
            out["id"],
            out["sha256"],
            out["position"],
            out["provider"],
            out["evidence"],
        ):
            return {}
    acquisitions = [proof["acquisition"]] if "acquisition" in proof else []
    if action == "right-click" and (
        not acquisitions
        or acquisitions[0].get("operationId") != op["id"]
        or acquisitions[0].get("gestureId") != gid
    ):
        return {}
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


class Driver(Recorder):
    fatal = None
    cancelled = staticmethod(lambda: desktop.control_keys()[0])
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
        self.folder = lab.HOME / "image-runs" / ticket.run
        self.settings = report["plan"]["settings"]
        self.multi = report["plan"]["mode"] != "images"
        self.saving = bool(report["plan"]["planned"])
        self.simple_start = bool(report["plan"].get("simpleStart", False))
        self.verify_history = bool(report["plan"].get("verifyHistory", False))
        if self.simple_start:
            self.report["recorder"].update(
                state="not-requested",
                ownership="extension-recording-untouched",
                verification="rendered-history-and-operation-journal",
            )
        self.outstanding = False
        self.marker = lab.HOME / "image-restore.json"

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

    def call(self, operation, **params):
        result = self.shelf.evaluate(
            """async msg=>Promise.race([chrome.runtime.sendMessage(msg),
            new Promise((_,reject)=>setTimeout(()=>reject(Error('TIMEOUT')),15000))])""",
            dict(version=1, operation=operation, params=params),
        )
        if not result["ok"]:
            raise ValueError(result["code"])
        return result["value"]

    def start(self, plan):
        from playwright.sync_api import sync_playwright

        if sys.platform == "linux":
            wayland = (
                os.getenv("WAYLAND_DISPLAY")
                or os.getenv("XDG_SESSION_TYPE") == "wayland"
            )
            self.report["desktop"] = (
                "XWayland"
                if wayland and os.getenv("DISPLAY")
                else "Wayland" if wayland else "X11"
            )
            if self.saving and not os.getenv("DISPLAY"):
                raise ValueError(
                    "WAYLAND_X11_INPUT_REQUIRED" if wayland else "X_DISPLAY_UNAVAILABLE"
                )
        if self.saving:
            prepare()
        prior = self.lab.HOME / "restore.json"
        if self.saving and (
            (self.marker.exists() and not plan.get("statusOnly"))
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
        self.report["ownership"] = dict(
            pid=self.pid, created=self.pid_created, profileVerified=True
        )
        if not self.saving:
            return
        self.shelf = self.context.new_page()
        try:
            self.shelf.goto(
                "chrome-extension://" + self.lab.IDENTITY + "/shelf.html",
                timeout=first["shelf_timeout"] * 1000,
            )
        except Exception as exc:
            raise ValueError("EXTENSION_SHELF_UNAVAILABLE") from exc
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

    def route_for(self, l, row):
        self.lane, self.row = l, row
        state = self.call("status")
        positions = [
            p["id"]
            for p in state["positions"]
            if p["provider"] == l["provider"] and p["ready"]
        ]
        if not positions:
            raise ValueError("PROVIDER_UNAVAILABLE")
        self.route = row["route"] = l.get("route", positions[-1])
        if self.route not in positions:
            raise ValueError("ROUTE_UNAVAILABLE")
        if not self.simple_start:
            self.begin_recording(state)

    def prepare(self, l, row):
        self.lane, self.row = l, row
        if self.first_group != l["group"]:
            self.first_group = l["group"]
            self.wait(l["delay"])
        if not self.multi:
            self.route_for(l, row)
        self.manual = l["navigation"] == "manual"
        if self.shelf:
            self.shelf.set_default_timeout(l["shelf_timeout"] * 1000)
        self.inventory = {}
        if not self.multi and l["site"]["mode"] == "photo-v2":
            site = photos.resolve(self.lab.HOME, "photo-v2")
            catalog = photos.verify(self.log, self.guard, site=site)
            photos.check_site(site, site["releaseSha256"])
            row["release"] = site["releaseSha256"]
            for photo in catalog:
                for kind in ("original", "thumbnail"):
                    rep = photos.representation(photo, kind, site)
                    self.inventory[rep["url"]] = rep
        if self.page and not self.page.is_closed():
            self.page.close()
        self.page = self.context.new_page()
        self.page.set_default_timeout(l["view_timeout"] * 1000)
        self.page.bring_to_front()
        for retry in range(l["max_retries"] + 1):
            self.guard()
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
                    match = re.search("net::(ERR_[A-Z_]+)", str(e))
                    if match:
                        raise ValueError(match[1]) from e
                    raise
                self.wait(l["retry"])
        self.wait(l["ui_settle"])
        if self.inventory:
            for name in ("Images", "All formats"):
                button = self.page.get_by_role("button", name=name, exact=True)
                button.wait_for(state="visible", timeout=l["view_timeout"] * 1000)
                if button.get_attribute("aria-pressed") != "true":
                    button.click()
        self.top = self.page.url
        self.document = self.page.evaluate("performance.timeOrigin")
        if not self.top.startswith(("http://", "https://")):
            raise ValueError("SITE_UNAVAILABLE")
        row["actualTop"] = safe(self.top)
        self.ui = None if self.multi else Input(self)
        if self.ui and self.ui.target[1] != self.pid:
            raise ValueError("PROFILE_CHANGED")
        self.candidates = []
        self.seen = set()
        self.vision_disabled = False
        self.scan_count = 0
        self.discovery_rejections = {}
        self.rng = random.Random(l["seed"])
        # Dynamic websites may change their feed between provider runs.
        # Default to independent targets; exact cross-provider pairing is
        # opt-in for controlled comparisons only.
        self.key = (l["group"], l["_url"], l["seed"])
        if self.settings["pairing"] != "paired":
            self.key += (l["campaign"], l["provider"], getattr(self, "route", None))
        self.budget = cap(l["discovery_budget"])
        self.stalled = 0
        self.scan_end = time.monotonic() + cap(self.settings["scroll_timeout"])

    def check_page(self):
        if self.ui:
            self.ui.focus()
        if psutil.Process(self.pid).create_time() != self.pid_created:
            raise ValueError("PROFILE_CHANGED")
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

    def rev(self, state):
        c = state["config"][self.kind]
        return [c["revision"], c.get("choiceRevision")]

    def check_choices(self, state):
        if (
            self.rev(state) != self.revision
            or self.choices(state, self.kind) != self.expected
        ):
            raise ValueError("CHOICES_CHANGED")
        if state["config"][self.kind].get("preview"):
            raise ValueError("PREVIEW_PENDING")

    def checkpoint(self):
        acquire.durable(
            self.marker,
            dict(
                run=self.ticket.run,
                kind=self.kind,
                original=self.original,
                desired=self.desired,
                expected=self.expected,
                revision=self.revision,
            ),
        )

    def write(self, key, enabled):
        state = self.call("status")
        self.check_choices(state)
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
        after = self.call("status")
        if self.choices(after, self.kind) != self.expected:
            raise ValueError("WRITE_UNCONFIRMED")
        new = self.rev(after)
        if self.kind == "screenshot" and new != [
            self.revision[0],
            self.revision[1] + 1,
        ]:
            raise ValueError("CHOICES_CHANGED")
        self.revision = new
        self.checkpoint()
        self.log_transition(key, enabled)

    def log_transition(self, key, enabled):
        with (self.folder / "choices.jsonl").open("a") as f:
            print(
                json.dumps(
                    dict(
                        key=key,
                        enabled=enabled,
                        revision=self.revision,
                        expected=self.expected,
                    )
                ),
                file=f,
            )

    def configure(self, action):
        state = self.call("status")
        self.kind = kind = "menu" if action == "right-click" else "screenshot"
        if kind == "screenshot":
            if not state["config"][kind]["providerDefaults"]:
                raise ValueError("IMPORTED_RULES")
            if not any(
                a["command"] == "screenshot.capture.alt-q" and a["shortcut"] == "Alt+Q"
                for a in state["assignments"]
            ):
                raise ValueError("SHORTCUT_UNAVAILABLE")
        if not self.changed:
            self.original = self.choices(state, kind)
            self.expected = self.original.copy()
            self.revision = self.rev(state)
            self.owner_row = self.row
        self.check_choices(state)
        if self.outstanding:
            raise ValueError("RECONCILIATION_REQUIRED")
        if self.simple_start:
            # The operator owns all settings in Simple-Start. Never toggle
            # any destination or restore a configuration we did not change.
            if not self.expected.get(self.route, False):
                raise ValueError("SIMPLE_START_ROUTE_NOT_ENABLED")
            if kind == "menu":
                self.call("menu.reconcile")
            self.ready()
            return
        desired = (
            dict(self.original)
            if kind == "menu"
            else dict.fromkeys(self.original, False)
        )
        desired[self.route] = True
        if desired != self.expected:
            if state["config"][kind].get("preview"):
                raise ValueError("PREVIEW_PENDING")
            self.desired = desired
            self.checkpoint()
            self.changed = True
            self.owner_row["restoration"] = "pending"
            for key, v in desired.items():
                if self.expected[key] != v:
                    self.guard()
                    self.write(key, v)
            self.wait(self.lane["settings_settle"])
        if kind == "menu":
            self.call("menu.reconcile")
        self.ready()

    def ready(self):
        state = self.call("status")
        self.check_choices(state)
        if not any(p["id"] == self.route and p["ready"] for p in state["positions"]):
            raise ValueError("PROVIDER_UNAVAILABLE")
        self.enabled = state["config"]["menu"]["topology"] or []
        if self.kind == "menu" and self.route not in self.enabled:
            raise ValueError("MENU_PENDING")
        if self.kind == "screenshot" and (
            not state["config"]["screenshot"]["providerDefaults"]
            or not any(
                a["command"] == "screenshot.capture.alt-q" and a["shortcut"] == "Alt+Q"
                for a in state["assignments"]
            )
        ):
            raise ValueError("SCREENSHOT_ROUTE_CHANGED")
        return {r["id"] for r in state["operations"]}

    def restore(self):
        if not self.changed:
            return
        if self.outstanding:
            raise ValueError("RESTORE_PENDING")
        self.check_choices(self.call("status"))
        for key, v in self.original.items():
            if self.expected[key] != v:
                self.write(key, v)
        state = self.call("status")
        if self.choices(state, self.kind) != self.original:
            raise ValueError("RESTORE_PENDING")
        self.owner_row["restoration"] = "verified"
        self.report["restoration"] = "verified"
        self.marker.unlink()
        self.changed = False

    def scan(self):
        self.check_page()
        batch = []
        vision = []
        size = [self.settings["min_width"], self.settings["min_height"]]
        points = []
        main = self.page.evaluate(SCAN, size)
        if (
            not self.manual
            and not self.vision_disabled
            and (
                self.settings["vision"] == "always"
                or self.settings["vision"] == "auto"
                and not main
            )
        ):
            try:
                png = self.page.screenshot(type="png", scale="css", timeout=3000)
                points = visual_points(png)
                self.check_page()
                vision = self.page.main_frame.evaluate(VISION_HITS, [points, *size])
            except Exception as exc:
                self.vision_disabled = True
                self.notify(
                    "Vision unavailable; continuing DOM discovery: "
                    + type(exc).__name__
                )
        self.check_page()
        self.scan_count += 1
        observed = 0
        duplicates = 0
        previous_count = len(self.seen)
        for frame in self.page.frames:
            try:
                sources = (
                    list(dict.fromkeys(main + vision))
                    if frame == self.page.main_frame
                    else frame.evaluate(SCAN, size)
                )
                visible_now = set()
                if self.multi and sources and frame == self.page.main_frame:
                    visible_now = set(
                        frame.evaluate(
                            "urls=>{const u=new Set(urls);return Array.from(document.images).filter(e=>u.has(e.currentSrc)&&("
                            + POINT
                            + ")(e).visible).map(e=>e.currentSrc)}",
                            sources,
                        )
                    )
                observed += len(sources)
                for src in sources:
                    if self.inventory and src not in self.inventory:
                        continue
                    if src in self.seen:
                        duplicates += 1
                        if not self.multi:
                            continue
                    if self.lane["format"] != "all":
                        ext = urlsplit(src).path.rsplit(".", 1)[-1].lower()
                        if ("jpeg" if ext == "jpg" else ext) != self.lane["format"]:
                            continue
                    if self.multi:
                        if src not in visible_now:
                            k = (
                                "FRAME_UNCONFIRMED"
                                if frame != self.page.main_frame
                                else "OCCLUDED"
                            )
                            self.discovery_rejections[k] = (
                                self.discovery_rejections.get(k, 0) + 1
                            )
                            continue
                    self.seen.add(src)
                    batch.append(
                        dict(
                            src=src,
                            frame=frame,
                            top=self.top,
                            host=frame.url,
                            identity=dict(
                                id=digest(src),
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
        self.row["discovery"] = dict(
            scans=self.scan_count,
            visualMatches=len(vision),
            proposals=len(points),
            duplicates=duplicates,
            unique=len(self.seen),
            domObserved=observed,
            newCandidates=len(self.seen) - previous_count,
            visibleCandidates=len(batch),
            rejected=dict(self.discovery_rejections),
        )
        if self.scan_count <= 3 or batch or self.scan_count % 5 == 0:
            self.notify(
                f"Discovery {self.scan_count}: vision={len(vision)}, images={observed}, new={len(batch)}"
            )

    def locate(self, target, scroll=False):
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
            if scroll and not check["visible"]:
                handle.scroll_into_view_if_needed(
                    timeout=self.lane["view_timeout"] * 1000
                )
                self.wait(self.lane["ui_settle"])
                check = handle.evaluate(POINT)
            b = handle.bounding_box()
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
            else:
                left, top = (
                    (sx + (ow - w) / 2) * scale,
                    (sy + oh - h - (ow - w) / 2) * scale,
                )
            xy = round(left + x * scale), round(top + y * scale)
            if not self.ui.in_menu:
                self.ui.os.hit(*xy, ("image", "link", "document", "group", "text"))
                self.image_anchor = (
                    frame,
                    target["src"],
                    (check["x"], check["y"]),
                    frame.evaluate("()=>performance.timeOrigin"),
                )
            return xy
        finally:
            handle.dispose()

    def candidate(self, index):
        paired = (
            self.pairs.setdefault(self.key, [])
            if self.settings["pairing"] == "paired"
            else []
        )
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
            return self.candidates.pop(0)
        while True:
            self.guard()
            if index < len(paired):
                target = next(
                    (t for t in self.candidates if t["src"] == paired[index]), None
                )
            else:
                target = self.candidates[0] if self.candidates else None
            if target:
                self.candidates.remove(target)
                try:
                    self.locate(target, True)
                except Exception as exc:
                    code = error(exc)
                    if code not in REPLACEABLE:
                        raise
                    self.discovery_rejections[code] = (
                        self.discovery_rejections.get(code, 0) + 1
                    )
                    self.row.setdefault("discovery", {})["rejected"] = dict(
                        self.discovery_rejections
                    )
                    if self.discovery_rejections[code] <= 2:
                        self.notify("Image candidate rejected before click: " + code)
                    if index < len(paired):
                        raise ValueError("PAIRED_TARGET_CHANGED")
                    continue
                if self.settings["pairing"] == "paired" and index >= len(paired):
                    paired.append(target["src"])
                return target
            if (
                self.budget <= 0
                or self.stalled >= cap(self.settings["no_progress_limit"])
                or time.monotonic() >= self.scan_end
            ):
                if index < len(paired):
                    raise ValueError("PAIRED_TARGET_UNAVAILABLE")
                return None
            if self.scan_count:
                from discovery import advance

                if self.scan_count > cap(
                    self.settings.get("scroll_count", "unlimited")
                ):
                    return None
                movement = advance(self)
                self.stalled = self.stalled + 1 if not movement["delta"] else 0
            self.budget -= 1
            self.scan()

    def verify_rendered_history(self, op, out):
        """Require the rendered Shelf History row to settle on the exact output."""
        # The History view is asynchronous: clicking Refresh is not evidence
        # that operations.reconcile, status, and renderActivity have finished.
        self.shelf.evaluate("""() => document.querySelector('#t-history').click()""")
        limit = time.monotonic() + self.lane["view_timeout"]
        observed = False
        last = None
        while time.monotonic() < limit:
            self.guard()
            # Query Mini's read-only status for a stable, matching record first.
            rows = self.call("operations.list")
            authoritative = next((r for r in rows if r["id"] == op["id"]), None)
            if authoritative is None:
                raise ValueError("HISTORY_UNAVAILABLE")
            if (authoritative["state"] != "complete"
                    or len(authoritative["outputs"]) != 1
                    or authoritative["outputs"][0]["id"] != out["id"]):
                raise ValueError("HISTORY_MISMATCH")
            # Explicitly refresh the visible Shelf. Do not assume the UI
            # has finished painting in the same event-loop turn.
            self.shelf.evaluate("""() => document.querySelector('#refresh').click()""")
            result = self.shelf.evaluate("""({id, output}) => {
                const rows = [...document.querySelectorAll('#activity li[data-operation-id]')];
                const row = rows.find(item => item.dataset.operationId === id);
                if (!row) return null;
                const label = row.getAttribute('aria-label') || '';
                return {
                    complete: label.includes(' · complete · '),
                    output: [...row.querySelectorAll('[data-output-id]')]
                      .some(item => item.dataset.outputId === output)
                };
            }""", dict(id=op["id"], output=out["id"]))
            if result is not None:
                observed = True
                last = result
                if result["complete"] and result["output"]:
                    return "HISTORY_VERIFIED"
            time.sleep(self.lane["poll_interval"])
        # If a row was visible but never attained the settled output, the
        # UI is inconsistent with the confirmed journal record. No replay.
        raise ValueError("HISTORY_MISMATCH" if observed else "HISTORY_UNAVAILABLE")

    def act(self, target, entry, commit):
        lane = self.lane
        rc = entry["action"] == "right-click"
        viewport = not rc and "src" not in target
        self.check_page()
        xy = None if viewport else self.locate(target, not self.multi)
        if not rc:
            self.wait(lane["screenshot_settle"])
        if not viewport and self.locate(target) != xy:
            raise ValueError("LAYOUT_CHANGED")
        before = self.ready()

        # Before opening the native menu we already verified the physical
        # resource click. Native popup accessibility geometry can differ from
        # the page geometry; do not remap the original screen point afterward.
        anchor = self.image_anchor if rc else None
        entry.update(session=self.session)

        def authorize():
            if not self.simple_start:
                try:
                    self.sync()
                except Exception as exc:
                    self.fatal = error(exc)
                    raise
                self.before_event = self.index.high
                entry["beforeEvent"] = self.before_event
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
            elif viewport:
                from discovery import geometry

                self.check_page()
                if target["viewport"] != geometry(self):
                    raise ValueError("VIEWPORT_CHANGED")
            elif self.locate(target) != xy:
                raise ValueError("LAYOUT_CHANGED")
            entry.update(point=xy, actualTop=safe(self.top), route=self.route)
            entry.update(dispatch="armed", priorOperations=sorted(before))
            commit()
            self.outstanding = True

        if rc:
            x, y = xy
            self.ui.selected = target
            self.ui.native_photo(
                dict(viewport=(0, 0), card=(x - 1, y - 1, x + 1, y + 1)),
                self.route,
                self.enabled,
                authorize,
            )
        else:
            self.ui.os.key_safe()
            authorize()
            self.ui.key("screenshot", "alt+q")
        entry.update(dispatch="dispatched", gestureAt=time.time())
        self.save()
        end = time.monotonic() + lane["history_timeout"]
        extensionKind = "native" if rc else "screenshot"
        op = None
        checked_denial = False
        denial_check = time.monotonic() + 1
        while True:
            rows = [r for r in self.call("operations.list") if r["id"] not in before]
            if len(rows) > 1 or rows and rows[0]["kind"] != extensionKind:
                raise ValueError("OPERATION_AMBIGUOUS")
            if rows:
                op = rows[0]
                if entry.get("operationId") != op["id"]:
                    entry.update(operationId=op["id"], gestureId=op.get("gestureId"))
                    self.save()
                if op["state"] in ("complete", "failed", "rejected", "partial"):
                    break
            # A denied native gesture can have no journal row at all. Keep it
            # separate from acquisition failures and never dispatch a replacement.
            if (
                not rows
                and rc
                and self.session
                and not checked_denial
                and time.monotonic() >= denial_check
            ):
                checked_denial = True
                try:
                    from datetime import datetime

                    since = int(
                        datetime.fromisoformat(entry["started"]).timestamp() * 1000
                    )
                    observed = [
                        e for e in self.events()[1].values() if e["epochMs"] >= since
                    ]
                    gestures = [e for e in observed if e["phase"] == "input"]
                    if len(gestures) == 1:
                        gesture = gestures[0]
                        gid = gesture["gestureId"]
                        related = [e for e in observed if e.get("gestureId") == gid]
                        denial = next(
                            (e for e in related if e["phase"] == "denied"), None
                        )
                        prov = gesture["provenance"]
                        if (
                            denial
                            and gesture["kind"] == "native"
                            and not any(e["phase"] == "attempt" for e in related)
                            and prov["sourceUrl"].get("correlation")
                            == correlation(target["src"])
                            and prov["topUrl"].get("correlation")
                            == correlation(target["top"])
                        ):
                            self.outstanding = False
                            entry.update(
                                state="failed",
                                gestureId=gid,
                                operationId=None,
                                recorder="matched",
                                provenance=prov,
                                stage="admission",
                                code=denial["code"],
                                sourceRejected=False,
                            )
                            return
                except Exception as exc:
                    entry["recorderGap"] = error(exc)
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
        self.outstanding = False
        entry.update(dispatch="terminal", receiptAt=time.time())
        entry.update(
            journal=op["state"], code=op["code"], stage=op.get("stage", "delivery")
        )
        try:
            if self.session:
                entry.update(correlate(self.events(op), op, target, entry["action"]))
        except Exception as exc:
            entry["recorderGap"] = error(exc)
        if self.simple_start:
            # Unique operation appeared only after the Python gesture. Its
            # identity, route and output are checked below. Do not pretend
            # that REDOWN's separate recorder was correlated.
            from datetime import datetime

            # Mini's operation timestamps are epoch milliseconds, while
            # Python's own attempt timestamps are ISO-8601 UTC.
            observed_ms = op["started"]
            if not isinstance(observed_ms, (int, float)) or (
                observed_ms < 1000 * datetime.fromisoformat(entry["started"]).timestamp() - 1000
                or observed_ms > 1000 * time.time() + 1000
            ):
                raise ValueError("HISTORY_TIMESTAMP_MISMATCH")
            entry["recorder"] = "not-requested"
        matched = self.simple_start or entry.get("recorder") == "matched"
        if not matched:
            self.fatal = entry.get("recorderGap", "RECEIPT_ONLY")
            raise ValueError(self.fatal)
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
        entry["actualProvider"] = out["provider"]
        if out["position"] != self.route or out["provider"] != lane["provider"]:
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
        if not matched:
            raise ValueError("RECEIPT_ONLY")
        if rc and self.inventory:
            rep = self.inventory[target["src"]]
            entry.update(inventoryId=rep["id"], representation=rep["kind"])
            if out["sha256"] != rep["sha256"]:
                entry.update(state="failed", code="INVENTORY_MISMATCH")
                return
        if lane["provider"] == "local":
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
        if self.verify_history:
            entry["historyVerification"] = self.verify_rendered_history(op, out)
        entry.update(state="verified", verifiedAt=time.time())

    def close(self):
        self.deadline = float("inf")
        try:
            if self.session:
                try:
                    self.finish()
                except Exception as exc:
                    self.report["recorder"]["gap"] = error(exc)
                    self.report.setdefault("blocker", error(exc))
                finally:
                    if hasattr(self, "index"):
                        self.index.db.close()
        finally:
            try:
                if self.changed and not self.outstanding:
                    self.restore()
                if self.changed_debug and self.report["recorder"].get("state") in (
                    "Recording",
                    "Finalizing",
                    "recording",
                ):
                    raise ValueError("DEBUG_RESTORE_PENDING")
                if self.changed_debug:
                    active = self.status()["current"]
                    if active and not active["endedAt"]:
                        raise ValueError("DEBUG_RESTORE_PENDING")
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
