# Campaign 007 PDF preview

**Controlled PASS. Installed MV3 OPEN.** Chromium returned `ERR_BLOCKED_BY_CLIENT` before the installed Shelf loaded. The existing manifest uses `script-src 'self'; object-src 'none'`. That policy rules out embedding a PDF object. The browser-owned viewer and the existing Download action were considered during evaluation.

The owner approved evaluation and subsequently approved adding `pdfjs-dist@6.5.438` for size-limited rendering. Mozilla releases it under Apache-2.0. The original npm tarball integrity is `sha512-vg8Pw1x+AFKy4AMDvhuWl5cOYV8d698UoEANoFFhc79hqXDnZQqnOXoxw3HG907WHOg1JYOvLhP756boddFxpA==`. The extension includes the unmodified 474,284-byte display module, 1,271,915-byte worker and 10,174-byte license. The build verifies each member's SHA-256. [npm distribution](https://www.npmjs.com/package/pdfjs-dist/v/6.5.438)

Explorer loads the renderer when a customer opens a PDF. Its dedicated, locally packaged worker receives PDF bytes through the existing authorization-bound `readFileChunk` calls. Each call reads at most 64 KiB and verifies length, offset, total and ETag. Requests run one at a time. The reader allows one initial range and at most 64 additional requests totaling at most 4 MiB, including repeated reads. The extension CSP, permissions and trusted API are unchanged.

The render-only canvas has no scripting, form, annotation or link UI. The preview uses local built-in browser primitives and excludes the upstream viewer, optional font packs, CMaps and Wasm. Documents requiring unsupported fonts or codecs may need an external PDF reader. Interactive forms, XFA and password-protected documents use Download. All PDF preview errors retain the customer's existing Download control.

The initial ceiling is 2 MiB, 64 pages, page sides of at most 4,096 PDF units and an aspect ratio of at most 20:1. The renderer draws at most four visible canvases with up to 2,097,152 pixels each. This bounds the live canvas bitmap bytes at 32 MiB and leaves worker allocations outside that figure. Source opening has a 60-second deadline. Each page render has a 20-second deadline. Close, navigation and a new file abort provider reads, remove canvases and terminate the worker.

The standalone evaluation and the packaged Shelf both read the 1,157,678-byte sample in 18 ranges before the first render. The limit reflects that possible full-file read. In the packaged Shelf replay, every page rendered real pixels and backward scrolling redrew page 1. Zoom reached 150% at 320 px and the same page rendered at 920 px. The fixture contained a PDF open action and an external URI annotation. Chromium recorded zero external requests, zero document dialogs and zero CSP violations. Separate malformed, encrypted, oversized, page-limit, changed-object, offline, denied-access and held-read cases exercised fallback, cancellation and cleanup. The replay observes the Shelf's JS heap and worker termination. Installed memory, font and codec compatibility require qualification on the installed browser. [Standalone receipt](agent-native/evidence/campaign-007/pdf-render-only.json) · [Packaged Shelf receipt](agent-native/evidence/campaign-007/pdf-shelf.json)

```sh
npm run build:extension
C2C_ALPHA_JOURNEY=campaign-007-pdf node scripts/test-alpha1-onyx-browser.mjs
node laboratory/campaign-007-pdf-probe.mjs src/explorer/vendor/pdfjs
```
