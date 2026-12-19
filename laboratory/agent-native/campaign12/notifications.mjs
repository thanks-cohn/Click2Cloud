// Render the same ordered rows Mini uses at runtime.
import { rules } from '../../../redown-mini/src/notifications.mjs';
import { writeFile } from 'node:fs/promises';

const rows = rules.filter(row => row.id);
const lines = [
  '# Mini notifications',
  '',
  'Generated from [the runtime decision table](../../../redown-mini/src/notifications.mjs) by [this renderer](notifications.mjs).',
  '',
  `${new Set(rows.map(row => row.id)).size} unique notifications and ${rules.length} ordered rules, including silent ELSE. The first matching row wins. All conditions in a row must hold.`,
  '',
  'The [worker](../../../redown-mini/src/worker.mjs) maps durable [journal transitions](../../../redown-mini/src/operations.mjs) to save events. Uncertain output takes precedence over pending. The [Shelf](../../../redown-mini/src/shelf.mjs) reports user actions. Reads, passive restoration, loading, field updates, and shortcut navigation are silent. The Shelf displays one fixed popup above the bottom edge. Dismiss with × or Escape. Expiry is in milliseconds. A newer gesture replaces the current popup and cancels its timer. Earlier gestures and identical active results for one operation are suppressed. Same-time transitions use arrival order.',
  '',
  'With the Shelf closed, a save still updates History and the action badge. Success shows OK, information shows …, warning shows ? and error shows !. The title carries the same message until expiry. A refusal before journal admission has only the badge and the session counter. On reopening, inspect Providers for connection or folder state and History for durable results. Stored counts can change after the service worker restarts. No system notification permission is used.',
  '',
  '[Decision and timer cases](notifications.test.mjs) · [Closed Shelf and upload cases](journey.test.mjs) · [Actual DOM and layout](shelf.mjs)',
  '',
  '| Order | Condition | THEN | Exact message | Severity | ms | Emitter |',
  '|---|---|---|---|---|---:|---|'
];
for (const [i, row] of rules.entries()) {
  const condition = Object.entries(row.when).map(([key, value]) => key + ' = ' +
    (Array.isArray(value) ? value.join(' or ') : value)).join(' AND ');
  lines.push('| ' + (i + 1) + ' | ' + (i === 0 ? 'IF ' : row.id ? 'ELSE IF ' : 'ELSE') + condition +
    ' | ' + (row.id ?? 'suppress') + ' | ' + (row.message ?? '—') + ' | ' + (row.severity ?? '—') + ' | ' +
    row.lifetime + ' | [' + row.source + '](../../../redown-mini/src/' + row.source + ') |');
}
await writeFile(new URL('NOTIFICATIONS.md', import.meta.url), lines.join('\n') + '\n');
