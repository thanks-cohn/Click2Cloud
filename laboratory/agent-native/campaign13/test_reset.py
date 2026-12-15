"""Real dispatcher, lock, v2 checkpoint, domain transactions and operator cleanup. No network."""

import json
import tempfile
import threading
import time
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch
import acquire
import research
import reset
from test_rounded import Fixture


class Recovery(unittest.TestCase):
    runid = "20261215-051628-abcd1234"

    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        home = self.home = Path(tmp.name)
        self.root = home / "reports" / self.runid
        self.root.mkdir(parents=True)
        self.path = home / "restore.json"
        self.original = self.root / "checkpoint.json"
        for k, v in dict(
            HOME=home, RUNS=home / "reports", CONTROL=home / "control"
        ).items():
            p = patch.object(research, k, v)
            p.start()
            self.addCleanup(p.stop)
        self.ui = Fixture(None, None, False, False)
        self.ui.records = {}
        self.ui.panel_nodes = lambda: [SimpleNamespace(name="0.1.15")]
        self.ui.history = lambda: set(self.ui.records)
        p = patch.object(reset, "target", return_value=self.ui)
        self.target = p.start()
        self.addCleanup(p.stop)
        plan = research.dispatch(
            ["plan", "--provider", "local", "--count", "2", "--campaigns", "1"]
        )
        plan.update(
            kit="0.1.18",
            build="0.1.15",
            release=None,
            buildHash="622b9558ec8442437b98258bbc7c6b29fcd4a0607b4292427db05f544c910471",
        )
        acquire.durable(self.root / "plan.json", plan)
        acquire.durable(self.root / "start.json", dict(run=self.runid))
        self.domains = {}
        for name in ["native", "screenshot"]:
            owned = dict(
                selected=["general"],
                mode="menu" if name == "native" else "saved",
                revision=0,
                manifest=0 if name == "native" else 1,
            )
            self.domains[name] = dict(
                owned=owned,
                baseline=dict(owned, selected=["redown"]),
                pending=None,
                restoration="RESTORE_PENDING",
            )
        self.marker = dict(
            run=self.runid,
            profile=plan["profile"],
            machine=acquire.machine(home),
            journalVersion=2,
            resolved=False,
            expanded=False,
            vision=False,
            domains=self.domains,
            outstanding=[],
        )
        self.save()

    def save(self):
        for path in [self.path, self.original]:
            acquire.durable(path, self.marker)

    def reset(self):
        return research.dispatch(["reset", "--same-profile"])

    def test_restore_and_repeat(self):
        self.assertEqual(research.dispatch(["reset"])["blocker"], "PROFILE_REVIEW")
        prior = self.original.read_bytes()
        result = self.reset()
        print(
            "simulated",
            result["state"],
            result.get("domains"),
            self.ui.native_values,
            self.ui.values,
        )
        self.assertEqual(result["state"], "Ready", result)
        self.assertEqual(
            (self.ui.native_values, self.ui.values), ({"redown"}, {"redown"})
        )
        self.assertEqual((self.ui.native_revision, self.ui.choice_revision), (2, 2))
        self.assertEqual(self.reset()["restoration"], "UNCHANGED")
        self.assertEqual(self.target.call_count, 1)
        self.assertEqual(prior, self.original.read_bytes())
        self.assertEqual(
            prior, (Path(result["evidence"]) / "prior-restore.json").read_bytes()
        )
        self.assertEqual(
            research.dispatch(
                [
                    "run",
                    "--provider",
                    "local",
                    "--count",
                    "2",
                    "--campaigns",
                    "1",
                    "--preview",
                ]
            )["files"],
            12,
        )

    def test_idle(self):
        self.path.unlink()
        for _ in range(2):
            self.assertEqual(self.reset()["state"], "Ready")
        self.target.assert_not_called()
        self.assertFalse(self.path.exists())

    def test_contradictory_resolution(self):
        self.marker["resolved"] = True
        self.save()
        self.assertEqual(self.reset()["blocker"], "RECONCILE_FIRST")
        for domain in self.domains.values():
            domain.update(restoration="VERIFIED", owned=domain["baseline"])
        self.marker["outstanding"] = [{"actionId": "lost"}]
        self.save()
        self.assertEqual(self.reset()["state"], "Needs review")
        self.target.assert_not_called()

    def test_interrupt_running_or_paused(self):
        for domain in self.domains.values():
            domain.update(restoration="VERIFIED", owned=domain["baseline"])
        self.marker["resolved"] = True
        self.save()
        for paused in [False, True]:
            live = threading.Event()

            def operator():
                with research.lock():
                    control = research.CONTROL / (self.runid + ".json")
                    acquire.durable(
                        control, dict(command="pause" if paused else "resume")
                    )
                    acquire.durable(
                        research.CONTROL / "active.json", dict(run=self.runid)
                    )
                    live.set()
                    for i in range(100):
                        if reset.read(control)["command"] == "stop":
                            break
                        time.sleep(0.02)

            thread = threading.Thread(target=operator)
            thread.start()
            self.assertTrue(live.wait(2))
            self.assertEqual(self.reset()["interrupted"], self.runid)
            thread.join()
            self.assertEqual(
                reset.read(research.CONTROL / (self.runid + ".json"))["command"], "stop"
            )

    def test_conflict_and_restart(self):
        self.ui.native_revision = 9
        for _ in range(2):
            result = self.reset()
            self.assertEqual(result["blocker"], "OWNERSHIP_CONFLICT", result)
            self.assertEqual(self.ui.choice_revision, 2)
            self.assertEqual(self.ui.native_values, {"general"})
            self.assertFalse(reset.read(self.path)["resolved"])

    def test_lost_write_ack(self):
        self.domains["native"]["pending"] = self.domains["native"]["owned"]
        self.save()
        self.assertEqual(self.reset()["blocker"], "WRITE_UNCERTAIN")
        self.assertEqual(self.ui.native_revision, 0)

    def test_lost_save_ack(self):
        self.marker["outstanding"] = [{"actionId": "lost"}]
        self.save()
        self.assertEqual(self.reset()["blocker"], "RECONCILE_FIRST")
        self.assertEqual(self.ui.choice_revision, 0)
        self.assertEqual(self.original.read_bytes(), self.path.read_bytes())

    def test_terminal_review_and_pending(self):
        oid = "aabbccdd-0000-4000-8000-aaaaaaaaaaaa"
        self.marker["outstanding"] = [
            dict(
                operationId=oid,
                start=dict(epochMs=100),
                stem="Screenshot",
                routes=["general"],
                kind="screenshot",
            )
        ]
        self.save()
        r = self.ui.records[oid] = dict(
            operationId=oid,
            started=101,
            kind="screenshot",
            state="pending",
            count=1,
            outputs=[
                dict(
                    state="complete",
                    destination="general",
                    outputId=oid + "-1",
                    name="Screenshot-" + oid + "-1.png",
                )
            ],
        )
        self.assertEqual(self.reset()["blocker"], "OUTPUT_UNVERIFIED")
        r["state"] = "complete"
        result = self.reset()
        self.assertEqual(result["state"], "Ready", result)
        self.assertEqual(result["receipts"][0]["review"], "REVIEW_PENDING")

    def test_corrupt_and_wrong_machine(self):
        self.marker["machine"] = "0" * 32
        self.save()
        self.assertEqual(self.reset()["blocker"], "MACHINE_MISMATCH")
        self.path.write_text("{")
        self.assertEqual(self.reset()["state"], "Blocked")
        self.target.assert_not_called()

    def test_chrome_missing(self):
        self.target.side_effect = ValueError("DOCUMENT_MISSING")
        self.assertEqual(self.reset()["blocker"], "DOCUMENT_MISSING")
        self.assertEqual(self.path.read_bytes(), self.original.read_bytes())

    def test_reacquire(self):
        with patch(
            "acquire.Physical", side_effect=[ValueError("FOCUS_CHANGED"), self.ui]
        ), patch("reset.time.sleep"), patch.object(
            self.ui, "visible", return_value=True, create=True
        ):
            self.assertIs(
                reset.target(research, dict(site={}), None, lambda: None), self.ui
            )
