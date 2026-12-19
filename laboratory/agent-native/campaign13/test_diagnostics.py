"""Offline lifecycle and archive checks. No control of the desktop."""

import json, tempfile, unittest, shutil, threading, time, os
from pathlib import Path
from unittest.mock import patch
import acquire, daily14, evidence, photos, research as lab, plan14, sites
from test_rounded import exercise, Fixture
from test_xiv import SAMPLE


class Diagnostics(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.home = Path(temp.name)
        for name, path in [
            ("HOME", self.home),
            ("RUNS", self.home / "reports"),
            ("CONTROL", self.home / "control"),
        ]:
            self.enterContext(patch.object(lab, name, path))
        self.enterContext(patch("desktop.control_keys", return_value=(False, False)))

    def run_one(self, stop=False):
        ticket = acquire.Start()
        if stop:
            ticket.stop.set()
        with patch("photos.verify", side_effect=ValueError("SITE_UNREACHABLE")):
            result = lab.dispatch(
                ["run", "--delay", "0", "--count", "1"], accepted=ticket
            )
        self.assertEqual(result["run"], ticket.run)
        path = Path(result["report"])
        self.assertEqual(path.parent.name, ticket.run)
        return path

    def export(self, path):
        result = lab.dispatch(["export", str(path)])
        data = json.loads(Path(result["file"]).read_bytes())
        self.assertEqual(data["run"], path.parent.name)
        return data

    def test_stop_history_and_collision(self):
        self.assertIsNone(daily14.latest(lab))
        with self.assertRaisesRegex(ValueError, "NO_REPORT"):
            lab.dispatch(["export"])
        paths = [self.run_one(i % 2 == 0) for i in range(5)]
        hashes = [evidence.digest(p) for p in paths]
        self.assertEqual(set(paths), {r["path"] for r in daily14.history(lab)})
        self.assertEqual(daily14.latest(lab), paths[-1])
        for i, path in enumerate(paths):
            for _ in range(2):
                data = self.export(path)
                self.assertEqual(
                    data["blocker"], "SITE_UNREACHABLE" if i % 2 else "STOPPED"
                )
                self.assertFalse(data["actions"])
        self.assertEqual(hashes, [evidence.digest(p) for p in paths])
        target = self.home / "test.json"

        def once():
            try:
                daily14.publish(target, {"run": "unchanged"})
            except ValueError:
                errors.append(1)

        errors = []
        jobs = [threading.Thread(target=once) for _ in range(4)]
        for job in jobs:
            job.start()
        for job in jobs:
            job.join()
        self.assertEqual(len(errors), 3)
        with self.assertRaisesRegex(ValueError, "EXPORT_EXISTS"):
            lab.dispatch(["export", str(paths[0]), "--out", str(paths[0])])
        self.assertEqual(hashes[0], evidence.digest(paths[0]))

    def test_corruption_and_partial(self):
        marker = self.home / "restore.json"
        marker.write_text("{")
        path = self.run_one()
        self.assertEqual(self.export(path)["restoration"], "RESTORE_PENDING")
        self.assertEqual(marker.read_text(), "{")
        with patch("evidence.Stream.close", side_effect=OSError("bad")):
            partial = self.run_one(True)
        self.assertEqual(partial.name, "partial.json")
        data = self.export(partial)
        self.assertTrue(data["partial"])
        self.assertEqual(data["blocker"], "STOPPED")
        self.assertTrue(data["events"])
        self.assertEqual(daily14.latest(lab), partial)
        self.assertEqual(self.export(path)["markerError"], "JSONDecodeError")

    def test_five_passes_restore_failure_and_partial_next(self):
        data = exercise(self.home, count=1, campaigns=5, flags=["--journey", "SWEEP"])
        self.assertEqual(len(data["campaigns"]), 5)
        self.assertEqual(len(set(c["campaignId"] for c in data["cases"])), 5)
        self.assertEqual(
            len(self.export(lab.RUNS / data["run"] / "report.json")["campaigns"]), 5
        )
        with tempfile.TemporaryDirectory() as tmp:
            original = acquire.Operator.execute

            def interrupt(op, case, rows, number, result):
                if number == 1:
                    raise lab.Abort("STOPPED")
                return original(op, case, rows, number, result)

            with patch.object(acquire.Operator, "execute", interrupt), patch.object(
                acquire.Operator, "restore", side_effect=ValueError("RESTORE_MISMATCH")
            ):
                data = exercise(
                    Path(tmp),
                    count=1,
                    campaigns=3,
                    flags=["--journey", "SWEEP"],
                    expected_blocker="STOPPED",
                )
                self.assertEqual(len(data["campaigns"]), 2)
                self.assertEqual(data["restoration"], "RESTORE_PENDING")
                self.assertEqual(data["cases"][-1]["status"], "PARTIAL")

    def test_history_compatibility(self):
        path = self.run_one(True)
        r = json.loads(path.read_bytes())
        original = json.loads(path.read_bytes())
        for kit in ("0.1.14", "0.1.12", "0.1.13", "0.1.15", "0.1.16", plan14.KIT):
            r = json.loads(json.dumps(original))
            p = r["plan"]
            if kit == "0.1.15":
                r.update(kit=kit, build="0.1.12")
                p.update(kit=kit, build="0.1.12", buildHash=plan14.DIAGNOSTICS_RECEIPT)
            elif kit == "0.1.16":
                r.update(kit=kit, build="0.1.13")
                p.update(kit=kit, build="0.1.13", buildHash="82695406b623e7bb56e1d5771ae3125b8b8aab74244c195794ea7f0814e77d5a")
            elif kit != plan14.KIT:
                old, release = photos.historical(kit)
                r.update(kit=kit, build="0.1.11")
                p.update(
                    kit=kit,
                    build="0.1.11",
                    buildHash=plan14.OLD_RECEIPT,
                    site=old,
                    release=release,
                )

            def write():
                evidence.write(path.parent / "plan.json", p)
                r["artifacts"]["plan.json"] = evidence.digest(path.parent / "plan.json")
                evidence.write(path, r)

            write()
            self.assertEqual(self.export(path)["kit"], kit)
            replay = lab.dispatch(["plan", "--replay", str(path.parent / "plan.json")])
            self.assertEqual(replay["site"]["url"], p["site"]["url"])
            self.assertEqual(replay["seed"], p["seed"])
            p["buildHash"] = "0" * 64
            write()
            with self.assertRaises(ValueError):
                lab.dispatch(["validate", str(path)])
            with self.assertRaises(ValueError):
                lab.dispatch(["plan", "--replay", str(path.parent / "plan.json")])

    def test_site_selection_and_snapshot(self):
        before = lab.dispatch(["plan"])
        self.assertEqual(before["site"]["url"], sites.CLOUD["url"])
        url = "https://mirror.example.org/photos/"
        key = lab.dispatch(["website", "add", "Mirror", url])["selected"]
        self.assertEqual(lab.dispatch(["plan"])["site"]["url"], url)
        plan = lab.dispatch(["plan", "--website", key])
        lab.dispatch(["website", "select", "photo-v2"])
        self.assertEqual(lab.dispatch(["plan"])["site"]["url"], before["site"]["url"])
        self.assertEqual(plan["site"]["url"], url)
        self.assertTrue(
            photos.representation(SAMPLE[0], "thumbnail", plan["site"])[
                "url"
            ].startswith(url)
        )
        path = self.home / "replay.json"
        evidence.write(path, plan)
        self.assertEqual(
            lab.dispatch(["plan", "--replay", str(path)])["site"], plan["site"]
        )

    def test_compatible_manifest_and_wrong_origin(self):
        import io, hashlib

        row = next(r for r in SAMPLE if r["format"] == "jpeg").copy()
        row["url"] = "photo-originals/" + row["source_image_id"] + ".jpg"
        inventory = json.dumps(dict(version="2.3.9", resources=[row])).encode()
        meta = json.dumps(
            dict(
                algorithm="SHA-256",
                inventory_version="2.3.9",
                photographs=1,
                technical_resources=0,
                artifacts=[
                    dict(
                        path="inventory.json",
                        size_bytes=len(inventory),
                        sha256=hashlib.sha256(inventory).hexdigest(),
                    )
                ],
            )
        ).encode()
        base = "https://next.example.org/test/"
        key = lab.dispatch(["website", "add", "Compatible", base])["selected"]
        site = photos.resolve(self.home, key)

        class Client:
            def open(self, url, timeout):
                f = io.BytesIO(
                    {
                        base + "inventory.json": inventory,
                        base + "release-checksums.json": meta,
                    }[url]
                )
                f.status = 200
                f.geturl = lambda: url
                return f

        rows = photos.verify(lambda *args, **kw: None, client=Client(), site=site)
        self.assertEqual(site["manifest"]["formats"], {"jpeg": 1})
        photos.check_site(site, site["releaseSha256"])
        self.assertEqual(
            photos.representation(rows[0], "original", site)["url"], base + row["url"]
        )
        with self.assertRaises(ValueError):
            photos.validate(dict(row, url="//another.example.org/photo.jpg"))
        with self.assertRaises(ValueError):
            photos.check_site(
                dict(site, url="https://127.0.0.1/"), site["releaseSha256"]
            )

    def test_stop_during_wait_and_final_write_failure(self):
        def pause(log, guard, site):
            lab.dispatch(["stop"])
            guard()
            self.fail("admitted more work after Stop")

        with patch("photos.verify", side_effect=pause):
            result = lab.dispatch(["run", "--delay", "0"])
        self.assertEqual(self.export(Path(result["report"]))["blocker"], "STOPPED")
        write = evidence.write

        def fail_report(path, value):
            if path.name == "report.json":
                raise OSError("write failed")
            write(path, value)

        with patch("evidence.write", side_effect=fail_report):
            path = self.run_one()
        self.assertTrue(self.export(path)["partial"])
        self.assertEqual(self.export(path)["blocker"], "SITE_UNREACHABLE")

    def test_pause_then_stop_before_first_gesture(self):
        timer = threading.Timer(0.22, lambda: lab.dispatch(["stop"]))

        def wait(log, guard, site):
            lab.dispatch(["pause"])
            timer.start()
            guard()
            self.fail("pause admitted work")

        with patch("photos.verify", side_effect=wait):
            result = lab.dispatch(["run", "--delay", "0"])
        timer.join()
        data = self.export(Path(result["report"]))
        self.assertEqual(data["blocker"], "STOPPED")
        self.assertGreater(data["pausedSeconds"], 0)
        self.assertFalse(data["actions"])

    def test_current_storage_failure_never_uses_older_report(self):
        old = self.run_one(True)
        with patch("acquire.durable", side_effect=OSError("write")):
            with self.assertRaisesRegex(ValueError, "RUN_STORAGE_UNAVAILABLE"):
                self.run_one(True)
        with self.assertRaisesRegex(ValueError, "NO_REPORT"):
            daily14.snapshot(None, "unwritten")
        self.assertEqual(len(daily14.history(lab)), 2)
        self.assertEqual(self.export(old)["run"], old.parent.name)
        with patch("os.link", side_effect=PermissionError()):
            with self.assertRaises(PermissionError):
                daily14.publish(self.home / "unwritable.json", {})
        self.assertFalse((self.home / "unwritable.json").exists())

    def test_failed_hash_and_corrupt_line_keep_useful_evidence(self):
        digest = evidence.digest

        def fail(path):
            if path.name == "actions.jsonl":
                raise OSError("hash failure")
            return digest(path)

        with patch("evidence.digest", side_effect=fail):
            path = self.run_one(True)
        with (path.parent / "actions.jsonl").open("a") as stream:
            stream.write("{")
        data = self.export(path)
        self.assertFalse(data["validatedReport"])
        self.assertEqual(data["finalizationError"], "OSError")
        self.assertEqual(data["streamGaps"][0]["stream"], "actions.jsonl")
        self.assertIn("stop-observed", [r["phase"] for r in data["events"]])
