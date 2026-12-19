"""Collect and verify Campaign IV evidence through the contained Campaign III runner."""

import argparse
from collections import Counter
from functools import lru_cache
from hashlib import sha256
import io
import json
import platform
from pathlib import Path
import re
import stat
import sys
import time
from zipfile import ZipFile

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from campaign2 import extract
from campaign3 import pins, probe, witness
import source_index as source

HERE = Path(__file__).resolve().parent
RUNTIME = "901b66a59b2bd563aeb31a062b7a02ae38c03b1a"
HANDOFF = "684e37827b93ec9b5713b49e93032924559dba35"
AUTHORITY = "68158b1695fc1f38e7b2a35336332f4f27cc3ddc"
RUNTIME_TREE = "842cfd90db0d56655708fa6c48705dc595eff87a"
COHORTS = json.loads((HERE / "cohorts.json").read_bytes())
HISTORICAL = json.loads((HERE / "historical-membership.json").read_bytes())
INSTRUMENTS = (*probe.INSTRUMENTS, *COHORTS)
MAX_RECEIPT = 24 * 1024
SAFE_RAW = re.compile(rb"(?im)^\s*(?:authorization\s*:\s*bearer\s+\S+|(?:set-)?cookie\s*:\s*\S+|-----BEGIN [^-]*PRIVATE KEY-----)")


def hash_bytes(data):
    return sha256(data).hexdigest()


def git_blob(revision, path):
    return source.git("show", revision + ":" + path)


def new_identity(data, path):
    if (data.count(b"1.0.16"), data.count(b"3.35.16")) != pins.FIELDS[path]:
        raise ValueError("Unexpected .16 literal count in " + path)
    return data.replace(b"1.0.16", b"1.0.17").replace(b"3.35.16", b"3.35.17")


@lru_cache(maxsize=8)
def protected_delta(revision):
    if not re.fullmatch(r"[0-9a-f]{40}", revision) or source.identity(source.ROOT, revision) != revision:
        raise ValueError("Supply a full immutable runtime revision")
    if source.git("rev-parse", RUNTIME + "^{tree}").decode().strip() != RUNTIME_TREE:
        raise ValueError("Incoming runtime tree mismatch")
    if revision == pins.RUNTIME:
        return ".15"
    # Reuse the exact .18 parity contract, including its receipt-only attributes.
    candidate18 = source.HERE / "evidence/campaign-v/package.json"
    if candidate18.is_file() and revision == json.loads(candidate18.read_bytes())["buildInfo"]["revision"]:
        from campaign5.parity import protected_identity
        protected_identity(revision)
        return ".18"
    candidate19 = source.HERE / "evidence/campaign-vi/package.json"
    if candidate19.is_file() and revision == json.loads(candidate19.read_bytes())["buildInfo"]["revision"]:
        from campaign6.parity import protected_identity
        protected_identity(revision)
        return ".19"
    from campaign7 import pins as campaign_vii
    if revision == campaign_vii.RUNTIME:
        campaign_vii.protected_identity(revision)
        return ".20"
    from campaign8 import pins as campaign_viii
    if revision == campaign_viii.RUNTIME:
        campaign_viii.protected_identity(revision)
        return ".21"
    before, after = extract.inventory(RUNTIME), extract.inventory(revision)
    prefixes = tuple(item.rstrip("/") + "/" for item in pins.SCOPE)
    changed = {path for path in before.keys() | after.keys()
               if (path in pins.SCOPE or path.startswith(prefixes)) and before.get(path) != after.get(path)}
    if not changed:
        return ".16"
    if changed != pins.FIELDS.keys():
        raise ValueError("Unexpected protected delta")
    for path in sorted(changed):
        if (before[path][:2] != after[path][:2]
                or new_identity(git_blob(RUNTIME, path), path) != git_blob(revision, path)):
            raise ValueError("Unexpected protected bytes in " + path)
    return ".17"


def reviewed_selection(instrument, reviewed):
    profile = COHORTS.get(instrument)
    if profile is None or reviewed != profile[3] or len(set(reviewed)) != len(reviewed):
        raise ValueError("Fixture membership is outside the reviewed catalog")
    return f"tests/{profile[1]}.test.mjs", "^(?:" + "|".join(map(re.escape, reviewed)) + ")$"


def plan(instrument, revision):
    version = protected_delta(revision)
    cohort = COHORTS.get(instrument)
    files, args = probe.selection(instrument, revision, cohort[3] if cohort else None, version_aware=True)
    expected = cohort[3] if cohort else HISTORICAL.get(instrument)
    return {"instrument": instrument, "revision": revision, "versionIdentity": version, "files": files,
            "invocation": args, "expectedTests": expected, "limits": probe.BUDGET,
            "oracle": cohort[2] if cohort else "Campaign III fixture-specific witness",
            "effects": "Synthetic offline fixture, read-only staged files", "acquisition": "AGENT_CONTROLLED"}


def bounded_read(directory, name, limit):
    if directory.is_symlink():
        raise ValueError("Symlinked evidence directory")
    path = directory / name
    mode = path.lstat()
    if not stat.S_ISREG(mode.st_mode) or mode.st_nlink != 1 or mode.st_size > limit:
        raise ValueError("Unsafe or oversized evidence member: " + name)
    data = path.read_bytes()
    if len(data) != mode.st_size:
        raise ValueError("Evidence member changed while reading: " + name)
    return data


def exact_tap(raw, expected):
    decoded = raw.decode("utf-8")
    tests = re.findall(r"^ok (\d+) - (.+)$", decoded, re.M)
    if (Counter(name for _, name in tests) != Counter(expected)
            or [int(number) for number, _ in tests] != list(range(1, len(expected) + 1))
            or not decoded.startswith("TAP version 13\n")
            or re.findall(r"^1\.\.(\d+)$", decoded, re.M) != [str(len(expected))]
            or re.findall(r"^# pass (\d+)$", decoded, re.M) != [str(len(expected))]
            or any(re.findall(r"^# " + field + r" (\d+)$", decoded, re.M) != ["0"]
                   for field in ("fail", "cancelled", "skipped", "todo"))
            or re.search(r"(?im)^not ok\b|^ok .*# (?:skip|todo)\b", decoded)):
        raise ValueError("Exact TAP membership or outcomes differ from the reviewed cohort")
    return [name for _, name in tests]


def anchors(spec):
    result = {}
    for file in spec["files"]:
        if file.startswith("tests/"):
            result[file] = hash_bytes(git_blob(spec["revision"], file))
        else:
            result[file] = hash_bytes((probe.HERE / file).read_bytes())
    return result


def validator_id():
    paths = (Path(__file__), Path(witness.__file__), HERE / "cohorts.json", HERE / "historical-membership.json")
    return hash_bytes(source.encode({path.name: hash_bytes(path.read_bytes()) for path in paths}))


def inspect(directory, spec):
    raw = bounded_read(directory, "raw.txt", probe.BUDGET["outputBytes"])
    receipt_raw = bounded_read(directory, "receipt.json", MAX_RECEIPT)
    receipt = json.loads(receipt_raw)
    instrument, revision = spec["instrument"], spec["revision"]
    tree = source.git("rev-parse", revision + "^{tree}").decode().strip()
    lock = git_blob(revision, "package-lock.json")
    dependency = json.loads(lock)["packages"]["node_modules/fake-indexeddb"]
    expected = {"instrument": instrument, "revision": revision, "tree": tree, "schemaVersion": 1,
                "invocation": spec["invocation"], "limits": probe.BUDGET, "tier": "controlled",
                "rawSha256": hash_bytes(raw), "outcome": "pass", "exit": 0,
                "runnerSha256": hash_bytes(Path(probe.__file__).read_bytes())}
    for key, value in expected.items():
        if receipt.get(key) != value or type(receipt[key]) is not type(value):
            raise ValueError("Receipt differs from local provenance for " + key)
    if not (receipt["restored"] is True and receipt["disposableResourcesRemoved"] is True
            and receipt["beforeSha256"] == receipt["afterSha256"]
            and re.fullmatch(r"[a-f0-9]{64}", receipt["beforeSha256"] or "")):
        raise ValueError("Missing independent cleanup and fixture parity checks")
    inputs = receipt["inputs"]
    if (inputs["reviewedFiles"] != anchors(spec)
            or inputs["legacySandboxSha256"] != hash_bytes(Path(probe.legacy.__file__).read_bytes())
            or inputs["fakeIndexedDB"]["lockIntegrity"] != dependency["integrity"]
            or inputs["fakeIndexedDB"]["version"] != dependency["version"]
            or inputs["fakeIndexedDB"]["treeSha256"] != probe.tree_digest(source.ROOT / "node_modules/fake-indexeddb")):
        raise ValueError("Fixture, dependency or sandbox provenance differs")
    if SAFE_RAW.search(raw):
        raise ValueError("Sensitive-looking content in raw evidence")
    if spec["expectedTests"]:
        observations = exact_tap(raw, spec["expectedTests"])
    else:
        observations = witness.verify(directory, instrument, version_aware=True)["observations"]
    return {"observations": observations, "tree": tree,
            "provenance": {"dependencyLockSha256": hash_bytes(lock), "fixtureSha256": anchors(spec),
                           "runnerSha256": expected["runnerSha256"], "validatorSha256": validator_id(),
                           "stagedInputs": inputs},
            "artifacts": {"raw.txt": hash_bytes(raw), "receipt.json": hash_bytes(receipt_raw)},
            "restoration": {key: receipt[key] for key in ("beforeSha256", "afterSha256", "disposableResourcesRemoved")},
            "cost": {"seconds": receipt["seconds"], "rawBytes": len(raw), "receiptBytes": len(receipt_raw)}}


def checked(directory, spec):
    try:
        result = inspect(directory, spec)
        reason, status = None, "PASS"
    except (OSError, ValueError, KeyError, TypeError) as error:
        result = {"observations": [], "artifacts": {}, "restoration": None, "provenance": None,
                  "tree": source.git("rev-parse", spec["revision"] + "^{tree}").decode().strip(), "cost": None}
        for name, limit in (("raw.txt", probe.BUDGET["outputBytes"]), ("receipt.json", MAX_RECEIPT)):
            if (directory / name).exists():
                data = bounded_read(directory, name, limit)
                if not SAFE_RAW.search(data):
                    result["artifacts"][name] = hash_bytes(data)
        reason, status = str(error)[:300], "INCONCLUSIVE"
        if "raw.txt" not in result["artifacts"]:
            status = "BLOCKED"
    return {"schemaVersion": 1, "scenarioVersion": 1, "authority": AUTHORITY,
            "runId": "iv:" + spec["instrument"] + ":" + hash_bytes(source.encode(
                [spec["revision"], result["artifacts"]]))[:20],
            "scenario": spec["instrument"], "runtime": spec["revision"], "package": None,
            "environment": "Linux fixture in Bubblewrap, Node filesystem permissions and seccomp socket denial",
            "acquisitionHost": platform.system(), "limits": spec["limits"],
            "packageReason": "Evidence uses isolated source, not an unpacked installation.",
            "acquisition": spec["acquisition"], "evidenceTier": "controlled" if status == "PASS" else "unqualified",
            "expected": spec["expectedTests"], "oracle": spec["oracle"], "status": status, "reason": reason,
            "redaction": "Reviewed synthetic input; bounded output checked for credential headers and key material.",
            "limitations": "Exact fixture controls and local byte provenance. Returned hashes do not authenticate a collector or establish native/live behavior.",
            "rerun": ["campaign4", "collect", spec["instrument"], "--revision", spec["revision"], "--output", "<empty-external-dir>"],
            **result}


def external(directory):
    if directory.is_symlink():
        raise ValueError("Evidence directory cannot be a symlink")
    resolved = directory.resolve(strict=True)
    if not resolved.is_dir() or source.ROOT in (resolved, *resolved.parents):
        raise ValueError("Use an external evidence directory")
    return resolved


def collect(instrument, revision, directory):
    spec = plan(instrument, revision)
    directory = external(directory)
    if any(directory.iterdir()):
        raise ValueError("Use an empty evidence directory")
    cohort = COHORTS.get(instrument)
    try:
        probe.run(instrument, revision, directory, reviewed=cohort[3] if cohort else None, version_aware=True)
    except (OSError, ValueError, RuntimeError) as error:
        (directory / "blocked.json").write_bytes(source.encode({"reason": str(error)[:300]}))
    record = checked(directory, spec)
    (directory / "evidence.json").write_bytes(source.encode(record))
    return record


def matches_frozen_bundle(instrument, revision, directory):
    # Exact retained files may have been produced under a previous validator.
    # Authenticate every member against its immutable evidence object.
    members = {"evidence.json": MAX_RECEIPT, "receipt.json": MAX_RECEIPT,
               "raw.txt": probe.BUDGET["outputBytes"]}
    earlier = "664350c464d4d73dadc7f68d9736427c1101abad"
    if revision == RUNTIME:
        prefix = "laboratory/agent-native/evidence/campaign-iv/probes/"
        return all(bounded_read(directory, name, size) == git_blob(earlier, prefix + instrument + "/" + name)
                   for name, size in members.items())
    archived = {
        "7a8ca6c6582b84f324e2f1751048a42cc224450e": (
            "cd3e2b61a5ab5b680ff3286a483541bd4e2ede02", "raw-controlled.zip", "sweep18/"),
        "60fadf284a690db606868045a1b62736b7fc0c55": (
            "b053018aea17fcff00d582155750a07a2804aacc", "raw-sweep-19.zip", ""),
    }
    if revision not in archived:
        return False
    pin, filename, prefix = archived[revision]
    archive_path = "laboratory/agent-native/evidence/campaign-vi/" + filename
    with ZipFile(io.BytesIO(git_blob(pin, archive_path))) as archive:
        for name, size in members.items():
            package_member = archive.getinfo(prefix + instrument + "/" + name)
            if package_member.file_size > size or bounded_read(directory, name, size) != archive.read(package_member):
                return False
    return True


def verify(instrument, revision, directory):
    directory = external(directory)
    spec = plan(instrument, revision)
    if {path.name for path in directory.iterdir()} != {"evidence.json", "raw.txt", "receipt.json"}:
        raise ValueError("Unexpected artifact outside the bundle manifest")
    saved = json.loads(bounded_read(directory, "evidence.json", MAX_RECEIPT))
    actual = checked(directory, spec)
    if actual == saved and actual["status"] == "PASS":
        return actual
    if saved.get("status") == "PASS" and matches_frozen_bundle(instrument, revision, directory):
        return saved
    raise ValueError("Evidence bundle did not reproduce the approved observations")


def sweep(revision, directory, instruments, limit_seconds=180):
    directory = external(directory)
    started = time.monotonic()
    outcomes = []
    for instrument in instruments:
        target = directory / instrument
        if target.exists() and any(target.iterdir()):
            try:
                row = verify(instrument, revision, target)
            except (OSError, ValueError, KeyError, TypeError) as error:
                outcomes.append({"instrument": instrument, "status": "INCONCLUSIVE", "reason": str(error)[:300]})
                continue
        elif time.monotonic() - started + probe.BUDGET["seconds"] > limit_seconds:
            outcomes.append({"instrument": instrument, "status": "DEFERRED", "reason": "Batch time budget"})
            continue
        else:
            target.mkdir(exist_ok=True)
            row = collect(instrument, revision, target)
        outcomes.append({"instrument": instrument, "status": row["status"], "runId": row["runId"],
                         "observations": len(row["observations"]), "cost": row["cost"], "reason": row["reason"]})
    return {"revision": revision, "maxBatchSeconds": limit_seconds, "seconds": round(time.monotonic() - started, 3),
            "results": outcomes, "counts": dict(Counter(row["status"] for row in outcomes))}


def follow_manifest(revision, directory):
    """Carry a validated typed discriminator into a separately reviewed fixture."""
    directory = external(directory)
    if any(directory.iterdir()):
        raise ValueError("Use an empty external directory for the chain")
    readback = directory / "manifest-readback"
    readback.mkdir()
    first = collect("manifest-readback", revision, readback)
    result = {"revision": revision, "source": first["runId"], "status": first["status"],
              "scope": "Fixture scenario class across runs. Each run creates its own operation and store."}
    if first["status"] == "PASS":
        observation = next(row for row in first["observations"] if row["scenario"] == "afterCommit")
        state = (observation["revision"], observation["hasRetry"])
        reviewed = {(0, False): "manifest-undo", (1, True): "manifest-recovery"}
        following = reviewed.get(state)
        if following is None or type(state[0]) is not int or type(state[1]) is not bool:
            raise ValueError("Unsupported next-stage input")
        destination = directory / following
        destination.mkdir()
        last = collect(following, revision, destination)
        result.update({"typedInput": {"storeRevision": state[0], "hasDurableRetry": state[1]},
                       "question": "Does an exact retry return prior committed routes and refuse altered input?",
                       "followingInstrument": following, "followingEvidence": last["runId"],
                       "status": last["status"]})
    (directory / "chain.json").write_bytes(source.encode(result))
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("plan", "collect", "verify", "sweep", "chain"))
    parser.add_argument("instrument", choices=(*INSTRUMENTS, "new", "all", "manifest"))
    parser.add_argument("--revision", default=RUNTIME)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    try:
        if args.action == "chain":
            if args.instrument != "manifest" or args.output is None:
                raise ValueError("Select manifest and an empty external directory")
            result = follow_manifest(args.revision, args.output)
            status = result["status"] == "PASS"
        elif args.action == "sweep":
            if args.instrument not in {"new", "all"} or args.output is None:
                raise ValueError("Select new/all and an external directory")
            result = sweep(args.revision, args.output, tuple(COHORTS) if args.instrument == "new" else INSTRUMENTS)
            status = all(row["status"] == "PASS" for row in result["results"])
        elif args.instrument not in INSTRUMENTS:
            raise ValueError("Select one reviewed instrument")
        elif args.action == "plan":
            result, status = plan(args.instrument, args.revision), True
        elif args.output is None:
            raise ValueError("Supply an external evidence directory")
        else:
            result = {"collect": collect, "verify": verify}[args.action](args.instrument, args.revision, args.output)
            status = result["status"] == "PASS"
        print(source.encode(result).decode(), end="")
        return 0 if status else 1
    except (OSError, ValueError, KeyError, TypeError) as error:
        print(source.encode({"status": "ERROR", "error": str(error)}).decode(), end="")
        return 3


if __name__ == "__main__":
    raise SystemExit(main())
