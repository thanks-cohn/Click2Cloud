"""Offline integration. This fixture never opens Chrome or contacts a provider."""

import base64, json, subprocess, tempfile, unittest
from pathlib import Path
from unittest.mock import patch
from PIL import Image
import acquire, photos, research, vision, windows14
from test_xiv import SAMPLE, blob, sha
import io


class Fixture:
    mode = "saved"
    revision = 1
    _in_panel = False
    expanded_mode = False
    size = (1280, 768)
    capabilities = {"simulated": True}
    dpi = 96
    fixture = None
    journey = "handoff"

    def __init__(self, process, stream, mixed, stop):
        self.os = self
        self.process = process
        self.stream = stream
        self.mixed = mixed
        self.stop = stop
        self.native_values = set(acquire.ROUTES) if mixed else {"general"}
        self.native_revision = self.choice_revision = 0
        self.available = self.native_available = set(acquire.ROUTES)
        self.values = {"redown", "general-cloud"} if mixed else {"general"}

    def base(self):
        return False

    def settings(self):
        return dict(
            menu=list(acquire.ROUTES) if self.mixed else ["general"], menuReady=True
        )

    def expansion(self, desired=None):
        if desired is not None:
            self.expanded_mode = desired
        return self.expanded_mode

    def provider(self, key):
        return "ready"

    def native(self, reopen=False):
        self.topology = [k for k in acquire.ROUTES if k in self.native_values]
        return self.native_values.copy()

    def toggle(self, key, previous, kind="screenshot"):
        if kind == "menu":
            assert (key in self.native_values) == previous
            self.native_values ^= {key}
            self.native_revision += 1
            return
        self.choice_revision += 1
        assert (key in self.values) == previous
        self.values ^= {key}

    def settlement(self):
        return "settled"

    def read(self, reopen=False):
        return self.values.copy()

    def close(self):
        pass

    def open(self):
        pass

    def clear_search(self):
        pass

    def tab(self, *args):
        pass

    def vision(self, *args):
        pass

    def key_safe(self):
        pass

    def search(self, row):
        self.row = row

    def escape(self, **kw):
        self.fixture = None

    def card(self, row):
        return {}

    def expanded(self, *args):
        return {}

    def select(self, row, *args):
        self.fixture = row["id"]
        return {}

    def viewer(self, *args):
        return {}

    def feedback(self):
        return []

    def title(self):
        return vision.State(self.fixture, 1, 1, "READY", True)

    def marker_evidence(self, geom, aid):
        name = "marker-" + aid + ".png"
        (self.stream.path.parent / name).write_bytes(blob("PNG"))
        return name

    def reference(self, g):
        return Image.open(io.BytesIO(blob("PNG")))

    def send(self, request):
        self.process.stdin.write(json.dumps(request) + "\n")
        self.process.stdin.flush()
        return json.loads(self.process.stdout.readline())

    def effect(self, kind, fmt, routes):
        data = (
            "data:image/"
            + fmt.lower()
            + ";base64,"
            + base64.b64encode(blob(fmt)).decode()
        )
        name = "Screenshot" if kind == "screenshot" else self.row["source_image_id"]
        self.record = self.send(
            dict(kind=kind, name=name + "." + fmt.lower(), routes=routes, data=data)
        )
        if self.stop:
            research.dispatch(["stop"])

    def native_photo(self, geometry, key, menu, commit):
        commit()
        self.effect(
            "native", self.row["format"].upper() if self.fixture else "WEBP", [key]
        )

    def key(self, *args):
        self.effect("screenshot", "PNG", sorted(self.values))

    def history(self, previous=None, timeout=12):
        if previous is None:
            return set()
        r = self.record
        labels = [
            f'Operation {r["id"]} · {r["kind"]} · {r["state"]} · {r["started"]} · {len(r["outputs"])} · OK'
        ]
        for o in r["outputs"]:
            labels.append(
                f'Output {o["id"]} · {o["position"]} · {o["state"]} · {Path(o["filename"]).name} · {o["bytes"]} · {o["sha256"]} · OK'
            )
            if o["provider"] == "dropbox":
                labels.append(
                    f'Dropbox object {o["objectId"]} · {o["id"]} · {o["parentId"]} · {o["rev"]} · {o["dropboxContentHash"]} · {o["observedPath"]}'
                )
            elif o["provider"] == "onedrive":
                labels.append(
                    f'OneDrive object {o["objectId"]} · {o["id"]} · {o["parentId"]} · {o["driveId"]} · {o["rev"]} · {o["observedPath"]} · {o["evidence"]}'
                )
            elif o["objectId"]:
                labels.append(
                    f'Drive object {o["objectId"]} · {o["id"]} · {o["parentId"]}'
                )
        return windows14.receipts(
            [windows14.Node("group", n, (1, 2, 3, 4)) for n in labels]
        )[r["id"]]


def exercise(
    folder,
    mixed=True,
    stop=False,
    count=3,
    campaigns=1,
    flags=(),
    expected_blocker=None,
):
    local = folder / "downloads"
    local.mkdir()
    rows = []
    for s in SAMPLE:
        b = blob(s["format"].upper())
        row = dict(
            s,
            sha256=sha(b),
            size_bytes=len(b),
            thumbnail_sha256=sha(blob("WEBP")),
            thumbnail_size_bytes=len(blob("WEBP")),
        )
        if row["format"] == "jpeg":
            row.update(source_mirror_sha256=sha(b))
        rows.append(row)
    with (
        subprocess.Popen(
            ["node", str(photos.HERE / "paired-control.mjs"), str(local)],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            text=True,
        ) as proc,
        patch.object(research, "HOME", folder),
        patch.object(research, "RUNS", folder / "reports"),
        patch.object(research, "CONTROL", folder / "control"),
        patch("photos.verify", return_value=rows),
        patch("desktop.control_keys", return_value=(False, False)),
        patch(
            "acquire.Physical",
            side_effect=lambda site, anchors, stream, *args: Fixture(
                proc, stream, mixed, stop
            ),
        ),
    ):
        result = research.dispatch(
            [
                "run" if mixed else "acquire",
                "--poll-interval",
                "2ms",
                "--retry",
                "5ms",
                "--ui-settle",
                "0",
                "--screenshot-settle",
                "0",
                "--delay",
                "0",
                "--downloads",
                str(local),
                "--count",
                str(count),
                *(["--campaigns", str(campaigns)] if campaigns else []),
                *(
                    ["--profile", "rounded"]
                    if mixed and not any(k in flags for k in ("--profile", "--journey"))
                    else []
                ),
                *flags,
            ]
        )
        proc.stdin.write('{"stop":true}\n')
        proc.stdin.close()
        session = folder / "controlled-recorder.json"
        session.write_text(proc.stdout.readline())
        proc.stdout.close()
        path = Path(result["report"])
        raw = json.loads(path.read_bytes())
        raw["tier"] = "controlled"
        research.ev.write(path, raw)
        if result["blocker"] != ("STOPPED" if stop else expected_blocker):
            raise AssertionError(result)
        research.dispatch(
            [
                "export",
                str(path),
                "--session",
                str(session),
                "--out",
                str(folder / "controlled-research.json"),
            ]
        )
        research.dispatch(
            [
                "export",
                str(path),
                "--session",
                str(session),
                "--targeted",
                "--out",
                str(folder / "private.json"),
            ]
        )
        return raw


class Campaign(unittest.TestCase):
    def test_sweep_recovery_and_thumbnails(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            prior = dict(
                run="old",
                resolved=False,
                transition="readback",
                baseline=["general"],
                observed=["redown", "general-cloud"],
            )
            (root / "restore.json").write_text(json.dumps(prior))
            data = exercise(
                root,
                count=5,
                flags=["--profile", "rotation", "--max-files", "96"],
                expected_blocker="FILE_LIMIT",
            )
            self.assertEqual(data["restoration"], "VERIFIED")
            self.assertEqual(data["observed"], ["general"])
            self.assertEqual(
                json.loads(
                    (root / "reports" / data["run"] / "prior-restore.json").read_bytes()
                ),
                prior,
            )
            self.assertEqual(data["totals"]["pending"], 0)
            sweep = data["actions"][:80]
            self.assertEqual(len({a["id"] for a in sweep}), 5)
            for i in range(0, 80, 16):
                block = sweep[i : i + 16]
                self.assertEqual(len({a["id"] for a in block}), 1)
                self.assertEqual(
                    [(a["kind"], a["routes"]) for a in block],
                    [
                        (kind, [key])
                        for kind in ("original", "screenshot")
                        for key in acquire.ROUTES
                    ],
                )
            self.assertEqual(
                [a["routes"] for a in data["actions"][88:]],
                [[k] for k in acquire.ROUTES],
            )
            self.assertEqual({a["kind"] for a in data["actions"][88:]}, {"thumbnail"})
            self.assertEqual(len(data["cases"][1]["remaining"]), 64)
            self.assertEqual(data["cases"][0]["status"], "REVIEW_PENDING")
            self.assertEqual(
                json.loads((root / "restore.json").read_bytes())["selection"],
                ["general"],
            )

    def test_interrupted_singleton_and_prior_pending(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            prior = dict(
                run="old",
                resolved=False,
                pending=dict(
                    actionId="unknown", stem="Screenshot", routes=["redown-folder"]
                ),
            )
            (root / "restore.json").write_text(json.dumps(prior))
            data = exercise(
                root,
                count=1,
                flags=["--profile", "rotation", "--max-files", "6"],
                expected_blocker="FILE_LIMIT",
            )
            self.assertEqual(len(data["actions"]), 6)
            marker = json.loads((root / "restore.json").read_bytes())
            self.assertFalse(marker["resolved"])
            self.assertEqual(marker["selection"], ["general-cloud", "redown"])
            self.assertEqual(marker["pending"], prior["pending"])
            self.assertEqual(data["restoration"], "RESTORE_PENDING")
            self.assertEqual(len(data["cases"][0]["remaining"]), 2 * len(acquire.ROUTES) - 6)

    def test_implicit_limits(self):
        p = research.dispatch(["plan"])
        self.assertEqual(
            [p["count"], p["navigation"], p["durationBudget"], p["campaigns"]],
            [5, "automatic", 7200, None],
        )
        self.assertEqual([len(p["cases"]), p["cases"][0]["maxFiles"]], [43, 80])
        one = research.dispatch(
            ["plan", "--journey", "SWEEP", "--count", "3", "--campaigns", "1"]
        )
        self.assertEqual([case["maxFiles"] for case in one["cases"]], [48])
        self.assertIsNone(one["durationBudget"])
        for flags in (["--count", "3"], ["--campaigns", "1"]):
            self.assertIsNone(research.dispatch(["plan", *flags])["durationBudget"])
        p = research.dispatch(
            [
                "plan",
                "--menu-timeout",
                "500ms",
                "--menu-settle",
                "0",
                "--max-seconds",
                "0.5s",
                "--timeout",
                "250ms",
            ]
        )
        self.assertEqual((p["durationBudget"], p["timeout"]), (0.5, 0.25))
        self.assertEqual(p["timing"]["menu_settle"], "0s")

    def test_mixed_and_repeated(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            raw = exercise(root, campaigns=2)
            self.assertEqual(raw["counts"], {"REVIEW_PENDING": 2})
            self.assertEqual(len(set(a["campaignId"] for a in raw["actions"])), 2)
            self.assertEqual(raw["restoration"], "VERIFIED")
            self.assertFalse(
                (root / "restore.json").exists()
                and not json.loads((root / "restore.json").read_bytes())["resolved"]
            )
            data = json.loads((root / "controlled-research.json").read_bytes())
            self.assertEqual(data["recorder"]["status"], "MATCHED")
            self.assertNotIn("test-parent", str(data))
            self.assertIn("test-parent", (root / "private.json").read_text())
            self.assertEqual(len(data["coverage"]["native"]), 8)
            self.assertEqual(
                data["coverage"]["screenshots"], ["general-cloud", "redown"]
            )

    def test_owner_field_pattern_and_continuation(self):
        def settings(self):
            self.native_values = {"general", "redown"}
            return dict(menu=list(acquire.ROUTES), menuReady=False, shortcut="Alt+Q")

        def provider(self, key):
            return (
                "not-authorized"
                if "cloud" in key or key == "redown-folder"
                else "unknown"
            )

        calls = 0

        def search(self, row):
            nonlocal calls
            calls += 1
            if calls == 1:
                raise RuntimeError("temporary fixture lookup failure")
            self.row = row

        with (
            tempfile.TemporaryDirectory() as d,
            patch.object(Fixture, "settings", settings),
            patch.object(Fixture, "provider", provider),
            patch.object(Fixture, "search", search),
            patch.object(Fixture, "feedback", side_effect=RuntimeError()),
            patch.object(Fixture, "reference", side_effect=AssertionError()),
            patch.object(Fixture, "marker_evidence", side_effect=AssertionError()),
        ):
            raw = exercise(Path(d), mixed=False, count=2, campaigns=2)
            self.assertEqual(raw["counts"], {"PARTIAL": 1, "PASS": 1})
            self.assertEqual(raw["totals"]["pending"], 0)
            self.assertEqual(raw["resources"]["files"], 11)
            self.assertEqual(raw["coverage"]["native"], ["general", "redown"])
            self.assertEqual(raw["actions"][1]["outputs"][0]["visual"], "NOT_CHECKED")
            self.assertEqual(raw["actions"][2]["kind"], "original")

    def test_time_only_continues_past_failed_journey_and_exports(self):
        with tempfile.TemporaryDirectory() as d:
            raw = exercise(
                Path(d),
                count=1,
                campaigns=None,
                flags=["--max-seconds", "2", "--journey", "J15", "--journey", "J07"],
            )
            self.assertEqual(raw["endReason"], "ACTIVE_LIMIT")
            self.assertGreaterEqual(len(raw["campaigns"]), 2)
            self.assertEqual(raw["cases"][0]["status"], "BLOCKED")
            self.assertEqual(raw["cases"][1]["status"], "REVIEW_PENDING")
            self.assertEqual(raw["totals"]["pending"], 0)

    def test_local_a14(self):
        with tempfile.TemporaryDirectory() as d:
            raw = exercise(Path(d), False, count=2)
            self.assertEqual(raw["counts"], {"PASS": 1})
            self.assertEqual(raw["resources"]["files"], 6)

    def test_stop_settles(self):
        with tempfile.TemporaryDirectory() as d:
            raw = exercise(Path(d), stop=True)
            self.assertEqual(raw["blocker"], "STOPPED")
            self.assertEqual(raw["restoration"], "VERIFIED")
            self.assertEqual(len(raw["actions"]), 1)
            self.assertEqual(raw["actions"][0]["verdict"], "PASS")

    def test_file_limit_preserves_receipts_and_restores(self):
        with tempfile.TemporaryDirectory() as d:
            raw = exercise(
                Path(d), flags=["--max-files", "3"], expected_blocker="FILE_LIMIT"
            )
            self.assertEqual(raw["resources"]["files"], 2)
            self.assertEqual(raw["restoration"], "VERIFIED")
            self.assertEqual(raw["totals"]["pending"], 0)
            self.assertEqual(raw["counts"], {"PARTIAL": 1})

    def test_missing_terminal_result_preserves_write_and_exports(self):
        def lost(self, previous=None, timeout=12):
            if previous is None:
                return set()
            raise ValueError("OUTPUT_UNVERIFIED")

        with tempfile.TemporaryDirectory() as d, patch.object(Fixture, "history", lost):
            root = Path(d)
            raw = exercise(root, count=1, expected_blocker="RESTORE_PENDING")
            self.assertEqual(len(raw["actions"]), 3)
            self.assertEqual(raw["restoration"], "RESTORE_PENDING")
            pending = json.loads((root / "restore.json").read_bytes())
            self.assertFalse(pending["resolved"])
            self.assertEqual(
                pending["outstanding"][0]["actionId"], raw["actions"][0]["actionId"]
            )
            data = json.loads((root / "controlled-research.json").read_bytes())
            self.assertEqual(data["pending"], 3)
            self.assertEqual(data["recorder"]["status"], "PARTIAL")

    def test_known_rejection_continues(self):
        effect = Fixture.effect

        def reject_first(self, kind, fmt, routes):
            if hasattr(self, "record"):
                return effect(self, kind, fmt, routes)
            self.record = dict(
                kind=kind,
                id="rejected",
                started=int(research.ev.stamp()["epochMs"]),
                state="rejected",
                outputs=[],
            )

        with (
            tempfile.TemporaryDirectory() as d,
            patch.object(Fixture, "effect", reject_first),
        ):
            raw = exercise(Path(d), count=1)
            self.assertEqual(raw["counts"], {"FAIL": 1})
            self.assertEqual(
                [a["verdict"] for a in raw["actions"]],
                ["FAIL", "REVIEW_PENDING", "REVIEW_PENDING"],
            )
            self.assertEqual(raw["restoration"], "VERIFIED")
