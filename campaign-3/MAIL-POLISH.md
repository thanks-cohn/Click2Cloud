# License delivery presentation candidate — not deployed

> **Campaign IV precedence (2026-12-18, rdata-plus-final-polish):** Historical provisional email candidate; Campaign IV prefers the original PNG design and expressly authorizes a cute professional PNG replacement if unavailable, with delivery functionality unchanged. Follow [the current owner-approved Codex request](../CAMPAIGN-IV/CODEX-REQUEST.md) and [supersession register](../CAMPAIGN-IV/SUPERSESSION.md) for any conflict. Historical original text follows unchanged.

The earlier December 16 sandbox acknowledgment used the display name “ReDown — Tinker & Co.” and opened with “You're Premium!” It was delivered as plain text. No old HTML template was located in the graft, Stripe campaign trees, or those earlier messages. The new HTML in `license-mail.mjs` is a proposed styled version of that recovered wording, not an archival HTML template.

The existing sender address is still read and validated by `edge.ts`. The candidate changes the outgoing license email display name to **ReDown by Tinker & Co.**, retaining the verified address (in production, `developer@tinker.services`). No secret change is required for this approach; do not put the new display name in the existing secret, because its validator accepts bare addresses or the older ReDown display name only.

Delivery still uses the same paid-order key, recipient, idempotency key, Resend API, timeout, and success acknowledgment. Plain text is supplied alongside HTML. The production mail-check endpoint is unchanged. The stage script copies the candidate template with the Edge source.

Review before any production deployment. Run `node --test campaign-3/license-mail.test.mjs` for offline checks. No payment, provider request, real license, deployment, secret update, or email send is required for these tests. No real keys are in the preview or fixtures.
