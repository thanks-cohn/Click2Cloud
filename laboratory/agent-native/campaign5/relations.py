"""Resolve reviewed production receiver bindings and retain the original unresolved denominator."""

from collections import Counter
from functools import lru_cache
import json

from campaign2 import extract
from campaign4 import census
import source_index as source

# Code-reviewed resolutions keyed by Campaign III fact identity. A fixture that
# injects a substitute is outside these production-composition proofs.
BASIC = "src/basic/lib/auth.js"
API = "src/basic/lib/api.js"
HOST = "src/basic/host.mjs"
BACKGROUND = "extension/background.mjs"
CLOUDFLARE = "src/cloudflare/onboarding.mjs"
AUTH_WIRE = [[HOST, 29], [HOST, 78], [API, 105], [BASIC, 848]]
ROOT_WIRE = [[BACKGROUND, 63], [BACKGROUND, 334], [CLOUDFLARE, 753]]
REVIEWED = {
    "5cd5c926f67d0fbb9991": (API, 114, "auth.snapshot", BASIC, 683, "snapshot", AUTH_WIRE),
    "8c4bf52bd36f8c4aca16": (API, 116, "auth.storedConnection", BASIC, 851, "storedConnection", AUTH_WIRE),
    "af128dc0b567868c1385": (API, 131, "auth.storedConnection", BASIC, 851, "storedConnection", AUTH_WIRE),
    "588f08e10b87518a0012": (API, 164, "auth.authorization", BASIC, 590, "authorization", AUTH_WIRE),
    "06037bc975cee5071376": (API, 167, "auth.status", BASIC, 661, "status", AUTH_WIRE),
    "41cf8857cca04e0a1d44": (API, 198, "auth.snapshot", BASIC, 683, "snapshot", AUTH_WIRE),
    "f1312a012dbe8f02e583": (API, 205, "auth.logout", BASIC, 562, "logout", AUTH_WIRE),
    "38918388d760bda4d9c1": (API, 207, "auth.refresh", BASIC, 864, "refresh", AUTH_WIRE),
    "754a5e6288d4a78325c0": (HOST, 83, "auth.authorizationAfterConnect", BASIC, 828, "authorizationAfterConnect", AUTH_WIRE),
    "9a168715b4b73a0117f3": (HOST, 84, "auth.authorization", BASIC, 590, "authorization", AUTH_WIRE),
    "3dc293ded9c8e4dabf18": (HOST, 105, "api.invoke", API, 136, "invoke", [[HOST,78],[API,269]]),
    "101c8401aa2a753ee859": (BACKGROUND, 1011, "basic.request", API, 270, "message",
                             [[BACKGROUND,146],[HOST,78],[HOST,122],[API,270]]),
    "51cb625101a471c95c22": (BACKGROUND, 647, "cloudflare.ensureSaveReady", CLOUDFLARE, 434, "ensureSaveReady", ROOT_WIRE),
    "51cb625101a471c95c22.3": (BACKGROUND, 653, "cloudflare.ensureSaveReady", CLOUDFLARE, 434, "ensureSaveReady", ROOT_WIRE),
    "51cb625101a471c95c22.4": (BACKGROUND, 661, "cloudflare.ensureSaveReady", CLOUDFLARE, 434, "ensureSaveReady", ROOT_WIRE),
    "c130cc89e23d49f2ada2": (BACKGROUND, 648, "cloudflare.pendingInitialization", CLOUDFLARE, 153, "pendingInitialization", ROOT_WIRE),
    "c130cc89e23d49f2ada2.2": (BACKGROUND, 654, "cloudflare.pendingInitialization", CLOUDFLARE, 153, "pendingInitialization", ROOT_WIRE),
    "38770e9460b36897c75a": (BACKGROUND, 656, "api.resumeCloudflare", "src/api/service.mjs", 347,
                            "resumeCloudflare", [[BACKGROUND,779]]),
}


def acquisition(kind):
    return {
        "calls": "Trace lexical receiver and factory return, check parameter injection and mutation, retain ambiguous edges.",
        "constructs": "Trace the constructor binding and possible injected alternatives.",
        "computed-member": "Resolve key by constant propagation and reject mutation and shadowing.",
        "channel-field": "Trace validated payload shape and receiver guards.",
        "channel-send": "Trace literal or derived channel and receiver authority.",
        "channel-test": "Trace channel guard and all originating dispatches.",
        "dynamic-import": "Trace exact static prefix and allowed run-time alternatives.",
        "event-listen": "Trace event owner, registration and cleanup.",
        "imports": "Check module resolution and integration ownership.",
        "method-send": "Trace method schema and authorized dispatcher.",
        "method-test": "Trace method guard to the original callsite.",
        "resource": "Check bundle/path ownership and resource inclusion.",
        "state-delete": "Trace key, owning region and clear conditions.",
        "state-read": "Trace key schema, owner and restore paths.",
        "state-write": "Trace key, owner and commit fences.",
        "throws": "Trace error construction, projection and caller handling.",
    }[kind]


@lru_cache(maxsize=1)
def baseline():
    return source.read_index(census.INCOMING / "source-index.json.gz")


def queue(revision):
    data = baseline()
    runtime = data["runtimeRevision"]
    original, selected = extract.inventory(runtime), extract.inventory(revision)

    @lru_cache(maxsize=32)
    def source_line(path, line):
        return source.git("show", runtime + ":" + path).decode().splitlines()[line - 1]

    def anchor(path, line):
        return {"path": path, "line": line, "blob": original[path][2], "revision": runtime}

    rows = []
    for ident, kind, name, file_index, span, owner, confidence, _, reason in data["facts"]:
        if confidence != "unresolved":
            continue
        path, _, _, _, blob, _ = data["files"][file_index]
        item = {"id": ident, "kind": kind, "name": name, "owner": owner, "path": path,
                "span": span, "blob": blob, "revision": runtime, "reason": reason,
                "status": "UNREVIEWED", "next": acquisition(kind)}
        if ident in REVIEWED:
            caller, line, called, target, target_line, member, wiring = REVIEWED[ident]
            if (path, span[0], name) != (caller, line, called) or kind != "calls" or (
                    called not in source_line(path, line) or member not in source_line(target, target_line)):
                raise ValueError("Source drift against reviewed receiver resolution: " + ident)
            anchors = [anchor(p, n) for p, n in [*wiring, [target, target_line]]]
            same = all(original.get(p) == selected.get(p) for p in {path, *(a["path"] for a in anchors)})
            item |= {"status": "SOURCE_RESOLVED" if same else "STALE",
                     "edge": "calls", "target": anchor(target, target_line),
                     "wiring": anchors[:-1], "evidenceTier": "AGENT_STATIC",
                     "scope": "Exact production composition on pinned receiver/import blobs. Injected substitutes and dynamic method selection remain separate.",
                     "next": "Retain while caller, wiring and target blobs match. Inspect changed owners before reuse."}
        elif path not in selected or selected[path][2] != blob:
            item["status"] = "STALE"
        rows.append(item)
    if {item["id"] for item in rows if "target" in item} != REVIEWED.keys():
        raise ValueError("Reviewed receiver record does not join to original unresolved facts")
    return {"baseline": runtime, "revision": revision, "total": len(rows),
            "counts": dict(Counter(row["status"] for row in rows)), "rows": rows}
