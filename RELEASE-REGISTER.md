# ReDown — Release Register

Owner-directed register established 2026-12-10. This is the canonical narrative record of release standing and owner-selected product reference points; it complements the [machine-readable version catalog](laboratory/agent-native/version-catalog.json) and [Current Version](laboratory/agent-native/CURRENT-VERSION.md). A research version, test pass, Git tag or baseline is not automatically a public release.

## Published releases

| Product | Chrome | Standing | Exact source |
| --- | --- | --- | --- |
| ReDown 1.0.8 Alpha | 3.35.8 | Published GitHub prerelease, 2026-12-04 CST (2026-12-05 05:46:45 UTC) | `cbf13062a34cdfd45d7cfd949739359419ebca15` |

[Official release: v1.0.8-alpha.1](https://github.com/thanks-cohn/Click2Cloud/releases/tag/v1.0.8-alpha.1). Assets: ReDown-1.0.8-ready.zip and its SHA-256 checksum. This is an unpacked extension, not a Chrome Web Store listing. The release notes disclose broader regression failures and open authorization, fresh-profile and cross-machine acceptance. The owner reports that this build is in use by an external alpha tester. As checked on 2026-12-10, it was the only published GitHub release in Click2Cloud, REDOWN and redown-basic.

## Protected historical references

| Reference | Version | Exact source | Standing |
| --- | --- | --- | --- |
| Base v3 / 3.34.9 | 3.34.9 | `6ceba9dc6c6e31545028398dac43345afb4c82b2` | Positive historical example; owner recalls bugs requiring later modifications. |
| Base v4 | 1.0.12 Alpha 1 / Chrome 3.35.12 | `fd22de6fd0573eeca6cdcff5d2dfd4112d146cc4` | Owner-selected known-good historical reference. |

The branches [base-v3](https://github.com/thanks-cohn/Click2Cloud/tree/base-v3) and [baseline/redown-3.34.9](https://github.com/thanks-cohn/Click2Cloud/tree/baseline/redown-3.34.9) resolved to the same commit when inspected. Both package and extension manifest version were 3.34.9. The owner also recalls the last 3.x.9 build as a good earlier reference; 3.34.9 is the matching verified branch/version, not evidence of a separate baseline. Exact bugs and any earlier positive references are not yet established. Do not infer that all behavior in these snapshots was defect-free.

[Base v4 divergence audit](docs/engineering/base-v4-divergence.md). The distinct rejected .12 snapshot `1ba5066c28a98105995fab4bf67f164852eae62a` is a negative comparison only.

## Prospective release candidate

**RC1 — ReDown 1.0.14 Alpha 1 / Chrome 3.35.14**, proposed, not published or formally qualified for release.

- Runtime: `987fe3d4c228443814f7a1f2206c15a64f14d1fe`.
- [Campaign I.2 engineering reference](laboratory/agent-native/CAMPAIGN-I2.md).
- Campaign IX uses this owner-designated golden product and UX extraction reference. Its provisional RC1 status continues.
- Last substantive product stabilization before the dedicated 1.0.15 onward research campaigns, according to the recorded lineage.
- Owner identifies the desired product by the flashing **Chuteys** animation triggered by clicking the little screenshot button, and considers its finished feel sufficient to stop expanding features. The exact animation-to-build match remains unverified; RC1 is provisional until that match and owner acceptance are recorded.
- Preserve the candidate unchanged. Do not remove aesthetics, add production APIs, publish, or promote it based on research or automated tests alone. Physical Chrome, live providers and outstanding defects require separate acceptance.

## Development and research lineage

| Version | Standing |
| --- | --- |
| 1.0.13 | Completed Campaign I; internal product development candidate. |
| 1.0.14 | Stabilized Campaign I.2; prospective RC1 as above. |
| 1.0.15–1.0.18 | Dedicated research / identity checkpoints. |
| 1.0.19 | Qualified local research checkpoint; Chrome 3.35.19, runtime `60fadf284a690db606868045a1b62736b7fc0c55`; not a release. |
| 1.0.20 | Campaign VII qualified local research checkpoint, runtime `d0d2d3857811c4080af9c0c6f21cb447fb988f9c`. The inspected starting HEAD `84c0d24816f868ac3eec281539f891b9f772fc0e` carried .19. |
| 1.0.21 | Campaign VIII qualified local research checkpoint and owner-designated golden engineering reference. Runtime `92e7c980afa7925f8c452aa9ef1b15cee567154e`, qualification `d64dc9492920bc10ccbd60e0af224feb3a559496`, completed delivery `279df7bc001c2427b6d6b9ecf09f997562bf276c`. |

## Standing maintenance rules

- Record actual publication, owner-approved candidate status, known-good historical reference, rejected build and research checkpoint separately.
- Pin exact runtime source and package identity; distinguish research handoff commits from shipping inputs.
- Retain historical evidence, limitations and owner recollections with their respective confidence. Earlier history is unknown until evidence is found.
- Update this register and the existing version catalog when standing changes. Never silently promote or overwrite historical references.
- Release approval and changes to shipping behavior require explicit owner authorization. This register itself is documentation only and does not create a tag, release, or modify runtime code.
