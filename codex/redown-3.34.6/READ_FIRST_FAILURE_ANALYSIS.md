# Before implementation — why 3.34.5 was rejected

Read this first, then [CODEX_REQUEST.md](CODEX_REQUEST.md). December 2, 2026.

## Owner's vision

**Hold a key combination. Click an image. Save that image to the cloud.**

New input. New tab. Existing engine. Hold. Click. Saved.

The customer is selecting the image, not its surrounding link or webpage. The action must work on ordinary linked and unlinked images. It must not produce a local HTML download, open a link, require a second click or silently do nothing. The customer must not need to understand HTML.

## Why the preceding candidate failed

The owner tested the delivered 3.34.5 candidate on Windows. Alt + Click downloaded an .htm file locally; Ctrl + Shift + Click opened the link. These are reported real-use observations, not a claim about every site or provider.

A prior source/document review established that its input listener was passive, left browser defaults and propagation intact, explicitly excluded linked images and numerous other ancestor structures, and delayed admission until after event propagation. The prior assignment had permitted a narrowed linked-image implementation, and the qualification tests counted linked-image rejection and native tab opening as successful negative cases. This was the wrong definition of product success.

Other observed restrictions included rejecting images with ordinary interactive or accessibility-role ancestors, requiring a fully loaded image, limiting recognition to top-level documents, ignoring most input rejection responses and imposing asynchronous timing/focus checks. These are lessons about avoidable customer failure, not specifications to copy or proof that all of them failed in the owner's environment. The preceding candidate's automated pass count does not override the owner's failure report.

## Why the exact key combination is not the product

Chrome already associates Alt + Click on a link with a native download; Ctrl + Shift + Click can open a link in a new tab and switch to it. The former candidate allowed these browser actions to win. Those combinations are not inherently the only possible ReDown inputs.

The owner's actual requirement is TWO distinct, practical, functioning default binding options. Codex may choose Alt + Click, Ctrl + Shift + Click, either, both, or neither, after independent investigation on the .4 foundation. The keys are a means to an end, not the end goal. The owner's ergonomic preference is one held key plus click, preferably a key physically near the bottom of the keyboard. This is a preference, not a restriction: choose any two practical combinations that actually work, including a multi-key chord if necessary. No extra permission requests; use the existing .4 capabilities. The primary choice is automatically active in a generated Default Key + Click card after the first successful provider login (or an already-connected upgrade), using the .4 Screenshots first-connected-provider ordering and existing image-save destination. The second choice is readily selectable. All Websites is the default selectable scope and requires no website input, manual binding setup or additional permission prompt; Specific Website is optional. Screenshots is the owner's working reference for the customer experience: use the same straightforward readiness, default provider and configuration model, but a held-key click saves the selected image through the existing image-saving engine rather than capturing the screen. Login. Chord + Click. Done. Preserve explicit user edits, disable/removal and scoped overrides. Both must deliver the same complete image-saving outcome, including ordinary linked images, without competing browser actions. A detected event or a dropdown entry is insufficient. Do not waste the run insisting on one exact combination if another works better. Prefer the two genuinely functional bindings with the fewest observed conflicts with ordinary browsing, websites, Chrome, OS/layout behavior and existing ReDown shortcuts. Compare practical candidates using actual input and publication evidence; minimize collisions by selecting better keys, not by excluding images or disabling existing functionality.

## Absolute restart boundary

The owner has rejected using 3.34.5 as a foundation. Work ONLY from the 3.34.4 runtime and evidence already inherited by branch codex/redown-3.34.6. No merge, rebase, cherry-pick, copying, transplant or reuse of any .5 code, tests, UI, assets, configuration, documentation or implementation design. The mistaken .5-based codex/redown-3.34.6-key-click-repair branch is superseded and must not be used. This independently written failure analysis records why the owner rejected the result; it is not an invitation to inspect or inherit the rejected branch. Preserve the original .5 candidate separately.

## Permanent correction to the engineering process

Product outcomes are binding. Engineering approaches are delegated. Never make a technical difficulty into an unapproved product exclusion. Establish independent acceptance criteria first: both selected gestures must actually save the clicked image through the existing cloud engine, with independently verified bytes/destination and no competing local download or tab/navigation. Test ordinary linked images positively, and ordinary unconfigured browsing negatively. If an actual technical boundary prevents a required outcome, investigate and report it as unmet, not as a redefined success. No workaround, aggregate test count or partial demonstration substitutes for the vision.

The goal remains **Hold. Click. Saved.**
