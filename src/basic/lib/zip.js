import { Zip, ZipPassThrough, strToU8 } from "../vendor/fflate.js";
import { fail } from "./common.js";
export const MAX_EXPORT_BYTES = 16 * 1024 * 1024;
export async function exportDiagnostics(
  store,
  { maxBytes = MAX_EXPORT_BYTES } = {},
) {
  const chunks = [];
  let size = 0, count = 0, rawBytes = 2, firstId = null, lastId = null, missingIds = 0;
  const outcomes = Object.create(null);
  const overflow = () => fail(
    "EXPORT_TOO_LARGE",
    "The retained diagnostics exceed the 16 MiB local export limit.",
    "Reduce retention or export after clearing logs. Existing events have not been deleted.",
  );
  const zip = new Zip((error, data) => {
    if (error) throw error;
    size += data.length;
    if (size > maxBytes) throw overflow();
    chunks.push(data);
  });
  const events = new ZipPassThrough("events.jsonl");
  const raw = new ZipPassThrough("raw.json");
  zip.add(events);
  zip.add(raw);
  raw.push(strToU8("["));
  const {settings, eventWriteFailuresSinceOpen} = await store.eventSnapshot(event => {
    const json = JSON.stringify(event);
    const line = strToU8(json + "\n");
    const rawPart = strToU8((count ? "," : "") + json);
    rawBytes += rawPart.length;
    // ZIP buffers the second member until the first is complete.
    if (size + rawBytes + line.length > maxBytes) throw overflow();
    events.push(line);
    raw.push(rawPart);
    firstId ??= event.id;
    if (lastId !== null) missingIds += event.id - lastId - 1;
    lastId = event.id;
    count++;
    const outcome = event.outcome ?? "Unknown";
    outcomes[outcome] = (outcomes[outcome] ?? 0) + 1;
  });
  events.push(new Uint8Array(), true);
  raw.push(strToU8("]"), true);
  const summary = {
    version: "0.1.0",
    apiVersion: 1,
    count,
    retention:
      settings.diagnosticsCap === null ? "unlimited" : settings.diagnosticsCap,
    collectionEnabled: settings.diagnosticsEnabled,
    exportedAt: new Date().toISOString(),
    speedInterval:
      "bytes / elapsed seconds across upload and provider metadata/content confirmation",
    snapshot: "Both raw files contain the same retained events from one read transaction.",
    outcomeEventCounts: outcomes,
    coverage: {
      firstId, lastId, missingIdsBetweenRetainedRecords: missingIds,
      idsBeforeFirstRetainedRecord: firstId === null ? null : firstId - 1,
      eventWriteFailuresSinceOpen,
      limitation: "Counts cover retained events, not saves. Clear and retention can remove records. Disabled collection, recording failures, and worker interruption can leave evidence missing without an ID gap. Earlier recording failures and the extent of loss in an empty snapshot are unknown.",
    },
  };
  for (const [name, text] of [
    ["summary.json", JSON.stringify(summary, null, 2)],
    [
      "README.txt",
      "PRIVATE: This archive may contain browsing URLs, filenames inferred from URLs, and account-related paths. Review before sharing. Known credential query strings are removed; sanitization is best effort. No file contents, OAuth tokens, headers, or response bodies are logged. Export stays local; no cloud upload. Missing evidence is unknown. Provider acknowledgement, confirmed metadata, checksum comparison and content read-back are distinct. Speed covers upload and confirmation, not source acquisition.\n",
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
