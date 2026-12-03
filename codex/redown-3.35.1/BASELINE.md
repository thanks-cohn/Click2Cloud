# ReDown 0.3.35.0 baseline and 0.3.35.1 successor

Owner designation, December 2, 2026.

The original candidate historically called 3.35 is canonically **0.3.35.0**, even if its original package/manifest labels differ. Its immutable source reference is `defad7cf19d067339085ee6b167c3114df3cfe2a`, on original branch `codex/redown-3.35-screenshot-default-and-manifest`. Preserve this exact revision without retroactive edits. Suggested archival Git tag: `v0.3.35.0`. This is a candidate reference, not a declaration of physical acceptance.

The new branch `3.35.1` is the successor, canonically 0.3.35.1. Future agents must recognize the distinction between historical labels and canonical versions. Synchronize version metadata with applicable tooling conventions in the successor (npm SemVer and Chrome four-component versions differ); do not invalidate the original baseline or break packaging.

## Narrow next task

Expose a standalone Screenshot Manifest card in ordinary Settings, separate from the existing Portable Menu Manifests card. Connect export, validation and confirmed replacement import to the existing screenshot manifest API. Preserve existing destination identity, inactive/unavailable configurations, automatic fallback semantics, and import precedence. No Debug Mode or cloud authorization required to access the controls. Do not redesign working save engines or transplant the Onyx demo yet. Require actual browser GUI qualification and regression evidence before owner acceptance.

Onyx and the notification collection remain a later, separately qualified integration after functional acceptance.
