# ReDown 3.35 handoff

[Binding assignment](CODEX_REQUEST.md) · [Cross-machine plan](CROSS_MACHINE_QUALIFICATION.md) · [Roadmap](ROADMAP.md)

Branch `codex/redown-3.35-screenshot-default-and-manifest`. Assignment `1f4558bcd4e44a83c9f9965b24722712f64f31a5`. This checkpoint records evidence only. The last safe buildable runtime is Base V3 `6ceba9dc6c6e31545028398dac43345afb4c82b2`. The qualification archive is `80dbd1b72186cc4254795aabf3dd660812d67750`.

| Gate | Recorded state |
| --- | --- |
| S0 · Base V3 | PASS. All 967 inherited tests passed. API docs verified 78 methods and three in-app controls. The rebuilt 250-entry ZIP matched the archive byte for byte and every entry matched its inventory. SHA-256 `a6d201db98045935bb993b09fdb523e8cef0c40ff3f605994b800374a8a1f6c0`. Both expected defects reproduced in installed Chrome with native input. [Source inventory and test oracles](S0_FOUNDATION.md) · [Engineering](evidence/s0-engineering.json) · [Installed baseline](evidence/s0-installed.json) |
| S1 · Automatic Local and native menu | NOT RUN. Start with the canonical connection resolver, planning/admission, suggestion and Shelf readback. Then append Local after all retained contributors and qualify the registrar repair in actual Chrome. |
| S2–S5 · Manifest through candidate | NOT RUN. Each stage depends on its qualified predecessor. |
| Independent six-machine and live acceptance | NOT RUN. |

Linux x86-64, Node 24.22.1, npm 11.9.0 and Chrome for Testing 158.0.8127.107 on Xvfb. The managed Chromium blocked unpacked extension loading. The inherited CDP load option on the separate testing binary resolved the infrastructure issue. Use the installed Chrome driver and native X11 fixture for S1. Keep the archived package as the comparison artifact. Reserve time to update this handoff and push by the inherited session boundary if any later gates remain open.
