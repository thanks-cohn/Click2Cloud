import { byteLimit, equalData, issue } from './contract.mjs';
import { outputFilename } from './filename.mjs';

export const journalKey = 'redown-mini.operations.v1';
const limit = 100;
const terminal = new Set(['complete', 'failed', 'rejected']);
const validStates = new Set(['preparing', 'prepared', 'submitted', 'uncertain', 'accepted', ...terminal]);
const hex = data => [...new Uint8Array(data)].map(byte => byte.toString(16).padStart(2, '0')).join('');
export const sha256 = async bytes => hex(await crypto.subtle.digest('SHA-256', bytes));

const outputIdPattern = /^[a-z0-9-]{1,80}$/u;
const dataPattern = /^data:([a-z0-9.+-]+\/[a-z0-9.+-]+)(?:;redown-mini=([a-z0-9-]{1,80}))?;base64,([a-zA-Z0-9+/=]+)$/u;
const dataParts = url => typeof url === 'string' && url.length <= Math.ceil(byteLimit / 3) * 4 + 256
  ? dataPattern.exec(url) : null;

export function unpackBytes(url, png = false) {
  const parts = dataParts(url);
  if (!parts) throw issue('BYTES_INVALID');
  let bytes;
  try {
    bytes = Uint8Array.from(atob(parts[3]), character => character.charCodeAt(0));
  } catch {
    throw issue('BYTES_INVALID');
  }
  const signature = [137, 80, 78, 71, 13, 10, 26, 10];
  if (!bytes.length || bytes.length > byteLimit || (png &&
      (parts[1] !== 'image/png' || !signature.every((byte, index) => bytes[index] === byte)))) {
    throw issue('BYTES_INVALID');
  }
  return bytes;
}

const escapeRegex = value => value.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
const markerPrefix = 'redown-mini=';
const basename = path => path.replaceAll('\\', '/').split('/').at(-1);

function codeOf(error, fallback) {
  return typeof error?.code === 'string' && /^[A-Z][A-Z_]+$/u.test(error.code) ? error.code : fallback;
}

function summarize(row) {
  if (!row.outputs.length) return row.state;
  const states = row.outputs.map(output => output.state);
  if (states.every(state => state === 'complete')) return 'complete';
  if (states.some(state => !terminal.has(state))) return 'pending';
  return states.includes('complete') ? 'partial' : 'failed';
}

export function createOperations(storage, downloads, { extensionId, clock = Date.now,
  id = crypto.randomUUID.bind(crypto) }) {
  let pending = Promise.resolve();
  const inFlight = new Set();

  async function read() {
    const all = (await storage.get(journalKey))[journalKey];
    if (all === undefined) return [];
    if (!Array.isArray(all) || all.length > limit || new Set(all.map(row => row?.id)).size !== all.length ||
        all.some(row => !row || typeof row.id !== 'string' || !validStates.has(row.state) ||
          !Array.isArray(row.outputs) || row.outputs.length > 4 ||
          row.outputs.some((output, index) => output?.index !== index || !validStates.has(output?.state) || typeof output.filename !== 'string' ||
            !/^ReDown-Mini\/[a-z0-9._-]+$/iu.test(output.filename) || !/^[a-f0-9]{64}$/u.test(output.sha256) ||
            (output.proofVersion !== undefined && (output.proofVersion !== 1 ||
              !outputIdPattern.test(output.id) || output.id !== row.id + '-' + (index + 1)))))) {
      throw issue('JOURNAL_UNAVAILABLE');
    }
    return all;
  }

  function mutate(update) {
    const next = pending.then(async () => {
      const all = await read();
      const before = JSON.stringify(all);
      const result = update(all);
      if (JSON.stringify(all) === before) return structuredClone(result);
      await storage.set({ [journalKey]: all });
      if (!equalData(await read(), all)) throw issue('JOURNAL_WRITE_UNCONFIRMED');
      return structuredClone(result);
    });
    pending = next.catch(() => {});
    return next;
  }

  function update(id, change) {
    return mutate(all => {
      const row = all.find(entry => entry.id === id);
      if (!row) throw issue('OPERATION_UNAVAILABLE');
      const before = JSON.stringify(row);
      change(row);
      if (JSON.stringify(row) !== before) row.updated = clock();
      return row;
    });
  }

  async function proofFailure(item, output) {
    if (!Number.isSafeInteger(item?.id) || item.id < 0 ||
        (output.downloadId != null && output.downloadId !== item.id)) return 'DOWNLOAD_ID_MISMATCH';
    if (item.byExtensionId !== extensionId) return 'DOWNLOAD_OWNER_MISMATCH';
    if (typeof item.filename !== 'string' || !basename(item.filename)) return 'DOWNLOAD_FILENAME_UNAVAILABLE';
    if (!output.proofVersion && !item.filename.replaceAll('\\', '/').endsWith('/' + output.filename)) {
      return 'DOWNLOAD_LEGACY_PATH_MISMATCH';
    }
    if (typeof item.url !== 'string' || !item.url) return 'DOWNLOAD_URL_UNAVAILABLE';
    const parts = dataParts(item.url);
    if (!parts) return 'DOWNLOAD_URL_INVALID';
    if (parts[2] !== (output.proofVersion ? output.id : undefined)) return 'DOWNLOAD_MARKER_MISMATCH';
    try {
      const bytes = unpackBytes(item.url);
      if (bytes.length !== output.bytes || await sha256(bytes) !== output.sha256) return 'DOWNLOAD_SOURCE_MISMATCH';
    } catch {
      return 'DOWNLOAD_URL_INVALID';
    }
    return null;
  }

  function query(output) {
    if (Number.isSafeInteger(output.downloadId)) return { id: output.downloadId, limit: 2 };
    if (output.proofVersion) {
      return { urlRegex: '^data:[^,;]+;' + markerPrefix + escapeRegex(output.id) + ';base64,', limit: 2 };
    }
    return { filenameRegex: escapeRegex(basename(output.filename)) + '$', limit: 8 };
  }

  async function observe(row, output) {
    if (!['submitted', 'uncertain', 'accepted'].includes(output.state)) return output;
    const search = query(output);
    const candidates = await downloads.search(search).catch(() => null);
    let effect = { state: 'uncertain', code: 'DOWNLOAD_SEARCH_UNAVAILABLE' };
    if (Array.isArray(candidates)) {
      if (candidates.length >= search.limit) effect.code = 'DOWNLOAD_AMBIGUOUS';
      else if (!candidates.length) effect.code = 'DOWNLOAD_ITEM_UNAVAILABLE';
      else {
        let failure = null;
        const matches = [];
        for (const item of candidates) {
          const reason = await proofFailure(item, output);
          if (reason) failure ??= reason;
          else matches.push(item);
        }
        effect.code = matches.length > 1 ? 'DOWNLOAD_AMBIGUOUS' : failure;
        if (matches.length === 1) {
          const item = matches[0];
          const size = Number.isSafeInteger(item.fileSize) && item.fileSize >= 0 ? item.fileSize : null;
          effect = { state: 'accepted', code: null, downloadId: item.id, observedPath: item.filename,
            observedSize: size, observedState: item.state ?? null, evidence: 'browser-source-digest' };
          if (item.state === 'complete') {
            effect.state = size === null || size === output.bytes ? 'complete' : 'failed';
            effect.code = effect.state === 'complete' ? null : 'LOCAL_DOWNLOAD_SIZE_MISMATCH';
          } else if (item.state === 'interrupted') {
            effect.state = 'failed';
            effect.code = 'DOWNLOAD_INTERRUPTED';
          } else if (item.state !== 'in_progress') {
            effect.state = 'uncertain';
            effect.code = 'DOWNLOAD_STATE_UNAVAILABLE';
          }
        }
      }
    }
    return (await update(row.id, current => {
      const latest = current.outputs[output.index];
      if (!terminal.has(latest.state) && latest.downloadId === output.downloadId) Object.assign(latest, effect);
    })).outputs[output.index];
  }

  async function run(kind, revision, prepare) {
    const operationId = id();
    if (!outputIdPattern.test(operationId) || operationId.length > 77) throw issue('OPERATION_ID_INVALID');
    inFlight.add(operationId);
    try {
      await mutate(all => {
        if (all.length >= limit) {
          const oldest = all.findIndex(row => !inFlight.has(row.id) && !['pending', 'preparing'].includes(summarize(row)));
          if (oldest < 0) throw issue('JOURNAL_CAPACITY');
          all.splice(oldest, 1);
        }
        const now = clock();
        all.push({ id: operationId, kind, revision, started: now, updated: now, state: 'preparing', code: null, outputs: [] });
      });
      let payload;
      let row;
      try {
        payload = await prepare();
        const bytes = unpackBytes(payload.data, kind === 'screenshot');
        const [, mime, mark] = dataParts(payload.data);
        if (mark) throw issue('BYTES_INVALID');
        if (!payload.claims.length || payload.claims.length > 4) throw issue('PLAN_INVALID');
        const digest = await sha256(bytes);
        row = await update(operationId, current => {
          const outputs = payload.claims.map((contributors, index) => ({
            id: operationId + '-' + (index + 1), index, contributors,
            filename: outputFilename(payload.name, operationId + '-' + (index + 1), mime, bytes),
            proofVersion: 1,
            sha256: digest, bytes: bytes.length, state: 'prepared', downloadId: null, code: null
          }));
          current.outputs = outputs;
          current.state = 'prepared';
        });
      } catch (error) {
        return await update(operationId, current => {
          current.state = 'rejected';
          current.code = codeOf(error, 'SOURCE_UNAVAILABLE');
        });
      }
      for (const output of row.outputs) {
        const submitted = await update(operationId, current => {
          current.outputs[output.index].state = 'submitted';
        });
        let downloadId = null;
        try {
          downloadId = await downloads.download({
            url: payload.data.replace(';base64,', ';' + markerPrefix + output.id + ';base64,'), filename: output.filename, conflictAction: 'uniquify', saveAs: false
          });
        } catch {
          // Chrome can accept a request whose reply was lost. Reconcile read-only.
        }
        const acknowledged = await update(operationId, current => {
          if (Number.isSafeInteger(downloadId) && downloadId >= 0) current.outputs[output.index].downloadId = downloadId;
        });
        await observe(submitted, acknowledged.outputs[output.index]);
      }
      return (await read()).find(entry => entry.id === operationId);
    } finally {
      inFlight.delete(operationId);
      // onChanged may have arrived while the row was in flight. Queue a
      // pass after release so an early event cannot be the last observation.
      void reconcile().catch(() => {});
    }
  }

  let reconciling;
  let needsPass = false;
  function reconcile() {
    needsPass = true;
    reconciling ??= (async () => {
      while (needsPass) {
        needsPass = false;
        await reconcileRows();
      }
    })().finally(() => { reconciling = null; });
    return reconciling;
  }

  async function reconcileRows() {
    for (const row of await read()) {
      if (inFlight.has(row.id)) continue;
      if (row.state === 'preparing' || row.outputs.some(output => output.state === 'prepared')) {
        await update(row.id, latest => {
          if (!latest.outputs.length) {
            latest.state = 'failed';
            latest.code = 'INTERRUPTED_BEFORE_SUBMIT';
          }
          for (const output of latest.outputs.filter(entry => entry.state === 'prepared')) {
            output.state = 'failed';
            output.code = 'INTERRUPTED_BEFORE_SUBMIT';
          }
        });
      }
      for (const output of row.outputs) await observe(row, output);
    }
  }

  async function list() {
    return (await read()).slice(-25).reverse().map(row => ({
      id: row.id, kind: row.kind, revision: row.revision, started: row.started, updated: row.updated,
      code: row.code, state: summarize(row),
      outputs: row.outputs.map(output => ({
        id: output.id, index: output.index, contributors: output.contributors, filename: output.filename,
        bytes: output.bytes, state: output.state, code: output.code, downloadId: output.downloadId,
        actualBasename: typeof output.observedPath === 'string' ? basename(output.observedPath).slice(0, 256) : null,
        observedSize: output.observedSize ?? null, observedState: output.observedState ?? null,
        evidence: output.evidence ?? null, proofVersion: output.proofVersion ?? null
      }))
    }));
  }

  async function inspect(operationId) {
    const row = (await read()).find(value => value.id === operationId);
    if (!row) throw issue('OPERATION_UNAVAILABLE');
    return Promise.all(row.outputs.map(async output => {
      const selection = query(output);
      const items = await downloads.search(selection).catch(() => null);
      const item = items?.length === 1 ? items[0] : null;
      let candidate = null;
      if (item) {
        const failure = await proofFailure(item, output);
        const ownerMatches = item.byExtensionId === extensionId;
        const ownCandidate = ownerMatches && (failure === null || output.downloadId === item.id);
        candidate = {
          id: Number.isSafeInteger(item.id) ? item.id : null,
          basename: ownCandidate && typeof item.filename === 'string' ? basename(item.filename).slice(0, 256) : null,
          state: ['in_progress', 'complete', 'interrupted'].includes(item.state) ? item.state : null,
          size: Number.isSafeInteger(item.fileSize) && item.fileSize >= 0 ? item.fileSize : null,
          ownerMatches, urlAvailable: typeof item.url === 'string' && Boolean(item.url),
          markerMatches: Boolean(output.proofVersion && dataParts(item.url)?.[2] === output.id), failure
        };
      }
      return {
        outputId: output.id, requestedBasename: basename(output.filename), journalState: output.state,
        search: items === null ? 'unavailable' : 'available',
        resultCount: Array.isArray(items) ? Math.min(items.length, selection.limit) : null, candidate
      };
    }));
  }

  return { run, reconcile, list, inspect };
}
