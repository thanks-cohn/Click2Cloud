# Experiment 09 — stable Basic cards and floating top notices

Baseline runtime: 82f09fe (Experiment 08 caption candidate; Experiment 07 owner-confirmed). Owner asks for ordinary short provider status in the existing Connected caption location, long details as top notifications, and all ordinary progress/debug/footer notices to stop moving cards or Manage Destinations. The final clarification supersedes the earlier bottom-notice suggestion.

## Before/after logic

| ID | Before | Candidate |
|---|---|---|
| V09 | Working/Success/Needs attention can create a new row at narrow widths | One caption line in Onyx, original activity state preserved |
| V10 | Provider feedback/availability/navigation expands card | Compact caption; details longer than 16 characters delivered through existing dismissible notice, original details retained in accessible description/tooltip |
| V11 | Connected/alternate action may occupy same line | Single visible label, with focused/hovered action temporary replacement |
| V12 | Ordinary notice, debug or former footer notice adds flex height below shell | All three float at top inside shell, out of layout flow |
| V13 | Active queue progress uses caption line | Compact explicit feedback temporarily replaces it; progress resumes after feedback clears |
| V14 | Continue save / permission action | Preserve visible actionable control and its row |
| V15 | Non-Onyx provider card appearance | Preserve existing layout; global top-notice fix applies to all themes |

No changes to auth, folder preparation, routing, manifests, upload, consent, status truth or Experiment 07 Remotes mount preservation. Existing notice lifetimes, dismissal, dedup and error reporting retained. CSS allows long notices to scroll; top content may be temporarily covered (tradeoff rather than shifting layout). Multiple long provider notices reuse the existing single dismissible surface, so later notices may replace earlier ones; full current messages remain in provider accessible descriptions and tooltips. Short classification is a presentation choice, not a changed error code; narrow text can ellipsize. Pending-save controls intentionally remain in flow. Cloudflare's special setup/recovery content and welcome/storage-full artwork are not changed. Onyx compact styling is the specific UI target; non-Onyx cards need separate qualification if desired.

Packaged browser regression assertions authored in existing script; not executed in this commit. Full Windows/real extension acceptance and repeat Connect qualification pending. Rollback to 82f09fe (or owner-confirmed 0828ed1). No claims of regression-free production release.
