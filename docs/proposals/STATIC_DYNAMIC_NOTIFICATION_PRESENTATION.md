# ReDown — Modular Static and Dynamic Notification Presentation

**Status:** Draft 0.5 — 2026-12-15. Standalone architectural proposal for owner review and audit. Not a Codex work order, implementation authorization, accepted runtime contract, or evidence of implementation. Existing AGENTS.md and active campaign instructions are unaffected. No production or Ani-Lab code changes are requested by this document.

## 1. Objective and permanent categories

Extend the existing Presentation API and Unified Notification API wherever practical: repair, not reinvent. Preserve existing operational behavior and make the expressive layer independently evolvable.

- **Static:** predetermined composition, content templates, layout, appearance and motion. Necessary factual substitutions do not make a notification dynamic.
- **Dynamic:** controlled runtime selection and recombination of modular components and their properties from approved pools. Both categories are permanent and use shared rendering infrastructure wherever feasible. Dynamic presentations may contain static elements. Preserve all existing presentations as-is until a migration is separately approved.

## 2. Ownership and isolation

Proposed flow: functional owner -> existing notification event contract -> presentation definition lookup -> static/dynamic resolver -> validation -> renderer. Ani-Lab is an independent authoring, simulation, preview and export environment, not a runtime dependency.

Operational modules emit factual events and outcomes without choosing artwork, expressive wording, typography, placement or animations. Presentation owns aesthetic selection only. It must not modify authentication, downloads, screenshots, routing, storage, history, receipts or accepted outcomes. No presentation acknowledgement, animation completion or feedback is required for operational completion. Authorized actions (e.g. Reconnect) use validated existing functional handlers; no arbitrary callbacks from configuration. Preserve existing notification priority, overlap, timing, dismissal and recovery semantics unless separately approved.

## 3. First-class component instances

A notification is an extensible composition of individually identifiable slots, rather than a fixed single artwork/title/subtitle structure. Each instance has its own content source, appearance, geometry, motion, timeline, eligibility, fallback and accessibility behavior. The same component type can appear repeatedly with distinct IDs and settings. A slot may be fixed, dynamic or optional independently of its neighbors.

| Illustrative slot | Content pool | Animation pool | Other independent properties |
| --- | --- | --- | --- |
| artwork.cluddy | Success PNGs | Mascot reactions | Anchor, size, fit, rotation |
| text.greeting | Celebration greetings | Headline reveals | Font, color, position, delay |
| text.detail | Factual result templates | Detail entrances | Font, wrapping, alignment |
| text.aside | Optional playful remarks | Aside animations | Eligibility, duration, spacing |
| artwork.provider | Provider icons | Icon motion | Position, scale, visibility |
| action.reconnect | Approved recovery labels | Action-safe motions | Focus, handler ID |
| container | Surface styles | Container entrance/exit | Border, background, clipping |

No fixed number of text blocks or images. Text and artwork may be left, right, above, below or independently anchored within validated responsive layout constraints. Multiple text blocks may have completely different pools, styling, motion and placement. Preserve reserved text space and avoid accidental reflow when artwork changes.

**Every individual text entry is also a first-class candidate:** its own stable ID, wording/template, tags, eligibility, factual token restrictions, style choices, possible animation pool, weight, fallback and compatibility rules. A particular phrase may have its own motion or several eligible motions, distinct from the slot's general pool. Each artwork candidate has equivalent metadata. Proposed precedence: explicit constraints first; candidate-specific and slot-level restrictions must both be satisfied; defaults fill only unspecified values. Audit exact precedence before implementation.

## 4. Pools and relationships

Maintain independently versioned reusable pools of artwork, text entries, animation sequences, layouts, styles and other component properties. Support named shared pools and local pools, fixed candidates and dynamic selection, contextual eligibility, optional elements and weighted preferences.

The system must allow relationships between individual candidates, between categories/tags, or between groups of components. Required pairings, prohibited pairings, preferred pairings and conditional rules may affect any compatible slots. For example a shy greeting may prefer a quiet aside, a playful headline may prefer a matching mascot, and particular phrases may require a compatible animation. A success claim must never appear on a failed operation. Hard constraints outrank weights and preferences. Unsatisfiable constraints must resolve safely, not by relaxing factual truth.

Each independently animated component may have its own duration, delay, easing and sequence, and may optionally synchronize with other visual elements through a bounded shared timeline (parallel, sequential or triggered by another visual cue). Such synchronization never triggers or gates functional operations.

The purpose is effectively open-ended recombination: adding new eligible assets or text entries should expand possibilities without editing operational code or manually designing every complete notification. Example: 20 greetings × 12 factual templates × 15 asides × 30 PNGs × 4 layouts × 5 greeting motions × 3 detail motions = 6,480,000 nominal compositions before filtering. This is illustrative, not a target or a guarantee all combinations are valid. Avoid eagerly enumerating combinatorial products.

## 4.1 Headline-driven IF/THEN pool routing — explicit owner direction

For the proposed headline-led notification family, the large top-right text is the primary **composition driver** (not the functional outcome). After the actual event establishes eligible headline candidates, select the headline first. Its stable candidate ID and/or semantic tags then determine which PNG pools, bottom-text pools, per-slot animation pools and optional components are eligible. Select independently within those routed pools, subject to remaining compatibility rules. The headline is an aesthetic root of the composition, not a new operational event. Its logical role remains stable even if a layout moves it elsewhere.

| IF selected large top-right headline | THEN choose PNG from | THEN choose bottom text from | Optional motion routing |
| --- | --- | --- | --- |
| "We did it!" / celebratory | cluddy.celebrating | copy.success.celebratory | motion.headline.bounce, motion.artwork.cheer |
| "All tucked away!" / gentle | cluddy.gentle | copy.success.reassuring | motion.headline.soft, motion.artwork.gentle |
| "Oh no!" / failure (only for an eligible actual failure) | cluddy.worried | copy.failure.explanation | motion.headline.subtle, motion.artwork.worried |

Names and phrases above are illustrative. Bottom text may include actual event facts (provider, outcome, recovery guidance), and these must remain truthful in every combination. For each row, any eligible PNG and any eligible bottom-text candidate may be selected, rather than forcing one exact pairing. Additional rules may constrain individual pairings or choose different animation pools for individual entries.

Illustrative declarative rule:

```json
{
  "id": "celebration-routing",
  "if": {
    "slot": "headline",
    "candidateId": "headline.we-did-it"
  },
  "then": [
    {"slot": "mascot", "contentPool": "cluddy.celebrating"},
    {"slot": "bottomText", "contentPool": "copy.success.celebratory"},
    {"slot": "mascot", "motionPool": "motion.artwork.cheer"},
    {"slot": "bottomText", "motionPool": "motion.detail.celebratory"}
  ]
}
```

Support conditions on candidate IDs and tags, and actions routing whole pools or fixing individual candidates, selecting allowed styles or motion pools, or enabling optional slots. Other notification families may explicitly designate a different driver or use a fixed composition; do not hardcode every notification to this one layout. Propose a bounded dependency order (driver -> dependent slots), reject cycles, validate conflicting rules and define explicit priority and default routes before runtime integration. Hard factual and safety constraints always win. Missing routes, invalid pools or unsatisfiable selections use a compatible default or known-good static fallback; never invent an outcome or block operations. No executable IF/THEN scripts from imported JSON.

Ani-Lab should eventually offer a visual rule editor: IF [headline entry or tag] THEN [target component] [property] [pool/candidate], with additional THEN rows, preview, seeded randomization, and validation. Adding a new phrase, PNG or secondary text to an eligible pool should expand the available scenarios automatically, without changes to functional code. Audit must verify that headline selection occurs first for this family and that dependent slots only draw from the routed, compatible pools, including per-entry animation restrictions.

## 4.2 Compound conditional rules and downstream exclusions — explicit owner direction

A dynamic composition does not require a dynamic headline. A fixed large top-right headline, such as "Success!", can remain identical while the PNG, bottom text, per-element animations and other eligible properties vary independently. The headline may establish an initial candidate pool; subsequent selected components may further narrow other pools.

Example (illustrative pseudocode, not executable configuration):

```text
IF headline IS Success!
    THEN bottomText SELECT FROM success.messages
    AND mascot SELECT FROM success.pngs

IF bottomText IS "Shhh... all tucked away."
    THEN mascot EXCLUDE cheering-megaphone.png
    AND mascot EXCLUDE TAG loud
ELSE IF bottomText IS "Another one in the clouds!"
    OR bottomText HAS TAG celebration
    THEN mascot PREFER TAG celebratory
ELSE
    mascot USE remaining eligible success.pngs

IF bottomText HAS TAG quiet AND NOT mascot HAS TAG energetic
    THEN artworkMotion SELECT FROM motions.gentle
```

The first mascot selection above establishes a provisional pool, not a committed draw: resolve headline, then bottom text, then the relevant mascot restrictions, then select the mascot, and finally resolve dependent motion. Excluding an individual PNG must not remove it from its library or unrelated notifications. For example, a fixed Success! headline with 100 PNGs and 50 bottom-text entries gives 5,000 nominal pairings before exclusions, even without layout or animation variation.

Support a declarative rule model with IF, THEN, ELSE IF (IF ELSE), ELSE, AND, OR, NOT and nested/grouped conditions with explicit evaluation order. Include equality/inequality, membership in a set or pool, candidate IDs, tags and presence/absence checks. Actions may select or narrow a pool, include/exclude candidates or tags within authorized bounds, require/prefer candidates, set eligible motion/style pools and enable optional slots. A rule may depend on a previously resolved slot, not merely the headline. Conditions use stable IDs/tags rather than literal displayed wording as identity; text labels remain convenient in the editor.

Distinguish exclusive IF/ELSE IF/ELSE branches (first matching branch in a chain, ELSE only if none match) from independent rules whose matching restrictions accumulate. Hard factual and safety constraints are immutable; apply exclusions before weighted selection. An ELSE branch must not undo mandatory exclusions from other rules. Audit deterministic precedence for conflicting pool assignments; reject unresolved conflicts, cycles, missing references and forward dependencies. NOT must not treat unresolved or unknown values as confirmed false. Bound evaluation and candidate retries; if a dependent pool is exhausted, use a validated alternative composition or known-good static fallback. No unbounded backtracking or arbitrary code execution from imported definitions.

Ani-Lab's future visual rule editor should allow adding, grouping, ordering and removing condition rows and action rows, including AND/OR groups, NOT, ELSE IF and ELSE, pool selection and candidate/tag exclusions. Show the resulting eligible candidates, explain why excluded candidates were rejected, identify conflicting/empty rules, and offer seeded preview/replay. Authoring changes are versioned presentation data; no edits to functional code are needed to create new scenarios once the approved contract is implemented.

Audit examples: fixed headline with independently randomized text and PNG; exact bottom-text candidate excludes a single PNG; tag-based NOT/OR condition; ELSE IF and ELSE branch coverage; nested grouping; independent rule accumulation; per-entry motion restrictions; empty pool and cycle rejection; operational parity even when rule evaluation fails. This is a proposed capability, not an implementation requirement for an active campaign.

## 4.3 Tag-based and exact-filename exclusions — explicit owner direction

Eligible pools are permissive by default with respect to aesthetic compatibility: do not require an owner to approve every pair individually. Mandatory event-truth, accessibility, layout, resource and security constraints still apply. The owner supplies exceptions for undesirable combinations.

Every PNG candidate should expose its filename, catalog path, stable asset ID and owner-maintained tags (for example sleepy, energetic, crying, gentle, celebratory). Tags may overlap and be reused across pools. The owner must be able to target either an entire tag or one exact filename directly in conditional rules, including combined exclusions and NOT/AND/OR conditions.

```text
IF headline IS "Success!"
    THEN bottomText FROM success.messages
    AND mascot FROM success.pngs

IF bottomText IS "Shhh..."
    THEN mascot EXCLUDE TAG energetic
    AND mascot EXCLUDE FILE megaphone.png

IF bottomText HAS TAG playful
    THEN mascot EXCLUDE (TAG sleepy OR FILE crying.png)
```

Illustrative filenames and tags only; not claims about current asset inventory. An exact-filename exclusion matches a specific catalog asset within its declared scope; tag exclusion matches all eligible assets bearing the tag, including newly added assets when the definition and catalog are validated. The authoring UI should support a filename picker/search, tag picker, and an explicit choice of matching mode (filename, tag, stable ID). Resolve filenames to stable asset references at validation; duplicate basenames require a unique path or ID rather than silently selecting the wrong asset. Report missing or renamed files, tag changes and zero-match rules; do not silently broaden an exact exclusion. Preserve the human-readable filename and resolved reference in export data. Tag and filename filters may be used for positive selection, preference and requirement as well as exclusion.

Apply restrictions only to the relevant presentation/slot and condition; do not delete, alter or globally disable the PNG or tag. Independently authored rules can accumulate exclusions. The editor should preview remaining candidates and reasons for exclusion, including overlapping matches, and flag exhausted pools. Audit test cases: one exact filename excluded while other same-tag PNGs remain eligible; entire tag excluded including a newly tagged PNG; combined filename and tag exclusion; duplicate filenames; renamed or missing asset; unrelated notifications unaffected. No operational code changes are authorized.

## 5. Illustrative declarative schema (not finalized)

```json
{
  "schemaVersion": 1,
  "id": "example-save-success",
  "event": "illustrative.save.success",
  "presentationType": "dynamic",
  "slots": [
    {
      "id": "greeting",
      "kind": "text",
      "role": "expressive",
      "content": {"pool": "greetings.success"},
      "motion": {"pool": "motions.greeting"},
      "style": {"pool": "styles.greeting"},
      "anchor": "text-area.top"
    },
    {
      "id": "detail",
      "kind": "text",
      "role": "factual",
      "content": {"pool": "details.saved"},
      "motion": {"pool": "motions.detail"},
      "anchor": "text-area.middle"
    },
    {
      "id": "aside",
      "kind": "text",
      "role": "expressive",
      "optional": true,
      "content": {"pool": "asides.success"},
      "motion": {"pool": "motions.aside"}
    },
    {
      "id": "mascot",
      "kind": "artwork",
      "content": {"pool": "cluddy.success"},
      "motion": {"pool": "motions.mascot"}
    }
  ],
  "rules": ["compatible-copy-pairings", "event-truth", "safe-layout"],
  "selection": {"strategy": "weighted", "avoidRecentRepeats": true},
  "fallback": "known-good-static"
}
```

A separate text candidate might be defined with id, template, tags, eligible events, a candidate-specific motion pool and compatibility references. Candidate and slot references must be validated. Event names and pool IDs above are illustrative, not claims about existing identifiers. Use existing authoritative event identifiers after audit.

## 6. Containment, safety and determinism

- Declarative versioned definitions; no executable JavaScript, unrestricted CSS/DOM selectors, or arbitrary external network URLs from imports. Trusted composition strategies are isolated maintained modules with explicit allowlisted capabilities.
- Required factual content is populated from validated operational events; aesthetic variants cannot replace truth, hide essential recovery instructions or invent successful outcomes. Use safe interpolation and text rendering, never arbitrary HTML.
- Missing PNG, empty pool, invalid rule, render exception or timeout resolves to a known-good static presentation where possible. No such failure may alter a successful/failed operation or cause duplicate actions. Preserve action availability even when optional artwork fails.
- Bounded component counts, nesting, search/retries, motion duration, asset sizes, CPU/memory and concurrent notifications. No endless animation or unbounded recursion. Reduced-motion, contrast, keyboard access and readable layout are mandatory safeguards.
- Isolate CSS, DOM, event listeners, state and cleanup from functional interfaces. Use existing architecture where adequate; audit whether stronger runtime isolation is necessary.
- Record definition version, selected candidate IDs, seed and fallback reason for reproducibility without secrets or unnecessary customer content. Deterministic replay is for presentation only. Retain versioned rollback and independently testable configurations.

## 7. Ani-Lab and future refinement

Ani-Lab should eventually author both static and dynamic definitions with slot-level controls, individual entry editors, independent candidate pools, pairing/compatibility editor, timeline and per-element motion controls, live preview, seeded randomize/replay, validation, and portable JSON exports. Preserve current workshop and existing drafts. Approved exports require review before production adoption.

Future statistical weighting, vectorization, automated aesthetic evaluation, contextual selection and optional customer feedback may refine approved choices over time. A future system could generate vast numbers of candidate scenarios and learn which combinations are coherent or appealing. Keep feedback voluntary, privacy-preserving, versioned and reversible. No learning system gains operational authority or may autonomously promote unreviewed production definitions. This is a future capability, not a present deliverable.

## 8. Proposed staged progression (not an execution plan)

1. Audit existing Unified Notification API, Presentation API, event inventory, renderers and Ani-Lab.
2. Establish minimal compatible contracts for permanent categories and individual component identities.
3. Preserve existing notifications as static with demonstrated parity.
4. Establish reusable component/pool registries and controlled compatibility rules.
5. Introduce dynamic resolution in an isolated, bounded test fixture, then separately approved runtime integration.
6. Extend Ani-Lab authoring and round-trip validation.
7. Explore advanced selection and feedback only after separate approval.

## 9. Audit questions and acceptance criteria

- Identify exact source files, ownership and existing seams; distinguish production implementation, Base V4 donor, current runtime branch and Ani-Lab mockups.
- Can existing notification transport, event semantics, renderer and lifecycle be retained without a parallel framework?
- Can multiple independent text instances have separate content, animation and style pools, including candidate-specific overrides, with stable IDs and predictable precedence?
- Can candidate-level, tag-level and multi-slot pairing rules be expressed, validated, replayed and safely rejected?
- Can new candidates, slots and combinations be introduced without editing unrelated functional modules?
- Can malformed configuration, missing assets, exceptions, timeouts and unsatisfiable rules be fault-injected without affecting operations or recovery controls?
- Can static parity, responsive layout, reduced motion, focus, queue/overlap behavior and repeatable selections be verified?
- Can definitions be versioned, exported/imported, validated, rolled back and rendered independently of Ani-Lab?
- Is complexity proportionate? Prefer proven existing mechanisms, bounded declarative rules and a minimal initial contract rather than speculative infrastructure.
- Document actual evidence and remaining uncertainties. A successful mock is not live browser or provider proof.

## 10. Source context and boundaries

The Ani-Lab workshop README at https://github.com/thanks-cohn/ani-lab/blob/main/redown-mini-015-presentation-lab/README.md documents the existing isolated preview, pinned Mini 0.1.15 donor, notification design lab, independently positioned artwork and text, advanced motion proposals and design variants. These are useful prior work, not proof of a production dynamic composition engine. Actual runtime contracts and source boundaries remain to be audited.

This standalone proposal must not supersede any current work order, alter AGENTS.md, modify protected Base V4, change permissions, or initiate implementation. No code changes are authorized by this document. Review and approve separately before converting any portion into a Codex request.
