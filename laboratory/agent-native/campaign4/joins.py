"""Generate reviewed joins across canonical operations, controlled evidence and issue intake."""

from collections import Counter
import gzip
import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from campaign2 import capabilities
from campaign4 import census, protocol
import source_index as source

OPERATIONS = {
    "manifest-apply": ("cap:manifest-plan", ("manifest-readback", "manifest-recovery", "manifest-undo"),
        ("Manifest draft service", "Trusted configure route and preview/revision fence",
         "Private preimage, CURRENT transaction and retry row", "Independent IndexedDB readback", "Retained Apply and Undo state"),
        "Prior successful Apply then rejected second Apply, preferences and simultaneous senders."),
    "cloudflare-readiness": ("cap:cloudflare-root", ("root-cohort", "cloudflare-readback", "cloudflare-restart"),
        ("Exact target from native save", "Setup authorization and exact root comparison",
         "Existing pointer, bound preparation and remote readiness", "Synthetic probe identity and readback", "Ready or explicit blocked code"),
        "Single correlated physical root/sibling operation through provider transport."),
    "native-receipt": ("cap:native-save", ("native-identity", "native-delivery", "native-registrar"),
        ("Chrome gesture and canonical row", "Acknowledged generation and exact route",
         "Remote operation ID, delivery index and retry owner", "Independent remote row and matched download ID", "Receipt and notification"),
        "Optional export production caller, physical registration and Chrome acknowledgement."),
    "local-screenshot": ("cap:local-save", ("screenshot-routing", "local-restart", "local-interruption"),
        ("Synthetic capture or right-click bytes", "Local ownership marker and admitted route",
         "Chrome download and canonical Local receipt", "Completed, interrupted and restored durable record", "Single Local success cue upon completion"),
        "Physical shortcut and independent PNG artifact from installed Chrome."),
    "basic-provider": ("cap:basic-adapters", ("provider-proof", "provider-restart"),
        ("Basic provider caller", "Scoped connected account", "Adapter upload and bounded reconciliation",
         "Fixture object bytes, independent digest and stored grant", "Verified or uncertain result"),
        "Actual provider-specific persisted grants and independent service readback."),
    "explorer-search": ("cap:explorer-search", ("explorer", "explorer-file-api"),
        ("Shelf search interaction", "Exact directory and active authority", "Bounded pages, invalidation and abort",
         "Subscribed results and independent provider-call evidence", "Cancelled, stale or completed Explorer search"),
        "Installed Shelf focus and timing, private provider accounts excluded."),
    "history": ("cap:history-projection", ("history", "history-reconcile", "media-ranges"),
        ("Queue/capture receipt", "Stable operation and verified output identity", "History projection, tombstones and exact byte range",
          "Cursor/batch equality and independent byte reconstruction", "History row or playback"),
        "Installed media layout and storage migration across owner profiles."),
    "recorder": ("cap:recorder", ("recorder", "recorder-archive", "notices"),
        ("Owner event", "Scoped collector and export permission", "Segmented recorder and bounded archive",
         "Independent digest and incomplete segment controls", "Archive and scoped notice"),
        "Installed Debug, first notification cue and window geometry."),
    "trusted-client": ("cap:python-bridge", ("python-bridge", "trusted-api"),
        ("Trusted request", "Exact scoped grant, expiry and restart", "Local dispatch and narrow pairing state",
         "Typed failures and no grant resurrection", "Scoped result and typed diagnostic"),
        "Adapter-donor fixture and physical Windows native bridge registration."),
    "preferences": ("cap:settings-shortcuts", ("settings-shortcuts", "theme-migration", "explorer-layout"),
        ("Settings UI or scoped API", "Exact key/symbol and layout schema", "Serialized persistence and epoch",
         "Retained prior binding or preference after failure", "Stored displayed UI choice"),
        "Physical shortcut routing and window geometry."),
}
INTAKE = (
    ("docs/evidence/save-receipt-repair/HANDOFF.md", "Both the live save and its separate operation lookup retain:",
     ["src/chrome/receipt-delivery.mjs", "export function observeReceiptDelivery("],
     "Historical live transport report. Current receipt delivery evidence is synthetic and cannot establish the same live failure.",
     ["II-NATIVE", "cap:receipt-delivery", "native-delivery"]),
    ("milestones-roadmap/experimental/history-manifest.md", "It records the original hierarchy, file identities and changes over time",
     ["src/queue/store.mjs", "export function createHistoryStore("],
     "The proposed periodic cloud inventory is broader than the current receipt projection. The queue fixture verifies only the latter.",
     ["II-HISTORY", "cap:history-projection", "history-reconcile"]),
    ("11.25.2026/live-python-lab/CODEX_REQUEST.md", "The snapshots are not independent runnable applications",
     ["src/chrome/python-lab/session.mjs", "export function createPythonLab("],
     "Historical Python commissioning scope. The current JS bridge and archived framed client were examined separately.",
     ["II-API", "cap:python-bridge", "python-bridge"]),
)


def model():
    registry = capabilities.read(source.HERE / "Script_belongs_here.index.json")
    route = {row["id"]: row for row in registry["records"]}
    sweep = capabilities.read(census.STORE / "sweep.json")
    results = {row["instrument"]: row for row in sweep["results"]}
    operations = []
    for name, (cap, instruments, stages, fixed_gap) in OPERATIONS.items():
        entry = route[cap]
        operations.append({"id": "iv:operation:" + name, "capability": cap, "canonicalLinks": entry["links"],
                           "owner": entry["entry"], "gap": entry["gap"],
                           "stageColumns": ["entry", "authority", "stateOrEffect", "verification", "presentation"],
                           "stages": list(stages), "controlled": [results[instrument]["runId"] for instrument in instruments
                                                                  if results[instrument]["status"] == "PASS"],
                           "open": fixed_gap, "next": ["campaign4", "matrix", entry["gap"]]})
    incoming = json.loads(gzip.decompress((census.INCOMING / "issue-intake.json.gz").read_bytes()))
    by_path = {row["path"]: row for row in incoming["records"]}
    reviews = []
    for path, phrase, owner, finding, links in INTAKE:
        record = by_path[path]
        doc = capabilities.locator(record["revision"], [path, phrase])
        reviews.append({"id": record["id"], "historicalStatus": record["status"], "disposition": "scoped-claim-reviewed",
                        "document": doc, "currentOwner": capabilities.locator(registry["runtimeRevision"], owner),
                        "finding": finding, "links": links, "restOfPath": "Pending claim review"})
    return {"schemaVersion": 1, "runtime": registry["runtimeRevision"], "operations": operations, "intakeReviews": reviews,
            "intakeDenominator": dict(Counter(row["status"] for row in incoming["records"]))}


if __name__ == "__main__":
    print(source.encode(model()).decode(), end="")
