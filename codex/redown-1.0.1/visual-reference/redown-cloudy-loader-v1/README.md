# Cloudy Loader V1
Standalone Game Boy-inspired pixel-art presentation prototype, with the existing Classic Success black (#080808) backdrop. No changes to ReDown or its notification assets.

- Embedded and fixed notification variants use one module. Both animate the stepped cloud, sleep symbols, spinning hat, horizontally scrolling horizon, and loading dots. The notification has a brighter traveling outline.
- Unknown progress uses a continuous outline; externally supplied progress uses a proportional outline. The demo slider is simulated, not operation progress.
- No dependencies, timers in module JS, provider APIs, or network requests. Shadow DOM isolates styling. CSS animation honors reduced motion. The caller owns the lifecycle. Remove on completion, failure, cancellation or navigation.
- Use `mountCloudyLoader(parent, {variant:'embedded', label:'Loading', progress:null, signal})`. The returned object has `element`, `update({label,progress})` and `dispose()`. For a floating notice set variant to 'notification'. Reserve the host container's dimensions outside the module if needed. Set --cloudy-aspect on the parent or element for the embedded surface. Inline demo mode only positions the notice inside a sample card.
- Art is a new original pixel interpretation of Cloudy, not a modification of approved mascot files. Prototype only; approval and actual browser qualification before transplant.
