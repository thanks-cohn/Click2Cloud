# ReDown — Modular Static and Dynamic Notification Presentation

**Status:** Draft 1.5 — 2026-12-15. Standalone architectural proposal for owner review and audit. Not a Codex work order, implementation authorization, accepted runtime contract, or evidence of implementation. Existing AGENTS.md and active campaign instructions are unaffected. No production or Ani-Lab code changes are requested by this document.

## 1. Objective and permanent categories

Extend the existing Presentation API and Unified Notification API wherever practical: repair, not reinvent. Preserve existing operational behavior and make the expressive layer independently evolvable.

- **Static:** predetermined composition, content templates, layout, appearance and motion. Necessary factual substitutions do not make a notification dynamic.
- **Dynamic:** controlled runtime selection and recombination of modular components and their properties from approved pools. Both categories are permanent, first-class composition modes within the same Presentation API and use shared rendering infrastructure wherever feasible. Dynamic presentations may contain static elements. The upcoming Cartography campaign establishes both modes in its actual contract and demonstrates them through its existing interchangeable-presentation test mechanism. Existing predetermined notifications are classified Static by default without changing their behavior; verify the inventory and preserve any already-dynamic aesthetic behavior accurately. New approved definitions may use either mode. Mode belongs to a presentation definition/variant under the existing semantic notification ID, not a new notification identity or preference row.

## 1.1 Event-agnostic scope and canonical relationship contract

Success is only an illustrative event, never a special architectural limitation. Both Static and Dynamic categories are available to all eligible existing customer-facing notification families: success/completion, failure/error, warning, information, progress/pending, connection/login, disconnection, reconnect/recovery, cancellation and any later authorized event types. This list is illustrative, not a claim that each is an implemented event ID. Use the actual event catalog and authoritative facts; do not invent new functional events or convert pending/failure into success. Preserve existing notification families that have no header, secondary text, artwork or button; the following chain applies to header-led compositions, not a mandatory layout for every historical surface.

For header-led compositions the canonical routing contract is:
- Primary header → any assigned eligible secondary-text pool, or one exact secondary-text entry.
- Resolved secondary-text entry → any assigned eligible PNG pool, or one exact PNG. A secondary entry may inherit a shared default PNG pool, but it remains the logical source of the artwork selection.
- Primary header → optional Liquid Button(s), limited to app-authorized capabilities, independently contained.
- No direct primary-header-to-PNG link or reverse PNG-to-text dependency. Neither physical location nor literal displayed wording determines identity.

All four direct/pool combinations are valid. Pools and candidates are reusable across headers, events and families wherever their eligibility and mandatory facts permit. No need for event-specific duplicate pools or manually authored pairings. A direct link bypasses random selection for that edge only; every hard exception still applies. Text pools may be loaded in full; select PNG references from metadata and load/decode only chosen assets.

This section and Sections 4.6, 4.9, and 4.10 govern earlier illustrative examples. The authoring surface must not imply that a header directly selects a PNG. A shared artwork default is inherited through the resolved secondary entry rather than executed as a parallel header-to-image draw.

## 2. Ownership and isolation

Proposed flow: functional owner -> existing notification event contract -> canonical decision and visibility policy -> presentation definition lookup -> static/dynamic resolver -> validation -> existing renderer/surface. Ani-Lab is an independent authoring, simulation, preview and export environment, not a runtime dependency.

Operational modules emit factual events and outcomes without choosing artwork, expressive wording, typography, placement or animations. Presentation owns aesthetic selection only. It must not modify authentication, downloads, screenshots, routing, storage, history, receipts or accepted outcomes. No presentation acknowledgement, animation completion or feedback is required for operational completion. Authorized actions (e.g. Reconnect) use validated existing functional handlers; no arbitrary callbacks from configuration. Preserve existing notification priority, overlap, timing, dismissal and recovery semantics unless separately approved.

## 2.1 One cohesive notification system — Shelf context, Settings and delivery

**Owner clarification:** Static and Dynamic are composition modes of the same consolidated Presentation API, not competing notification systems. Both inherit the existing Universal Presentation API & Communication Cartography proposal (particularly sections 3–5 and 10–15) for authoritative event identity, decision-map precedence, preference ownership, dependency guards, surface routing, delivery, lifecycle and diagnostics. Do not introduce a parallel registry, notification bus, preference store, toggle hierarchy, scheduler, action dispatcher or debug subsystem. GUI, console, agent API and automation are clients of the same contract. Ani-Lab is an authoring client, not a runtime authority.

Every active optional notification identity must support the established two independent Shelf-context switches wherever delivery is supported. A context may be unavailable; this is not the same as user OFF. No fake working switch. Preserve existing defaults and user preferences, existing master/audience/severity/individual gates, and existing separate communication controls where actually present. Settings rows are generated from the canonical registry, not from the creative text/PNG candidates or Static/Dynamic modes. The historical 45 explicit rule rows plus suppression are an inventory starting point, not a fixed ceiling or verified complete inventory. Do not expose the null suppression row as a notification.

| Shelf open | Shelf closed | Effective context eligibility (subject to existing gates and supported surfaces) |
| --- | --- | --- |
| ON | ON | Both contexts |
| ON | OFF | Shelf-open only |
| OFF | ON | Shelf-free only |
| OFF | OFF | Neither context |

**Canonical flow:** authoritative event/state → one existing first-match semantic decision map (or suppression) → current authoritative Shelf/window/tab context and preference gates → existing presentation lifecycle/delivery policy → Static or Dynamic composition → final exception and current eligibility recheck → the existing eligible renderer(s)/surface(s), at most once per authorized delivery channel. Implementation may organize internal steps differently only if it preserves these semantics. A matched but muted rule does not fall through to another semantic rule. Category/audience and notification ID come from authoritative purpose, not the randomly selected header, artwork, style or fallback. An ON setting does not override a hard pairing exclusion; an eligible pairing does not override OFF. Every fallback, cached result, late load, retry and alternate renderer must honor current applicable settings and exclusions. A muted event must not initiate unnecessary image loading or animation. No presentation outcome or acknowledgement gates functional dispatch, settlement, receipts, History, Queue, durable diagnostics or recovery.

### Context and surface boundaries

Resolve open/closed Shelf for the relevant delivery target using the existing authoritative source of truth. Audit hidden, tucked-away, destroyed, opening, closing, multiple windows/tabs, navigation, worker restart and stale/unknown context; preserve established mapping, do not guess from a CSS class or whether the Settings DOM is mounted. A closed-context notification can use an already supported surface or a narrowly authorized optional surface under the existing campaign's section 10; any newly introduced optional channel remains OFF by default. Verify actual surface support instead of assuming a floating webpage popup exists. Never gain new permissions, open the Shelf, focus an unrelated page, create a new tab/window or trigger a functional action merely to display a notification. Any provider authentication flow remains part of an explicitly authorized existing functional action, not presentation delivery. Preserve actual priority, capture/Success overlap, timer replacement, dismissal and deduplication policies; do not add a competing scheduler.

Recheck live visibility at delivery/commit and cancel stale rendering after a relevant switch change or invalidated surface. Muting an active relevant optional notification dismisses it; enabling does not replay old events. On a Shelf transition, follow existing lifecycle/transfer behavior if defined; otherwise propose a single-owner no-duplicate policy and verify it before integration. No simultaneous duplicate display, timer restart, repeated action dispatch or resurrection merely because context changes. Distinguish multiple intentional existing channels from accidental duplicates. Unknown context must not be silently treated as open or closed; preserve a verified existing safe behavior or suppress optional delivery and report why. Keep required persistent status, recovery, security/consent and diagnostic information separate from muteable automatic event notifications. If a mandatory recovery path currently exists only inside a mutable notification, report it as a P0 dependency blocker; preserve or safely migrate the existing path, not secretly override OFF or discard recovery.

### Shared Settings API and dependency guard

Inherit the campaign's defined preference order: matched rule → context → master → audience → applicable severity → individual rule → eligible channel. Parent gates affect effective delivery without rewriting child stored settings. A composition switch or variant cannot change its notification identity, reset user preferences or bypass a guard. Use the same versioned preference APIs, current revisions, effective-state/readback, defaults/restore, imports/exports, preflight and dependency registry for all modes. A switch reflects committed API readback, not an optimistic DOM change: a guarded refusal leaves stored and effective state unchanged, with an explicit explanation. A user can independently request OFF for either context; safe acceptance is subject to the campaign's dependency guard, not an unconditional promise that every existing dependency can already be muted. A single shared guard must detect known functional or automation observation dependencies when changing visibility, copy, timing, assets, renderer or other relevant presentation properties. Refuse known functional coupling; only the campaign's explicit, scoped, informed override may accept nonessential observation risk. Force cannot defeat hard exclusions, functional invariants, required controls, authorization or protected records. Preserve independently enabled Login/Reconnect and authentication-success controls where established by actual registry/owner decisions; do not conflate them with ordinary download success or invent new categories/defaults.

Keep Settings card at the top, summary/master controls visible, comprehensive detail collapsed by default, all active optional IDs discoverable, inactive/historical/essential entries labeled accurately. GUI is a thin projection, and the future compact console/GUI vision remains staged. Static/Dynamic configuration is a composition property, not a second set of visibility switches. No code changes or campaign activation are authorized here.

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

For the proposed headline-led notification family, the primary header text is the primary **composition driver** (not the functional outcome). After the actual event establishes eligible headline candidates, select the headline first. The selected primary header text determines the bottom text, directly or through a pool; the resolved bottom text determines the PNG, directly or through a pool. Headline/event artwork routes only establish an inherited default or permitted envelope; never select artwork ahead of bottom text. The header is an aesthetic root of the composition, not a new operational event. Primary header and secondary text (also called bottom text) are logical roles, not physical positions. The primary header is the larger/main message, e.g. Success!, and may appear anywhere in the layout; the secondary text may also be repositioned. No rule depends on screen coordinates or text being on the right.

| Illustrative event context | Primary header | Secondary route | PNG route of selected secondary entry | Optional button |
| --- | --- | --- | --- | --- |
| Completed save | Success! | Pool: completion.copy | Inherited completion.artwork pool | None |
| Actual failure | Oh no! | Pool: failure.copy | Entry-specific worried PNG or pool | Existing permitted recovery action if applicable |
| Connection expired | Reconnect needed | Direct: connection.expired | Direct: worried.png | Reconnect, if authorized |
| Pending operation | Working on it | Pool: progress.copy | Pool: patient.artwork | Only a permitted applicable action |
| Informational event | Heads up | Direct: info.notice | Pool: neutral.artwork | Optional authorized action |

Names, files and action examples are illustrative. Mandatory facts and event eligibility constrain every route. The secondary text determines the actual image route. A header may provide a shared inherited artwork default through its secondary-text pool, never a direct PNG selection.

Illustrative declarative relationships (not a finalized schema):
```json
{
  "header": {
    "id": "header.heads-up",
    "secondary": {"pool": "info.copy"}
  },
  "secondaryCandidates": [
    {
      "id": "copy.info.notice",
      "template": "Just a little reminder.",
      "artwork": {"pool": "neutral.artwork"}
    },
    {
      "id": "copy.info.quiet",
      "template": "Psst...",
      "artwork": {"candidateId": "asset.shy"}
    }
  ]
}
```

Support conditions on candidate IDs and tags, and actions routing whole pools or fixing individual candidates, selecting allowed styles or motion pools, or enabling optional slots. Other notification families may explicitly designate a different driver or use a fixed composition; do not hardcode every notification to this one layout. Propose a bounded dependency order (driver -> dependent slots), reject cycles, validate conflicting rules and define explicit priority and default routes before runtime integration. Hard factual and safety constraints always win. Missing routes, invalid pools or unsatisfiable selections use a compatible default or known-good static fallback; never invent an outcome or block operations. No executable IF/THEN scripts from imported JSON.

Ani-Lab should eventually offer a visual rule editor: IF [headline entry or tag] THEN [target component] [property] [pool/candidate], with additional THEN rows, preview, seeded randomization, and validation. Adding a new phrase, PNG or secondary text to an eligible pool should expand the available scenarios automatically, without changes to functional code. Audit must verify that headline selection occurs first for this family and that dependent slots only draw from the routed, compatible pools, including per-entry animation restrictions.

## 4.2 Compound conditional rules and downstream exclusions — explicit owner direction

A dynamic composition does not require a dynamic headline. A fixed primary header, such as "Success!", can remain identical while the PNG, bottom text, per-element animations and other eligible properties vary independently. The headline may establish an initial candidate pool; subsequent selected components may further narrow other pools.

Example (illustrative pseudocode, not executable configuration):

```text
IF headline IS Success!
    THEN bottomText SELECT FROM success.messages
    AND secondaryText INHERITS DEFAULT PNG POOL success.pngs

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

The inherited artwork default above is not a committed draw: resolve headline, then bottom text, then the relevant mascot restrictions, then select the mascot, and finally resolve dependent motion. Excluding an individual PNG must not remove it from its library or unrelated notifications. For example, a fixed Success! headline with 100 PNGs and 50 bottom-text entries gives 5,000 nominal pairings before exclusions, even without layout or animation variation.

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
    AND secondaryText INHERITS DEFAULT PNG POOL success.pngs

IF bottomText IS "Shhh..."
    THEN mascot EXCLUDE TAG energetic
    AND mascot EXCLUDE FILE megaphone.png

IF bottomText HAS TAG playful
    THEN mascot EXCLUDE (TAG sleepy OR FILE crying.png)
```

Illustrative filenames and tags only; not claims about current asset inventory. An exact-filename exclusion matches a specific catalog asset within its declared scope; tag exclusion matches all eligible assets bearing the tag, including newly added assets when the definition and catalog are validated. The authoring UI should support a filename picker/search, tag picker, and an explicit choice of matching mode (filename, tag, stable ID). Resolve filenames to stable asset references at validation; duplicate basenames require a unique path or ID rather than silently selecting the wrong asset. Report missing or renamed files, tag changes and zero-match rules; do not silently broaden an exact exclusion. Preserve the human-readable filename and resolved reference in export data. Tag and filename filters may be used for positive selection, preference and requirement as well as exclusion.

Apply restrictions only to the relevant presentation/slot and condition; do not delete, alter or globally disable the PNG or tag. Independently authored rules can accumulate exclusions. The editor should preview remaining candidates and reasons for exclusion, including overlapping matches, and flag exhausted pools. Audit test cases: one exact filename excluded while other same-tag PNGs remain eligible; entire tag excluded including a newly tagged PNG; combined filename and tag exclusion; duplicate filenames; renamed or missing asset; unrelated notifications unaffected. No operational code changes are authorized.

## 4.4 Owner-agreed selection order and simple pool mode

Owner agrees to the consistent text-first hierarchy for headline-led notifications: (1) actual operational event and mandatory facts; (2) primary/headline text (fixed or drawn); (3) secondary/bottom text and any additional copy in declared dependency order; (4) PNG/artwork; (5) per-component motion, styling and compatible layout; (6) final validation and rendering. Layout feasibility and mandatory constraints may be checked earlier, before drawing candidates. Earlier selections can constrain later slots; a PNG must not spontaneously rewrite the text that selected it. Reverse-looking compatibility rules may be expressed as restrictions on a combination and evaluated before committing the later selection. If no feasible continuation exists, use bounded deterministic retry of an eligible earlier candidate or a known-good static fallback, never circular reactive updates. Other explicitly approved notification families may define an acyclic dependency order; this is the standard order for the headline-led family.

**Simple pool mode (owner direction):** Advanced rules are optional, not the price of entry for dynamic presentation. The owner may simply place arbitrary approved text candidates into a named text pool and PNGs into a named artwork pool, associate those pools with an eligible headline/event, and let the engine draw from them. No per-pair authoring, no mandatory aesthetic tags or exception rules, and no need to assign individual animation pools; safe defaults apply when absent. Newly added valid candidates participate after the approved configuration/catalog is updated. Both text and artwork pools independently support this simple behavior; one slot can use advanced rules while another remains unrestricted. All eligible combinations are allowed by default within the selected pools, subject to mandatory factual, safety, layout, accessibility and resource validation. Aesthetic compatibility restrictions are opt-in. Static notifications remain available.

Illustrative simple configuration:
```text
IF actual outcome is success AND headline IS "Success!"
    THEN bottomText DRAW FROM Pool A
    AND secondaryText INHERITS DEFAULT PNG POOL B
```

With 100 eligible PNGs and 50 eligible text entries, this provides 5,000 nominal pairings without authoring a single pairing rule. A simple draw is uniform among eligible candidates by default unless explicit weights or repetition constraints are configured. All bottom-text entries may inherit one shared PNG pool without individual authoring. Absent exceptions, the draws are statistically independent.

**USUALLY / PREFER:** The owner may also assign preferred pools and optional alternative pools, with explicit relative weights or probabilities rather than an ambiguous word that has no defined runtime meaning. For example (illustrative defaults, not mandated values), choose Pool A for bottom text 90% of eligible draws and alternative Pool C 10%; choose Pool B for PNG 95% and alternative Pool D 5%. These are separate per-slot choices unless the owner deliberately defines a shared weighted composition profile. Within a chosen eligible pool, draw uniformly or using approved candidate weights. Do not implicitly draw from the whole library when a preferred pool is unavailable; only configured alternatives or static fallback may be used. Normalize weights over feasible eligible options and report actual selection behavior; configured percentages are targets conditional on eligibility, not guarantees across constrained events. Hard exclusions always outrank preferences and cannot be overridden by chance.

Ani-Lab should provide a simple authoring path: choose eligible event/headline, choose text pool, choose image pool, optionally choose usual/alternative pool weights, save and preview. Allow bulk asset/text additions with optional tags. The advanced rule editor is an optional layer for specific exceptions, conditional routes, candidate-level weights, animation choices and constraints. No requirement to enter advanced mode or invent rules just to make ordinary randomized notifications. The same resolver and declarative definition model should serve both paths; avoid a parallel framework.

Audit: demonstrate fixed Success! headline with two independent unrestricted pools and no aesthetic rules; add new candidates and verify eligibility; constrain only one slot without requiring restrictions on others; verify preferred/alternative weights and missing-pool fallback; verify deterministic replay, hard exclusions and truthful outcomes. These are proposed acceptance criteria, not authorization to implement.
 
## 4.5 Universal exception layer over simple and advanced draws — explicit owner direction

Simple randomization must remain extensible: the owner can later add a prohibition without converting the pools to a manually curated pairing matrix or rewriting their existing routing rules. An explicit hard incompatibility takes precedence over every random draw, preferred pool, weight, alternative route, and repetition policy within its declared scope.

```text
IF headline IS "Success!"
    THEN bottomText DRAW FROM Pool A
    AND secondaryText INHERITS DEFAULT PNG POOL B

NEVER COMBINE bottomText "Shhh..." WITH FILE megaphone.png
```

This is a persistent pairwise compatibility constraint, not a requirement to remove either candidate from its pool. Both remain individually eligible with other compatible partners. The engine resolves bottom text first, filters the PNG pool using every applicable hard prohibition (including exact filename, resolved stable asset ID, or tag), then draws among the remaining feasible options. An equivalent rule written with the PNG on the left must have the same forbidden-pair semantics and must not introduce a reverse selection dependency. Allow exact candidate pairs, candidate-to-tag pairs, tag-to-tag pairs and compound predicates. The same concept applies to animations, additional text slots and other components. Scope is explicit (one definition, a designated notification family, or the shared presentation library); a library-wide prohibition applies wherever both relevant candidates occur. No implicit global deletion.

Hard constraints accumulate; no random outcome, ELSE branch, preference, REQUIRE, fallback pool or manual preview randomization may reintroduce a prohibited pair. Section 4.6 governs precedence and resolution. If a restriction leaves no eligible continuation, follow the bounded feasibility/retry and validated static fallback policy; the fallback must also satisfy all hard constraints applicable to it. If no safe presentation exists, preserve operational truth and completion, use the existing safe minimal notification where possible, and report the presentation error without exposing private content. Do not relax a prohibition to make a draw succeed.

Ani-Lab should allow adding an exception to an existing simple pool configuration through an optional compact editor: NEVER COMBINE [component/candidate or tag] WITH [component/candidate or tag], plus scope. This must not require changing the default pool configuration. Seeded previews and audit diagnostics should expose the reason a pairing was rejected. Test both directions of the same prohibition, weighted and uniform draws, alternate pools, newly added tagged assets, scope, exhausted pools and preservation of unrelated combinations. No code changes or implementation authorization.
 
## 4.6 Governing precedence and resolution contract (audit refinements)

**Owner-approved invariant: an applicable explicit hard exclusion ALWAYS wins over every aesthetic inclusion, REQUIRE, pool route, preference, random draw, weight, repetition policy and fallback.** It is not a configurable priority or a negative probability. If a required candidate is forbidden, reject that composition; never reinterpret REQUIRE as permission to override NEVER COMBINE. Operational truth, security, accessibility and necessary recovery controls are independently mandatory. If these and the owner's exclusion cannot be satisfied together, reject the design or use a safe minimal factual presentation without the conflicting optional elements; never falsify an outcome or suppress required recovery merely to satisfy aesthetics.

Proposed evaluation precedence:
1. Accept authoritative immutable event facts and the currently approved presentation/catalog/rule snapshot. Existing operation completion, deduplication, lifecycle, and authorized actions are not resolver responsibilities.
2. Identify the eligible presentation family, fixed slots, declared slot order and permitted pool routes. Evaluate exclusive IF/ELSE IF/ELSE chains in declared order (first true branch). Independent routing assignments with conflicting values require an explicit unique priority; tied conflicting assignments are invalid. No implicit last-writer-wins. Independent hard exclusions accumulate across all applicable scopes regardless of route priority.
3. Resolve headline, bottom/additional text, artwork, then per-element motion/style and compatible layout. Filter by eligibility and intersect applicable allowlists, slot-level restrictions and candidate-level restrictions; collect all applicable hard prohibitions, including symmetric forbidden-pair constraints. Required candidates must remain in the feasible set. If not, the affected composition is unsatisfiable. A missing optional element has an explicit ABSENT state; unresolved values are not ABSENT and NOT does not convert unknown into true.
4. Apply soft preferences and optional repetition avoidance only after hard filtering; if soft repetition avoidance would empty the pool, relax only that soft constraint. Select from configured feasible pools, never the entire library implicitly. Uniform selection is the default per unique eligible candidate; weighted selection is opt-in. Pool weights represent probability mass for route selection, not the number of candidates in a pool. Deduplicate stable IDs within each pool. Where different explicitly weighted routes overlap, the same candidate may receive probability from both routes; explain this in authoring diagnostics. Reject invalid, negative, nonfinite or all-zero eligible weights (or take a separately declared fallback), never silently select an excluded item. Do not promise uniform sampling of the entire Cartesian product when constraints or sequential selection alter distributions.
5. Complete a bounded candidate search, with stable ordering and deterministic seed. Retry a permitted earlier candidate only before final commit to display, not by a circular reactive update of an already visible notification. Verify all constraints on the complete composition, including ones involving multiple slots or optional elements.
6. If unsatisfiable or timed out, consider only declared alternatives and static fallback under the same current applicable exclusions. If these fail, use a minimal factual presentation that contains no forbidden pair and preserves required recovery controls where possible; report failure through existing diagnostics. Never use a historical static fallback, cached composition, rollback, preview or late asset substitution to bypass an active prohibition. If even minimal presentation fails, underlying operations and their established recovery paths remain unaffected.

Hard exclusions are scoped to definition, family or shared library, and combine by union; narrower scope cannot negate a broader applicable prohibition. Provide explicit exception ID, scope, target slots/candidates, and enabled/revision state. Removing/disabling a prohibition is a distinct owner-approved configuration change, not an automatic resolution rule. For fixed Static definitions, validate applicable exclusions when opting into the approved architecture; do not silently migrate existing historical runtime behavior. A static fallback in an active dynamic definition is subject to the active rules regardless of its origin.

## 4.7 Snapshot, identity and lifecycle safeguards (audit refinements)

Use stable distinct IDs for component slots, text candidates, assets, pools, rules and definitions; display filenames and wording as labels. Reference exact catalog identity and immutable approved revision. A changed asset's bytes, changed tags, renamed/deleted files, duplicate basenames, missing references or imported unknown versions must be reviewed/validated before activating a new snapshot. Filename rules resolve unambiguously to stable references; rename does not silently drop an exclusion, and a replacement with the same filename is not silently treated as the same approved asset. Untagged candidates remain allowed in simple pools unless a rule or mandatory constraint requires a tag. Explicit tag predicates use known metadata; missing/unknown metadata is distinguishable from a known empty tag set.

Pin definitions, asset identities/content hashes, rule set and relevant settings for a single resolution. Activate validated changes atomically. Already displayed notifications do not morph/restart because of asset loads or ordinary configuration changes; on activating a new hard prohibition, invalidate pending and cached compositions that violate it, and safely replace or dismiss incompatible visible decorative content without hiding mandatory facts/actions or changing operational state. Do not activate an invalid update; retain the last approved snapshot and make rejection visible. Rollback must validate against current applicable hard prohibitions; restoring old presentation data must not automatically restore removed permissions or disable active exclusions. Replay diagnostics include resolver version, snapshot ID, seed, stable candidate ordering and relevant repetition state (redacted); exact replay requires these inputs, not seed alone. Avoid secrets, user filenames/content, and raw sensitive event payloads.

Per-slot independent animations must be bounded by the existing notification lifecycle; no animation or image decode controls functional acknowledgement, notification priority, overlap, action availability or dismissal. Scope styles and listeners, reserve space for readable text and controls, respect reduced motion, validate final layout against viewport/font scaling and long localized strings, and do not render stale assets after dismiss/replacement. Validate image dimensions/decode size, content, trusted local/bundled source and transparency metadata as appropriate. Runtime imports remain declarative; no arbitrary script, URL or CSS escape. Catalog and active definitions must be available without Ani-Lab or external runtime dependence.

## 4.8 Authoring simplicity and staged feasibility

Simple setup requires only eligible event/header, secondary-text route (pool or direct entry) and inherited or entry-specific PNG route (pool or direct asset), with optional weights. No requirement to tag every candidate, specify individual pairings, write conditions or define custom motion. Advanced exception editing adds restrictions to the same model without changing default routes. Show effective hard exclusions, conflicting requirements, empty pools, unreachable branches and an example resolution trace in the advanced editor, while keeping simple setup uncluttered. Distinguish "approved draft" from activated runtime definitions. Exact schema, priority numbers, search budgets, minimal factual renderer ownership and migration/activation mechanism require a later source audit and separate approval. Do not introduce a general-purpose programming language, exhaustive combinatorial enumeration, parallel notification bus or AI runtime in the initial implementation. Future feedback/learning may adjust only approved soft weights and candidate proposals; it cannot alter hard exclusions, factual content rules or operational state without owner approval.

## 4.9 Owner-mandated dependency chain, fixed links and loading policy

This section governs any earlier ambiguous language. **Actual event → primary header text → bottom text → PNG → per-component motion/style → validate/render.** Primary header text determines bottom text; bottom text determines PNG; PNG never determines text. Only the bottom-text entry may directly link to an individual PNG. The primary header text may select a bottom-text entry or pool, but must never directly link to a PNG. Each edge can be direct or pool-based. A direct bottom-text-to-PNG link bypasses ordinary artwork pool selection entirely: the same selected bottom-text entry always produces the same linked PNG, regardless of default pool weights or anti-repeat preferences. The direct target need not belong to the default random pool, but must be an approved eligible asset within mandatory event/security constraints. An explicit alternative or validated fallback is used if the direct target is missing or forbidden; no silent random substitution. Exceptions ALWAYS win over fixed links as well as random draws. The primary header text may directly select a specific bottom-text entry, but not an image. Other component animations may still vary independently.

A bottom-text entry can instead use an explicit list of eligible PNGs, a named pool, or inherit the shared default PNG pool. No per-entry rule is required for ordinary randomization. An explicit route supersedes the inherited random default, without overriding hard restrictions. Symmetric forbidden-pair rules are not reverse dependencies. If no feasible PNG exists, use a declared safe alternative or fallback; only explicitly configured bounded pre-render retries of genuinely random text pools are allowed. Never rewrite a fixed/direct text relationship.

**Resource policy:** Entire relevant text pools, including large pools, may be loaded and cached as structured data with their metadata; the owner approves this. Keep lightweight rule and pool indexes available. Use measured resource budgets and bounded caches, not a mandatory per-text lazy read. For PNGs, use lightweight candidate IDs, filenames, tags and other metadata to enforce exceptions and choose one eligible reference. Read/decode only selected artwork required for the presentation; do not eagerly load or decode the entire image pool or instantiate every candidate. Optional bounded recent-asset caching is permissible. Never enumerate all possible combinations; select from filtered pools. Apply every applicable exception before selection and validate again before rendering. This is a design requirement, not proof of measured runtime performance.

Examples: Success! → random text from A → inherited PNG pool B; Success! → Shhh... → pool B excluding loud images; Success! → Saved safely. → exactly thumbs-up.png every time, unless a hard exception or mandatory constraint forbids it. A fixed link is not a probability weight. Audit direct targets outside default pools, repeat selections, exclusions against fixed links, large text pool loading and selected-only PNG reads/decodes.

## 4.10 Primary header-controlled Liquid Buttons and authorized action bridge — owner direction

The primary header may determine whether an interactive **Liquid Button** component is included in a notification, in addition to determining its secondary text. "Liquid Button" is the proposed owner-facing name for a modular, conditionally included interactive control, not a commitment to a particular animation, position, visual material, or new external library. Multiple independently identified buttons may be supported where appropriate. Header and secondary text are logical roles independent of screen location; "bottom text" is shorthand for the secondary message, not a requirement for physical placement.

Dependency chain:
- Actual event and authorized action context → primary header → secondary text → PNG (only secondary text may directly bind a PNG).
- Actual event and authorized action context + primary header → optional Liquid Button presence, eligible action ID and presentation.
- Resolved components → per-element motion/style → validation → rendering.
- Actual explicit user activation of a valid button → existing authorized functional handler, through a narrow validated action bridge.

Example (illustrative, not existing handler names):
```text
IF primaryHeader IS "Success!"
    THEN secondaryText FROM success.messages
    AND liquidButton ABSENT

IF primaryHeader IS "Reconnect needed"
    AND event AUTHORIZES reconnect
    THEN liquidButton PRESENT WITH ACTION reconnect

IF primaryHeader IS "Sign in needed"
    AND event AUTHORIZES login
    THEN liquidButton PRESENT WITH ACTION login
```

Header rules select an action only from the event's permitted action capabilities and current functional state, never grant permission or fabricate a new capability. The app owns handlers, authorization, provider/account identity, validated parameters, deduplication, recovery, outcomes and any required confirmation. Presentation owns visibility of optional buttons, label/style/layout/motion and selection among permitted action IDs. Required recovery controls are not optional decoration: a header rule, random choice, exclusion or missing asset may not hide a required action or prevent the user from using an existing truthful recovery path. If a design cannot satisfy these constraints and applicable hard exclusions together, reject the design and retain the existing safe functional recovery surface.

A Liquid Button definition references a stable allowlisted action ID and approved event-context bindings, never executable callbacks, arbitrary URLs, raw API endpoints, credentials, unrestricted DOM access or arbitrary app commands. Only a genuine authorized user activation (click or accessible keyboard equivalent) dispatches the request; rendering, randomization, animation, configuration import and preview never execute actions. The trusted bridge revalidates current event/operation/account/provider context and authorization at dispatch time; rejects stale, mismatched or unsupported requests; and preserves existing single-flight/idempotency, error and cancellation semantics. Functional action results return through the existing authoritative event path, not a fabricated presentation success. No action or button acknowledgement is a prerequisite for unrelated operation completion. Ani-Lab simulates actions without touching real accounts or runtime operations.

Keep button content, appearance and animation individually modular and compatible with existing per-slot pools. Button labels must accurately describe the selected action, and not be randomly paired with an incompatible handler. Maintain visible focus, keyboard activation, readable labels, safe placement and click targets. Use existing functional interfaces rather than parallel action systems. The actual action registry, available handler IDs and existing recovery obligations must be identified in the later source audit; no new login, reconnect, logout or other functional capability is authorized by this proposal.

Audit cases: same primary header in alternate physical positions resolves the same dependencies; fixed secondary-text-to-PNG link still overrides random pools subject to exceptions; header enables a permitted reconnect/login button; unsupported action rejected; success with no optional button; required action preserved even if header requests absence; stale provider/session context rejected; repeated clicks respect existing single-flight; preview/animation never dispatches action; missing PNG or animation failure does not disable a required control. No code changes.

### 4.10.1 Liquid Button fault containment and segmentation — owner requirement

The Liquid Button is a separately identifiable, independently testable and replaceable presentation module, with a narrow functional action bridge. Its rendering, event listeners, styling, animation, local state, asynchronous work and cleanup must remain contained within its own component boundary. Use existing component isolation mechanisms if sufficient; stronger isolation is required if source review or fault injection demonstrates leakage. Do not introduce a separate process, iframe, framework or duplicated functional handler merely for theoretical isolation; select the simplest proven boundary that meets the requirement.

A Liquid Button failure must never crash or block the notification renderer, other text/artwork/motion slots, notification lifecycle, unrelated Liquid Buttons, or any ReDown operation. A missing/invalid optional button, failed mount, animation exception, rejected handler request, stale context, timeout or failed cleanup must be contained. Keep the remainder of the notification intact and readable; omit or degrade the faulty optional control independently. Where the action is mandatory for recovery, fall back to an existing independently owned functional control or safe recovery surface. Never silently remove the only required recovery path. Functional handler failures remain genuine functional outcomes; presentation does not conceal, reinterpret or duplicate them.

Separate the button presentation module from the trusted app-owned action dispatch/authorization boundary. The visual component has no unrestricted access to app state or arbitrary execution; it receives only the minimal validated context and dispatches an allowed request on explicit activation. Its failure cannot compromise other actions or functional state. Avoid shared mutable UI state, global listeners/styles and uncaught asynchronous failures. Validate per-button lifecycle, cancellation, stale-result handling, and isolation from siblings; maintain the established functional deduplication and recovery mechanisms.

Required later audit/fault-injection examples: optional button fails to mount while text and PNG continue rendering; button animation or event listener throws while sibling controls remain responsive; dispatch rejects or times out without blocking unrelated operations; one button fails while another works; dismissal cancels stale presentation updates; missing mandatory recovery button retains an independent valid recovery path; no duplicate functional action or false success after component failure. These are design requirements pending source verification, not permission to implement.

### 4.10.2 Existing functional command reuse — future Reconnect example

The intended future Reconnect button is another authorized caller of the existing app's functional command, not another reconnect implementation. Source inspection on the reviewed Mini branch identifies typed provider-specific connect commands in redown-mini/src/api.mjs (lines 47–55, 277–297) and the Shelf request wrapper and provider-card handlers in redown-mini/src/shelf.mjs (lines 128–135, 451–474). Existing provider-card clicks can select disconnect when already connected, so a Liquid Button must not blindly trigger those DOM controls. Verify the correct explicit action and its authorization, current provider/account binding, consent, gesture, concurrency and lifecycle requirements. The current connect commands require confirmed:true; configuration cannot supply confirmation on the user's behalf. Do not infer that a dedicated reconnect command or safe shared admission mechanism already exists. In addition, worker.mjs lines 238–245 currently reject ordinary runtime requests unless the sender has the extension's own ID and exact Shelf URL (with a distinct narrow console-observation path). Shelf-free presentation eligibility is not command authorization. Any later action-capable surface must preserve sender validation and use a narrowly authorized trusted path, never a generic content-script or webpage command relay. This is a future integration constraint, not authorization to expand sender permissions. If the necessary functional seam is not available, document it and defer the real action rather than modify existing authentication behavior.

The next Codex proposal ([Cartography §§5.1–5.3](../../laboratory/agent-native/PRESENTATION-AUTOMATION-CARTOGRAPHY-PROPOSAL.md)) requires the first-class Static/Dynamic contract, minimal controlled working composition and future-compatible Liquid Button contract/source discovery. This is not an instruction to activate production buttons or execute real authentication. Test an inert/simulated action only if useful. Later, explicitly authorized integration must use the same existing app-owned command, preserve shared admission/deduplication across surfaces and return authoritative outcomes. Closing, muting or dismissing the notification invalidates future clicks and stale visual work; it does not cancel or retry an already authorized functional operation. An action failure never changes an unrelated save or sibling slot. A future button remains optional and subject to the same visibility and exception policy; independent functional recovery remains available.

## 5. Illustrative declarative schema (not finalized)

Illustrates a reconnect-related presentation, not a required existing event ID or implementation contract. A direct route selects one candidate; a pool route selects from its eligible members. Exactly one route mode is active for each edge at a time. The declared default is used only when the selected entry has no explicit artwork route. Every route obeys exceptions.

```json
{
  "schemaVersion": 1,
  "id": "example-recovery",
  "event": "illustrative.connection.expired",
  "presentationType": "dynamic",
  "slots": [
    {
      "id": "header",
      "kind": "text",
      "role": "primaryHeader",
      "content": {"candidateId": "header.reconnect"},
      "motion": {"pool": "motion.header"}
    },
    {
      "id": "detail",
      "kind": "text",
      "role": "secondaryText",
      "content": {"fromSelectedHeader": "secondary"},
      "motion": {"pool": "motion.detail"}
    },
    {
      "id": "mascot",
      "kind": "artwork",
      "content": {"fromSelectedSecondary": "artwork"},
      "motion": {"pool": "motion.mascot"}
    },
    {
      "id": "recoveryButton",
      "kind": "liquidButton",
      "content": {"fromSelectedHeader": "button"},
      "motion": {"pool": "motion.button"}
    }
  ],
  "headerCandidate": {
    "id": "header.reconnect",
    "template": "Reconnect needed",
    "secondary": {"pool": "recovery.copy"},
    "button": {"actionId": "illustrative.reconnect"}
  },
  "secondaryCandidate": {
    "id": "copy.recovery.expired",
    "template": "Your connection needs attention.",
    "artwork": {"candidateId": "asset.worried"}
  },
  "rules": ["event-truth", "compatible-pairings", "safe-layout"],
  "selection": {"strategy": "uniform"},
  "fallback": "known-good-static"
}
```

A real catalog may contain many separate entries and independent motion/style definitions. The sample embeds one entry solely to demonstrate the relationships. A header's secondary route may instead name a specific text candidate; the resolved secondary's artwork route may instead name a reusable pool. The button remains isolated, event-authorized and independently validated; it is not a prerequisite for the artwork chain. Identifiers are illustrative. Real registry and schema ownership remain subject to source audit.

## 6. Containment, safety and determinism

- Declarative versioned definitions; no executable JavaScript, unrestricted CSS/DOM selectors, or arbitrary external network URLs from imports. Trusted composition strategies are isolated maintained modules with explicit allowlisted capabilities.
- Required factual content is populated from validated operational events; aesthetic variants cannot replace truth, hide essential recovery instructions or invent successful outcomes. Use safe interpolation and text rendering, never arbitrary HTML.
- Missing PNG, empty pool, invalid rule, render exception or timeout resolves to a known-good static presentation where possible, subject to all applicable hard exclusions in Section 4.6. No such failure may alter a successful/failed operation or cause duplicate actions. Preserve action availability even when optional artwork fails.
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

This standalone proposal defines the composition model of the Universal Presentation API & Communication Cartography proposal. Its Section 5.1 now includes both modes and a minimal working controlled Dynamic example within the existing campaign's interchangeable presentation demonstration. This is an aspect of the same API, not a competing project. The larger composition capabilities remain staged. Sections 5.2–5.3 require the future-compatible Liquid Button contract, source discovery and this companion design reference without extracting existing functional controls or authorizing real action dispatch. In particular, production Liquid Button integration, new action capabilities, complete advanced dynamic rule authoring and live Ani-Lab integration remain subject to separately authorized implementation; a controlled inert/simulated button example is permissible within the campaign's test scope. This standalone proposal must not supersede any current work order, alter AGENTS.md, modify protected Base V4, change permissions, or initiate implementation. No code changes are authorized by this document. Review and approve separately before converting any portion into a Codex request.
