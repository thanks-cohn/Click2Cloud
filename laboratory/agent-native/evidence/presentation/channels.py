"""Expand the single catalog into evidence links, no second runtime authority."""

import json
from pathlib import Path

folder = Path(__file__).resolve().parent
catalog = json.loads((folder / "catalog.json").read_bytes())
source = json.loads((folder / "manifest.json").read_bytes())["source"]
records = []
for row in catalog["entries"]:
    if not row.get("order") or not row["id"]:
        continue
    worker = row["source"] == "worker.mjs"
    for context in ("open", "closed"):
        toolbar = row["toolbar"]
        key = row["id"]
        eligible = row["status"] == "admitted" and row[context] in ["on", "off"]
        before = context == "open"
        sampled = "windows14.py:939" in row["reason"]
        records.append(
            dict(
                id=key,
                context=context,
                channel="Shelf" if before else "Observation Console",
                predicate=row["anchor"],
                source=row["producer"],
                defaultBefore=before,
                defaultAfter=before,
                setting=context + "." + key if eligible else None,
                gates=(
                    ["master", "consumer", "severity." + row["severity"], key]
                    if eligible
                    else []
                ),
                classification=row["status"] if before or eligible else "unavailable",
                reason=(
                    row["reason"]
                    if before or eligible
                    else (
                        "Protected open rule" if worker else "Local Shelf producer only"
                    )
                ),
                observer=row["reason"] if row["status"] == "automation" else None,
                scope=(
                    "Toolbar sample plus precautionary Shelf protection"
                    if sampled
                    else "See catalog and register"
                ),
                effect="Suppress optional paint only" if eligible else "No mutation",
                expectedMs=row["lifetime"] if before or eligible else None,
                defaultTest="runs/packaged-tests.log",
                exercise=(
                    "controlled visible and muted"
                    if key == "pending"
                    else "policy or predicate only, no per-ID installed proof"
                ),
                retained="Original inline and durable records when produced. No presentation ACK required.",
                residual="Installed accessibility, geometry, timing and external consumers unverified",
            )
        )
        if worker:
            records.append(
                dict(
                    id=key,
                    context=context,
                    channel="action title and badge",
                    predicate=row["anchor"],
                    source=row["producer"],
                    defaultBefore=True,
                    defaultAfter=True,
                    setting=None,
                    classification="protected",
                    reason=toolbar,
                    expectedMs=row["lifetime"],
                    observer="windows14.py:544-584 title lookup"
                    + (" and :939-953 feedback sample" if sampled else ""),
                    effect="Changed label could obscure Open ReDown or lose feedback sample. No mutation.",
                    retained="worker.mjs:46-57, notifications.mjs:66-84, replace and restore title",
                    exercise="runs/held-final.log transport diagnostic, no per-ID physical proof",
                    residual="OS accessibility mapping and sampling window",
                )
            )
    if worker:
        records.append(
            dict(
                id=key,
                context="independent",
                channel="worker notification record",
                predicate=row["anchor"],
                source=row["producer"],
                setting=None,
                classification="semantic",
                observer="worker.mjs:53-57 → recorder.mjs and existing report readers",
                effect="Presentation gate cannot drop the event. Recording depends on active session.",
                retained="kind, state, code and operationId when supplied, before feedback",
                residual="Delivery does not prove receipt, retention or independent storage",
            )
        )
print(json.dumps(dict(base=catalog["base"], source=source, records=records), indent=2))
