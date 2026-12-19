"""Independently validate retained traces before deriving research edges."""

from hashlib import sha256
import json
import re

from campaign3 import pins, probe
import source_index as source

EXPECTED = {
    "manifest-readback": [
        {"stage": "readback", "scenario": stage, "operation": "gui:manifest:fixture-apply", "revision": commit,
         "hasPreimage": True, "hasRetry": bool(commit), "nativeCalls": 0}
        for stage, commit in (("beforeCommit", 0), ("afterCommit", 1))
    ],
    "manifest-replay": [
        {"stage": "replay", "scenario": stage, "operation": "gui:manifest:fixture-apply", "replayed": commit,
         "productJournalRows": 1, "changedRequest": "IDEMPOTENCY_CONFLICT", "nativeCalls": int(not commit)}
        for stage, commit in (("beforeCommit", False), ("afterCommit", True))
    ],
    "native-identity": [
        {"stage": "identity", "generationAcknowledged": True, "stale": "STALE_GENERATION", "dispatches": 1,
         "remoteRow": True, "engineRow": False, "operation": "fixture-remote"}
    ],
    "native-delivery": [
        {"stage": "delivery", "operation": "fixture-remote", "requests": 1, "wrongDownloadIgnored": True,
         "delivery": "interrupted", "remoteUnchanged": True, "reverseIndexCleared": True}
    ],
    "containment": [{"hostReads": "denied", "checkoutWrites": "denied", "socket": "EPERM"}],
}
ROOT_CASES = {
    "sibling with pending setup": ("READY", ["current", "ordinary"]),
    "clean root": ("READY", ["current", "pointer", "ordinary"]),
    "root with stale flag": ("NO_PENDING_SETUP", ["current", "pointer", "authorize", "admit", "pointer", "current"]),
    "root with pending setup": ("SETUP_PENDING", ["current", "pointer", "authorize", "resume"]),
    "authorization revoked": ("AUTHORIZATION_REVOKED", ["current", "pointer", "authorize"]),
}


def verify(path, instrument, *, version_aware=False):
    raw = (path / "raw.txt").read_bytes()
    receipt_raw = (path / "receipt.json").read_bytes()
    receipt = json.loads(receipt_raw)
    run_hash = sha256(raw).hexdigest()
    revision = receipt["revision"]
    if version_aware:
        from campaign4 import protocol
        protocol.protected_delta(revision)
    else:
        pins.protected_delta(revision)
    if (receipt["schemaVersion"] != 1 or receipt["instrument"] != instrument or receipt["exit"] != 0
            or receipt["outcome"] != "pass" or not receipt["restored"] or not receipt["disposableResourcesRemoved"]
            or not receipt["beforeSha256"] or receipt["beforeSha256"] != receipt["afterSha256"]
            or receipt["rawSha256"] != run_hash or receipt["tree"] != source.git("rev-parse", revision + "^{tree}").decode().strip()):
        raise ValueError("Unqualified or tampered fixture receipt: " + instrument)
    if instrument in EXPECTED:
        events = [json.loads(line) for line in raw.splitlines()]
        if source.encode(events) != source.encode(EXPECTED[instrument]):
            raise ValueError("Independent event oracle mismatch: " + instrument)
    elif instrument == probe.ROOT_PROFILE:
        events = json.loads(raw)
        if len(events) != len(ROOT_CASES) or {row["name"]: (row["code"], row["trace"]) for row in events} != ROOT_CASES:
            raise ValueError("Root cohort oracle mismatch")
    elif instrument in probe.SLICES:
        expected = re.compile(probe.SLICES[instrument][1])
        events = re.findall(rb"^ok \d+ - (.+)$", raw, re.MULTILINE)
        count = re.findall(rb"^# pass (\d+)$", raw, re.MULTILINE)
        if not events or not all(expected.search(line.decode()) for line in events) or count != [str(len(events)).encode()] or b"not ok " in raw:
            raise ValueError("Unexpected TAP membership: " + instrument)
        events = [event.decode() for event in events]
    else:
        raise ValueError("No independent validator")
    return {"id": "iii:" + instrument, "instrument": instrument, "revision": revision, "tier": "controlled",
            "sha256": run_hash, "restorationSha256": sha256(receipt_raw).hexdigest(),
            "artifact": (path / "raw.txt").relative_to(source.ROOT).as_posix() if source.ROOT in path.parents else str(path / "raw.txt"),
            "outcome": "pass", "seconds": receipt["seconds"], "observations": events,
            "fixtureInputs": receipt["inputs"], "runnerSha256": receipt["runnerSha256"]}
