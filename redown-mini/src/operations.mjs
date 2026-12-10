import { byteLimit, issue } from './contract.mjs';

export const journalKey = 'redown-mini.operations.v1';
const limit = 100;
const terminal = new Set(['complete', 'failed', 'rejected']);
const validStates = new Set(['preparing', 'prepared', 'submitted', 'uncertain', 'accepted', ...terminal]);
const hex = data => [...new Uint8Array(data)].map(byte => byte.toString(16).padStart(2, '0')).join('');
export const sha256 = async bytes => hex(await crypto.subtle.digest('SHA-256', bytes));

export function unpackBytes(url, png = false) {
  const parts = typeof url === 'string' && url.length <= Math.ceil(byteLimit / 3) * 4 + 128
    ? /^data:([a-z0-9.+-]+\/[a-z0-9.+-]+);base64,([a-zA-Z0-9+/=]+)$/u.exec(url) : null;
  if (!parts) throw issue('BYTES_INVALID');
  const bytes = Uint8Array.from(atob(parts[2]), character => character.charCodeAt(0));
  const signature = [137, 80, 78, 71, 13, 10, 26, 10];
  if (!bytes.length || bytes.length > byteLimit || (png &&
      (parts[1] !== 'image/png' || !signature.every((byte, index) => bytes[index] === byte)))) {
    throw issue('BYTES_INVALID');
  }
  return bytes;
}

export function outputFilename(name, id) {
  const safe = name.replace(/[^a-z0-9._-]+/giu, '-').replace(/^[.-]+|[.-]+$/gu, '').slice(0, 96) || 'Download';
  const extension = /\.[a-zA-Z0-9]{1,12}$/u.exec(safe)?.[0] ?? '';
  const title = extension ? safe.slice(0, -extension.length) : safe;
  return `ReDown-Mini/${title}-${id}${extension}`;
}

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
            !/^ReDown-Mini\/[a-z0-9._-]+$/iu.test(output.filename) || !/^[a-f0-9]{64}$/u.test(output.sha256)))) {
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
      if (JSON.stringify(await read()) !== JSON.stringify(all)) throw issue('JOURNAL_WRITE_UNCONFIRMED');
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

  async function owned(item, output) {
    if (item?.byExtensionId !== extensionId || !Number.isSafeInteger(item.id) ||
        typeof item.filename !== 'string' ||
        !item.filename.replaceAll('\\', '/').endsWith('/' + output.filename)) return false;
    try {
      return await sha256(unpackBytes(item.url)) === output.sha256;
    } catch {
      return false;
    }
  }

  async function observe(row, output) {
    if (!['submitted', 'uncertain', 'accepted'].includes(output.state)) return output;
    const filenameRegex = '/' + output.filename.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&') + '$';
    // Downloads returns an absolute platform path. Search on the unique basename,
    // then compare the full requested suffix and owner in the observation.
    const basenameRegex = filenameRegex.split('/').at(-1);
    const candidates = await downloads.search({ filenameRegex: basenameRegex, limit: 8 }).catch(() => []);
    const matches = [];
    for (const item of candidates) {
      if (await owned(item, output)) matches.push(item);
    }
    let effect = { state: 'uncertain', code: 'DOWNLOAD_EVIDENCE_UNAVAILABLE', downloadId: output.downloadId };
    if (candidates.length < 8 && matches.length === 1 &&
        (output.downloadId === null || output.downloadId === matches[0].id)) {
      const item = matches[0];
      effect = { state: 'accepted', code: null, downloadId: item.id };
      if (item.state === 'complete') {
        const lengthMatches = !(item.fileSize >= 0) || item.fileSize === output.bytes;
        effect.state = lengthMatches ? 'complete' : 'failed';
        effect.code = lengthMatches ? null : 'LOCAL_DOWNLOAD_SIZE_MISMATCH';
      }
      if (item.state === 'interrupted') {
        effect.state = 'failed';
        effect.code = 'DOWNLOAD_INTERRUPTED';
      }
    }
    return (await update(row.id, current => {
      const latest = current.outputs[output.index];
      if (!terminal.has(latest.state)) Object.assign(latest, effect);
    })).outputs[output.index];
  }

  async function run(kind, revision, prepare) {
    const operationId = id();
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
        if (!payload.claims.length || payload.claims.length > 4) throw issue('PLAN_INVALID');
        const digest = await sha256(bytes);
        row = await update(operationId, current => {
          current.state = 'prepared';
          current.outputs = payload.claims.map((contributors, index) => ({
            id: operationId + '-' + (index + 1), index, contributors,
            filename: outputFilename(payload.name, operationId + '-' + (index + 1)),
            sha256: digest, bytes: bytes.length, state: 'prepared', downloadId: null, code: null
          }));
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
            url: payload.data, filename: output.filename, conflictAction: 'uniquify', saveAs: false
          });
        } catch {
          // Chrome can accept a request whose reply was lost. Reconcile read-only.
        }
        const acknowledged = await update(operationId, current => {
          if (Number.isSafeInteger(downloadId)) current.outputs[output.index].downloadId = downloadId;
        });
        await observe(submitted, acknowledged.outputs[output.index]);
      }
      return (await read()).find(entry => entry.id === operationId);
    } finally {
      inFlight.delete(operationId);
    }
  }

  let reconciling;
  function reconcile() {
    reconciling ??= (async () => {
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
    })().finally(() => { reconciling = null; });
    return reconciling;
  }

  async function list() {
    return (await read()).slice(-25).reverse().map(row => ({ ...row, state: summarize(row) }));
  }

  return { run, reconcile, list };
}
