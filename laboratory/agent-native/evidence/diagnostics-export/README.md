# ReDown Mini 0.1.12 and Research Kit 0.1.15

[Mini unpacked ZIP](redown-mini-0.1.12-unpacked.zip) · [Research Kit ZIP](redown-mini-0.1.15-research-kit.zip) · [Checksums](SHA256SUMS) · [Build receipt](build-receipt.json) · [Manifest](manifest.json)

[Evidence index](codex-runs/README.md) · [Diagnostic archive](codex-runs.zip) · [Console milestone](CONSOLE.md) · [Installation and operation](../../campaign13/README.md)

## Upgrade

Stop the old kit and back up its private data and the existing unpacked extension. Extract Mini over that same extension directory and click **Reload** in Chrome's Extensions page. Keep the profile and extension ID `ajppphdiamdobknpamcheohmdbdbeoal`. Avoid uninstalling or resetting. Extract the kit separately. Set `REDOWN_LAB` to the existing absolute private directory before launch. Check the displayed Reports path. The kit manual includes Windows and Linux commands, first installation and rollback.

[Cloudflare](https://redown-research-lab.pages.dev/) is the default photo-v2 website. Press **Start** normally. The selector saves a compatible mirror or later release. Each run records the chosen origin and the release as observed. The two published Pages URLs returned identical release files. The connected Cloudflare account returned 404 for the project lookup, so deployment control and source provenance were not independently verified through that account. No deployment change was needed. A generic Python client initially received HTTP 403. The kit identifies itself in its existing manifest request. Direct inventory acquisition succeeded, including 1,040 photographs. The source attribution to S3 did not prevent Local JPEG saves.

In Mini Settings, **Pop Out Console** starts an optional CAPPED interval. The console stores the most recent 5,000 events or 10 MiB, whichever comes first. An UNCAPPED interval persists separately and depends on actual disk capacity. Ordinary recording remains optional and independently bounded. The Python operator avoids console input, reads the identified event area at settled boundaries, minimizes the console and rechecks Chrome. Use **Stop** or hold **F8** at any time. After cleanup, **Export Latest** selects that run and **Choose Run** selects a retained run. Unvalidated partial exports say so. Use a new output name. No automatic cleanup, upload or provider connection is required.

## Evidence and limitations

The [run-by-run evidence](codex-runs/README.md) distinguishes actual installed product use from controlled cases. A JPEG and two screenshots initially gave two verified actions, one pending and RESTORE_PENDING. ReDown had completed the third save. Improving History selection and allowing issued operations to settle after Stop produced three independently verified files, no pending operations and verified restoration on the repeat. The full sweep stayed partial because Drive routes were unavailable. A separate in-flight Stop improved from one pending to one verified and stopped without starting either screenshot.

**Live Google Drive remains unverified.** The installed test profile reported Google disconnected and Connect led to a Google sign-in prompt. Connector access does not grant that Chrome profile the required OAuth session. No provider files were uploaded or used as substitute proof. Windows and native Wayland remain unverified. These were short, targeted X11 runs. No exhaustive campaign, multi-hour stability claim or power-loss guarantee is implied.

The final mixed-format Local journey passed **9/9**, covering a native original, thumbnail and Alt+Q screenshot for each of JPEG, PNG and WebP. Both the candidate and the published archive verified all nine. The candidate's Heavy recording matched. At the eight-session limit, the release used active and ended console exports. Its joined export reports PARTIAL because private filenames are omitted. All nine operation IDs, byte counts and hashes agree with the actual files. The console reported zero gaps.

Extraction checks passed **65 Python and 58 Node tests** after repairing a test import. Python logged teardown ResourceWarnings. [The test ledger](codex-runs/README.md#testing-time) includes unsuccessful attempts. The separate [controlled five-pass example](codex-runs/controlled) retains 20 simulated cloud actions under REVIEW_PENDING. It provides no live Google claim.

## Rebuild and verify

The [console checkpoint](https://github.com/thanks-cohn/Click2Cloud/commit/97114221f9de494c75564ecc69f783864e126ab3) came first. The [final Mini source](https://github.com/thanks-cohn/Click2Cloud/commit/56cfcfa8285d0855ef4c3ebeb571160518f3162c) includes the rolling-export race fix. Its manifest preserves the previous public key, OAuth configuration, commands and permissions. The [kit source](https://github.com/thanks-cohn/Click2Cloud/commit/0ca75472a46f3b40e0a62c9b306be5ff9b583d72) embeds that exact receipt. The later publication adds only artifacts and evidence. To reproduce both software archives from the full Git repository, run the following from its root.

```sh
python laboratory/agent-native/campaign13/package14.py rebuilt 0ca75472a46f3b40e0a62c9b306be5ff9b583d72
cd rebuilt
sha256sum -c SHA256SUMS
```

The four files listed in the software checksum file are reproducible. [Evidence hashes](EVIDENCE-SHA256SUMS) cover the separate archive and notes. The [inner manifest](codex-runs/SHA256SUMS) covers every indexed evidence file, including the index.

## Provider boundaries and next campaign

Local and Google share the Mini operation journal, recorder envelope, menus, exports and Python route vocabulary. Their proofs remain distinct. Local correlates a new file in the configured download directory with the receipt, expected bytes, destination and digest. Screenshots also require PNG decoding and dimensions. Drive depends on account consent and scopes, the active actor and root, folder discovery or creation, upload and returned object identity. A recorder match alone leaves an unverified Drive result pending. The Drive connector available to an agent cannot sign the installed extension into Chrome.

The concrete coupling lives in Mini's auth, Google transport, destinations and selection settings, browser menu projection, operation dispatch and provider fields. On the kit side see routes.py, windows14.py, acquire.py, witness.py and daily14.py. Authorization, screenshot enablement, provider-specific menu traversal, receipt interpretation and an independent destination witness all need explicit work. A registered provider or visible checkbox alone is insufficient.

After owner review, the next separately authorized campaign is **Dropbox**. Branch from this verified publication. Extract only from Base V4 at [fd22de6](https://github.com/thanks-cohn/Click2Cloud/commit/fd22de6fd0573eeca6cdcff5d2dfd4112d146cc4), tag `base-v4`. Map the source dependencies and decisions first. Add one provider through existing interfaces, then prove consent, account/root binding, refresh, disconnect, recovery, native and screenshot outputs. Add its selectable five-image Python campaign alongside Local, Google and combined rotation. Inspect both exports, verify destinations independently and retain failures and unknowns. The [complete extraction plan](../../DIAGNOSTICS-EXPORT-REQUEST.md#next-campaign--dropbox-owner-approved-not-active-in-this-run) is unchanged. No Dropbox code or tests were started.
