import json
import tempfile
import unittest
from pathlib import Path
import custom
import sites
from evidence import compare, diagnostics, Stream, Files, write


class Contracts(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)

    def test_J41(self):
        call = lambda op, *args: sites.website(self.root, op, args)
        snap = call("list")
        for url in [
            "http://example.org",
            "https://example.org@evil.org/",
            "https://thanks-cohn.github.io.evil.org/",
            sites.PUBLIC + "bad",
            "https://x.test:443",
            "https://x.test/?a",
            "https://127.0.0.1/",
            "https://x.test/%2e",
        ]:
            with self.assertRaises(ValueError):
                call("add", "bad", url)
        key = list(call("add", "Other", "https://example.org/")["sites"])[-1]
        with self.assertRaises(ValueError):
            call("add", "Other", "https://example.org/")
        self.assertEqual(call("select", key)["selected"], key)
        self.assertNotIn(key, snap["sites"])
        self.assertEqual(call("remove", key, "confirm")["selected"], "photo-v2")
        for site in snap["sites"].values():
            self.assertTrue(sites.allowed(site, site["url"] + ("#library" if site["id"]=="photo-v2" else "#test-burst")))
            self.assertFalse(sites.allowed(site, site["url"] + "?test"))

    def test_J39(self):
        f = self.root / "test Ω.py"
        meta = f.with_suffix(".journey.json")
        m = json.loads((sites.HERE / "example.journey.json").read_bytes())
        write(meta, m)
        f.write_text(
            "open('touched','w').close()\ndef run(sdk):sdk.action('assert_site')"
        )
        info = custom.inspect_script(f)
        self.assertFalse((self.root / "touched").exists())
        f.write_text("def run(sdk):sdk.action('assert_site')")
        with self.assertRaises(ValueError):
            custom.execute(info, None, None)
        seen = []
        custom.execute(custom.inspect_script(f), seen.append, lambda: None)
        self.assertEqual(seen, ["assert_site"])
        for bad in [dict(api=2), dict(id="J00"), dict(requirements=["missing"])]:
            write(meta, dict(m, **bad))
            with self.assertRaises(ValueError):
                custom.inspect_script(f)
        write(meta, dict(m, timeout=1))
        f.write_text("def run(sdk):\n while True:pass")
        with self.assertRaises(TimeoutError):
            custom.execute(custom.inspect_script(f), seen.append, lambda: None)
        f.write_text("def run(sdk):print('x'*1000000);raise Exception()")
        with self.assertRaises(RuntimeError):
            custom.execute(custom.inspect_script(f), seen.append, lambda: None)

    def test_J24(self):
        row = dict(
            sequence=1,
            context="a",
            epochMs=1,
            monotonicNs=0,
            kind="screenshot",
            phase="attempt",
        )
        actions = [row, dict(row, sequence=2)]
        result = compare(actions, [dict(row, phase="input")])
        self.assertEqual([r["association"] for r in result["joins"]], ["ambiguous"] * 2)
        self.assertEqual(
            len(diagnostics([row, dict(row, sequence=4, epochMs=1000)])["gaps"]), 2
        )
        self.assertEqual(diagnostics([row, dict(row, context="b")])["contexts"], 2)
        self.assertEqual(compare(actions, [])["joins"][0]["association"], "unmatched")

    def test_J35(self):
        from desktop import recovery

        self.assertTrue(recovery("GOOGLE_TOKEN_EXPIRED", True, 1))
        for code in [
            "GOOGLE_AUTH_CHANGED",
            "GOOGLE_NETWORK",
            "GOOGLE_ACCESS_DENIED",
            "GOOGLE_QUOTA",
            "GOOGLE_CHROME_SIGN_IN",
        ]:
            self.assertFalse(recovery(code, True, 1))
        self.assertFalse(recovery("GOOGLE_AUTH_REQUIRED", False, 1))
        self.assertFalse(recovery("GOOGLE_SCOPE_REQUIRED", True, 0))


class Frontends(unittest.TestCase):
    def setUp(self):
        import research as engine

        self.engine = engine
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        old = engine.HOME, engine.RUNS
        self.addCleanup(setattr, engine, "HOME", old[0])
        self.addCleanup(setattr, engine, "RUNS", old[1])
        engine.HOME = self.root
        engine.RUNS = self.root / "reports"

    def test_J37(self):
        r = self.engine
        self.assertEqual(
            r.command(r'load "C:\Research\Δ Journey.py"'),
            ["load", r"C:\Research\Δ Journey.py"],
        )
        for delay in ["-1", "nan", "inf", "word"]:
            with self.assertRaises(ValueError):
                r.dispatch(["plan", "--delay", delay])
        with r.lock():
            with self.assertRaises(ValueError):
                r.dispatch(["run", "--delay", "0"])
        allcases = r.dispatch(["plan", "--all"])["cases"]
        self.assertEqual(len(allcases), 42)
        self.assertNotEqual(len(r.dispatch(["plan"])["cases"]), 42)
        for connection in ["fresh-connection", "already-connected"]:
            result = r.dispatch(
                r.command(
                    "plan --journey J03 --journey J04 --connection-mode " + connection
                )
            )
            self.assertEqual([c["id"] for c in result["cases"]], ["J03", "J04"])
        with self.assertRaises(ValueError):
            r.dispatch(["run", "--custom", str(sites.HERE / "example.py")])

    def test_J36_J38_J40(self):
        from unittest.mock import patch

        r = self.engine
        write(
            self.root / "setup.json",
            dict(identity=r.IDENTITY, version=r.BUILD, dedicated=True),
        )
        events = []

        class Browser:
            size = (1200, 800)

            def __init__(self, site, *args):
                events.append(("selected", site["id"]))

            def ready(self):
                events.append("ready")

            def navigate(self):
                events.append("navigate")

        for nav in ["manual", "automatic"]:
            for site in ["local", "canonical"]:
                events.clear()
                with (
                    patch.object(r, "Desktop", Browser),
                    patch.object(r.sites, "verify", lambda s: None),
                ):
                    result = r.dispatch(
                        [
                            "run",
                            "--website",
                            site,
                            "--navigation",
                            nav,
                            "--delay",
                            "0",
                            "--journey",
                            "J36",
                            "--journey",
                            "J38",
                            "--journey",
                            "J40",
                        ]
                    )
                self.assertEqual(result["counts"], {"PASS": 3})
                self.assertEqual(events[0], ("selected", site))
                self.assertEqual(events.count("navigate"), int(nav == "automatic"))
                r.dispatch(["validate", result["report"]])
                file = Path(result["report"]).parent
                (self.root / "later.jsonl").write_text(
                    json.dumps(dict(phase="input", epochMs=0))
                )
                r.dispatch(["attach", str(file), str(self.root / "later.jsonl")])
                self.assertEqual(
                    len(list(file.glob("attachment-*/comparison.json"))), 1
                )
                r.dispatch(["validate", result["report"]])
        with patch.object(r.sites, "verify", side_effect=ValueError("WRONG_ADDRESS")):
            result = r.dispatch(["run", "--website", "canonical", "--delay", "0", "--journey", "J36"])
            self.assertEqual(result["blocker"], "WRONG_ADDRESS")


class Witnesses(unittest.TestCase):
    def test_J03_J04_J05_discrepancy(self):
        import drive
        import time

        session = json.loads(
            (sites.HERE / "../evidence/campaign-xiii/quiet.json").resolve().read_bytes()
        )
        rows = drive.observe(session, "root", "managed", lambda q: {"files": []})
        self.assertEqual(len(rows), 2)
        self.assertTrue(all(w["reason"] == "NOT_VISIBLE" for w in rows))
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            (root / ".redown-test").touch()
            f = Stream(root / "files.jsonl", "filesystem")
            watcher = Files(root, f)
            name = "test-12345678-aaaa-aaaa-aaaa-000000000000-1.png"
            (root / name).write_bytes(b"fixture")
            try:
                for i in range(20):
                    if watcher.rows:
                        break
                    time.sleep(0.1)
                self.assertEqual(watcher.rows[0]["bytes"], 7)
            finally:
                watcher.close()
                f.close()
