# ReDown Customer Journey Laboratory

**Owner direction — 2026-12-07. Planning specification, not an active runtime assignment or a completed test system.**

Goal: make genuine customer journeys so predictable that an ordinary script or a cold agent can execute them without repeatedly searching pages, guessing what to click, or reimplementing ReDown. Pair a stable test website with a dramatically simpler Manifest upload/download experience and the existing JavaScript production machinery.

Start with [CODEX-BUILD-REQUEST.md](CODEX-BUILD-REQUEST.md), then [JOURNEY-CONTRACT.md](JOURNEY-CONTRACT.md) and [example-journeys.json](example-journeys.json). The example is a proposed declarative format, not an executable or verified test. No website has been deployed, no automation dependencies installed, no production code changed.

## Three connected pieces

1. A deterministic fixture website with stable human-readable identifiers, filenames, selectors, predictable expanded-image placement and known bytes.
2. A reusable customer-journey runner: structured DOM interaction when available; real desktop mouse/keyboard for native Chrome surfaces; accessibility or bounded visual recognition/OCR only where needed; independent result and byte verification through authorized production routes.
3. A two-button Manifest interface (**Upload**, **Download**), with compact context-sensitive dialogs for missing locations and advanced choices; a similarly simple script interface over existing Manifest owners.

Python drives and observes; JavaScript remains the transfer/configuration authority. No alternate transfer engine, mock-only claim of installed behavior, blanket RPC, additional production polling, or AI dependency.

## Relationship to Campaign 007

The reference inspected during planning is `d82902fe4e1ab608644efc1b4fc0b64d471f9d0a` on `codex/redown-campaign-007-transfers-and-explorer` (assignment ready, runtime not yet qualified). Main is a documentation home, not the implementation baseline. Begin a separately authorized implementation campaign only from the latest owner-approved post-007 checkpoint, verify exact paths and version identities, import these planning files into that branch deliberately, and preserve all standing owner rules. Do not run the older Main product as if it were the current candidate. No release, public hosting, live provider writes or Main merge authorized by this plan. Existing Main push CI may run automatically; no workflow changes requested.

**Success:** ordinary people and cold agents can run the same journeys, verify the same effects and locate failures without bespoke rediscovery, while the product stays simple.
