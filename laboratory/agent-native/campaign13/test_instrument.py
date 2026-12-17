import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch, Mock
import campaigns, research, recording, desktop
from chrome_images import Driver


class Policy(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.home = Path(tmp.name)
        home = patch.object(research, "HOME", self.home)
        home.start()
        self.addCleanup(home.stop)

    def preview(self, flags):
        return research.dispatch(research.command("run --preview " + flags))

    def test_rotation(self):
        with patch("experiment.run", side_effect=AssertionError()):
            p = self.preview("--discover-and-save-screenshots")
            self.assertEqual(
                [l["rotation"] for l in p["lanes"]],
                [
                    ["google", "dropbox"],
                    ["onedrive", "google"],
                    ["dropbox", "onedrive"],
                ],
            )
            p = self.preview(
                "--discover-only "
                + " ".join(f"--url https://site{i}.org" for i in range(12))
            )
            self.assertEqual(
                (p["planned"], p["diagnosticPlanned"], len(p["lanes"])), (0, 18, 12)
            )
            self.assertEqual(p["settings"]["screenshot_target"], "viewport")
            self.assertEqual(
                self.preview("--screenshot")["settings"]["screenshot_target"], "image"
            )
            self.assertEqual(list(self.home.iterdir()), [])

    def test_rejected_before_input(self):
        for flags in (
            "--discover-only --all",
            "--discover-only --auto-archive",
            "--discover-only --diagnostic-screenshots-per-site 1",
            "--discover-and-save-screenshots --discover-only",
            "--discover-and-save-screenshots --route redown",
            "--discover-only --scroll-distance 1 --scroll-pixels 5",
            "--discover-only --scroll-count -1",
            "--discover-only --scroll-timeout nan",
            "--discover-and-save-screenshots --screenshot-providers local,local",
        ):
            with self.subTest(flags=flags), self.assertRaises(ValueError):
                self.preview(flags)
        for flag in ("--auto-archive", "--discover-and-save-screenshots", "--local"):
            with self.assertRaises(ValueError):
                research.dispatch(["campaigns", "defaults", flag])
        if campaigns.BUILD == "0.1.17":
            with self.assertRaises(ValueError):
                self.preview("--all --report-limit 9")

    def test_simple_start_is_opt_in_and_only_for_image_campaigns(self):
        default = self.preview("--all --right-click --count 1")
        simple = self.preview("--all --right-click --count 1 --simple-start")
        self.assertFalse(default["simpleStart"])
        self.assertTrue(simple["simpleStart"])
        self.assertTrue(simple["verifyHistory"])
        self.assertFalse(default["verifyHistory"])
        history_only = self.preview("--all --right-click --count 1 --verify-history")
        self.assertFalse(history_only["simpleStart"])
        self.assertTrue(history_only["verifyHistory"])
        self.assertEqual(default["planned"], simple["planned"])
        with self.assertRaises(ValueError):
            self.preview("--discover-only --simple-start")
        with self.assertRaises(ValueError):
            self.preview("--all --simple-start --simple-start")

    def test_simple_start_does_not_take_ownership_of_recorder(self):
        driver = Driver.__new__(Driver)
        driver.simple_start = True
        driver.call = Mock(return_value={"positions": [
            {"provider": "dropbox", "id": "dropbox-root", "ready": True}
        ]})
        driver.begin_recording = Mock(side_effect=AssertionError("must not start"))
        row = {}
        driver.route_for({"provider": "dropbox"}, row)
        self.assertEqual(row["route"], "dropbox-root")
        driver.begin_recording.assert_not_called()

    def test_rendered_history_verification_waits_for_refresh(self):
        driver = Driver.__new__(Driver)
        driver.shelf = Mock()
        driver.guard = Mock()
        driver.call = Mock(return_value={"unused": True})
        driver.call.side_effect = lambda name: [{
            "id": "abc", "state": "complete",
            "outputs": [{"id": "out-1"}],
        }] if name == "operations.list" else None
        driver.lane = {"view_timeout": 1, "poll_interval": 0.001}
        driver.shelf.evaluate.side_effect = [
            None,  # Select History tab.
            None, {"complete": False, "output": False},  # Stale UI.
            None, {"complete": True, "output": True},   # Refreshed UI.
        ]
        self.assertEqual(
            driver.verify_rendered_history({"id": "abc"}, {"id": "out-1"}),
            "HISTORY_VERIFIED",
        )

    def test_rendered_history_verification_rejects_wrong_output(self):
        driver = Driver.__new__(Driver)
        driver.shelf = Mock()
        driver.guard = Mock()
        driver.call = Mock(return_value=[{
            "id": "abc", "state": "complete",
            "outputs": [{"id": "wrong"}],
        }])
        driver.lane = {"view_timeout": 1, "poll_interval": 0.001}
        driver.shelf.evaluate.return_value = None
        with self.assertRaisesRegex(ValueError, "HISTORY_MISMATCH"):
            driver.verify_rendered_history({"id": "abc"}, {"id": "out-1"})

    def test_options(self):
        research.dispatch(
            "campaigns defaults --screenshot-target image --max-scans unlimited --count 101 --scroll-pixels 200".split()
        )
        p = self.preview(
            "--discover-only --scroll-distance 2 --screenshot-target viewport"
        )
        self.assertNotIn("scroll_pixels", p["settings"])
        self.assertEqual(p["lanes"][0]["count"], 101)
        self.assertEqual(p["settings"]["max_scans"], "unlimited")
        research.dispatch(["campaigns", "defaults", "reset"])
        self.assertEqual(self.preview("--all --count 10001")["planned"], 180018)

    def test_ownership(self):
        with patch("desktop.psutil.Process") as proc, patch(
            "desktop.foreground", side_effect=ValueError("NO_WINDOW")
        ), patch("desktop.browser_windows") as wins, patch(
            "desktop.activate"
        ) as activate:
            proc.return_value.create_time.return_value = 42
            for rows, code in (
                ([], "UNAVAILABLE"),
                ([(1, 2, "A"), (2, 2, "B")], "AMBIGUOUS"),
            ):
                wins.return_value = rows
                with self.assertRaisesRegex(ValueError, code):
                    desktop.focus_verified_browser(2, 42, Mock(), Mock())
            with self.assertRaisesRegex(ValueError, "PROFILE_CHANGED"):
                desktop.focus_verified_browser(2, 41, Mock(), Mock())
            activate.assert_not_called()
            with patch(
                "desktop.foreground", side_effect=[ValueError(), (1, 2, 42, ())]
            ):
                wins.return_value = [(1, 2, "Browser")]
                self.assertEqual(
                    desktop.focus_verified_browser(2, 42, Mock(), Mock())[0], 1
                )
                activate.assert_called_once_with(1)

    def test_concurrent_change(self):
        d = Driver.__new__(Driver)
        d.kind = "screenshot"
        d.original = d.expected = {"general": False}
        d.changed = True
        d.outstanding = False
        d.revision = [0, 0]
        d.call = Mock(
            return_value={
                "config": {"screenshot": {"revision": 0, "choiceRevision": 1}}
            }
        )
        with self.assertRaisesRegex(ValueError, "CHOICES_CHANGED"):
            d.restore()
        d.call.assert_called_once_with("status")

    def test_incremental(self):
        s = dict(
            sessionId="abc",
            count=129,
            adapters={},
            schemaVersion=1,
            endedAt=1,
            state="Completed",
            pending=[],
            gaps=0,
        )

        def read(sid, a, b):
            return [
                dict(
                    phase="worker",
                    provider="global",
                    sessionId=sid,
                    sequence=i,
                    schemaVersion=1,
                )
                for i in range(a, b + 1)
            ]

        index = recording.Index(self.home / "events")
        self.addCleanup(index.db.close)
        fetch = Mock(side_effect=read)
        index.sync(s, fetch)
        s["count"] += 1
        index.sync(s, fetch)
        fetch.assert_called_with("abc", 130, 130)
        self.assertEqual(fetch.call_count, 3)
        with self.assertRaises(ValueError):
            index.sync(dict(s, count=131), lambda *args: [])
        with patch(
            "recording.evidence.digest", return_value="wrong"
        ), self.assertRaisesRegex(ValueError, "INTEGRITY"):
            recording.export_session(self.home, s, recording.pages(s, read))
        self.assertTrue(
            recording.export_session(self.home, s, recording.pages(s, read))["complete"]
        )
