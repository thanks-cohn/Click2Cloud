# ReDown bugs and issues

**Mini 0.1.9** · [Open issues and evidence boundaries](../laboratory/agent-native/campaign12/XII.3.md#issues) · [XII3-LOGIN-404 and XII3-INSTALL](../laboratory/agent-native/evidence/campaign-xii/0.1.9/qualification.json). These Mini findings are separate from the Regular runtime pinned in the registry below.

The [registry](registry.json) owns issue disposition. [Current Version](../laboratory/agent-native/CURRENT-VERSION.md) identifies applicable findings and exact evidence. Each issue has a stable ID and revision-specific applicability. Impact reflects harm to core machinery. Severity, priority, evidence tier and causal confidence are separate fields.

- [Open](views/OPEN.md) · [Release blockers and critical machinery](views/RELEASE-BLOCKERS.md) · [Machinery impact](views/RISK.md) · [Subsystems](views/SUBSYSTEM.md)
- [Historical and resolved](views/HISTORICAL.md) · [Unverified or blocked](views/UNVERIFIED.md) · [Pending owner decisions](views/OWNER.md)
- [Evidence manifest](evidence/manifest.json) · [Legacy aliases and transitions](history/aliases-and-transitions.json) · [Schema](schema.json)

```sh
python3 -B laboratory/agent-native/query.py current issues B02
python3 -B laboratory/agent-native/query.py current related issue:C2C-MANIFEST-UNDO --depth 2
python3 -B laboratory/agent-native/query.py current evidence EV-MANIFEST-UNDO
```

Open source reports can coexist with a narrower current fix or a stronger reproduction. Historical GitHub state, owner wording and recorded fixture outcomes retain their original scope. The GitHub import saw 15 public-to-the-connector records and zero closed matches. It is a read-only snapshot. Local `bugs/` and `Issues_and_Bugs/` Markdown and the old P0 register are preserved. The old P0 register has aggregate and row-level intake records. The [issue-bearing source census](../laboratory/agent-native/evidence/graft-4/issue-source-intake.json) names remaining candidate files and mapping gaps. Comments and free-text incident tables still have unmapped claims. Related records preserve distinct symptoms until there is enough evidence for a duplicate disposition.

To update a case, edit its canonical record and append a dated transition when disposition changes. Keep aliases and original evidence. Bind a verified-fix disposition to the tested artifact and environment. Rebuild and validate the generated views with the [maintenance recipe](../laboratory/agent-native/CAMPAIGN-I2.md#maintenance). Repair requests require the [owner’s current authorization](../AGENTS.md).
