# ReDown bugs and issues

The [registry](registry.json) owns current disposition and historical intake for knowledge version `graft-4.knowledge.2`, runtime `987fe3d4c228443814f7a1f2206c15a64f14d1fe`. Each case has one stable ID and a revision-specific applicability field. Impact reflects harm to core machinery. Severity, priority, observation tier and causal confidence are separate fields.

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
