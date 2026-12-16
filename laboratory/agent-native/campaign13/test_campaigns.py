import json, os, unittest, subprocess, tempfile, sys
from pathlib import Path
from unittest.mock import patch
import campaigns as c
import experiment as x
import evidence
import research as lab

EXAMPLES = {
    "--all": 36,
    "--dropbox": 12,
    "--dropbox --onedrive": 24,
    "--url https://unsplash.com --all": 12,
    "--url https://unsplash.com --dropbox --onedrive": 8,
    "--url https://example.com": 12,
    "--url https://example.com --url https://commons.wikimedia.org/wiki/Commons:Featured_pictures --dropbox": 8,
    "--all --count 5": 90,
    "--all --right-click": 18,
    "--all --screenshot": 18,
    "--all --dropbox": 36,
    "--all --local": 48,
    "--google --drive --google-drive --right-click --screenshot --url https://a.test --url https://a.test": 4,
    "--url https://unsplash.com --dropbox --right-click --count 2 --next --url https://commons.wikimedia.org --onedrive --screenshot --count 3": 5,
    "--global --dropbox --onedrive --count 2 --next --url https://unsplash.com --right-click --next --url https://commons.wikimedia.org --google --screenshot --count 3": 7,
    "--global --all --right-click --next --url https://unsplash.com --count 2 --next --url https://commons.wikimedia.org --dropbox --screenshot --count 4": 10,
    "--url https://a.test --local --next --url https://a.test --screenshot": 10,
}


class Planner(unittest.TestCase):
    def test_examples(self):
        with patch("experiment.run", side_effect=AssertionError("preview had effects")):
            for cmd, count in EXAMPLES.items():
                with self.subTest(command=cmd):
                    self.assertEqual(
                        lab.dispatch(lab.command("run " + cmd + " --preview"))[
                            "planned"
                        ],
                        count,
                    )
            for cmd, count in [
                ("C04", 4),
                ("all", 36),
                (
                    "all --count 2 --provider all --action all --navigation automatic --export",
                    36,
                ),
            ]:
                self.assertEqual(
                    lab.dispatch(lab.command("campaigns run " + cmd + " --preview"))[
                        "planned"
                    ],
                    count,
                )
            self.assertEqual(len(lab.dispatch(["campaigns", "list"])["presets"]), 9)

    def test_inheritance(self):
        p = c.parse(
            lab.command(
                "run --global --all --seed 71 --max-attempts 12 --max-source-failures 5 --retry=10ms --next --url https://unsplash.com --max-source-failures 8 --seed 7 --max-attempts 10 --next --url https://commons.wikimedia.org --dropbox"
            )
        )
        self.assertEqual(
            [
                (l["seed"], l["max_source_failures"], l["max_attempts"], l["retry"])
                for l in p["lanes"]
            ],
            [(7, 8, 10, 0.01)] * 3 + [(71, 5, 12, 0.01)],
        )
        self.assertEqual(p["lanes"][-1]["provider"], "dropbox")
        self.assertEqual(c.parse(["run", "--global", "--local"])["planned"], 12)

    def test_launchers(self):
        url = "https://example.com/a?x=1&y=(2)#section"
        self.assertEqual(
            lab.command(r'run --custom "C:\foo bar\check.py"')[2],
            r"C:\foo bar\check.py",
        )
        self.assertEqual(
            lab.parser()
            .parse_args(lab.command('run --url "' + url + '"'))
            .suite["lanes"][0]["_url"],
            url,
        )
        root = lab.HERE.parents[2]
        directory = root if (root / "kit.json").exists() else lab.HERE
        cmd = (
            ["cmd", "/d", "/c", "launch.cmd"]
            if os.name == "nt"
            else ["sh", "launch.sh"]
        )
        with tempfile.TemporaryDirectory() as d:
            result = subprocess.check_output(
                cmd + ["run", "--url", url, "--dropbox", "--preview"],
                cwd=directory,
                env=dict(os.environ, REDOWN_LAB=d, REDOWN_PYTHON=sys.executable),
            )
            self.assertEqual(
                json.loads(result)["lanes"][0]["site"]["requested"]["url"],
                url.split("#")[0],
            )
            self.assertEqual(list(Path(d).iterdir()), [])

    def test_invalid(self):
        for bad in (
            "--all --profile standard",
            "--next --local",
            "--global --next --all",
            "--all --next",
            "--local --count -1",
            "--local --seed -1",
            "--local --seed 4 --seed 8",
            "--all --count 6 --max-attempts 5",
            "--local --max-source-failures 0",
            "--all --max-source-failures 101",
            "--all --provider dropbox",
            "--global --all --global",
            "--url ftp://a.test",
            "--url https://me:secret@a.test",
            "--url http://a:99999",
            "--all --timeout nan",
            "--all-legacy --url https://a",
            "--all --route redown",
            "--all --action thumbnail",
            "--all --history-timeout 0",
            "--all --count 101",
            "--all --journey J01",
            "--all --max-attempts 0",
            "--all --max-seconds inf",
        ):
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                lab.parser().parse_args(lab.command("run " + bad))
        self.assertTrue(lab.parser().parse_args(["run", "--all-legacy"]).all)
        self.assertEqual(lab.parser().parse_args(["run"]).command, "run")
        self.assertEqual(
            lab.parser()
            .parse_args(["run", "--provider", "onedrive", "--action", "original"])
            .command,
            "run",
        )

    def test_safe(self):
        for raw in (
            "https://a:b@cdn.test/x?token=SECRET",
            "https://cdn.test/x?X-Amz-Signature=SECRET",
            "https://cdn.test/users/SECRET/x",
            "https://cdn.test/x#SECRET",
            "https://cdn.test/x?email=SECRET",
        ):
            self.assertNotIn("SECRET", str(c.safe(raw)))
        self.assertEqual(
            c.safe("https://cdn.test/x?q=2&w=100")["url"],
            "https://cdn.test/x?q=2&w=100",
        )

    def test_recorder(self):
        import jsonschema

        path = Path(
            os.environ.get("REDOWN_RECORDER_TEST", lab.HERE / "source-session.json")
        )
        data = json.loads(path.read_bytes())
        jsonschema.validate(
            data, json.loads((lab.HERE / "session.schema.json").read_bytes())
        )
        rows = evidence.validate_session(data)
        event = next(r for r in rows if r["phase"] == "acquisition")
        self.assertEqual(
            (event["gestureId"], event["code"], event["stage"]),
            ("gesture", "SOURCE_HTTP_ERROR", "headers"),
        )
        self.assertNotEqual(
            event["provenance"]["sourceUrl"], event["provenance"]["hostUrl"]
        )
        event["provenance"]["redirects"] *= 6
        with self.assertRaises(ValueError):
            evidence.validate_session(data)


class Offline:
    def __init__(self, outcomes, available):
        self.outcomes = iter(outcomes)
        self.available = available

    def guard(self):
        pass

    def configure(self, action):
        pass

    def restore(self):
        pass

    def prepare(self, l, row):
        if l["provider"] == "google":
            raise ValueError("PROVIDER_UNAVAILABLE")
        if l["_url"] == "https://unavailable.test":
            raise ValueError("SITE_UNAVAILABLE")

    def candidate(self, n):
        if n < self.available:
            return {"identity": str(n)}

    def act(self, target, a, commit):
        commit()
        result = (
            next(self.outcomes, "verified")
            if a["action"] == "right-click"
            else "verified"
        )
        a.update(
            state=result,
            sourceRejected=result == "failed",
            acquired=result == "verified",
        )


class Lanes(unittest.TestCase):
    def exercise(self, outcomes, args="", available=100):
        plan = c.parse(lab.command("run --local --url https://example.test " + args))
        rows = [x.lane_record(l) for l in plan["lanes"]]
        x.execute(plan, dict(lanes=rows), Offline(outcomes, available), lambda: None)
        return rows

    def test_fifth(self):
        rows = self.exercise(
            ["failed"] * 5,
            "--next --url https://unavailable.test --local --next --url https://ok.test --google --dropbox --next --url https://ok.test --local",
        )
        self.assertEqual([len(l["attempts"]) for l in rows], [7, 0, 0, 4, 4])
        self.assertEqual(rows[0]["slots"][0]["reason"], "SOURCE_FAILURE_LIMIT_REACHED")
        self.assertEqual(x.summary(rows)["rejectedSources"], 5)
        self.assertEqual([a["image"] for a in rows[0]["attempts"]][-2:], ["0", "1"])
        self.assertEqual(rows[2]["slots"][0]["state"], "skipped")

    def test_reset_and_rates(self):
        rows = self.exercise(
            ["failed", "verified", "failed", "verified"], "--max-source-failures 2"
        )
        self.assertEqual(x.summary(rows)["rightClickAll"]["delivery"], 0.5)
        self.assertEqual(x.summary(rows)["rightClickFirst"]["delivery"], 0)
        self.assertEqual(x.summary(rows)["completion"], 1)
        self.assertEqual(x.summary(rows)["failedAttempts"], 2)
        self.assertEqual(
            [a["consecutive"] for a in rows[0]["attempts"] if a["sourceRejected"]],
            [1, 1],
        )

    def test_limits(self):
        for outcomes, args, n, reason in [
            (["failed"] * 2, "", 2, "CANDIDATE_EXHAUSTED"),
            (["failed"] * 2, "--max-attempts 2", 4, "ATTEMPT_LIMIT_REACHED"),
            (["unknown"], "", 4, "RECONCILIATION_REQUIRED"),
        ]:
            row = self.exercise(outcomes, args, n)[0]
            self.assertEqual(row["slots"][1]["reason"], reason)
            self.assertEqual(len(row["attempts"]), len(outcomes) + 2)

    def test_autoexport(self):
        with (
            tempfile.TemporaryDirectory() as d,
            patch.object(lab, "HOME", Path(d)),
            patch("chrome_images.Driver.start", side_effect=ValueError("BLOCKED")),
        ):
            result = lab.dispatch(["run", "--all"])
            self.assertEqual(result["totals"]["blocked"], 36)
            original = [(Path(d) / n).read_bytes() for n in result["exports"]]
            self.assertEqual(lab.dispatch(["campaigns", "export", "latest"]), result)
            self.assertEqual(
                original, [(Path(d) / n).read_bytes() for n in result["exports"]]
            )

    def test_reexport_rejects_corrupt_lane(self):
        with (
            tempfile.TemporaryDirectory() as d,
            patch.object(lab, "HOME", Path(d)),
            patch("chrome_images.Driver.start", side_effect=ValueError("BLOCKED")),
        ):
            result = lab.dispatch(["run", "--all"])
            path = Path(d) / result["exports"][0]
            data = json.loads(path.read_bytes())
            data["lanes"][0]["provider"] = "local"
            path.write_text(json.dumps(data))
            with self.assertRaisesRegex(ValueError, "LANE_INVALID"):
                lab.dispatch(["campaigns", "export", "latest"])
            with self.assertRaisesRegex(ValueError, "IMAGE_REPLAY_UNSUPPORTED"):
                lab.dispatch(["run", "--replay", str(path)])
