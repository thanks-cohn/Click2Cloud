# ReDown — Cluddy Edition | Owner-approved visual reference

Pinned source: [Ani-Lab snapshot](https://github.com/thanks-cohn/ani-lab/tree/0d7e3d499f9daabd48310771572925ab627cee40). All 22 listed donor files have matching Git blob IDs. Five PNGs were decoded and their fully transparent corner pixels and alpha data confirmed; no regeneration or additional background removal. Visual edge quality and actual extension rendering still require review.

Open `redown-mini-015-presentation-lab/standalone.html` using a local static HTTP server. This is the visual target for the optional Cluddy presentation: use its HTML, CSS, JS, artwork placement and typography as the concrete reference, not an approximate verbal redesign. The mock is not a functional extension implementation. Preserve source-relative paths.

## Required Cluddy presentation behavior

- Match the reference's provider cards, header layout and relative artwork position/scale, soft pastel colors, borders, spacing, text hierarchy, All Your Providers heading and Tinker & Co footer, within safe existing presentation seams. Keep all actual working controls, action routes, accessibility and provider logic intact.
- Day/night is a reversible user-controlled visual toggle in the same header location as the reference. Day displays the regular top-left Cluddy and the moon control; night displays the outline Cluddy and the sun control. Clicking switches both directions, synchronously coordinating palette, artwork, and icon; preserve accessible button labeling/focus and user preference across reloads. Use the original normalization/framing and decode-safe transition; no flashing obsolete icons, no containment box around the sun or moon, no opaque backdrop. Use the Local cat PNG in its reference card location, not as a cloud provider. Preserve readable contrast in either mode. Do not alter functional state when switching themes.
- ReDown title defaults to Finger Paint and provider-card description text defaults to Schoolbell in the Cluddy variant. Two separate Settings > Presentation font choices must independently switch the title and provider description typefaces; support standard/current, Finger Paint, Schoolbell, Mansalva, Reenie Beanie and Just Me Again Down Here. Persist each separately, preview scoped changes, allow independent reset, retain local bundled licenses and safe fallback. No external font fetching or executable styling configuration.
- Exact connected-ready descriptions: Google Drive: **My Drive is ready.** OneDrive: **OneDrive is Ready!** Dropbox: **My Box is Ready!** Apply only when actual provider state indicates readiness, and preserve distinct real disconnected, connecting, expired, unavailable and failure text. Theme or simulated markup must never supply functional truth.
- Existing normal shipping appearance remains unchanged until explicit selection of the alternate variant or preference, consistent with campaign scope. The reference is the desired appearance of Cluddy Edition, not authority to overwrite operational logic. No mock data, fake readiness, simulated History, fabricated event decisions or replacement functional controls. Do not change notifications Settings gates, protected acknowledgement dependencies, authentication, right-click, Alt+Q, routing, storage, history, or operation paths. If a visual element conflicts with protected behavior or safe scope, document and defer that element rather than force it. Do not expand the single aggregate 40-minute testing budget or provider-skip policy.

## Exact donor file manifest

| Relative path | Source and destination Git blob |
| --- | --- |
| `redown-mini-015-presentation-lab/theme-icons/local.png` | `e1c0dbadfb7c716b8cc68d1c28b28a2661248260` |
| `redown-mini-015-presentation-lab/theme-icons/sun.png` | `6aa2eeba482f1770391bdb162ed2061ea40cda97` |
| `redown-mini-015-presentation-lab/theme-icons/moon.png` | `7fecf3eeb3329a4bab56baad7082dd9dc9263047` |
| `redown-cluddy-outline-lab/originals/success-cloud-mascot.png` | `627e68bce5339bac70ef2480b388be3ae1291555` |
| `redown-cluddy-outline-lab/outlines/success-cloud-mascot.png` | `a5a17302e1465455bf55245625c54c82f26a33e2` |
| `redown-mini-015-presentation-lab/standalone.html` | `be9fa5cd558d2fecbf845abde481d58e64e7ae8d` |
| `redown-mini-015-presentation-lab/standalone-preview.mjs` | `3665b03c14ae375ba507edcde9f469991c1d83bf` |
| `redown-mini-015-presentation-lab/shelf.css` | `1dbda2986df695e0dedd4410cec5239248c16a3d` |
| `redown-mini-015-presentation-lab/STANDALONE.md` | `6b95eb0cd83c148dec8aad9f0d548607df439205` |
| `redown-mini-015-presentation-lab/provider-logos/google-drive.svg` | `cf120f024d61dbc59f6a41739df644a1c0eeea81` |
| `redown-mini-015-presentation-lab/provider-logos/dropbox.svg` | `804fc6ec5c3b028de6274f9773571647c001471b` |
| `redown-mini-015-presentation-lab/provider-logos/onedrive.svg` | `9bda91f36b9849b8d22af2757179799961715f5a` |
| `redown-mini-015-presentation-lab/fonts/Schoolbell-Regular.ttf` | `874dc7f17bc3cf85ef45696ceeb0bd11423e6b39` |
| `redown-mini-015-presentation-lab/fonts/FingerPaint-Regular.ttf` | `808afe7e5246372bdb10074dab8df11eda3c99a6` |
| `redown-mini-015-presentation-lab/fonts/JustMeAgainDownHere.ttf` | `10a4a549f6ff0546a6767fda387041466bf91fd8` |
| `redown-mini-015-presentation-lab/fonts/Mansalva-Regular.ttf` | `ebc942600613bbee91ec2134b2fbadaac4d93cc1` |
| `redown-mini-015-presentation-lab/fonts/ReenieBeanie.ttf` | `e910d08d2c3f0c19788f96f3ef5b87ee003d373e` |
| `redown-mini-015-presentation-lab/fonts/fingerpaint-OFL.txt` | `a7d6fe4bdfe0a46c2a0be2e4a54798b6a1a225b5` |
| `redown-mini-015-presentation-lab/fonts/justmeagaindownhere-OFL.txt` | `06117d9dfe08e8ac9818115cc1898c05a197c27f` |
| `redown-mini-015-presentation-lab/fonts/mansalva-OFL.txt` | `db3eb9201fbd1b345526fa5e97ade64350d0cb32` |
| `redown-mini-015-presentation-lab/fonts/reeniebeanie-OFL.txt` | `aab4be8ec15e9cf02c730cc0427c537974e87715` |
| `redown-mini-015-presentation-lab/fonts/schoolbell-LICENSE.txt` | `d645695673349e3947e8e5ae42332d0ac3164cd7` |
