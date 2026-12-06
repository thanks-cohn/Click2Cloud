# Browser qualification — Codespaces first
Status: prepared; no live browser or installation tests executed. Runtime reference: e4e780fe75459e76b57df8896e38a87fbc642e92.

Use Codex to develop and run deterministic Playwright scripts in an authorized GitHub Codespace. Prefer the existing repository build and bundled Playwright Chromium. TinyFish Browser is optional remote infrastructure; TinyAgent remains suspended. No paid sessions, new Codespace, publication, Main merge or production edits authorized by this file.

## First capability gate (no provider login)
From the repository root in an authorized disposable Linux Codespace with Node >=22:
```bash
npm ci && npm run build:extension
npx playwright-core install --with-deps chromium
xvfb-run -a node tinyfish/browser/install-probe.mjs dist/click2cloud
```
Install Xvfb using the Codespace's authorized package manager if absent. Stop if install is blocked by policy; do not bypass restrictions. The script loads the exact unpacked build in bundled Chromium in a temporary persistent profile, observes its extension service worker, verifies installed extension manifest/version and opens its declared action page if present. A direct extension page is not proof of a native toolbar or Shelf click. Record that separately. Do not conflate Linux Chromium with owner Windows Chrome. For native menus and shortcuts, qualify a real desktop session with approved OS input tooling, and retain screenshot/input receipts. Reuse existing laboratory tests; no parallel implementation of product machinery.

## Optional TinyFish Browser comparison
Use the documented Browser API or CLI with a locally managed secret, never TinyAgent. Official docs: https://docs.tinyfish.ai/ and https://www.tinyfish.ai/blog/what-is-tinybrowser. Create one session only after explicit budget authorization; set short inactivity timeout and a hard controller deadline; use the returned CDP URL privately; explicitly terminate via documented session DELETE in finally, verify closure, no retries. Run the same download selector in local and hosted Chromium, verify completed bytes against pinned artifact. Hosted extension loading remains unqualified; do not assume CDP access permits installing extensions. Do not use a managed browser to circumvent policies. No secrets or CDP URLs in Git.

## Next Codex run
1. Establish the install gate on Codespaces and separately record Shelf opening, native menu and keyboard capability.
2. Reuse tinyfish/instructions/001-narrow-parity/ for manual baseline and GUI replay. Do not proceed to live R2 until the owner supplies approved QA scope and required human receipts.
3. Run existing Python/API equivalents with independent outcome oracles; report unsupported surfaces. No parity claim based only on DOM or synthetic callback.
4. Record exact environment, version, elapsed time, screenshots where appropriate, per-case verdicts and cleanup. Use PASS/FAIL/BLOCKED/NOT_RUN and reject absent evidence.
5. Compare costs: included Codespaces quota first, then published compute/storage charges; optional TinyBrowser $0.002/minute, zero TinyAgent steps. Stop Codespace when finished. Do not start metered services without authorization.

The included probe is a capability candidate, not a qualified test suite. No new CLI or release workflow is needed.
