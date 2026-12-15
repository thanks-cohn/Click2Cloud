"""No provider requests. Exercise the real planner, operator, checkpoints and exports."""

from pathlib import Path
import json
import tempfile
import unittest
from unittest.mock import patch
import acquire, research, routes
from test_rounded import exercise, Fixture


def reproduce(folder, flags=(), count=3, stop=False, ready=True, provider="google"):
    instances = []
    original = Fixture.__init__
    dispatch = Fixture.native_photo

    def init(ui, *args):
        original(ui, *args)
        instances.append(ui)
        ui.native_values = {"redown"}
        ui.values = {"redown"}
        ui.paths = []

    def native(ui, geometry, key, full, commit):
        assert set(full) == ui.native_values
        ui.paths.append(routes.menu_path(key, full))
        return dispatch(ui, geometry, key, full, commit)

    def status(ui, key):
        if routes.route(key).provider == provider and not ready:
            return "not-authorized"
        return "ready"

    with (
        patch.object(Fixture, "__init__", init),
        patch.object(Fixture, "native_photo", native),
        patch.object(Fixture, "provider", status),
    ):
        report = exercise(
            folder,
            count=count,
            flags=["--profile", "rotation", "--provider", provider, *flags],
            stop=stop,
        )
    return report, instances[0]


class Isolation(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)

    def test_dropbox_focused_actions_and_cleanup(self):
        report, ui = reproduce(self.root, count=1, provider="dropbox")
        self.assertEqual(report["restoration"], "VERIFIED")
        self.assertEqual(ui.native_values, {"redown"})
        self.assertEqual(ui.values, {"redown"})
        self.assertEqual(len(ui.paths), 4)
        self.assertTrue(all(path[:2] == ["ReDown", "Dropbox"] for path in ui.paths))
        self.assertEqual(
            {(a["kind"], *a["routes"]) for a in report["actions"]},
            {(kind, key) for kind in ("original", "thumbnail", "screenshot")
             for key in ("dropbox-root", "dropbox-folder")},
        )
        self.assertEqual(report["counts"], {"REVIEW_PENDING": 1})
        public = (self.root / "controlled-research.json").read_text()
        self.assertNotIn("test-parent", public)
        self.assertIn("dropboxContentHash", (self.root / "private.json").read_text())

    def test_dropbox_unavailable(self):
        r, ui = reproduce(self.root, count=1, ready=False, provider="dropbox")
        self.assertEqual(r["actions"], [])
        self.assertEqual(ui.native_revision + ui.choice_revision, 0)

    def test_onedrive_focused_actions_and_cleanup(self):
        report, ui = reproduce(self.root, count=1, provider="onedrive")
        self.assertEqual(report["restoration"], "VERIFIED")
        self.assertEqual(ui.native_values, {"redown"})
        self.assertEqual(ui.values, {"redown"})
        self.assertEqual(len(ui.paths), 4)
        self.assertTrue(all(path[:2] == ["ReDown", "OneDrive"] for path in ui.paths))
        self.assertEqual(
            {(a["kind"], *a["routes"]) for a in report["actions"]},
            {(kind, key) for kind in ("original", "thumbnail", "screenshot")
             for key in ("onedrive-root", "onedrive-folder")},
        )
        self.assertEqual(report["counts"], {"REVIEW_PENDING": 1})
        public = (self.root / "controlled-research.json").read_text()
        self.assertNotIn("test-parent", public)
        self.assertIn("driveId", (self.root / "private.json").read_text())

    def test_onedrive_scope_and_totals(self):
        for action, width in (("original", 2), ("thumbnail", 2), ("screenshot", 2), ("right-click", 4), ("all", 6)):
            with self.subTest(action=action), tempfile.TemporaryDirectory() as home:
                report, ui = reproduce(Path(home), flags=["--action", action], count=2, provider="onedrive")
                totals = report["coverage"]["actionTotals"]
                for k in ("intended", "attempted", "receiptComplete", "reviewPending"):
                    self.assertEqual(totals[k], 2 * width)
                self.assertEqual(totals["independentlyVerified"], 0)
                self.assertEqual(ui.native_values, {"redown"})
                self.assertEqual(ui.values, {"redown"})

    def test_historical_routes(self):
        from plan14 import route_scope
        self.assertEqual(route_scope("0.1.16"), list(routes.ROUTES)[:4])
        self.assertEqual(route_scope("0.1.17"), list(routes.ROUTES)[:6])
        self.assertEqual(route_scope("0.1.18"), list(routes.ROUTES))

    def test_onedrive_unavailable(self):
        r, ui = reproduce(self.root, count=1, ready=False, provider="onedrive")
        self.assertEqual(r["actions"], [])
        self.assertEqual(ui.native_revision + ui.choice_revision, 0)

    def test_unchecked_google_mixed_menu_and_receipt_only(self):
        r, ui = reproduce(self.root)
        self.assertEqual(len(r["actions"]), 18)
        self.assertEqual(r["counts"], {"REVIEW_PENDING": 1})
        self.assertEqual(r["restoration"], "VERIFIED")
        self.assertEqual(ui.native_values, {"redown"})
        self.assertEqual(ui.values, {"redown"})
        self.assertEqual(ui.native_revision, 4)
        self.assertTrue(all(p[:2] == ["ReDown", "Google Drive"] for p in ui.paths))
        self.assertEqual({p[-1] for p in ui.paths}, {"General Cloud", "ReDown Folder"})
        self.assertTrue(
            all(
                a["routes"] in (["general-cloud"], ["redown-folder"])
                for a in r["actions"]
            )
        )
        bins = r["coverage"]["destinations"]
        self.assertEqual({b["format"] for b in bins}, {"jpeg", "png", "webp"})
        self.assertEqual(sum(b["reviewPending"] for b in bins), 18)
        self.assertEqual(sum(b["independentlyVerified"] for b in bins), 0)
        exported = json.loads((self.root / "controlled-research.json").read_bytes())
        self.assertEqual(exported["domains"]["native"]["owned"]["revision"], 4)
        self.assertEqual(exported["scope"]["provider"], "google")

    def test_screens_only_native_never_touched(self):
        r, ui = reproduce(self.root, ["--action", "screenshot"], 1)
        self.assertEqual(len(r["actions"]), 2)
        self.assertEqual(ui.native_revision, 0)
        self.assertEqual(ui.values, {"redown"})

    def test_right_click_only_stop_no_screens(self):
        r, ui = reproduce(self.root, ["--action", "right-click"], 1, True)
        self.assertEqual(r["blocker"], "STOPPED")
        self.assertEqual(len(r["actions"]), 1)
        self.assertEqual(ui.choice_revision, 0)
        self.assertEqual(ui.native_values, {"redown"})
        self.assertEqual(r["restoration"], "VERIFIED")

    def test_unauthorized_keeps_denominators(self):
        r, ui = reproduce(self.root, count=2, ready=False)
        self.assertEqual(r["actions"], [])
        self.assertEqual(ui.native_revision + ui.choice_revision, 0)
        self.assertEqual(
            sum(b["unavailable"] for b in r["coverage"]["destinations"]), 12
        )

    def test_imported_rules_block_capture_only(self):
        with patch.object(Fixture, "mode", "imported"):
            r, ui = reproduce(self.root, count=1)
        self.assertEqual(len(r["actions"]), 4)
        self.assertEqual(ui.choice_revision, 0)
        self.assertIn("IMPORTED_RULES", r["cases"][0]["missing"])

    def test_planner_intersections_and_replay(self):
        p = research.dispatch(
            [
                "plan",
                "--provider",
                "google",
                "--action",
                "thumbnail",
                "--journey",
                "J07",
            ]
        )
        self.assertEqual(p["files"], 10)
        self.assertEqual(p["cases"][0]["id"], "J07")
        self.assertEqual(p["cases"][0]["steps"][0]["kinds"], ["thumbnail"])
        path = self.root / "plan.json"
        path.write_text(json.dumps(p))
        new = research.dispatch(["plan", "--replay", str(path)])
        self.assertEqual(p["cases"], new["cases"])
        for args in [
            ["--journey", "J03"],
            ["--journey", "J05"],
            ["--custom", "x.py"],
            ["--replay", str(path)],
            ["--route", "redown"],
            ["--website", "canonical"],
        ]:
            with self.assertRaisesRegex(ValueError, "FILTER"):
                research.dispatch(["plan", "--provider", "google", *args])
        p = research.dispatch(["plan", "--provider", "google", "--journey", "SWEEP"])
        self.assertEqual(p["cases"][0]["steps"][0]["kinds"], ["original", "screenshot"])

    def operator(self):
        ui = Fixture(None, None, True, False)
        ui.native_values = {"redown"}
        ui.values = {"general"}
        p = research.dispatch(["plan", "--action", "original"])
        states = []
        op = acquire.Operator(
            ui,
            p,
            dict(actions=[]),
            lambda *a, **kw: None,
            lambda **kw: states.append(json.loads(json.dumps(kw))),
            lambda t: None,
            lambda t: None,
            {},
        )
        op.vision = op.expanded = False
        op.baseline = set(ui.values)
        for d in op.domains.values():
            d.begin()
        return ui, op, states

    def test_native_aba_does_not_prevent_screen_restore(self):
        ui, op, states = self.operator()
        op.domains["native"].apply({"redown", "general-cloud"})
        op.selection({"redown"})
        ui.native_revision += 2
        self.assertEqual(op.restore(), "RESTORE_PENDING")
        self.assertEqual(ui.values, {"general"})
        self.assertEqual(ui.native_revision, 3)
        self.assertEqual(
            states[-1]["domains"]["native"]["conflict"], "OWNERSHIP_CONFLICT"
        )
        self.assertEqual(states[-1]["domains"]["screenshot"]["restoration"], "VERIFIED")

    def test_screenshot_aba_even_with_equal_manifest(self):
        ui, op, states = self.operator()
        op.selection({"redown"})
        ui.choice_revision += 2
        self.assertEqual(op.restore(), "RESTORE_PENDING")
        self.assertEqual(ui.values, {"redown"})
        self.assertEqual(ui.revision, 1)

    def test_stop_before_write_and_interrupted_readback(self):
        ui, op, states = self.operator()
        native = op.domains["native"]
        with patch.object(ui, "provider", side_effect=routes.Abort("STOPPED")):
            with self.assertRaises(routes.Abort):
                native.apply({"general"})
        self.assertEqual(ui.native_revision, 0)
        with patch.object(ui, "settlement", side_effect=routes.Abort("STOPPED")):
            with self.assertRaises(routes.Abort):
                native.apply({"redown", "general"})
        self.assertEqual(ui.native_revision, 1)
        interrupted = states[-1]
        self.assertTrue(interrupted["domains"]["native"]["pending"])
        self.assertEqual(op.restore(), "RESTORE_PENDING")
        self.assertEqual(ui.native_revision, 1)
        with self.assertRaisesRegex(ValueError, "WRITE_UNCERTAIN"):
            op.start(dict(interrupted, run="interrupted"))
        self.assertEqual(ui.native_revision, 1)

    def test_unreadable_card_does_not_block_sibling(self):
        ui, op, states = self.operator()
        with patch.object(ui, "read", side_effect=ValueError("WRONG_CARD")):
            op.start()
            self.assertEqual(op.mode, "unknown")
            self.assertIn("general", op.prepare_native(["general"], {}))
            op.restore_choices()
            self.assertEqual(ui.native_values, {"redown"})

    def test_unknown_authority_blocks_writes(self):
        ui, op, states = self.operator()
        with patch.object(ui, "provider", return_value="unknown"):
            with self.assertRaisesRegex(ValueError, "PROVIDER_UNCONFIRMED"):
                op.domains["native"].apply({"general-cloud"})
        self.assertEqual(ui.native_revision, 0)
