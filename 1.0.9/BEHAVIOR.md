# Behavioral tables

[Current machine-readable decisions](decision-rows.tsv) distinguish expected behavior, actual source, observation and verification outcome. [Conflicts](RULE-CONFLICTS.md) show disagreement and prior fixes. Historical [1.0.7 truth tables](../1.0.7/scouting/phase-2/TRUTH-TABLES.md), [precedence](../1.0.7/scouting/phase-2/PRECEDENCE-MODEL.md), [state model](../1.0.7/scouting/phase-2/TEMPORAL-STATE-MODEL.md) and [1.0.8 decisions](../1.0.8/decision-rows.tsv) retain their original meanings. Current `V` decisions reuse the matching 1.0.8 IDs. `T`, `ENTRY`, `MENU`, `AUTH` and `SAVE` references lead into the historical table or [workings](../11.2026/workings/right-click-workings.json).

## Automatic popup truth table

Rows are ordered and disjoint where an earlier condition applies. `*` represents either Boolean value or an inapplicable category, as indicated. A category is one of Success, Welcome, First Cloud, Storage Full, Screenshot Captured, Authorize to Save or Still Open. The actual event, valid surface and trusted sender remain independent required inputs. Settings previews follow N05.

| Confirmed | Master | Applicable category | Purpose | Debug | Surface | Show while Shelf open | Policy output |
| --- | --- | --- | --- | --- | --- | --- | --- |
| No | * | * | Any automatic | * | * | * | Suppress without consuming unconfirmed onboarding |
| Yes | OFF | * | Any automatic | * | * | * | Suppress and withdraw |
| Yes | ON | OFF | Categorized, every representation | * | * | * | Suppress and withdraw |
| Yes | ON | ON or none | Technical popup or diagnostic fallback | OFF | * | * | Suppress and withdraw |
| Yes | ON | ON | Branded Success including Classic fallback | * | Open Shelf | OFF | Suppress and withdraw |
| Yes | ON | ON | Branded Success including Classic fallback | * | Open Shelf | ON | Eligible |
| Yes | ON | ON | Branded Success including Classic fallback | * | Closed Shelf app or top-frame page | * | Eligible |
| Yes | ON | ON | Other branded category | * | Supported by producer | * | Eligible |
| Yes | ON | ON or none | Technical popup or diagnostic fallback | ON | Supported by producer | * | Eligible |

The focused policy test exhausts `8 category choices × 2⁴ confirmed/master/category/debug × 2 diagnostic-fallback choices = 256` predicate evaluations. Category flag is irrelevant for the uncategorized technical path. The closed-Shelf success matrix adds surface/open-Shelf eligibility. Not every category has every surface or fallback. Native Chrome only covers the existing setup diagnostic. The real browser comparison and mixed lifecycle permutations remain open.

## Routing and precedence

| Rules | Requested → admitted → independently checked | Guard and failure |
| --- | --- | --- |
| J01–J05 | Simple leaf, Narrow aliases, Depth descendant → exact canonical account/bucket/prefix → verified object at intended location | Current/ACK plus authorization precede effect; no fallback to another configured target. |
| V01, V03, V06–V11 | Explicit one-off wins; else virgin Local; else active matching committed rule outputs → exact target set → separate proof per output | Capture validity and matching gate first. Dedupe on exact target when enabled. Denial of a requested cloud output cannot add Local. |
| X01, X02, X03, X04 | Local source or selected file/object → owned download or authorized exact remote route → independently identified bytes or typed proof gap | Filesystem/Chrome delivery and transfer confirmation differ. Recheck uncertain writes before retry. |
| J06, J07, X07 | Saved identity, scope, generation and provenance → current authorized route or explicit recovery → separate ACK and proof | Never infer authority from stale Connected UI, registry membership or retained unrelated objects. |
| S01, S02, P01, D09 | Filename/site and view state → History or Downloads source -> independent bounded pagination | History 25/page and Downloads 30/page are separate. Invalid search rejects before DB work. |

## State transitions

| Rules | From | Event / guard | To and visible effect |
| --- | --- | --- | --- |
| N02–N04 | Unknown preferences | Confirmed storage read/change | New optional notices follow saved policy; absent record defaults apply only when confirmed. |
| N06–N09 | Verified occurrence / queued | Offer accepted by authorized live address before deadline | Claimed, then visible after confirmed render. Rejected/expired/unavailable/uncertain outcomes stay distinct. |
| N06–N09 | Pending or visible | Disable applicable category/master, or Shelf opens when Success-in-Shelf is off | Retire and stop. New eligible event can render after re-enable. |
| V03, V06, V08, V09 | Virgin or configured | Exact readiness proof wins once, or deliberate Save passes revision | Committed destination snapshot. Stale or failed Save leaves prior intent. |
| X01, X06, J08 | Pending | Native/provider completion independently confirmed or uncertainty observed | Terminal verified only on proof. Reconcile by operation identity first; preserve failed/partial/uncertain. |
| A06 | Visible active scene / black frame | Scroll, gallery, error, hide, reduced motion or teardown | Keep only eligible visible motion, release invalid slots, and allocate after quiet window. |

Focused behavioral run at repaired source passed **272/272**. Tests include menu compiler, phased Narrow, working Depth and plan recovery, native ACK, OAuth and Basic auth, screenshot and manifest, History and unavailable artwork, Queue, Local Downloads, portable manifest and CURRENT recovery. N07's installed environment gate remains separately blocked. Phase 3 owns transfer qualification.
