import { byteLimit, equalData, issue } from './contract.mjs';
import { outputFilename } from './filename.mjs';
import { localFilename, relativePath } from './destinations.mjs';

export const journalKey = 'redown-mini.operations.v1';
// Only terminal Free proofs awaiting local settlement. The worker is the
// sole journal writer. Serialize acknowledgements with new proofs, never
// with Premium or Local journal writes.
export const proofKey = 'redown-mini.outstanding-free.v1';
let proofTail = Promise.resolve();
export function updateProofs(storage, change, journal = {}) {
  const next = proofTail.then(async () => {
    const proofs = (await storage.get(proofKey))[proofKey] ?? {};
    change(proofs);
    await storage.set({...journal, [proofKey]: proofs});
  });
  proofTail = next.catch(() => {});
  return next;
}

const limit = 100;
const terminal = new Set(['complete', 'failed', 'rejected']);
const validStates = new Set(['preparing', 'prepared', 'submitted', 'uncertain', 'accepted', ...terminal]);
const hex = data => [...new Uint8Array(data)].map(byte => byte.toString(16).padStart(2, '0')).join('');
export const sha256 = async bytes => hex(await crypto.subtle.digest('SHA-256', bytes));

const outputIdPattern = /^[a-z0-9-]{1,80}$/u;
const dataPattern = /^data:([a-z0-9.+-]+\/[a-z0-9.+-]+)(?:;redown-mini=([a-z0-9-]{1,80}))?;base64,([a-zA-Z0-9+/=]+)$/u;
const dataParts = url => typeof url === 'string' && url.length <= Math.ceil(byteLimit / 3) * 4 + 256
  ? dataPattern.exec(url) : null;

// Chromium's history URL retention ends on the last whole Base64 frame
// inside its 8192-byte limit. Our marked data URL has an ASCII header.
const historyUrlLimit = 8192;
const historyPrefixLength = headerLength => Math.floor((historyUrlLimit - headerLength) / 4) * 3;
const markedUrl = (url, id) => url.replace(';base64,', ';redown-mini=' + id + ';base64,');

async function historyProof(bytes, mime, id) {
  const length = historyPrefixLength(markedUrl('data:' + mime + ';base64,', id).length);
  return bytes.length > length ? { mime, length, sha256: await sha256(bytes.subarray(0, length)) } : null;
}

// Encode only for chrome.downloads. Multiples of three keep intermediate chunks unpadded.
function localData(bytes, mime) {
  if (bytes.toBase64) return 'data:' + mime + ';base64,' + bytes.toBase64();
  const parts = [];
  for (let i = 0; i < bytes.length; i += 24576)
    parts.push(btoa(String.fromCharCode(...bytes.subarray(i, i + 24576))));
  return 'data:' + mime + ';base64,' + parts.join('');
}

export function unpackBytes(url, png = false) {
  const parts = dataParts(url);
  if (!parts) throw issue('BYTES_INVALID');
  let bytes;
  try {
    bytes = Uint8Array.fromBase64 ? Uint8Array.fromBase64(parts[3]) :
      Uint8Array.from(atob(parts[3]), character => character.charCodeAt(0));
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

function browserDeadline(work, code) {
  let timer;
  const timeout = new Promise((_resolve, reject) => { timer = setTimeout(() => reject(issue(code)), 15000); });
  return Promise.race([work, timeout]).finally(() => clearTimeout(timer));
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

function validFilename(output) {
  if (typeof output.filename !== 'string') return false;
  if (!/^[a-z0-9._-]+$/iu.test(basename(output.filename)) || ['.', '..'].includes(basename(output.filename))) return false;
  if (!output.provider) return /^ReDown-Mini\/[a-z0-9._-]+$/iu.test(output.filename);
  if (output.provider !== 'local') return /^[a-z0-9._-]+$/iu.test(output.filename);
  try { return localFilename(relativePath(output.path), basename(output.filename)) === output.filename; }
  catch { return false; }
}

export function createOperations(storage, downloads, { allowance, extensionId, google, dropbox, onedrive, outcome, emit = () => {}, clock = Date.now,
  id = crypto.randomUUID.bind(crypto) }) {
  let pending = Promise.resolve();
  const providers = {google,dropbox,onedrive};
  const cloud = output => ['google','dropbox','onedrive'].includes(output.provider);
  const inFlight = new Set();

  async function read() {
    const all = (await storage.get(journalKey))[journalKey];
    if (all === undefined) return [];
    if (!Array.isArray(all) || all.length > limit || new Set(all.map(row => row?.id)).size !== all.length ||
        all.some(row => !row || typeof row.id !== 'string' || !validStates.has(row.state) ||
          !Array.isArray(row.outputs) ||
          row.outputs.some((output, index) => output?.index !== index || !validStates.has(output?.state) || typeof output.filename !== 'string' ||
            !validFilename(output) || !/^[a-f0-9]{64}$/u.test(output.sha256) ||
            (output.proofVersion !== undefined && (output.proofVersion !== 1 ||
              !outputIdPattern.test(output.id) || output.id !== row.id + '-' + (index + 1)))))) {
      throw issue('JOURNAL_UNAVAILABLE');
    }
    return all;
  }

  function mutate(update, settlement) {
    const next = pending.then(async () => {
      const all = await read();
      const before = JSON.stringify(all);
      const result = update(all);
      if (JSON.stringify(all) === before) return structuredClone(result);
      const journal = { [journalKey]: all };
      const output = result?.outputs?.[settlement];
      if (output?.freeReservation && ['complete','failed'].includes(output.state)) {
        // Persist in the same storage write as the terminal decision, before
        // the row can be evicted. No payload, credentials or provider metadata.
        await updateProofs(storage, proofs => { proofs[output.id] = output.state; }, journal);
      } else await storage.set(journal);
      if (!equalData(await read(), all)) throw issue('JOURNAL_WRITE_UNCONFIRMED');
      return structuredClone(result);
    });
    pending = next.catch(() => {});
    return next;
  }

  function feedbackState(row) {
    return row.outputs.some(output => output.state === 'uncertain') ? 'uncertain' : summarize(row);
  }

  async function update(id, change, settlement) {
    let previous, oldOutputs;
    const result = await mutate(all => {
      const row = all.find(entry => entry.id === id);
      if (!row) throw issue('OPERATION_UNAVAILABLE');
      previous = feedbackState(row);
      oldOutputs = row.outputs.map(o=>[o.state,o.providerStage,o.code,o.downloadId,o.authority?.parentId].join('|'));
      const before = JSON.stringify(row);
      change(row);
      if (JSON.stringify(row) !== before) row.updated = clock();
      return row;
    }, settlement);
    const state = feedbackState(result);
    emit('operations','journal',{operationId:id,state,revision:result.revision,outputs:result.outputs.length});
    for (const o of result.outputs) {
      if (oldOutputs[o.index] === [o.state,o.providerStage,o.code,o.downloadId,o.authority?.parentId].join('|')) continue;
      emit('operations','output',{operationId:id,outputId:o.id,provider:o.provider??'local',destination:o.position??'legacy',
        filename:o.filename,actual:o.observedBasename,sha256:o.sha256,mime:o.mime,bytes:o.bytes,observedSize:o.observedSize,
        targetMatches:o.targetMatches,downloadId:o.downloadId,objectId:o.objectId,parentId:o.authority?.parentId,
        stage:o.providerStage,proof:o.evidence,state:o.state,code:o.code,revision:result.revision});
    }
    if (state !== previous) {
      if (!['pending','preparing','prepared'].includes(state))
        emit('operations','terminal',{operationId:id,gestureId:result.gestureId,stage:result.stage ?? 'delivery',state,code:result.code,startedAt:result.started});
      try {
        outcome?.({ type: 'save', kind: result.kind, operationId: id, state, code: result.code || result.outputs.find(o=>o.code)?.code }, result.started);
      } catch { /* A closed presentation surface cannot change a durable outcome. */ }
    }
    return result;
  }

  async function prove(item, output) {
    const fail = failure => ({ failure });
    if (!Number.isSafeInteger(item?.id) || item.id < 0 ||
        (output.downloadId != null && output.downloadId !== item.id)) return fail('DOWNLOAD_ID_MISMATCH');
    if (item.byExtensionId !== extensionId) return fail('DOWNLOAD_OWNER_MISMATCH');
    if (typeof item.filename !== 'string' || !basename(item.filename)) return fail('DOWNLOAD_FILENAME_UNAVAILABLE');
    if (!output.proofVersion && !item.filename.replaceAll('\\', '/').endsWith('/' + output.filename)) {
      return fail('DOWNLOAD_LEGACY_PATH_MISMATCH');
    }
    if (typeof item.url !== 'string' || !item.url) return fail('DOWNLOAD_URL_UNAVAILABLE');
    const parts = dataParts(item.url);
    if (!parts) return fail('DOWNLOAD_URL_INVALID');
    if (parts[2] !== (output.proofVersion ? output.id : undefined)) return fail('DOWNLOAD_MARKER_MISMATCH');
    try {
      const headerLength = item.url.length - parts[3].length;
      const expected = output.historyPrefix;
      const candidate = expected && expected.mime === parts[1] && expected.length > 0 &&
        expected.length === historyPrefixLength(headerLength) && output.bytes > expected.length &&
        parts[3].length % 4 === 0 && !parts[3].endsWith('=') && parts[3].length === expected.length / 3 * 4;
      const decodedLength = Math.floor(parts[3].replace(/=+$/u, '').length * 3 / 4);
      if (decodedLength !== output.bytes && !candidate) {
        // Preserve the malformed-URL error for incomplete Base64 frames.
        if (parts[3].length % 4 === 1 || /=[^=]|={3}/u.test(parts[3])) return fail('DOWNLOAD_URL_INVALID');
        return { failure: 'DOWNLOAD_SOURCE_MISMATCH', decodedLength };
      }
      const digest = await sha256(unpackBytes(item.url));
      if (decodedLength === output.bytes && digest === output.sha256) {
        return { evidence: 'browser-source-digest', decodedLength };
      }
      if (candidate && digest === expected.sha256) {
        return { evidence: 'browser-source-truncated-prefix', decodedLength };
      }
      return { failure: 'DOWNLOAD_SOURCE_MISMATCH', decodedLength };
    } catch {
      return fail('DOWNLOAD_URL_INVALID');
    }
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
    if (cloud(output)) {
      if (!['submitted', 'acknowledged'].includes(output.providerStage)) {
        return settle(row.id, output.index, { state: 'failed', code: 'INTERRUPTED_BEFORE_PUBLICATION' });
      }
      try {
        const proof = await providers[output.provider].reconcile(output);
        return settle(row.id, output.index, { ...proof, state: 'complete', code: null });
      } catch (error) {
        return settle(row.id, output.index, { state: 'uncertain', code: codeOf(error, output.provider.toUpperCase() + '_EVIDENCE_UNAVAILABLE') });
      }
    }
    const startedAt = Date.now();
    const search = query(output);
    const candidates = await browserDeadline(downloads.search(search), 'DOWNLOAD_SEARCH_UNAVAILABLE').catch(() => null);
    emit('browser','api',{provider:'local',api:'downloads.search',operationId:row.id,outputId:output.id,
      state:candidates?'returned':'failed',startedAt,code:candidates?null:'DOWNLOAD_SEARCH_UNAVAILABLE'});
    let effect = { state: 'uncertain', code: 'DOWNLOAD_SEARCH_UNAVAILABLE' };
    if (Array.isArray(candidates)) {
      if (candidates.length >= search.limit) effect.code = 'DOWNLOAD_AMBIGUOUS';
      else if (!candidates.length) effect.code = 'DOWNLOAD_ITEM_UNAVAILABLE';
      else {
        let failure = null;
        const matches = [];
        for (const item of candidates) {
          const proof = await prove(item, output);
          if (proof.failure) failure ??= proof.failure;
          else matches.push({ item, proof });
        }
        effect.code = matches.length > 1 ? 'DOWNLOAD_AMBIGUOUS' : failure;
        if (matches.length === 1) {
          const { item, proof } = matches[0];
          const size = Number.isSafeInteger(item.fileSize) && item.fileSize >= 0 ? item.fileSize : null;
          const actual = item.filename.replaceAll('\\', '/');
          effect = { state: 'accepted', code: null, downloadId: item.id, observedBasename: basename(actual).slice(0, 256),
            targetMatches: actual.endsWith('/' + output.filename),
            observedSize: size, observedState: item.state ?? null, evidence: proof.evidence };
          if (item.state === 'complete') {
            if (size === null && proof.evidence === 'browser-source-truncated-prefix') {
              effect.state = 'uncertain';
              effect.code = 'DOWNLOAD_SIZE_UNAVAILABLE';
            } else {
              effect.state = size === null || size === output.bytes ? 'complete' : 'failed';
              effect.code = effect.state === 'complete' ? null : 'LOCAL_DOWNLOAD_SIZE_MISMATCH';
            }
          } else if (item.state === 'interrupted') {
            effect.state = 'failed';
            effect.code = ({ FILE_NO_SPACE: 'DOWNLOAD_DISK_FULL', USER_CANCELED: 'DOWNLOAD_CANCELLED' })[item.error] ?? 'DOWNLOAD_INTERRUPTED';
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

  async function settle(id, index, fields) {
    const output = (await update(id, current => {
      const latest = current.outputs[index];
      if (!terminal.has(latest.state)) Object.assign(latest, fields);
    }, index)).outputs[index];
    if (output.freeReservation && terminal.has(output.state))
      await allowance?.finish(output).catch(() => {});
    return output;
  }

  async function dispatchLocal(row, output, data) {
    emit('operations','dispatch',{provider:'local',operationId:row.id,outputId:output.id});
    const submitted = await update(row.id, current => { current.outputs[output.index].state = 'submitted'; });
    const startedAt = Date.now();
    let downloadId = null;
    try {
      downloadId = await browserDeadline(downloads.download({ url: markedUrl(data, output.id), filename: output.filename,
        conflictAction: 'uniquify', saveAs: false }), 'DOWNLOAD_ACK_TIMEOUT');
    } catch {
      // Chrome can accept a request whose reply was lost. Reconcile read-only.
    }
    emit('browser','api',{provider:'local',api:'downloads.download',operationId:row.id,outputId:output.id,
      state:Number.isSafeInteger(downloadId)?'acknowledged':'uncertain',startedAt,downloadId});
    const acknowledged = await update(row.id, current => {
      if (Number.isSafeInteger(downloadId) && downloadId >= 0) current.outputs[output.index].downloadId = downloadId;
    });
    return observe(submitted, acknowledged.outputs[output.index]);
  }

  function semaphore(limit) {
    let active = 0;
    const pending = [];
    return async procedure => {
      if (active === limit) await new Promise(resolve => pending.push(resolve));
      else active++;
      try { return await procedure(); }
      finally {
        if (pending.length) pending.shift()();
        else active--;
      }
    };
  }
  const providerSlot = semaphore(2);
  const acquisition = { local: semaphore(2), google: semaphore(2), dropbox: semaphore(2), onedrive: semaphore(2), screenshot: semaphore(1) };
  const maxPending = { local: 24, google: 12, dropbox: 12, onedrive: 12, screenshot: 4 };
  const counts = { local: 0, google: 0, dropbox: 0, onedrive: 0, screenshot: 0 };
  const metrics = { accepted: 0, settledOnReturn: 0, rejected: 0, highWater: 0, peakDecodedBytes: 0 };
  let decodedBytes = 0;
  let screenshotDrive = 0;

  async function dispatchCloud(row, output, bytes) {
    return providerSlot(async () => {
      emit('operations','dispatch',{provider:output.provider,operationId:row.id,outputId:output.id});
      let published = false;
      try {
        const proof = await providers[output.provider].publish(output, bytes, async fields => {
          await settle(row.id, output.index, { state: 'submitted', ...fields });
          published = true;
        });
        return settle(row.id, output.index, { ...proof, state: 'complete', code: null });
      } catch (error) {
        return settle(row.id, output.index, { state: published && !(['dropbox','onedrive'].includes(output.provider) && error.definitive) ? 'uncertain' : 'failed',
          ...(error.category && {conflict:error.category}), code: codeOf(error, output.provider.toUpperCase() + '_DELIVERY_UNAVAILABLE') });
      }
    });
  }

  async function run(kind, revision, prepare, lane = kind === 'screenshot' ? 'screenshot' : 'local', plan, gestureId) {
    const operationId = id();
    emit('operations','attempt',{operationId,gestureId,kind,lane,revision,pending:counts[lane]});
    if (counts[lane] >= maxPending[lane]) {
      metrics.rejected++;
      emit('operations','rejection',{operationId,code:'SAVE_QUEUE_FULL'});
      throw issue('SAVE_QUEUE_FULL');
    }
    const started = clock();
    if (!outputIdPattern.test(operationId) || operationId.length > 77) throw issue('OPERATION_ID_INVALID');
    counts[lane]++;
    metrics.highWater = Math.max(metrics.highWater, inFlight.size + 1);
    let holdsAdmission = true;
    function releaseAdmission() {
      if (!holdsAdmission) return;
      holdsAdmission = false;
      counts[lane]--;
    }
    const planned = plan ? Promise.resolve().then(plan).then(value => ({ value }), error => ({ error })) : {};
    inFlight.add(operationId);
    let admitted = false;
    let heldBytes = 0;
    try {
      await mutate(all => {
        const unresolved = entry => inFlight.has(entry.id) || ['pending', 'preparing'].includes(summarize(entry));
        if (all.some(entry => entry.id === operationId)) throw issue('OPERATION_REPLAY');
        if (lane !== 'local' && all.filter(entry => entry.lane === lane && unresolved(entry)).length >= limit / 4) {
          throw issue('JOURNAL_CAPACITY');
        }
        if (all.length >= limit) {
          const oldest = all.findIndex(entry => !unresolved(entry));
          if (oldest < 0) throw issue('JOURNAL_CAPACITY');
          all.splice(oldest, 1);
        }
        all.push({ id: operationId, ...(gestureId && {gestureId}), kind, lane, revision, started, updated: clock(), state: 'preparing', code: null, outputs: [] });
      });
      metrics.accepted++;
      admitted = true;
      emit('operations','admitted',{operationId,lane,pending:counts[lane],highWater:metrics.highWater});
      const snapshot = await planned;
      const preparePayload = async () => {
        let payload;
        let bytes;
        let row;
        try {
          if (snapshot.error) throw snapshot.error;
          emit('operations','queue',{operationId,lane,startedAt:started,pending:counts[lane]});
          const acquiring=Date.now();
          payload = await prepare(snapshot.value,operationId);
          emit('operations','source',{operationId,startedAt:acquiring,revision:payload.revision,outputs:payload.claims.length});
          const direct = kind === 'native' && payload.bytes instanceof Uint8Array;
          bytes = direct ? payload.bytes : unpackBytes(payload.data, kind === 'screenshot');
          if (!bytes.length || bytes.length > byteLimit) throw issue('BYTES_INVALID');
          heldBytes = bytes.length;
          decodedBytes += heldBytes;
          metrics.peakDecodedBytes = Math.max(metrics.peakDecodedBytes, decodedBytes);
          emit('operations','queue',{operationId,decodedBytes,bytes:heldBytes});
          const [, mime, mark] = direct ? [null, payload.mime] : dataParts(payload.data);
          if (mark) throw issue('BYTES_INVALID');
          if (!payload.claims.length) throw issue('PLAN_INVALID');
          const digest = await sha256(bytes);
          const prefixes = await Promise.all(payload.claims.map((_, index) =>
            (payload.targets?.[index]?.provider ?? 'local') === 'local' && historyProof(bytes, mime, operationId + '-' + (index + 1))));
          row = await update(operationId, current => {
            const outputs = payload.claims.map((contributors, index) => {
              const target = payload.targets?.[index];
              const outputId = operationId + '-' + (index + 1);
              let filename = outputFilename(payload.name, outputId, mime, bytes);
              if (target) filename = localFilename(target.path ?? '', basename(filename));
              if (target?.provider === 'onedrive') filename = filename.replace(/_vti_/giu,'-vti-')
                .replace(/^(?:forms|desktop\.ini|\.lock)(?=[.-])/iu,'_$&');
              return { id: outputId, index, contributors, filename, mime,
                ...(target && { provider: target.provider, position: target.id, ...(target.provider === 'local' && { path: target.path ?? '' }),
                  ...(target.authority && { authority: target.authority }) }),
                proofVersion: 1, ...(prefixes[index] && { historyPrefix: prefixes[index] }),
                sha256: digest, bytes: bytes.length,
                state: target?.code && !(cloud(target) && (payload.resolveCloud || payload.resolveGoogle)) ? 'failed' : 'prepared',
                downloadId: null, code: target?.code ?? null };
            });
            current.outputs = outputs;
            if (Number.isSafeInteger(payload.revision)) current.revision = payload.revision;
            current.state = 'prepared';
          });
        } catch (error) {
          return await update(operationId, current => {
            current.state = 'rejected';
            current.code = codeOf(error, 'PREPARATION_FAILED');
            current.stage = error?.sourceStage ?? (kind === 'screenshot' ? 'capture' : 'preparation');
          });
        }
        return { row, payload, bytes };
      };
      const deliver = async () => {
        const prepared = lane === 'screenshot' ? await acquisition.screenshot(preparePayload) : await preparePayload();
        if (!prepared.payload) return prepared;
        const { row, payload, bytes } = prepared;
        payload.releaseCapture?.();
        const locals = async () => {
          for (const output of row.outputs) {
            if (output.state === 'prepared' && (!output.provider || output.provider === 'local')) await dispatchLocal(row, output, payload.data ?? localData(bytes, output.mime));
          }
        };
        const remotes = async () => {
          const outputs = row.outputs.filter(output => output.state === 'prepared' && cloud(output));
          if (!outputs.length) return;
          if (lane === 'screenshot' && screenshotDrive >= maxPending.screenshot) {
            await Promise.all(outputs.map(output => settle(row.id, output.index, { state: 'failed', code: output.provider.toUpperCase() + '_QUEUE_FULL' })));
            return;
          }
          if (lane === 'screenshot') screenshotDrive++;
          try {
            let decisions;
            if (allowance) {
              try { decisions = await allowance.reservePlan(outputs,kind); }
              catch { decisions = {}; }
              if (decisions) await update(row.id, current => {
                for (const o of current.outputs) if (decisions[o.id] === 'RESERVED') o.freeReservation = true;
              });
            }
            const resolved = outputs.some(output => !output.authority && (!decisions || decisions[output.id]==='RESERVED')) ? (payload.resolveCloud ?? payload.resolveGoogle)?.() : null;
            await Promise.all(outputs.map(async output => {
              if (decisions && decisions[output.id] !== 'RESERVED')
                return settle(row.id, output.index, { state:'failed', code:decisions[output.id] || 'ALLOWANCE_UNAVAILABLE' });
              if (output.authority) return dispatchCloud(row, output, bytes);
              // Re-evaluate the same immutable capture plan in its original
              // order. Different actors can select the same location.
              const target = (await resolved)?.[output.index];
              if (target?.provider !== output.provider || target.id !== output.position || !target.authority) return settle(row.id, output.index, { state: 'failed', code: output.code });
              const bound = await settle(row.id, output.index, { authority: target.authority, code: null });
              return dispatchCloud(row, bound, bytes);
            }));
          } finally {
            if (lane === 'screenshot') screenshotDrive--;
          }
        };
        await Promise.all([locals().finally(() => {
          payload.data = null;
          if (lane === 'screenshot') releaseAdmission();
        }), remotes()]);
        return (await read()).find(entry => entry.id === operationId);
      };
      const result = await (lane === 'screenshot' ? deliver() : acquisition[lane](deliver));
      if (result && !['preparing', 'pending'].includes(summarize(result))) metrics.settledOnReturn++;
      return result;
    } catch (error) {
      emit('operations','rejection',{operationId,code:codeOf(error,'JOURNAL_UNAVAILABLE')});
      if (!admitted) metrics.rejected++;
      throw error;
    } finally {
      decodedBytes -= heldBytes;
      releaseAdmission();
      inFlight.delete(operationId);
      // onChanged may have arrived while the row was in flight. Queue a
      // pass after release so an early event cannot be the last observation.
      void reconcile().catch(() => {});
    }
  }

  let reconciling;
  let remoteReconciliation;
  let needsPass = false;
  function reconcile(includeCloud = false) {
    emit('operations','reconcile',{state:'begin',kind:includeCloud?'all':'local'});
    needsPass = true;
    reconciling ??= (async () => {
      while (needsPass) {
        needsPass = false;
        await reconcileRows();
      }
    })().finally(() => { reconciling = null; emit('operations','reconcile',{state:'end',kind:'local'}); });
    if (!includeCloud) return reconciling;
    remoteReconciliation ??= (async () => {
      const rows = await read();
      for (const row of rows.filter(row => !inFlight.has(row.id))) {
        for (const output of row.outputs.filter(output => cloud(output) && !terminal.has(output.state))) {
          await providerSlot(() => observe(row, output));
        }
      }
    })().finally(() => { remoteReconciliation = null; emit('operations','reconcile',{state:'end',kind:'cloud'}); });
    return Promise.all([reconciling, remoteReconciliation]);
  }

  async function reconcileRows() {
    for (const row of await read()) {
      if (inFlight.has(row.id)) continue;
      if (row.state === 'preparing' || row.outputs.some(output => output.state === 'prepared')) {
        const interrupted = await update(row.id, latest => {
          if (inFlight.has(latest.id)) return;
          if (latest.state === 'preparing' && !latest.outputs.length) {
            latest.state = 'failed';
            latest.code = 'INTERRUPTED_BEFORE_SUBMIT';
          }
          for (const output of latest.outputs.filter(entry => entry.state === 'prepared')) {
            output.state = 'failed';
            output.code = 'INTERRUPTED_BEFORE_SUBMIT';
          }
        });
        for (const output of interrupted.outputs) {
          if (cloud(output) && output.code === 'INTERRUPTED_BEFORE_SUBMIT')
            void allowance?.finish(output).catch(()=>{});
        }
      }
      for (const output of row.outputs) if (!cloud(output)) await observe(row, output);
    }
  }

  async function list() {
    return (await read()).reverse().map(row => ({
      id: row.id, kind: row.kind, revision: row.revision, started: row.started, updated: row.updated,
      code: row.code, state: summarize(row), ...(row.stage && {stage:row.stage}), ...(row.gestureId && {gestureId:row.gestureId}),
      outputs: row.outputs.map(output => ({
        id: output.id, index: output.index, contributors: output.contributors, filename: output.filename,
        bytes: output.bytes, sha256: output.sha256, state: output.state, code: output.code, downloadId: output.downloadId,
        objectId: output.objectId ?? null, parentId: output.authority?.parentId ?? null,
        ...(output.provider === 'onedrive' && {driveId:output.authority?.driveId, rev:output.rev,
          observedPath:output.observedPath,providerStage:output.providerStage}),
        ...(output.provider === 'dropbox' && {dropboxContentHash:output.dropboxContentHash, rev:output.rev,
          observedPath:output.observedPath, conflict:output.conflict, providerStage:output.providerStage}),
        provider: output.provider ?? 'local', position: output.position ?? 'legacy',
        actualBasename: output.observedBasename ?? (typeof output.observedPath === 'string' ? basename(output.observedPath).slice(0, 256) : null),
        targetMatches: output.targetMatches ?? null,
        observedSize: output.observedSize ?? null, observedState: output.observedState ?? null,
        evidence: output.evidence ?? null, proofVersion: output.proofVersion ?? null
      }))
    }));
  }

  async function inspect(operationId) {
    const row = (await read()).find(value => value.id === operationId);
    if (!row) throw issue('OPERATION_UNAVAILABLE');
    return Promise.all(row.outputs.map(async output => {
      if (output.provider && output.provider !== 'local') {
        return { outputId: output.id, provider: output.provider, journalState: output.state, code: output.code,
          evidence: output.evidence ?? null };
      }
      const selection = query(output);
      const items = await browserDeadline(downloads.search(selection), 'DOWNLOAD_SEARCH_UNAVAILABLE').catch(() => null);
      const item = items?.length === 1 ? items[0] : null;
      let candidate = null;
      if (item) {
        const proof = await prove(item, output);
        const failure = proof.failure ?? null;
        const ownerMatches = item.byExtensionId === extensionId;
        const ownCandidate = ownerMatches && (failure === null || output.downloadId === item.id);
        candidate = {
          id: Number.isSafeInteger(item.id) ? item.id : null,
          basename: ownCandidate && typeof item.filename === 'string' ? basename(item.filename).slice(0, 256) : null,
          state: ['in_progress', 'complete', 'interrupted'].includes(item.state) ? item.state : null,
          size: Number.isSafeInteger(item.fileSize) && item.fileSize >= 0 ? item.fileSize : null,
          ownerMatches, urlAvailable: typeof item.url === 'string' && Boolean(item.url),
          markerMatches: Boolean(output.proofVersion && dataParts(item.url)?.[2] === output.id), failure,
          evidence: proof.evidence ?? null, decodedLength: proof.decodedLength ?? null
        };
      }
      return {
        outputId: output.id, requestedBasename: basename(output.filename), journalState: output.state,
        search: items === null ? 'unavailable' : 'available',
        resultCount: Array.isArray(items) ? Math.min(items.length, selection.limit) : null, candidate
      };
    }));
  }

  return { run, reconcile, list, inspect, capacity: () => ({ ...metrics, pending: { ...counts, screenshotDrive } }) };
}
