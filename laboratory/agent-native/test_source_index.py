"""Tests for source census and bounded lookup, with an isolated Git fixture."""

import argparse
from contextlib import redirect_stdout
from hashlib import sha256
import io
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import current_reference
import source_index as source
import topology


class SourceIndexTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.model = source.read_index()

    def git(self, root, *args):
        return source.git(*args, root=root).decode().strip()

    def run_query(self, *args, code=0):
        result = subprocess.run([sys.executable, "-B", str(source.HERE / "query.py"), "current", *args],
                                cwd=source.ROOT, encoding="utf-8", stdout=subprocess.PIPE, check=False)
        answer = json.loads(result.stdout)
        self.assertEqual(result.returncode, code, answer)
        self.assertEqual(answer["studiedRuntimeRevision"], source.PIN)
        return answer

    def test_independent_source_sample(self):
        # The terms and line substrings were taken from Git before comparing extractor output.
        sample = [
            ("extension/background.mjs", "imports", "./screenshot-background.mjs", "from './screenshot-background.mjs'"),
            ("extension/background.mjs", "event-listen", "chrome.commands.onCommand", "chrome.commands?.onCommand?.addListener"),
            ("extension/background.mjs", "channel-test", "screenshot", "message?.channel==='screenshot'"),
            ("extension/background.mjs", "channel-send", "queue-history-changed", "chrome.runtime.sendMessage({channel:'queue-history-changed'}"),
            ("extension/screenshot-background.mjs", "calls", "localSaves.screenshot", "await localSaves.screenshot"),
            ("extension/screenshot-background.mjs", "calls", "runner.start", "runner.start(command,tab)"),
            ("src/persistence/current-store.mjs", "state-read", "product", "stores.state.get('product')"),
            ("src/persistence/current-store.mjs", "state-write", "product", "stores.state.put({id:'product'"),
            ("src/api/service.mjs", "api-definition", "getHistoryPreferences", "getHistoryPreferences:['inspect'"),
            ("src/api/service.mjs", "api-definition", "applyScreenshotManifest", "applyScreenshotManifest:['configure'"),
            ("extension/manifest.json", "entrypoint", "extension/background.mjs", '"service_worker"'),
            ("extension/app.css", "resource", "./fonts/GeistPixel-Square.woff2", "@font-face"),
        ]
        for path, kind, name, literal in sample:
            with self.subTest(path=path, kind=kind, name=name):
                lines = (source.ROOT / path).read_text(encoding="utf-8").splitlines()
                candidates = [row for row in self.model["facts"] if row[1:3] == [kind, name]
                              and self.model["files"][row[3]][0] == path]
                self.assertTrue(any(literal in lines[row[4][0] - 1] for row in candidates), (path, kind, name))
                if name in {"localSaves.screenshot", "runner.start"}:
                    self.assertTrue(all(row[6] == "unresolved" and not row[7] for row in candidates))

    def test_negative_controls_and_stale_change_delete_rename(self):
        with TemporaryDirectory() as folder:
            root = Path(folder)
            self.git(root, "init", "-q")
            self.git(root, "config", "user.name", "Synthetic test")
            self.git(root, "config", "user.email", "fixture@example.invalid")
            (root / "src").mkdir()
            first = root / "src/alpha.mjs"
            second = root / "src/port.mjs"
            second.write_text("export const send = () => 42;\n", encoding="utf-8")
            first.write_text(
                """import {send} from './port.mjs';
const label = "this.commentOnly()";
const stateKey = "syntheticConfiguration";
const keyAlias = stateKey;
chrome.storage.local.get(keyAlias);
function known() { return label; }
function shadow(send, receivers, key) {
  // fakeImport('./missing.mjs'); ghost();
  send();
  receivers[key]();
  receivers.addEventListener(key, send);
  import(key);
}
known();
send();
""", encoding="utf-8")
            self.git(root, "add", "src")
            self.git(root, "commit", "-qm", "fixture")
            pin = self.git(root, "rev-parse", "HEAD")
            before = source.index_model(root, pin, {})
            calls = [row for row in before["facts"] if row[1] == "calls"]
            self.assertNotIn("ghost", {row[2] for row in calls})
            self.assertNotIn("this.commentOnly", {row[2] for row in calls})
            sends = [(row[6], row[7]) for row in calls if row[2] == "send"]
            self.assertEqual(sends, [("unresolved", []), ("definite", ["src/port.mjs"])])
            self.assertTrue(any(row[1] == "dynamic-import" and row[6] == "unresolved" for row in before["facts"]))
            self.assertTrue(any(row[1] == "event-listen" and row[6] == "unresolved" for row in before["facts"]))
            self.assertTrue(any(row[1] == "computed-member" and row[6] == "unresolved" for row in before["facts"]))
            self.assertTrue(any(row[1:3] == ["state-read", "syntheticConfiguration"] and row[6] == "possible"
                                for row in before["facts"]))
            self.assertEqual(source.changed_paths(root, pin), [])
            original = first.read_bytes()
            def assert_rejected(paths):
                self.assertEqual(source.changed_paths(root, pin), paths)
                model = before | {"packageHashListSha256": sha256(source.PACKAGE_LIST.read_bytes()).hexdigest()}
                original_freshness = source.freshness
                output = io.StringIO()
                args = argparse.Namespace(action="coverage", format="json")
                with (patch.object(source, "PIN", pin), patch.object(source, "read_index", return_value=model),
                      patch.object(source, "freshness", side_effect=lambda item: original_freshness(item, root)),
                      redirect_stdout(output)):
                    self.assertEqual(current_reference.run(args), 3)
                value = json.loads(output.getvalue())
                self.assertEqual(value["status"], "stale")
                self.assertEqual(value["errors"], paths)
                self.assertNotIn("records", value)

            first.write_bytes(original + b'\n// modified\n')
            assert_rejected(["src/alpha.mjs"])
            first.unlink()
            assert_rejected(["src/alpha.mjs"])
            moved = root / "src/renamed.mjs"
            moved.write_bytes(original)
            assert_rejected(["src/alpha.mjs", "src/renamed.mjs"])
            self.git(root, "add", "-A")
            # A staged rename remains stale until a deliberate source repin.
            assert_rejected(["src/alpha.mjs", "src/renamed.mjs"])
            self.git(root, "commit", "-qm", "move synthetic module")
            after = source.index_model(root, self.git(root, "rev-parse", "HEAD"), {})
            self.assertEqual(source.changed_paths(root, pin), ["src/alpha.mjs", "src/renamed.mjs"])
            anchor = lambda model: next(row[0] for row in model["facts"] if row[1:3] == ["symbol", "known"])
            self.assertEqual(anchor(before), anchor(after))
            moved_id = next(row for row in source.compare_ids(before, after) if row["id"] == anchor(before))
            self.assertEqual(moved_id["change"], "moved")
            self.assertEqual(moved_id["before"]["path"], "src/alpha.mjs")
            self.assertEqual(moved_id["after"]["path"], "src/renamed.mjs")
            before_ids = {row[0] for row in before["facts"]}
            moved.write_bytes(original.replace(b"function known()", b"function renamed()"))
            self.git(root, "add", "src")
            self.git(root, "commit", "-qm", "rename synthetic symbol")
            newer = source.index_model(root, self.git(root, "rev-parse", "HEAD"), {})
            invalidated = before_ids - {row[0] for row in newer["facts"]}
            self.assertIn(anchor(before), invalidated)
            before_path, after_path = root / "before.json.gz", root / "after.json.gz"
            source.write_index(before_path, before)
            source.write_index(after_path, newer)
            delta = self.run_query("id-diff", str(before_path), str(after_path), "--limit", "50")
            self.assertFalse(delta["currentApplicability"])
            self.assertEqual(delta["beforeRuntimeRevision"], pin)
            self.assertTrue(any(row["id"] == anchor(before) and row["change"] == "invalidated"
                                for row in delta["records"]))

    def test_dangling_or_duplicate_fact_rejected(self):
        data = self.model | {"facts": self.model["facts"].copy()}
        row = next(row for row in data["facts"] if row[1] == "imports")
        modified = row[:7] + [["src/untracked-synthetic-target.mjs"]] + row[8:]
        data["facts"].append(modified)
        errors = source.validate(data)
        self.assertTrue(any("dangling target" in error for error in errors), errors)
        self.assertTrue(any("duplicate fact ID" in error for error in errors), errors)

    def test_exact_ambiguity_and_pagination(self):
        result = self.run_query("get", "getHistoryPreferences", "--type", "api")
        self.assertEqual(result["records"][0]["schema"]["scope"], "inspect")
        self.assertEqual(result["records"][0]["source"]["path"], "src/api/service.mjs")
        self.run_query("get", "getHistoryPreference", "--type", "api", code=1)
        self.run_query("get", "show", "--type", "symbol", code=2)
        first = self.run_query("unresolved", "--path", "extension/background.mjs", "--limit", "1")
        second = self.run_query("unresolved", "--path", "extension/background.mjs", "--limit", "1", "--offset", "1")
        self.assertTrue(first["truncated"])
        self.assertEqual(first["total"], first["unknownCount"])
        self.assertNotEqual(first["records"][0]["id"], second["records"][0]["id"])

    def test_bounded_dependents_and_historical_boundary(self):
        graph = current_reference.graph(self.model)
        result = topology.describe(graph, "extension/navigation.mjs", "dependents", 1, 0, 12)
        self.assertTrue(any(row.get("path") == ["extension/app.mjs"] for row in result["records"]))
        self.assertGreater(result["unknownCount"], 0)
        self.assertEqual(topology.load()["runtimeRevision"], topology.PIN)
        self.assertNotEqual(topology.PIN, source.PIN)
        self.run_query("impact", topology.PIN, source.PIN, code=3)
        frontier = self.run_query("unresolved", "--reviewed", "--path", "src/chrome/save-notice.mjs")
        self.assertEqual(frontier["unknownCount"], 1)
        self.assertIn("nextStep", frontier["records"][0])
        self.assertIn("blob", frontier["records"][0]["sourceLocators"][0])


if __name__ == "__main__":
    unittest.main()
