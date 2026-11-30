import { Zip, ZipPassThrough, strToU8 } from "../vendor/fflate.js";
import { fail } from "./common.js";
export const MAX_EXPORT_BYTES = 16 * 1024 * 1024;
const oversized = () => fail('EXPORT_TOO_LARGE', 'The retained diagnostics exceed the 16 MiB local export limit.',
  'Reduce retention or export after clearing logs. Existing events have not been deleted.');
export async function exportDiagnostics(
  store,
  { maxBytes = MAX_EXPORT_BYTES } = {},
) {
  const records = [];
  const operations = new Map();
  let recordBytes = 0, previousId = 0, missingBeforeOrBetween = 0;
  const settings = await store.diagnosticsSnapshot(event => {
    const line = strToU8(JSON.stringify(event));
    recordBytes += line.length + 1;
    if (recordBytes * 2 > maxBytes) throw oversized();
    records.push(line);
    missingBeforeOrBetween += Math.max(0, event.id - previousId - 1);
    previousId = event.id;
    if (event.attemptId) {
      const terminal = ['SAVED', 'FAILED', 'CANCELLED', 'UNCERTAIN'].includes(event.stage);
      if (terminal) operations.set(event.attemptId,event.stage);
      else if (['AWAITING_AUTH','AWAITING_SOURCE'].includes(event.stage)) operations.set(event.attemptId,'PENDING');
      else if (!operations.has(event.attemptId)||['RECEIVED','AUTH_CHECK','SOURCE_CHECK','UPLOADING','CONFIRMING'].includes(event.stage))
        operations.set(event.attemptId,'INCOMPLETE');
    }
  });
  const chunks = [];
  let size = 0;
  const zip = new Zip((error, data) => {
    if (error) throw error;
    size += data.length;
    if (size > maxBytes) throw oversized();
    chunks.push(data);
  });
  const events = new ZipPassThrough("events.jsonl");
  zip.add(events);
  const newline = strToU8('\n');
  for (const line of records) {
    events.push(line);
    events.push(newline);
  }
  events.push(new Uint8Array(), true);
  const raw = new ZipPassThrough('raw.json');
  zip.add(raw);
  raw.push(strToU8('{"schemaVersion":1,"events":['));
  const comma = strToU8(',');
  for (const [index, line] of records.entries()) {
    if (index) raw.push(comma);
    raw.push(line);
  }
  raw.push(strToU8(']}'), true);
  const outcomes = {SAVED: 0, FAILED: 0, CANCELLED: 0, UNCERTAIN: 0, PENDING: 0, INCOMPLETE: 0};
  for (const outcome of operations.values()) outcomes[outcome]++;
  const summary = {
    version: "0.1.0",
    apiVersion: 1,
    count: records.length,
    operationCount: operations.size,
    outcomes,
    missingBeforeOrBetween,
    omissionsSinceCountingBegan:{retention:settings.gaps?.retention??0,clear:settings.gaps?.clear??0},
    retention:
      settings.diagnosticsCap === null ? "unlimited" : settings.diagnosticsCap,
    collectionEnabled: settings.diagnosticsEnabled,
    exportedAt: new Date().toISOString(),
    speedInterval:
      "bytes / elapsed seconds across upload and provider metadata confirmation",
    snapshot: 'Both formats contain the same retained transaction snapshot. Retention, clear, disabled collection and storage failures can omit earlier events or whole operations. INCOMPLETE means no terminal event was retained.',
  };
  for (const [name, text] of [
    ["summary.json", JSON.stringify(summary, null, 2)],
    [
      "README.txt",
      "PRIVATE: This archive may contain browsing URLs, filenames inferred from URLs, and account-related paths. Review before sharing. Known credential query strings are removed; sanitization is best effort. No file contents, OAuth tokens, headers, or response bodies are logged. Export stays local. Transfer speed covers upload and provider metadata confirmation. A provider receipt is not independent byte readback.\n",
    ],
  ]) {
    const entry = new ZipPassThrough(name);
    zip.add(entry);
    entry.push(strToU8(text), true);
  }
  zip.end();
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return {
    bytes,
    summary,
    filename: `redown-basic-diagnostics-${new Date().toISOString().slice(0, 10)}.zip`,
  };
}
export function zipDataUrl(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192)
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return "data:application/zip;base64," + btoa(binary);
}
