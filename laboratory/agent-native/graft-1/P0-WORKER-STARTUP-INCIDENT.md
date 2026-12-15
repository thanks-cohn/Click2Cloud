# P0 incident — optional notification graft impaired core operations

Date: 2026-12-15. Status: owner reports recovery of Connect and Log out on 0.1.16.2; exact browser startup exception not captured. Most likely cause: unsupported service-worker JSON module import introduced by the graft. Full operational regression not yet cleared.

## Evidence and chronology
- Graft implementation 2b98ac8954a31e8568bf62842d2ab97a2452901b introduced a static JSON import in notification-graft.mjs, reachable from worker.mjs at module initialization. Version 0.1.16.1.
- Owner observed Dropbox Connect producing “Dropbox sign-in incomplete. See Providers.” and Google Drive Log out producing “Could not finish this action. Try again.” Screenshots showed existing provider state but did not expose the underlying exception.
- Dropbox auth, Shelf Connect/Log out handlers and provider API were unchanged from Mini 0.1.16 by Git blob comparison. Manifest key/identity, OAuth configuration and host permissions were unchanged; graft added web-accessible static assets and version change.
- Pre-repair 940bda4e553d11d4ef97dc89749d4d52dc8d6fee: `import quotes from './graft-art/screenshot-quotes.json' with { type: 'json' };`.
- Repair 157a082a25bee53d6e69cee180d29b23531b3170 (0.1.16.2): `import quotes from './graft-art/screenshot-quotes.mjs';`. Original V4 JSON and all 22 strings retained; source parity independently checked: PASS.
- Owner reports Connect and Log out work after pulling, rebuilding and reloading the repair. This is real owner-observed recovery, not independent confirmation of the underlying exception or all provider paths.

## Causal analysis
Chrome extension service workers support static JS modules but Chrome documentation explicitly notes import assertions are unsupported (https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/basics#import-scripts). JSON import attributes are a worker-module compatibility risk. A module graph loading failure can prevent the worker body from evaluating, including registration of command, context menu and request listeners. Try/catch around runtime notification delivery cannot catch a dependency load failure occurring before execution. The Shelf can still paint its own markup/state while worker requests fail. The narrow repair and owner recovery strongly support this mechanism, but exact exception and controlled A/B reproduction remain missing. Reload itself is a confounding variable. No evidence of damaged OAuth credentials, account data or remote files; no evidence sufficient to certify all data or save paths.

## Escape in verification
Prior 10 mocked controller checks transformed the import/export syntax and supplied parsed JSON directly. They tested behavior after loading, not the actual installed MV3 module graph. Build/copy success and mocked logic success do not establish worker registration, event listener availability or provider operability. The author failed to enforce that boundary before owner testing.

## Mandatory prevention / Codex gate
1. First inspect actual built manifest and transitive worker import graph, all module formats and supported Chrome versions. Keep JSON donor as data; use plain static JS projection with exact parity test. No unsupported import attributes or dynamic worker imports. No cosmetic top-level side effects that jeopardize startup.
2. Isolate optional presentation initialization and dispatch, with bounded errors, no operational ACK wait. Recognize static graph errors cannot be caught by runtime try/catch; verify packaging and actual worker registration as separate gates.
3. Before more visual work and before any successor publication, test installed clean start/reload/cold worker wake, an authorized read-only API response, menu registration, real Connect/Log out/reconnect (accessible providers), right-click and Alt+Q, protected outcomes/History and unchanged extension identity. Exercise disabled notices and injected optional renderer failure; verify operational success survives. Never call mock success a physical pass.
4. Keep original package and safe rollback instructions, capture exact sanitized startup and request error codes, record new versus inherited failures. If physical environment blocks a path, report it and do not mark P0 physically cleared; continue safe documentation/handoff within aggregate test allowance.
5. Do not clear storage or reinstall as a default repair. Do not alter provider auth, routes, OAuth or permission scope merely to accommodate presentation.

Owner recovery noted; full P0 verification remains outstanding.
