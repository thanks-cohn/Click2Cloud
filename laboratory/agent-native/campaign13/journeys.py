"""Versioned plan. Each named entry retains its physical and controlled obligations."""

NAMES = """Build, window and shortcut preflight
Fresh Connect and authorized readiness
Shelf persistence and restart
Local screenshot and physical file proof
Drive screenshot and parent evidence
Four-way single capture
All destinations off
Native menu and exact source bytes
Interleaved menu and capture
Measured shortcut bursts
Delayed appearance and quiet controls
Manifest apply, pause, export and undo
Transport and folder recovery
Volatile interruption recovery
Sustained bounded batches
Notification and History settlement
Concurrency migration and reset
Capture window matrix
Native rate windows
Mixed lane contention
Session controls and exports
Expiry across restart
History rollover and pressure
API redaction
Independent timestamp reconstruction
Provider-neutral session
Overlapping native IDs
Adapter onboarding
Settings shortcut navigation
Mode reconstruction
Recorder overhead
Settlement and export isolation
Package bootstrap
Already Connected startup
Terminal auth recovery
Non-auth circuit breaker
Existing window handoff
CLI, GUI and console parity
Manual and automatic site verification
Trusted SDK
Manual recording ownership
Website registry""".splitlines()
VERSION = 1
STANDARD = [0, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 24, 28, 33, 36, 38, 40, 41]
PROFILES = {
    "standard": STANDARD,
    "smoke": [0, 3, 33, 38],
    "all": range(42),
    "stress": [0, 9, 10, 14, 17, 18, 19],
}
# Physical primitives. Unsupported phases are kept visible with a reason.
ACTIONS = {
    0: "preflight",
    1: "connect",
    2: "shelf",
    3: "local",
    4: "drive",
    5: "four",
    6: "off",
    7: "native",
    8: "mixed",
    9: "burst",
    10: "quiet",
    14: "sustained",
    15: "history",
    20: "record",
    24: "compare",
    28: "shortcut",
    32: "bootstrap",
    33: "existing",
    34: "recover",
    36: "handoff",
    38: "site",
    40: "ownership",
    41: "registry",
}
FILES = {3: 1, 4: 1, 5: 4, 6: 0, 7: 1, 8: 5, 9: 20, 10: 24, 14: 20}


def definition(n):
    action = ACTIONS.get(n, "controlled")
    kind = (
        "separate qualification"
        if n in [1, 20, 34]
        else "controlled"
        if action == "controlled"
        else "physical"
    )
    return dict(
        id="J%02d" % n,
        title=NAMES[n],
        version=VERSION,
        action=action,
        tier=kind,
        requires="approved " + kind + " environment and compatible site",
        timeout=150 if n in [1, 34] else 90,
        assertion=NAMES[n],
        expectedFiles=FILES.get(n, 0),
        maxFiles=4 if n in [3, 4, 5, 6] else FILES.get(n, 0),
        setup="verify prerequisites and target",
        teardown="release input, retain files and record checkpoint",
        evidence=["actions.jsonl", "files.jsonl", "report.json"],
    )


REGISTRY = {j["id"]: j for j in map(definition, range(len(NAMES)))}
