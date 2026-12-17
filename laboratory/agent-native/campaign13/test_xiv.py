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
            "Bungle Research Lab | CATALOG",
            "Bungle Research Lab | CATALOG | MACHINE VISION - Google Chrome",
        ):
            self.assertIsNone(vision.parse(t).fixture)
        t = "Bungle Research Lab | EXPANDED | IMG-0032257BF3 | 0/4 | LOADING - Chromium"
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
            "run --all-legacy --retry=10s --readiness-timeout=120s --max-retries=2",
            "daily --retry 1000ms",
            "acquire --sequential --kind original --route general-cloud --retry=1000ms",
        ):
            plan = research.dispatch(research.command(arguments + " --preview"))
            self.assertIsNone(plan["durationBudget"])
            self.assertEqual(plan["timing"]["sources"]["retry"], "flag")
            self.assertEqual(plan["kit"], "0.1.22")
        for bad in ["0s", "-1s", "100", "1000", "infs", "NaNs"]:
            with self.assertRaises(ValueError):
                routes.duration(bad)
        for flags in [
            "--max-retries=-1",
            "--max-seconds=0",
            "--disk-mib=-1",
            "--count=0",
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
            with self.assertRaisesRegex(ValueError, "RESTORE_PENDING"):
                research.dispatch(["plan", "--remaining", str(f), "--review", "r"])

    def test_distinct_rows(self):
        N = lambda role, name, checked=None: windows14.Node(
            role, name, (1, 1, 4, 4), checked
        )
        nodes = [
            N("text", n) for n in ("Save screenshots", "Local", "Google Drive", "Dropbox", "OneDrive")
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
        fake = Mock(times={"view_timeout": 12})
        fake.nodes.side_effect = [
            [n("document", "", (5, 5, 300, 300)), n("check", "", (30, y, 40, y + 10))]
            for y in [500, 350, 255, 205, 205]
        ]
        self.assertEqual(
            windows14.Physical.show(fake, "panel", lambda rows: rows[1]).box[1], 205
        )
        self.assertEqual(fake.scroll.call_count, 2)
        self.assertEqual(fake.nodes.call_count, 5)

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

    def test_no_delay_between_distinct_changes(self):
        for delay, n in [("10s", 10), ("1000ms", 1)]:
            ui = Settings()
            tx = ui.tx(retry=delay)
            self.assertEqual(tx.apply({"redown"}, {"general"}), {"general"})
            tx.apply({"general"}, {"general"})
            self.assertEqual(ui.clicks, [("general", 0), ("redown", 0)])

    def test_late_history_match(self):
        a = dict(kind="screenshot", stem="Screenshot", routes=["redown"], start=stamp())
        row = dict(
            kind="screenshot",
            started=a["start"]["epochMs"],
            operationId="first",
            outputs=[dict(name="Screenshot-first-1.png", destination="redown")],
        )
        other = dict(
            row,
            operationId="other",
            outputs=[dict(name="Screenshot-other-1.png", destination="general")],
        )
        self.assertIs(windows14.attributed([other, row], a), row)
        with self.assertRaisesRegex(ValueError, "OUTSIDE_ACTIVITY"):
            windows14.attributed([row, dict(row, operationId="ambiguous")], a)

    def test_nested_menu_ignores_old_popup(self):
        ui = Mock(times={"menu_settle": 0, "submenu_settle": 0, "menu_timeout": 1})
        ui.xy.return_value = (100, 100)
        ui.poll.side_effect = lambda fn, timeout: fn()

        def item(label, x):
            return windows14.Node(
                "item", label, (x, 100, x + 100, 120), popup=(x, 100, x + 100, 240)
            )

        rows = [item("ReDown", 90)]
        ui.nodes.side_effect = lambda scope: rows.copy()

        def click(name, *args, **kw):
            if name == "leaf":
                kw["before_click"]()
            else:
                rows.append(
                    {
                        "resource": item("ReDown", 100),
                        "ReDown": item("Local", 200),
                        "Local": item("ReDown Folder", 300),
                    }[name]
                )

        ui.point.side_effect = click
        commit = Mock()
        windows14.Physical.native_photo(ui, {}, "redown", list(routes.ROUTES), commit)
        commit.assert_called_once()
        self.assertEqual(ui.point.call_args.args[1], (350, 110))

    def test_slow_settle(self):
        ui = Settings()
        ui.settlement = lambda: "pending" if ui.clock.t < 12 else "settled"
        ui.tx().apply({"redown"}, {"general"})
        self.assertAlmostEqual(ui.clicks[-1][1], 12)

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
        observe = Mock(side_effect=["unknown", "pending", "ready", "not-authorized"])
        for status in ("unknown", "pending", "ready", "not-authorized"):
            self.assertEqual(ui.tx().ready("general-cloud", observe), status)
        self.assertEqual(ui.clock.t, 0)

    def test_x11_provider_labels_are_scoped(self):
        ui = Mock()
        for label, expected in [
            ("NOT CONNECTED", "not-authorized"),
            ("CONNECTED", "ready"),
            ("CONNECTING", "pending"),
            ("", "unknown"),
        ]:
            ui.panel_nodes.return_value = [
                windows14.Node("text", name, (0, 0, 10, 10))
                for name in ("Google Drive", label, "Local", "AVAILABLE")
            ]
            self.assertEqual(windows14.Physical.provider(ui, "general-cloud"), expected)
            self.assertEqual(windows14.Physical.provider(ui, "general"), "ready")

    def test_menu_observed_projection_and_closed_failed_probe(self):
        ui = Mock(times={"menu_settle": 0, "menu_timeout": 1})
        ui.xy.return_value = (20, 20)
        ui.poll.side_effect = lambda fn, timeout: fn()
        commit = Mock()
        for enabled in (True, False):
            popup = []
            ui.nodes.side_effect = lambda scope: list(popup)

            def click(name, *args, **kw):
                if name == "resource":
                    popup.append(
                        windows14.Node(
                            "item",
                            "Save to Local · ReDown Folder",
                            (20, 20, 60, 60),
                            enabled=enabled,
                            popup=(20, 20, 60, 60),
                        )
                    )
                if kw.get("before_click"):
                    kw["before_click"]()

            ui.point.side_effect = click
            if enabled:
                windows14.Physical.native_photo(
                    ui, {}, "redown", list(routes.ROUTES), commit
                )
            else:
                with self.assertRaisesRegex(ValueError, "MENU_MISSING"):
                    windows14.Physical.native_photo(
                        ui, {}, "redown", list(routes.ROUTES), commit
                    )
            commit.assert_called_once()
        ui.key.assert_called_with("dismiss-menu", "esc")

    def test_provider_only_deadline(self):
        p = research.dispatch(["plan", "--journey", "J33", "--readiness-timeout=300s"])
        self.assertIsNone(p["cases"][0]["timeout"])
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
        for other, status in [
            (None, "NOT_CHECKED"),
            (Image.new("RGB", (200, 200)), "DIFFERENT"),
            (Image.new("RGB", (100, 200)), "UNAVAILABLE"),
        ]:
            saved = witness.reconcile(self.local, item, exp, "general", other)
            self.assertEqual(saved["visual"], status)
            self.assertEqual(saved["dimensions"], [200, 200])
            self.assertEqual(saved["sha256"], result["sha256"])
        (self.root / "unrelated.crdownload").touch()
        self.local.snapshot("Screenshot")
        (self.root / "Screenshot-new.crdownload").touch()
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
        # Same-day failures are retained in a merged report.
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
            if i == 5:
                data["cases"] = [dict(id="SWEEP", status="REVIEW_PENDING")]
            if i == 6:
                data["series"] = "b" * 64
            path = self.root / f"{i}.json"
            path.write_text(json.dumps(data))
            paths.append(path)
        merged = daily14.merge(paths + [paths[0]])
        self.assertEqual(merged["runs"], 7)
        self.assertEqual(merged["firstFailure"]["J03"][-1], "2026-12-02")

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
            result = research.dispatch(["run", "--all-legacy", "--delay", "0"])
        self.assertEqual(result["counts"], {"BLOCKED": 1, "NOT_RUN": 41})
        self.assertTrue(research.dispatch(["validate", result["report"]])["valid"])
        summary = research.dispatch(["sanitize", result["report"]])["file"]
        self.assertNotIn(str(self.root), Path(summary).read_text())
        self.assertEqual(research.dispatch(["merge", summary, summary])["runs"], 1)

    def test_stop_pending_no_replay(self):
        path = self.root / "restore.json"
        old = dict(run="prior", resolved=False, pending={"outputId": "unknown"})
        path.write_text(json.dumps(old))
        with patch("photos.verify", side_effect=ValueError("SITE_UNREACHABLE")):
            result = research.dispatch(["daily"])
        self.assertEqual(result["restoration"], "RESTORE_PENDING")
        self.assertEqual(
            research.dispatch(["recover", "--review", "prior"])["blocker"],
            "RECONCILE_FIRST",
        )
        self.assertEqual(json.loads(path.read_bytes()), old)

    def test_no_false_pending(self):
        ui = Mock(_in_panel=False)
        ui.settings.side_effect = ValueError("CONTROL_UNKNOWN")
        with patch("acquire.Physical", return_value=ui), patch(
            "photos.verify", return_value=SAMPLE
        ):
            r = research.dispatch(["run", "--delay", "0", "--timeout", "1"])
        self.assertEqual(r["restoration"], "UNCHANGED")
        self.assertFalse((self.root / "restore.json").exists())
        ui.close.assert_not_called()
        self.assertTrue(research.dispatch(["validate", r["report"]])["valid"])

    def test_round_limits(self):
        p = research.dispatch(
            [
                "plan",
                "--profile",
                "rounded",
                "--count",
                "1041",
                "--campaigns",
                "3",
                "--max-seconds",
                "90000",
                "--disk-mib",
                "1",
            ]
        )
        self.assertEqual(
            (p["campaigns"], p["count"], p["durationBudget"]), (3, 1041, 90000)
        )
        self.assertEqual(
            research.dispatch(["plan", "--max-seconds", "1"])["durationBudget"], 1
        )
        self.assertEqual((p["delay"], p["timeout"]), (10, 10))
        menu = list(routes.ROUTES)
        rows = [
            r
            for i in range(4)
            for r in acquire.workload(
                ["original", "thumbnail", "screenshot"], menu, ["redown-folder"], p, i
            )
        ]
        self.assertEqual({r[0] for k, r in rows if k != "screenshot"}, set(menu))
        self.assertEqual(
            [r for k, r in rows if k == "screenshot"], [["redown-folder"]] * 4
        )

    def test_inspect_no_input(self):
        os = Mock()
        os.title.return_value = vision.State(None, 0, 0, "CATALOG", False)
        os.nodes.return_value = [
            windows14.Node("document", "Bungle Research Lab | CATALOG", (1, 2, 3, 4))
        ]
        with patch("windows14.observer", return_value=os), patch(
            "desktop.foreground", return_value=(1, 2, 3, ())
        ), patch("windows14.capabilities", return_value={}), patch("windows14.prepare"):
            self.assertEqual(
                research.dispatch(["inspect", "--delay", "0"])["shelf"], "closed"
            )
        self.assertEqual([v[0] for v in os.method_calls], ["title", "nodes"])

    def test_receipt_not_toast(self):
        action = dict(kind="screenshot", start=stamp(), stem="Screenshot")
        record = dict(
            kind="screenshot",
            state="pending",
            started=stamp()["epochMs"],
            outputs=[],
            count=0,
        )
        with self.assertRaisesRegex(ValueError, "OUTPUT_UNVERIFIED"):
            acquire.outcome(action, record)
        record.update(state="failed")
        self.assertEqual(acquire.outcome(action, record), [])

    def test_linux_observer(self):
        import sys

        with patch.dict(sys.modules, linux14=Mock()), patch(
            "windows14.sys.platform", "linux"
        ):
            windows14.observer(("target",))
            sys.modules["linux14"].Observer.assert_called_once_with(("target",))
