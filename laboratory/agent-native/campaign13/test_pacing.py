"""Offline checks of image campaign pacing and dispatch boundaries."""

import random
import threading
import unittest
from types import SimpleNamespace
from unittest.mock import Mock, patch

import campaigns
import chrome_images as chrome
import experiment
import launcher
import research


def plan(flags):
    return campaigns.parse(research.command("run --url https://example.test --local " + flags))


class Planning(unittest.TestCase):
    def test_dispatch_and_inheritance(self):
        default = plan("")["lanes"][0]
        self.assertNotIn("min_delay", default)
        self.assertEqual(default["seed"], 13)
        for flag in ("--min-delay", "--max-delay"):
            self.assertTrue(campaigns.selected(["run", flag + "=0"]))
        args = research.command(
            "run --global --local --min-delay=.25 --seed 7 "
            "--next --url https://a.test --max-delay 90000 "
            "--next --url https://b.test --min-delay 0 --max-delay 0 --seed 0"
        )
        preview = research.dispatch(args + ["--preview"])
        with patch("experiment.run") as run:
            research.dispatch(args)
            actual = campaigns.public(run.call_args.args[1])
        self.assertEqual(preview, dict(actual, execute=False))
        self.assertEqual([(l["min_delay"], l["max_delay"], l["seed"])
                          for l in preview["lanes"]], [(.25, 90000, 7), (0, 0, 0)])
        self.assertNotIn("_url", preview["lanes"][0])

    def test_invalid(self):
        for flags in ("--min-delay 1", "--max-delay 0", "--min-delay 2 --max-delay 1",
                      "--min-delay -1 --max-delay 1", "--min-delay nan --max-delay 1",
                      "--min-delay 0 --max-delay inf", "--min-delay 0 --max-delay nope",
                      "--min-delay 0 --max-delay 1 --next --min-delay 1"):
            with self.subTest(flags=flags), self.assertRaises(ValueError):
                plan(flags)

    def test_gui(self):
        view = launcher.Launcher.__new__(launcher.Launcher)
        view.min_delay, view.max_delay, view.seed = Mock(), Mock(), Mock()
        view.min_delay.get.return_value = view.max_delay.get.return_value = ""
        view.seed.get.return_value = "13"
        args = research.command("campaigns run C01 --preview")
        self.assertEqual(research.dispatch(view.campaign_args(args)), research.dispatch(args))
        view.min_delay.get.return_value = "0.1"
        with self.assertRaisesRegex(ValueError, "MIN_AND_MAX"):
            research.dispatch(view.campaign_args(args))
        view.max_delay.get.return_value = "0.4"
        view.seed.get.return_value = "21"
        args = research.command("run --global --local --next --url https://a.test "
                                "--next --url https://b.test --seed 9 --max-delay=.3 --preview")
        lanes = research.dispatch(view.campaign_args(args))["lanes"]
        self.assertEqual([(l["min_delay"], l["max_delay"], l["seed"]) for l in lanes],
                         [(.1, .4, 21), (.1, .3, 9)])
        self.assertEqual(view.campaign_args(["run"]), ["run"])


class Actions(unittest.TestCase):
    def driver(self, flags="--min-delay 2 --max-delay 2"):
        d = chrome.Driver(research, SimpleNamespace(stop=threading.Event()), {}, Mock(), Mock())
        d.prepared_lane = None
        d.continuous = False
        d.first_group = 1
        d.shelf = Mock()
        d.call = Mock(return_value=dict(positions=[dict(provider="local", ready=True, id="redown")]))
        d.begin_recording = Mock()
        d._prepare_input = Mock()
        lane = plan(flags)["lanes"][0]
        d.top = lane["_url"]
        with patch.object(d, "_open_page"):
            d.prepare(lane, experiment.lane_record(lane))
        d.wait = Mock()
        d.call.reset_mock()
        return d

    def test_seed_and_discovery_independence(self):
        def sequence(seed):
            d = self.driver(f"--min-delay .5 --max-delay 1 --seed {seed}")
            for i in range(10):
                d.pace("scroll")
            self.assertEqual(d.rng.random(), random.Random(seed).random())
            samples = [event["sampledSeconds"] for event in d.row["pacing"]]
            self.assertTrue(all(.5 <= s <= 1 for s in samples))
            return samples
        self.assertEqual(sequence(13), sequence(13))
        self.assertNotEqual(sequence(13), sequence(14))
        d = self.driver("")
        d.pace("scroll")
        d.wait.assert_not_called()
        self.assertNotIn("pacing", d.row)

    @patch("desktop.control_keys", return_value=(False, False))
    def test_interruptions_and_zero(self, keys):
        for reason in ("STOPPED", "TIME_LIMIT", None):
            d = self.driver("--min-delay 0 --max-delay 0" if not reason else
                            "--min-delay 100000 --max-delay 100000")
            del d.wait
            d.deadline = .3
            clock = Mock(return_value=0)
            def sleep(n):
                clock.return_value += n
                if reason == "STOPPED":
                    d.ticket.stop.set()
            with patch("time.monotonic", clock), patch("time.sleep", side_effect=sleep) as wait:
                if reason:
                    with self.assertRaisesRegex(ValueError, reason):
                        d.pace("scroll")
                else:
                    d.pace("scroll")
                    wait.assert_not_called()
            event, = d.row["pacing"]
            self.assertEqual(event.get("interrupted"), reason)
            self.assertEqual(event["elapsedSeconds"], clock.return_value)
            self.assertLessEqual(clock.return_value, .3)

    def test_navigation_retry_and_scroll_settling(self):
        d = self.driver("--min-delay 20 --max-delay 20 --scroll-delay .6 --retry .4")
        d.guard = Mock()
        d.context = Mock()
        page = d.context.new_page.return_value
        page.url = d.lane["_url"]
        page.goto.side_effect = [TimeoutError(), None]
        d._open_page(d.lane, d.row)
        d.scroll_step()
        self.assertEqual([c.args[0] for c in d.wait.call_args_list],
                         [20, .4, 20, d.lane["ui_settle"], 20, .6])
        self.assertEqual(page.goto.call_args.kwargs["timeout"], d.lane["readiness_timeout"] * 1000)

    def test_native_order(self):
        d = self.driver("--min-delay 2 --max-delay 2 --action-delay 9")
        d.pid, d.pid_created = 1, 2
        with patch("desktop.focus_verified_browser"), patch("desktop.Desktop.__init__", return_value=None), \
                patch("chrome_images.observer"), patch.object(chrome.Input, "target", (0, 1, 2, (0,0,90,90)), create=True):
            ui = chrome.Input(d)
            ui.target = chrome.Input.target
        ui.in_menu, ui.size, ui.gui, ui.focus = True, (100, 100), Mock(), Mock()
        ui.stream, ui.journey, ui.selected = d, "test", {}
        d.locate = Mock(return_value=(10, 10))
        order = []
        d.wait.side_effect = lambda n: order.append(n)
        ui.gui.click.side_effect = lambda *a, **kw: order.append("click")
        ui.point("resource", (10, 10), "right", ("image",))
        ui.point("parent", (20, 20), roles=("item",), hover=True)
        ui.point("leaf", (30, 30), roles=("item",), before_click=lambda: order.append("commit"))
        self.assertEqual(order, [2, "click", 2, 2, "commit", "click"])
        self.assertEqual([e["action"] for e in d.row["pacing"]],
                         ["right-click", "menu-hover", "menu-select"])

    def test_screenshot_and_viewport_paths(self):
        for mode in ("--screenshot", "--viewport-after", "--viewport-screenshots"):
            d = self.driver("--min-delay 2 --max-delay 2 --count 1 " + mode)
            d.guard = d.check_page = d.configure = d.restore = Mock()
            d.ready = Mock(return_value=set())
            d.ui = Mock()
            d.call.return_value = [dict(id="test", kind="screenshot", state="rejected",
                                        outputs=[], code="REJECTED")]
            order = []
            d.wait.side_effect = lambda n: order.append(n)
            d.ui.key.side_effect = lambda *args: order.append("key")
            def save():
                order.append("save")
            if mode == "--screenshot":
                d.locate = Mock(return_value=(10, 10))
                entry = dict(action="screenshot")
                d.act(dict(src="x", host="y"), entry, save)
                actions = ["screenshot-shortcut"]
            else:
                d.continuous = True
                d.viewport = Mock()
                d.viewport.evaluate.return_value = dict(top=0, position=0, height=50,
                                                         size=80, nested=False, furthest=50)
                photo = d.row["viewport"]
                photo["route"] = d.route
                self.assertEqual(experiment.photograph(d, d.lane, photo, save), "count")
                self.assertTrue(photo["positionRestored"])
                entry, = photo["attempts"]
                actions = ["viewport-scroll", "viewport-shortcut"]
            self.assertEqual(entry["state"], "failed")
            self.assertEqual(order[order.index("key")-2:order.index("key")], [2, "save"])
            self.assertEqual([e["action"] for e in d.row["pacing"]], actions)
            d.call.assert_called_once_with("operations.list")

    def test_recovery_and_interruption(self):
        d = self.driver()
        d.check_page = Mock()
        frame = Mock(url=d.top)
        handle = frame.evaluate_handle.return_value.as_element.return_value
        handle.evaluate.return_value = {"visible": False}
        handle.bounding_box.return_value = None
        with self.assertRaisesRegex(ValueError, "TARGET_CHANGED"):
            d.locate(dict(frame=frame, host=d.top, src="test"), scroll=True)
        handle.scroll_into_view_if_needed.assert_called_once()
        self.assertEqual([e["action"] for e in d.row["pacing"]], ["scroll-to-image"])
        d.wait.side_effect = ValueError("STOPPED")
        d.candidates = [dict(frame=frame, host=d.top, src="test")]
        d.guard = Mock()
        with self.assertRaisesRegex(ValueError, "STOPPED"):
            d.candidate(0)
        self.assertEqual(d.row["pacing"][-1]["interrupted"], "STOPPED")
        handle.scroll_into_view_if_needed.assert_called_once()

    def test_continuation(self):
        d = self.driver()
        d.page = Mock(url=d.top)
        missing, button = Mock(), Mock()
        missing.as_element.return_value = None
        d.page.evaluate_handle.side_effect = [missing, button]
        self.assertTrue(d.continue_discovery("auto"))
        self.assertEqual([e["action"] for e in d.row["pacing"]],
                         ["continuation-scroll", "next-page"])
        self.assertEqual(button.evaluate.call_count, 2)
        missing.dispose.assert_called_once()
        button.dispose.assert_called_once()
