"""Run Campaign X Local conformance at an explicit commit/tree under socket denial."""

import argparse
from datetime import UTC, datetime
import json
from hashlib import sha256
from pathlib import Path
import re
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory

HERE = Path(__file__).resolve().parent
AGENT = HERE.parent
sys.path.insert(0, str(AGENT))
from campaign3 import probe
from campaign4 import protocol
from campaign8 import replay as replay8
from campaign9 import pins, replay as replay9
import source_index as source

MINI_TEST = "laboratory/agent-native/campaign10/local.test.mjs"
SOURCE_TEST = "laboratory/agent-native/campaign10/source.test.mjs"
MINI_DATA = "laboratory/agent-native/campaign10/vectors.json"
GOOGLE_TEST = "laboratory/agent-native/campaign10/google.test.mjs"
GOOGLE_DATA = "laboratory/agent-native/campaign10/google-vectors.json"
GOOGLE_SOURCE = "redown-mini/offline/google-publication.mjs"
IX_DATA = "laboratory/agent-native/campaign9/vectors.json"
MINI_FILES = ("redown-mini/src", MINI_TEST, MINI_DATA,
              "laboratory/agent-native/campaign8/scenarios.json", "tests/fixtures/images/picture.png")
ORIGINAL_PROFILE = {**replay9.PROFILES, "base-v4": pins.BASE}
CASES = json.loads((HERE / "vectors.json").read_bytes())
IX_VECTORS = json.loads((HERE.parent / "campaign9/vectors.json").read_bytes())
GOOGLE_CASES = {row["id"]: row for row in IX_VECTORS["vectors"] if row["id"].startswith("IX-GOOGLE-")}


def git_text(*args):
    return source.git(*args).decode().strip()


def identify(profile, revision, tree):
    if profile in ORIGINAL_PROFILE:
        if revision or tree:
            raise ValueError("Golden profile pins are fixed")
        return ORIGINAL_PROFILE[profile], pins.TREES[ORIGINAL_PROFILE[profile]]
    if not revision or not tree or any(not re.fullmatch("[0-9a-f]{40}", value) for value in (revision, tree)):
        raise ValueError("Explicit candidate requires full --revision and --tree")
    if git_text("rev-parse", revision + "^{commit}") != revision or git_text("rev-parse", revision + "^{tree}") != tree:
        raise ValueError("Wrong candidate commit or tree")
    path = "redown-mini/src/manifest.json" if profile == "mini" else "extension/manifest.json"
    try:
        manifest = json.loads(source.git("show", revision + ":" + path))
    except subprocess.CalledProcessError as error:
        raise ValueError(f"No manifest at explicit candidate path {path}") from error
    name = manifest.get("name", "")
    if profile == "mini" and name != "ReDown-Mini — Experimental":
        raise ValueError("Wrong Mini identity")
    if profile == "original" and (name == "ReDown-Mini — Experimental" or
                                  manifest.get("manifest_version") != 3 or not manifest.get("key")):
        raise ValueError("Unsupported original MV3 identity")
    return revision, tree


def stage_mini(revision, stage, extra=()):
    archive = subprocess.Popen(["git", "archive", revision, *MINI_FILES, *extra], cwd=source.ROOT, stdout=subprocess.PIPE)
    with archive:
        try:
            subprocess.run(["tar", "-x", "-C", str(stage)], stdin=archive.stdout, check=True, timeout=15)
        finally:
            archive.stdout.close()
        if archive.wait(timeout=5):
            raise ValueError("Mini archive failed")
    # Use the caller's reviewed tests and expectations against candidate runtime bytes.
    for name in (MINI_TEST, MINI_DATA):
        (stage / name).write_bytes((source.ROOT / name).read_bytes())
    legacy = stage / "laboratory/agent-native/campaign2/runner.py"
    legacy.parent.mkdir(parents=True)
    shutil.copyfile(probe.legacy.__file__, legacy)
    # Chrome-only tests are injected at the API seam. No real profiles are opened.
    return MINI_TEST


def execute(stage, argv, output):
    node, bwrap = (shutil.which(name) for name in ("node", "bwrap"))
    if not node or not bwrap or not sys.platform.startswith("linux"):
        raise ValueError("Controlled replay requires Linux, Bubblewrap and Node")
    before = probe.tree_digest(stage)
    log = output / "raw.txt"
    with log.open("xb") as handle:
        completed = subprocess.run(
            probe.sandbox_command(bwrap, node, stage, argv), stdin=subprocess.DEVNULL,
            stdout=handle, stderr=subprocess.STDOUT, timeout=probe.BUDGET["seconds"], preexec_fn=probe.limits
        )
    return completed.returncode, before, probe.tree_digest(stage), log


def normalize_original(rows):
    vectors = {row["original"]: row for row in CASES["vectors"] if "original" in row}
    states = {"unconfirmed": "uncertain"}
    compared = {}
    for row in rows:
        vector = vectors.get(row["id"])
        if vector is None:
            continue
        route = "native" if row["route"] == "right-click" else row["route"]
        state, _, submissions, _ = row["observed"]
        state = states.get(state, state)
        case = vector["id"] + "/" + route
        if case in compared or (state, submissions) != (vector["expected"]["state"], vector["expected"]["submissions"]):
            raise ValueError("Unexpected independent observation for " + case)
        if not row["pass"] or row["wireDigest"] != IX_VECTORS["fixture"]["sha256"]:
            raise ValueError("Missing original byte or success evidence for " + case)
        if vector["expected"].get("later") and row.get("later", [None])[0] != vector["expected"]["later"]:
            raise ValueError("Unexpected later state for " + case)
        compared[case] = {"state": state, "submissions": submissions, "wireSha256": row["wireDigest"]}
    if len(compared) != sum(len(vector["routes"]) for vector in vectors.values()):
        raise ValueError("Missing original route observation")
    return compared


def google_observed(rows):
    observed = {}
    for row in rows:
        if row["route"] != "google-screenshot":
            continue
        expected = GOOGLE_CASES.get(row["id"])
        if (not expected or row["id"] in observed or not row["pass"] or
                row["observed"] != expected["expected"] or row.get("later") != expected.get("later")):
            raise ValueError("Unexpected original Google observation for " + row["id"])
        if (row["observed"][0] == "confirmed" or row.get("later", [None])[0] == "confirmed") and (
                row["proofDigest"] != IX_VECTORS["fixture"]["sha256"]):
            raise ValueError("Missing exact Google media proof for " + row["id"])
        observed[row["id"]] = {"observed": row["observed"], "later": row.get("later"), "calls": row["calls"]}
    if observed.keys() != GOOGLE_CASES.keys():
        raise ValueError("Missing reference Google observation")
    return observed


def run(profile, revision, tree, output, suite="temporal"):
    revision, tree = identify(profile, revision, tree)
    if profile == "base-v4" and suite == "google":
        raise ValueError("Base v4 Google publication requires its own adapter profile")
    output = protocol.external(output)
    if any(output.iterdir()) or shutil.disk_usage(output).free < 512 * 1024**2:
        raise ValueError("Use a fresh external directory with at least 512 MiB free")

    if profile == "base-v4" and suite == "temporal":
        # The VIII profile uses earlier CURRENT settlement assertions, not IX's golden pair.
        evidence = replay8.run("base-v4", output)
        return {"profile": profile, "revision": revision, "tree": tree,
                "status": evidence["status"], "coverage": "VIII baseline, IX temporal alignment unresolved",
                "observations": evidence}
    if profile in replay9.PROFILES and suite in {"temporal", "google"}:
        evidence = replay9.run(profile, output)
        if evidence["status"] != "PASS":
            return evidence
        if suite == "google":
            return evidence | {"suite": suite, "sharedGoogle": google_observed(evidence["observations"])}
        return evidence | {"sharedLocal": normalize_original(evidence["observations"])}

    with TemporaryDirectory(prefix="redown-x-", dir=output) as path:
        stage = Path(path)
        if profile == "mini":
            extra = (GOOGLE_SOURCE,) if suite == "google" else ()
            entry = stage_mini(revision, stage, extra)
            inputs = {name: sha256((stage / name).read_bytes()).hexdigest() for name in (MINI_TEST, MINI_DATA)}
        else:
            inputs = probe.prepare(stage, "campaign-ix", revision, [], tap=True)
            for name, path in replay9.FILES.items():
                shutil.copyfile(replay9.HERE / name, stage / path)
            entry = replay9.FILES["probe.mjs"]
        if suite == "source":
            for name in (SOURCE_TEST, MINI_DATA):
                path = stage / name
                path.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(source.ROOT / name, path)
            inputs["sourceInstrumentSha256"] = sha256((stage / SOURCE_TEST).read_bytes()).hexdigest()
            inputs["sourceVectorsSha256"] = sha256((stage / MINI_DATA).read_bytes()).hexdigest()
            argv = ["--test-reporter=tap", SOURCE_TEST, "mini" if profile == "mini" else "original"]
        elif suite == "google" and profile == "mini":
            for name in (GOOGLE_TEST, GOOGLE_DATA, IX_DATA):
                path = stage / name
                path.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(source.ROOT / name, path)
                inputs[name] = sha256(path.read_bytes()).hexdigest()
            argv = ["--test-reporter=tap", GOOGLE_TEST]
        else:
            argv = ["--test-reporter=tap", entry] if profile == "mini" else [entry]
        exit_code, before, after, log = execute(stage, argv, output)
        raw = log.read_bytes()

    result = {
        "schemaVersion": 1, "profile": profile, "suite": suite, "revision": revision, "tree": tree,
        "status": "PASS" if exit_code == 0 and before == after else "FAIL",
        "observedAtUtc": datetime.now(UTC).isoformat(timespec="seconds"),
        "exit": exit_code, "limits": probe.BUDGET, "inputs": inputs, "rawSha256": sha256(raw).hexdigest(),
        "restoration": {"before": before, "after": after, "removed": not stage.exists()}
    }
    if result["status"] == "PASS":
        if suite == "source":
            names = re.findall(rb"^ok \d+ - (.+)$", raw, re.MULTILINE)
            if any(not any(name.startswith(vector["id"].encode() + b"-") for name in names)
                   for vector in CASES["sourceVectors"]):
                raise ValueError("Missing source controls")
            result["testsPassed"] = len(names)
            result["observations"] = [name.decode() for name in names]
        elif suite == "google":
            if profile == "original":
                result["sharedGoogle"] = google_observed(json.loads(raw))
            else:
                names = re.findall(rb"^ok \d+ - (.+)$", raw, re.MULTILINE)
                variations = json.loads((HERE / "google-vectors.json").read_bytes())["additional"]
                expected = set(GOOGLE_CASES) | {row["id"] for row in variations}
                if set(name.decode() for name in names) != expected or len(names) != len(expected):
                    raise ValueError("Missing exact Google adapter witnesses")
                result.update(testsPassed=len(names), sharedGoogle=sorted(GOOGLE_CASES), additional=len(variations))
        elif profile == "original":
            result["sharedLocal"] = normalize_original(json.loads(raw))
        else:
            passed = re.search(rb"^# pass (\d+)$", raw, re.MULTILINE)
            names = re.findall(rb"^ok \d+ - (.+)$", raw, re.MULTILINE)
            required = {f"{row['id']}/{route}" for row in CASES["vectors"] for route in row["routes"]}
            if not passed or not required <= {name.decode() for name in names}:
                raise ValueError("Missing named Mini controls")
            result["testsPassed"] = int(passed.group(1))
            result["sharedLocal"] = {
                f"{row['id']}/{route}": {key: row["expected"][key] for key in ("state", "submissions")}
                for row in CASES["vectors"] if "original" in row for route in row["routes"]
            }
    return result


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("profile", choices=(*ORIGINAL_PROFILE, "original", "mini"))
    cli.add_argument("output", type=Path)
    cli.add_argument("--suite", choices=("temporal", "source", "google"), default="temporal")
    cli.add_argument("--revision")
    cli.add_argument("--tree")
    args = cli.parse_args()
    try:
        result = run(args.profile, args.revision, args.tree, args.output, args.suite)
    except (ValueError, OSError, subprocess.SubprocessError) as error:
        result = {"status": "BLOCKED", "error": str(error)}
    else:
        (args.output / "receipt.json").write_bytes(source.encode(result))
    print(source.encode(result).decode(), end="")
    return 0 if result["status"] == "PASS" else 3


if __name__ == "__main__":
    raise SystemExit(main())
