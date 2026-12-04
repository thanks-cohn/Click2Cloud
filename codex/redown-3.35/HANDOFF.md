# ReDown 3.35 handoff

[Binding assignment](CODEX_REQUEST.md) · [Cross-machine plan](CROSS_MACHINE_QUALIFICATION.md) · [Roadmap](ROADMAP.md)

Branch `codex/redown-3.35-screenshot-default-and-manifest`. Assignment `1f4558bcd4e44a83c9f9965b24722712f64f31a5`. The last qualified buildable runtime is S2 `165af2185be74b5fb70f68dbb253ec95168f079d`. S1 runtime `a5d82475a05c692575f0de76c163695e7ef23979` remains the qualified routing foundation. The pinned Base V3 runtime is `6ceba9dc6c6e31545028398dac43345afb4c82b2`. The qualification archive is `80dbd1b72186cc4254795aabf3dd660812d67750`.

| Gate | Recorded state |
| --- | --- |
| S0 · Base V3 | PASS. All 967 inherited tests passed. API docs verified 78 methods and three in-app controls. The rebuilt 250-entry ZIP matched the archive byte for byte and every entry matched its inventory. SHA-256 `a6d201db98045935bb993b09fdb523e8cef0c40ff3f605994b800374a8a1f6c0`. Both expected defects reproduced in installed Chrome with native input. [Source inventory and test oracles](S0_FOUNDATION.md) · [Engineering](evidence/s0-engineering.json) · [Installed baseline](evidence/s0-installed.json) |
| S1 · Automatic Local and native menu | PASS on the exact S1 build. 971 tests and the API checker passed. Installed Chrome verified two virgin commands, Local fallback with unrelated providers connected, exact disk and cloud bytes, mixed accounting, restart, menu order through eight actual rendered states, and 30/30/1 Downloads paging. Basic destination and R2 controls passed. [Ledger](CHANGE_LEDGER.md) · [Engineering](evidence/s1-engineering.json) · [Native Local](evidence/s1-installed-local.json) · [Basic](evidence/s1-installed-basic.json) · [R2](evidence/s1-installed-r2.json) |
| S2 · Manifest core | PASS. 26 focused API, release compatibility and source metadata tests passed. API checker verified 81 methods and three in-app commands. Exact installed Chrome replay imported all nine hashed files and confirmed byte-exact native Local output after restart with no bound remotes, provider requests or remote receipts. [Format and API](SCREENSHOT_MANIFEST_SCHEMA.md) · [Installed evidence](evidence/s2-installed.json) |
| S3–S5 · Settings integration through candidate | NOT RUN. The earliest next action is S3. Wire the Settings file buttons to the frozen three-method API and test the same fixture bytes, confirmation, invalid input and native capture. |
| Independent six-machine and live acceptance | NOT RUN. |

Linux x86-64, Node 24.22.1, npm 11.9.0 and Chrome for Testing 158.0.8127.107 on Xvfb. The managed Chromium blocked unpacked extension loading. The inherited CDP load option on the separate testing binary resolved the infrastructure issue. Use the installed Chrome driver and native X11 fixture for subsequent browser checks. Keep the archived package as the comparison artifact. Reserve time to update this handoff and push by the inherited session boundary if any later gates remain open.
