"""Controlled checks. Test doubles never become physical admission receipts."""

import argparse, hashlib, io, json, tempfile, unittest, uuid
from pathlib import Path
from unittest.mock import Mock, patch
from PIL import Image, ImageDraw
import acquire, daily14, photos, research, routes, vision, witness, windows14
from evidence import stamp

SAMPLE = json.loads((photos.HERE / "photo-control.json").read_bytes())


def blob(fmt):
    stream = io.BytesIO()
    Image.new("RGB", (240, 180), "navy").save(stream, fmt)
    return stream.getvalue()


def sha(b):
    return hashlib.sha256(b).hexdigest()


class Site(unittest.TestCase):
    def test_new_pin_and_migration(self):
        self.assertEqual(len(photos.PIN["release"]["artifacts"]), 12)
        for row in SAMPLE:
            photos.validate(row)
            self.assertTrue(
                photos.representation(row, "thumbnail")["url"].startswith(
                    photos.PUBLIC + "photo-thumbs/"
                )
            )
            self.assertEqual(
                photos.representation(row, "original")["url"].startswith(photos.MIRROR),
                row["format"] == "jpeg",
            )
            with self.assertRaises(ValueError):
                photos.validate(dict(row, id="IMG-001"))
            with self.assertRaises(ValueError):
                photos.validate(dict(row, url="https://example.org"))

    def test_blind(self):
        r = SAMPLE[0]
        self.assertEqual(set(photos.blind([r])[0]), {"id", "url", "split"})
        self.assertEqual(photos.score(r, None)["semantic"], "NOT_RUN")
        score = photos.score(
            r, {"id": r["id"], "caption": r["verified_reference_caption"]}
        )
        self.assertEqual(score["verified_counts"]["comparison"], "UNKNOWN")
        self.assertEqual(score["captionLexicalJaccard"], 1)

    def test_title(self):
        for t in (
            "ReDown Lab | CATALOG",
            "ReDown Lab | CATALOG | MACHINE VISION - Google Chrome",
        ):
            self.assertIsNone(vision.parse(t).fixture)
        t = "ReDown Lab | EXPANDED | IMG-0032257BF3 | 0/4 | LOADING - Chromium"
        self.assertEqual(vision.parse(t).position, 0)
        for bad in [
            t.replace("0/4", "9/4"),
            t.replace("0032257BF3", "001"),
            "Mail " + t,
            t + " - Mail",
            "CATALOG",
        ]:
            with self.assertRaises(ValueError):
                vision.parse(bad)

    def test_wrap_filtered(self):
        self.assertEqual(vision.adjacent(["a", "c"], "c", 1, set()), "a")
        self.assertEqual(vision.adjacent(["a", "c"], "other", -1, set()), "c")
        self.assertIsNone(vision.adjacent(["a"], "a", 1, set()))
        self.assertIsNone(vision.adjacent(["a", "b"], "b", 1, {"a"}))
        self.assertIsNone(vision.adjacent([], None, 1, set()))

    def test_geometry(self):
        for scale in (0.8, 1, 1.25, 2):
            im = Image.new("RGB", (int(900 * scale), int(500 * scale)), "white")
            draw = ImageDraw.Draw(im)

            def rect(box, c):
                draw.rectangle(
                    [round(v * scale) for v in box],
                    outline="#" + vision.COLORS[c],
                    width=round(3 * scale),
                )

            rect([450, 5, 890, 490], "purple")
            rect([840, 12, 855, 27], "yellow")
            rect([505, 55, 825, 295], "magenta")
            rect([40, 65, 215, 185], "green")
            rect([40, 188, 215, 235], "blue")
            draw.point((6, 4), "#FF00A8")
            row = SAMPLE[0]
            s = vision.State(row["id"], 1, 1040, "READY", True)
            self.assertIn("light", vision.expanded(im, row, s, 1, 1040))
            vision.catalog(im, (10, 20, int(220 * scale), int(250 * scale)))
            for invalid in [
                vision.State(row["id"], 1, 1040, phase, True)
                for phase in ("LOADING", "UNAVAILABLE")
            ] + [vision.State("IMG-0000000000", 1, 1040, "READY", True)]:
                with self.assertRaises(ValueError):
                    vision.expanded(im, row, invalid, 1, 1040)
            with self.assertRaises(ValueError):
                vision.expanded(
                    im.crop((0, 0, int(780 * scale), im.height)), row, s, 1, 1040
                )

    def test_bad_release(self):
        client = Mock()
        stream = io.BytesIO(b"wrong")
        stream.geturl = lambda: photos.PUBLIC + "release-checksums.json"
        stream.status = 200
        client.open.return_value = stream
        with self.assertRaisesRegex(ValueError, "PIN_MISMATCH"):
            photos.verify(Mock(), client=client)


class Clock:
    def __init__(self):
        self.t = 0

    def now(self):
        return self.t

    def wait(self, s):
        self.t += s


class Settings:
    mode = "saved"
    revision = 1

    def __init__(self):
        self.values = {"redown"}
        self.clicks = []
        self.clock = Clock()

    def read(self, reopen=False):
        return set(self.values)

    def toggle(self, k, old):
        assert (k in self.values) == old
        self.clicks.append((k, self.clock.t))
        self.values ^= {k}

    def settlement(self):
        return "settled"

    def tx(self, **kw):
        policy = dict(retry="10s", readiness_timeout="120s", max_retries=2)
        policy.update(kw)
        return routes.Transitions(
            self, policy, Mock(), self.clock.wait, Mock(), self.clock.now
        )


class Cases(unittest.TestCase):
    def test_flags_plan(self):
        for arguments in (
            "run --all --retry=10s --readiness-timeout=120s --max-retries=2",
            "daily --retry 1000ms",
            "acquire --sequential --kind original --route general-cloud --retry=1000ms",
        ):
            plan = research.dispatch(research.command(arguments + " --preview"))
            self.assertGreater(plan["durationBudget"], 120)
            self.assertEqual(plan["timing"]["sources"]["retry"], "flag")
            self.assertEqual(plan["kit"], "0.1.11")
        for bad in ["0s", "-1s", "100", "1000", "infs", "1ms", "1000000ms", "NaNs"]:
            with self.assertRaises(ValueError):
                routes.duration(bad)
        for flags in [
            "--retry=10s --readiness-timeout=1s",
            "--max-retries=-1",
            "--max-seconds=60",
            "--disk-mib=1",
            "--count=1040",
            "--route new",
            "--delay nan",
        ]:
            with self.assertRaises(ValueError):
                research.dispatch(research.command("plan " + flags))

    def test_plan_replay(self):
        with tempfile.TemporaryDirectory() as d:
            plan = research.dispatch(
                ["acquire", "--kind", "thumbnail", "--retry", "1000ms", "--preview"]
            )
            f = Path(d) / "plan.json"
            f.write_text(json.dumps(plan))
            self.assertEqual(
                research.dispatch(["plan", "--replay", str(f)])["timing"]["retry"],
                "1000ms",
            )
            self.assertEqual(
                research.dispatch(["plan", "--replay", str(f), "--retry", "4s"])[
                    "timing"
                ]["retry"],
                "4s",
            )
            f.write_text(
                json.dumps(dict(plan=plan, run="r", restoration="RESTORE_PENDING"))
            )
            with self.assertRaisesRegex(ValueError, "REVIEW_REQUIRED"):
                research.dispatch(["plan", "--remaining", str(f), "--review", "r"])

    def test_distinct_rows(self):
        N = lambda role, name, checked=None: windows14.Node(
            role, name, (1, 1, 4, 4), checked
        )
        nodes = [
            N("text", n) for n in ("Save screenshots", "Local", "Google Drive")
        ] + [
            N("check", r.label + " " + r.subtitle, int(r.provider == "local"))
            for r in routes.ROUTES.values()
        ]
        rows = routes.observed_choices(nodes, "screenshot")
        self.assertNotEqual(rows["redown"].checked, rows["redown-folder"].checked)
        for changed in (
            nodes[1:],
            nodes[:-1],
            nodes + [nodes[-1]],
            nodes + [N("button", "Use saved choices")],
        ):
            with self.assertRaises(ValueError):
                routes.observed_choices(changed, "screenshot")

    def test_fresh_row_scroll(self):
        n = windows14.Node
        fake = Mock()
        fake.nodes.side_effect = [
            [n("document", "", (5, 5, 300, 300)), n("check", "", (30, y, 40, y + 10))]
            for y in [500, 350, 205]
        ]
        self.assertEqual(
            windows14.Physical.show(fake, "panel", lambda rows: rows[1]).box[1], 205
        )
        self.assertEqual(fake.scroll.call_count, 2)

    def test_menu(self):
        self.assertEqual(
            routes.menu_path("general", ["general"]),
            ["Save to Local · General Downloads"],
        )
        self.assertEqual(
            routes.menu_path("redown-folder", routes.ROUTES),
            ["ReDown", "Google Drive", "ReDown Folder"],
        )
        self.assertEqual(
            routes.menu_path("general", ["general", "general-cloud"]),
            ["ReDown", "Local · General Downloads"],
        )
        with self.assertRaises(ValueError):
            routes.menu_path("general", [])
        with self.assertRaises(ValueError):
            vision.unique([1, 1])
        future = routes.Route("local", "other", "Label", "Path", "Path")
        with self.assertRaisesRegex(ValueError, "INACTIVE_ROUTE"):
            routes.route("other", dict(routes.ROUTES, other=future))

    def test_cooldown(self):
        for delay, n in [("10s", 10), ("1000ms", 1)]:
            ui = Settings()
            tx = ui.tx(retry=delay)
            self.assertEqual(tx.apply({"redown"}, {"general"}), {"general"})
            tx.apply({"general"}, {"general"})
            self.assertEqual(ui.clicks, [("general", 0), ("redown", n)])

    def test_slow_settle(self):
        ui = Settings()
        ui.settlement = lambda: "pending" if ui.clock.t < 12 else "settled"
        ui.tx().apply({"redown"}, {"general"})
        self.assertEqual(ui.clicks[-1][1], 12)

    def test_no_blind_toggle(self):
        for status, count in [
            ("uncertain", 1),
            ("pending", 1),
            ("failed-retryable", 3),
            ("settled", 1),
        ]:
            ui = Settings()
            ui.toggle = Mock()
            ui.settlement = lambda: status
            with self.assertRaises(ValueError):
                ui.tx().apply({"redown"}, set())
            self.assertEqual(ui.toggle.call_count, count)

    def test_readiness(self):
        ui = Settings()
        observe = Mock(side_effect=["pending"] * 10 + ["ready"])
        ui.tx().ready("general-cloud", observe)
        self.assertEqual(ui.clock.t, 100)
        with self.assertRaisesRegex(ValueError, "TIMEOUT"):
            ui.tx().ready("redown-folder", lambda k: "pending")
        prepare = Mock()
        with self.assertRaises(ValueError):
            ui.tx(max_retries=1).ready(
                "redown-folder", lambda k: "failed-retryable", prepare
            )
        self.assertEqual(prepare.call_count, 2)
        tx = ui.tx()
        tx.wait = Mock(side_effect=ValueError("STOPPED"))
        with self.assertRaisesRegex(ValueError, "STOPPED"):
            tx.ready("general-cloud", lambda k: "pending")

    def test_provider_only_deadline(self):
        p = research.dispatch(["plan", "--journey", "J33", "--readiness-timeout=300s"])
        self.assertGreater(p["cases"][0]["timeout"], 300)
        with self.assertRaisesRegex(ValueError, "CONFLICTING_PLAN"):
            research.dispatch(["daily", "--all", "--preview"])

    def test_mask_discards_background(self):
        im = Image.new("RGB", (90, 60), "navy")
        ImageDraw.Draw(im).rectangle((0, 0, 88, 59), outline="#FF00A8", width=3)
        mask = vision.marker_mask(im, "magenta")
        self.assertEqual(mask.getpixel((0, 1)), 255)
        self.assertEqual(mask.getpixel((30, 30)), 0)
        self.assertEqual(mask.mode, "L")

    def test_focus(self):
        ui = Mock()
        ui.target = (1, 2, 3, (0, 0, 300, 400))
        ui.deadline = float("inf")
        with patch("desktop.foreground", return_value=(1, 2, 4, (0, 0, 300, 400))):
            with self.assertRaisesRegex(ValueError, "FOCUS_CHANGED"):
                windows14.Desktop.focus(ui)

    def test_installed_build(self):
        acquire.verify_build(research)


class Proof(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        (self.root / ".redown-test").touch()
        self.name = "Screenshot-" + str(uuid.uuid4()) + "-1.png"
        self.local = witness.Local(self.root)
        self.config = dict(
            witness=dict(
                root="root123",
                folder="folder456",
                account="test987",
                probe="file123",
                exclusive=True,
            )
        )
        self.probe = dict(
            id="file123", name=self.name, parents=["root123"], sha256Checksum="a" * 64
        )

    def test_local_pixels(self):
        before = self.local.snapshot("Screenshot")
        ref = Image.new("RGB", (200, 200), "teal")
        path = self.root / self.name
        ref.save(path)
        (item,) = witness.delta(before, self.local.snapshot("Screenshot"))
        exp = photos.representation(SAMPLE[0], "screenshot")
        with self.assertRaisesRegex(ValueError, "WRONG_ROUTE"):
            witness.reconcile(self.local, item, exp, "redown", ref)
        result = witness.reconcile(self.local, item, exp, "general", ref)
        self.assertEqual(result["pixels"]["peak"], 0)
        for other in [Image.new("RGB", (200, 200)), Image.new("RGB", (100, 200))]:
            with self.assertRaises(ValueError):
                witness.compare_png(path, other)
        (self.root / "new.crdownload").touch()
        with self.assertRaisesRegex(ValueError, "DOWNLOAD_PENDING"):
            self.local.snapshot("Screenshot")

    def test_drive(self):
        get = Mock(
            side_effect=[
                dict(user=dict(permissionId="test987")),
                dict(id="root123"),
                self.probe,
                dict(files=[], nextPageToken="page2"),
                dict(files=[dict(self.probe, size=22, mimeType="image/png")]),
            ]
        )
        adapter = witness.Drive(self.config, get)
        self.assertEqual(adapter.preflight("general-cloud"), "ready")
        (item,) = adapter.snapshot("Screenshot")["objects"]
        self.assertEqual(item["objectId"], "file123")
        self.assertEqual(item["method"], "drive-metadata")
        with self.assertRaisesRegex(ValueError, "CONTENT_SCOPE"):
            adapter.content(item)
        for error in ["GRANT_EXPIRED", "SCOPE_DENIED"]:
            with self.assertRaisesRegex(ValueError, error):
                witness.Drive(
                    self.config, Mock(side_effect=ValueError(error))
                ).preflight("general-cloud")
        with self.assertRaisesRegex(ValueError, "WRONG_ACCOUNT"):
            witness.Drive(
                self.config, lambda *x: dict(user=dict(permissionId="second"))
            ).preflight("general-cloud")
        for page in [
            dict(incompleteSearch=True),
            dict(files=[self.probe] * 2),
            dict(files=[dict(self.probe, parents=["other"])]),
        ]:
            with self.assertRaises(ValueError):
                witness.Drive(self.config, lambda *x: page).snapshot("Screenshot")
        with self.assertRaisesRegex(ValueError, "CHECKSUM_MISSING"):
            witness.reconcile(adapter, dict(item, sha256=None), {}, "general-cloud")

    def test_root_receipt_and_independent_clocks(self):
        import shutil, subprocess

        if not shutil.which("node"):
            self.skipTest("Node needed to exercise the extension recorder")
        raw = subprocess.check_output(["node", str(photos.HERE / "receipt-check.mjs")])
        data = json.loads(raw)
        event = next(
            r
            for r in data["events"]
            if r["phase"] == "output" and r["state"] == "complete"
        )
        proof = next(r for r in data["events"] if r["phase"] == "verified")
        item = dict(
            name=event["filename"],
            destination="general-cloud",
            provider="google",
            objectId="test-object",
            parentId="test-mydrive-id",
            sha256="a" * 64,
            bytes=78,
            outputId=witness.output(event["filename"]),
        )
        self.assertEqual(
            witness.correlate(data, [item])[0]["providerProofs"], [proof["sequence"]]
        )
        for attr, change in [
            ("parentId", "different"),
            ("objectId", "other"),
            ("bytes", 2),
            ("sha256", "f" * 64),
            ("phase", "unrelated"),
        ]:
            with patch.dict(proof, {attr: change}), self.assertRaisesRegex(
                ValueError, "IDENTITY_MISMATCH"
            ):
                witness.correlate(data, [item])
        with patch.dict(event, {"operationId": "wrong"}), self.assertRaises(ValueError):
            witness.correlate(data, [item])
        with patch.dict(data, {"outputs": {}}), self.assertRaisesRegex(
            ValueError, "RECEIPT_MISMATCH"
        ):
            witness.correlate(data, [item])
        with self.assertRaisesRegex(ValueError, "DUPLICATE"):
            witness.correlate(data, [item, item])

        # Controlled data only. The CLI validates the report before this dispatcher.
        ts = next(r["epochMs"] for r in data["events"] if r["phase"] == "input")
        report = self.root / "report.json"
        report.write_text(
            json.dumps(
                dict(
                    run="test",
                    build="0.1.10",
                    actions=[dict(outputs=[item])],
                    start={"epochMs": ts - 60},
                    end={"epochMs": ts + 200},
                )
            )
        )
        path = self.root / "session.json"
        path.write_bytes(raw)
        (self.root / "actions.jsonl").write_text(
            json.dumps(
                dict(
                    phase="attempt",
                    kind="screenshot",
                    sequence=1,
                    context="test",
                    epochMs=ts - 10,
                    monotonicNs=1000000,
                )
            )
            + "\n"
        )
        args = argparse.Namespace(command="reconcile", report=report, input=path)
        proof_path = Path(daily14.dispatch(Mock(), args, None)["file"])
        comparison = json.loads(proof_path.read_bytes())
        self.assertEqual(comparison["sessionSha256"], sha(raw))
        self.assertEqual(comparison["comparison"]["causality"], "unknown")
        self.assertEqual(
            comparison["comparison"]["joins"][0]["association"], "candidate"
        )
        self.assertNotEqual(
            daily14.dispatch(Mock(), args, None)["file"], str(proof_path)
        )
        data["session"]["state"] = "Recording"
        path.write_text(json.dumps(data))
        with self.assertRaisesRegex(ValueError, "SESSION_MISMATCH"):
            daily14.dispatch(Mock(), args, None)

    def test_session_batches(self):
        items = []
        events = []
        for i in range(132):
            name = "Screenshot-" + str(uuid.uuid4()) + "-1.png"
            item = dict(
                name=name,
                outputId=witness.output(name),
                provider="google",
                destination="general-cloud",
                parentId="root123",
                objectId=str(i),
                sha256="f" * 64,
                bytes=78,
            )
            items.append(item)
            events.append(
                dict(
                    item,
                    sequence=i + 1,
                    phase="output",
                    sessionId="s",
                    schemaVersion=1,
                    operationId=name[11:47],
                    state="complete",
                    filename=name,
                )
            )
        data = dict(
            session=dict(
                schemaVersion=1,
                mode="heavy",
                count=132,
                sessionId="s",
                adapters=["google"],
                gaps=0,
            ),
            events=events,
            outputs={
                f"google:{e['operationId']}:{e['outputId']}": e["sequence"]
                for e in events
            },
            complete=True,
        )
        self.assertEqual(len(witness.correlate(data, items)), 132)
        data["session"]["gaps"] = 1
        with self.assertRaises(ValueError):
            witness.correlate(data, items)

    def test_synthetic_future_witness(self):
        class Future:
            provider = "future"

            def preflight(self, k):
                return "unsupported"

            def snapshot(self, stem):
                return witness.snapshot(self.provider, [], stamp())

            def content(self, r):
                raise ValueError("UNSUPPORTED")

        self.assertEqual(Future().preflight("future"), "unsupported")
        with self.assertRaises(ValueError):
            witness.delta(
                self.local.snapshot("Screenshot"), Future().snapshot("Screenshot")
            )

    def test_smoke_two_complete(self):
        samples = [
            dict(
                row,
                sha256=sha(blob("JPEG")),
                source_mirror_sha256=sha(blob("JPEG")),
                size_bytes=len(blob("JPEG")),
                thumbnail_sha256=sha(blob("WEBP")),
                thumbnail_size_bytes=len(blob("WEBP")),
            )
            for row in SAMPLE[:2]
        ]

        class UI(Settings):
            journey = "A14"
            fixture = None
            index = -1

            def settings(self):
                return dict(menu=["general"], menuReady=True)

            def base(self):
                return False

            def select(self, r, pos, total, advance=False):
                self.fixture = r["id"]
                self.index = pos - 1
                return {}

            def escape(self, **kw):
                self.fixture = None

            def marker_evidence(self, geometry, action_id):
                return "controlled-mask"

            def title(self):
                return vision.State(self.fixture, self.index + 1, 2, "READY", True)

            def native_photo(self, geometry, key, menu):
                sid = samples[self.index]["source_image_id"]
                (
                    self.root
                    / (
                        sid
                        + "-"
                        + str(uuid.uuid4())
                        + "-1."
                        + ("jpg" if self.fixture else "webp")
                    )
                ).write_bytes(blob("JPEG" if self.fixture else "WEBP"))

            def key(self, *args):
                (
                    self.root / ("Screenshot-" + str(uuid.uuid4()) + "-1.png")
                ).write_bytes(blob("PNG"))

        ui = UI()
        ui.os = ui
        ui.root = self.root
        for fn in ["focus", "key_safe", "vision", "close", "address", "history"]:
            setattr(ui, fn, Mock())
        ui.feedback = Mock(return_value=[])
        ui.provider = Mock(return_value="ready")
        ui.card = ui.expanded = Mock(return_value={})
        ui.reference = Mock(return_value=Image.open(io.BytesIO(blob("PNG"))))
        plan = research.dispatch(["acquire", "--preview"])
        plan.update(mode="saved", baseline=["redown"])
        report = dict(actions=[])
        op = acquire.Operator(
            ui,
            plan,
            report,
            Mock(),
            Mock(),
            ui.clock.wait,
            Mock(),
            {"local": self.local},
        )
        op.tx.clock = ui.clock.now
        op.start()
        op.step(plan["cases"][0]["steps"][0], samples)
        self.assertEqual(len(report["actions"]), 6)
        self.assertTrue(all(x["verdict"] == "PASS" for x in report["actions"]))
        self.assertEqual(op.restore(), "VERIFIED")
        self.assertEqual(ui.values, {"redown"})
        op.pending = True
        self.assertEqual(op.restore(), "RESTORE_PENDING")


class RunLifecycle(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        for key, value in [
            ("HOME", self.root),
            ("RUNS", self.root / "reports"),
            ("CONTROL", self.root / "control"),
        ]:
            ctx = patch.object(research, key, value)
            ctx.start()
            self.addCleanup(ctx.stop)
        (self.root / ".redown-test").touch()
        self.data = dict(
            downloads=str(self.root),
            dedicated=True,
            identity=research.IDENTITY,
            version=research.BUILD,
            drive=False,
            confirmed=True,
            mode="saved",
            routes=["redown"],
        )
        path = self.root / "declaration.json"
        path.write_text(json.dumps(self.data))
        research.dispatch(["setup", str(path)])

    def test_dated_summaries_keep_failures_and_gaps(self):
        # Synthetic summaries only. Same-day failures interrupt the streak.
        template = dict(
            version=2,
            profile="daily",
            kit="0.1.11",
            hash="h",
            machine="a" * 32,
            series="e" * 64,
            package="b" * 64,
            verified=6,
            physical=True,
            pending=0,
            restoration="VERIFIED",
            interrupted=False,
            elapsedMs=100,
            workload=dict(count=2, routes=["general"]),
            cases=[dict(id=j, status="PASS") for j in daily14.DAILY],
        )
        self.assertTrue(daily14.baseline(template))
        for patch_ in (
            dict(pending=1),
            dict(interrupted=True),
            dict(package=None),
            dict(verified=5),
            dict(restoration="RESTORE_PENDING"),
            dict(cases=template["cases"][:-1]),
        ):
            self.assertFalse(daily14.baseline(dict(template, **patch_)))
        paths = []
        for i, day in enumerate((1, 2, 2, 3, 5, 6, 7)):
            date = f"2026-12-{day:02d}"
            data = dict(
                template,
                day=date,
                start=date + "T00:00:00+00:00",
                run=f"202612{day:02d}-000000-{i:08d}",
            )
            if i == 2:
                data["cases"] = [*template["cases"][:-1], dict(id="J03", status="FAIL")]
            if i == 6:
                data["series"] = "b" * 64
            path = self.root / f"{i}.json"
            path.write_text(json.dumps(data))
            paths.append(path)
        merged = daily14.merge(paths + [paths[0]])
        self.assertEqual(merged["runs"], 7)
        self.assertEqual(merged["firstFailure"]["J03"][-1], "2026-12-02")
        a, b = merged["dailyBaselines"].values()
        self.assertEqual(
            (a["completedDays"], a["lastStreak"], a["longestStreak"]), (4, 2, 2)
        )
        self.assertEqual(b["completedDays"], 1)

    def test_smoke_cannot_cross_targets_or_packages(self):
        p = research.dispatch(
            ["acquire", "--route", "general-cloud", "--kind", "original", "--preview"]
        )
        cfg = dict(self.data, witness=dict(account="test", root="parent"))
        binding = acquire.bindings(cfg, "host", p)
        f = self.root / "report.json"
        f.write_text(
            json.dumps(
                dict(
                    machine="host",
                    tier="physical",
                    plan=p,
                    installedKit={"manifest": "a"},
                    restoration="VERIFIED",
                    blocker=None,
                    bindings=binding,
                    actions=[
                        dict(
                            kind="original",
                            routes=["general-cloud"],
                            verdict="PASS",
                            id=r["id"],
                        )
                        for r in SAMPLE[:2]
                    ],
                )
            )
        )
        args = (Mock(), argparse.Namespace(smoke=[f]), dict(p, count=5), "host")
        acquire.approve_smoke(*args, binding, "a")
        for ids in (
            dict(account="another", root="parent"),
            dict(account="test", root="another"),
        ):
            changed = acquire.bindings(dict(cfg, witness=ids), "host", p)
            with self.assertRaisesRegex(ValueError, "SMOKE_MISMATCH"):
                acquire.approve_smoke(*args, changed, "a")
        with self.assertRaisesRegex(ValueError, "SMOKE_MISMATCH"):
            acquire.approve_smoke(*args, binding, "b")

    def test_missing_action_cannot_be_reported_as_pass(self):
        with patch("photos.verify", side_effect=ValueError("SITE_UNREACHABLE")):
            path = Path(research.dispatch(["acquire", "--delay", "0"])["report"])
        data = json.loads(path.read_bytes())
        data["cases"][0].update(attempted=True, status="PASS")
        data["counts"] = {"PASS": 1}
        with self.assertRaisesRegex(ValueError, "TOTALS"):
            daily14.validate(data, path)
        data["totals"].update(attempted=1, verified=1)
        with self.assertRaisesRegex(ValueError, "INCOMPLETE_CASE"):
            daily14.validate(data, path)

    def test_failed_preflight_keeps_all_and_summary(self):
        with patch("photos.verify", side_effect=ValueError("SITE_UNREACHABLE")):
            result = research.dispatch(["run", "--all", "--delay", "0"])
        self.assertEqual(result["counts"], {"BLOCKED": 1, "NOT_RUN": 41})
        self.assertTrue(research.dispatch(["validate", result["report"]])["valid"])
        summary = research.dispatch(["sanitize", result["report"]])["file"]
        self.assertNotIn(str(self.root), Path(summary).read_text())
        self.assertEqual(research.dispatch(["merge", summary, summary])["runs"], 1)

    def test_stop_pending_no_replay(self):
        path = self.root / "restore.json"
        old = dict(run="prior", resolved=False, pending={"outputId": "unknown"})
        path.write_text(json.dumps(old))
        result = research.dispatch(["daily"])
        self.assertEqual(result["restoration"], "RESTORE_PENDING")
        self.assertEqual(
            research.dispatch(["recover", "--review", "prior"])["blocker"],
            "RECONCILE_FIRST",
        )
        self.assertEqual(json.loads(path.read_bytes()), old)

    def test_align_or_block(self):
        ui = Settings()
        ui.base = Mock(return_value=False)
        ui.settings = Mock(return_value={})
        ui.close = ui.escape = ui.focus = ui.vision = Mock()
        p = research.dispatch(["plan"])
        p["baseline"] = ["general"]
        op = acquire.Operator(
            ui, p, {"actions": []}, Mock(), Mock(), ui.clock.wait, Mock(), {}
        )
        op.tx.clock = ui.clock.now
        with self.assertRaisesRegex(ValueError, "START_MISMATCH"):
            op.start()
        self.assertFalse(ui.clicks)
        p["alignment"] = True
        op.start()
        self.assertEqual(ui.values, {"general"})
        op.switch({"redown"})
        self.assertEqual(op.restore(), "VERIFIED")
        self.assertEqual(ui.values, {"general"})
        self.assertEqual(op.report["observed"], ["redown"])

    def test_gate_before_input(self):
        with patch("acquire.Physical") as driver:
            result = research.dispatch(["acquire", "--count", "5", "--delay", "0"])
            self.assertEqual(result["blocker"], "VERIFIED_SMOKE_REQUIRED")
            driver.assert_not_called()
