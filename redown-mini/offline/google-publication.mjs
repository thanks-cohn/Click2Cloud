import { equalData } from '../src/contract.mjs';

// The offline laboratory supplies all authority, persistence and HTTP I/O.
const origin = 'https://www.googleapis.com';
const files = origin + '/drive/v3/files';
export const driveFileScope = 'https://www.googleapis.com/auth/drive.file';
const maxBytes = 12 * 1024 * 1024;
const idPattern = /^[a-zA-Z0-9_-]{1,128}$/u;
const outputPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}-[1-9][0-9]{0,2}$/u;
const hashPattern = /^[a-f0-9]{64}$/u;
const codePattern = /^[A-Z][A-Z_]+$/u;
const fail = code => Object.assign(new Error(code), { code });
const proof = (state, code = null, extra = {}) => ({ state, code, ...extra });

function intent(input) {
  const { outputId, accountId, location, parentId, name, length, sha256 } = input ?? {};
  if (typeof outputId !== 'string' || !outputPattern.test(outputId) ||
      typeof accountId !== 'string' || !idPattern.test(accountId) ||
      !['general-cloud', 'redown-folder'].includes(location) ||
      typeof parentId !== 'string' || !idPattern.test(parentId) ||
      ((location === 'general-cloud') !== (parentId === 'root')) ||
      name !== `Screenshot-${outputId}.png` ||
      !Number.isSafeInteger(length) || length < 1 || length > maxBytes ||
      typeof sha256 !== 'string' || !hashPattern.test(sha256)) throw fail('SCREENSHOT_TARGET_INVALID');
  return { outputId, accountId, location, parentId, name, length, sha256 };
}

async function sha256(bytes) {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

async function readBounded(response, limit, signal, code) {
  if (!response.body) throw fail(code);
  const buffer = new Uint8Array(limit);
  const reader = response.body.getReader();
  let offset = 0;
  try {
    for (;;) {
      signal.throwIfAborted();
      const { value, done } = await reader.read();
      if (done) return buffer.subarray(0, offset);
      if (offset + value.length > limit) throw fail(code);
      buffer.set(value, offset);
      offset += value.length;
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

function sessionEndpoint(raw) {
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw fail('UPLOAD_ENDPOINT_INVALID');
  }
  if (url.origin !== origin || !url.pathname.startsWith('/upload/drive/') ||
      url.username || url.password || url.hash) throw fail('UPLOAD_ENDPOINT_INVALID');
  return url.href;
}

export function createGooglePublication({ request, authorize, journal }) {
  if (typeof request !== 'function' || typeof authorize !== 'function' ||
      !['get', 'insert', 'replace'].every(method => typeof journal?.[method] === 'function')) {
    throw fail('OFFLINE_BOUNDARY_REQUIRED');
  }

  async function grantFor(plan, action, signal) {
    const grant = await authorize({ ...plan }, action, signal);
    if (grant?.accountId !== plan.accountId || grant?.parentId !== plan.parentId) throw fail('AUTH_ACCOUNT_CHANGED');
    if (grant.scope !== driveFileScope || grant.action !== action || grant.outputId !== plan.outputId ||
        typeof grant.token !== 'string' || !grant.token || typeof grant.current !== 'function') {
      throw fail('AUTH_SCOPE_REQUIRED');
    }
    assertCurrent(grant, signal);
    return grant;
  }

  function assertCurrent(grant, signal) {
    signal.throwIfAborted();
    if (!grant.current()) throw fail('AUTH_ACCOUNT_CHANGED');
  }

  async function send(url, grant, signal, options = {}) {
    assertCurrent(grant, signal);
    let response;
    try {
      response = await request(url, {
        ...options, signal, credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error',
        headers: { ...options.headers, Authorization: 'Bearer ' + grant.token }
      });
    } catch {
      throw fail('PROVIDER_NETWORK');
    }
    if (!response?.ok || response.redirected) throw fail('PROVIDER_HTTP_REJECTED');
    return response;
  }

  async function json(url, grant, signal, options) {
    const response = await send(url, grant, signal, options);
    const bytes = await readBounded(response, 65536, signal, 'PROVIDER_RESPONSE_INVALID');
    try {
      return JSON.parse(new TextDecoder().decode(bytes));
    } catch {
      throw fail('PROVIDER_RESPONSE_INVALID');
    }
  }

  async function store(plan, previous, fields) {
    const next = { ...previous, ...fields };
    if (!await journal.replace(plan.outputId, structuredClone(previous), structuredClone(next)) ||
        !equalData(await journal.get(plan.outputId), next)) {
      throw fail('JOURNAL_WRITE_UNCONFIRMED');
    }
    return next;
  }

  async function verify(plan, row, grant, signal) {
    let objectId = row.objectId;
    if (objectId === null) {
      const query = new URLSearchParams({
        q: `'${plan.parentId}' in parents and trashed = false and name = '${plan.name}'`,
        pageSize: '2', fields: 'nextPageToken,incompleteSearch,files(id)'
      });
      const list = await json(files + '?' + query, grant, signal);
      if (!Array.isArray(list?.files) || list.files.length !== 1 || list.nextPageToken || list.incompleteSearch ||
          typeof list.files[0]?.id !== 'string' || !idPattern.test(list.files[0].id)) {
        throw fail('SCREENSHOT_EVIDENCE_UNAVAILABLE');
      }
      objectId = list.files[0].id;
    }
    const resource = files + '/' + encodeURIComponent(objectId);
    const fields = 'id,name,size,trashed,sha256Checksum' + (plan.location === 'redown-folder' ? ',parents' : '');
    const data = await json(resource + '?fields=' + fields, grant, signal);
    if (data?.id !== objectId || data.name !== plan.name || String(data.size) !== String(plan.length) ||
        data.trashed !== false || (plan.location === 'redown-folder' &&
          (!Array.isArray(data.parents) || !data.parents.includes(plan.parentId)))) {
      throw fail('GOOGLE_PROOF_UNCERTAIN');
    }
    let verification = 'provider-checksum';
    if (data.sha256Checksum !== undefined && data.sha256Checksum !== null) {
      if (typeof data.sha256Checksum !== 'string' || data.sha256Checksum.toLowerCase() !== plan.sha256) {
        throw fail('GOOGLE_BYTES_MISMATCH');
      }
    } else {
      const response = await send(resource + '?alt=media', grant, signal);
      const bytes = await readBounded(response, plan.length, signal, 'PROVIDER_BYTES_MISMATCH');
      if (bytes.length !== plan.length || await sha256(bytes) !== plan.sha256) throw fail('PROVIDER_BYTES_MISMATCH');
      verification = 'content-readback';
    }
    assertCurrent(grant, signal);
    await store(plan, row, { stage: 'confirmed', objectId, verification });
    return proof('confirmed', null, { objectId, verification });
  }

  function existing(plan, row) {
    if (row.fingerprint !== JSON.stringify(plan)) return proof('blocked', 'PUBLICATION_INTENT_CHANGED');
    if (row.stage === 'confirmed' && typeof row.objectId === 'string' && idPattern.test(row.objectId) &&
        ['provider-checksum', 'content-readback'].includes(row.verification)) {
      return proof('confirmed', null, { objectId: row.objectId, verification: row.verification });
    }
    return proof('unknown', 'SCREENSHOT_EVIDENCE_UNAVAILABLE');
  }

  async function publish(input, bytes) {
    const signal = AbortSignal.timeout(25000);
    let submitted = false;
    try {
      const plan = intent(input);
      const prior = await journal.get(plan.outputId);
      if (prior) return existing(plan, prior);
      if (!(bytes instanceof Uint8Array) || bytes.length !== plan.length) throw fail('SCREENSHOT_ORIGINAL_UNAVAILABLE');
      const data = new Uint8Array(bytes);
      if (await sha256(data) !== plan.sha256) throw fail('SCREENSHOT_ORIGINAL_UNAVAILABLE');
      const grant = await grantFor(plan, 'write', signal);
      let row = { fingerprint: JSON.stringify(plan), stage: 'reserved', objectId: null };
      if (!await journal.insert(plan.outputId, structuredClone(row))) {
        return existing(plan, await journal.get(plan.outputId));
      }
      if (!equalData(await journal.get(plan.outputId), row)) throw fail('JOURNAL_WRITE_UNCONFIRMED');
      const begin = await send(origin + '/upload/drive/v3/files?uploadType=resumable&fields=id', grant, signal, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json', 'X-Upload-Content-Type': 'image/png',
          'X-Upload-Content-Length': String(plan.length)
        },
        body: JSON.stringify({ name: plan.name, mimeType: 'image/png', parents: [plan.parentId] })
      });
      let session;
      try {
        session = sessionEndpoint(begin.headers.get('location'));
      } finally {
        await begin.body?.cancel().catch(() => {});
      }
      row = await store(plan, row, { stage: 'submitted' });
      submitted = true;
      const ack = await json(session, grant, signal, {
        method: 'PUT', body: data,
        headers: { 'Content-Type': 'image/png', 'Content-Range': `bytes 0-${plan.length - 1}/${plan.length}` }
      });
      if (typeof ack?.id !== 'string' || !idPattern.test(ack.id)) throw fail('GOOGLE_RECEIPT_UNCERTAIN');
      row = await store(plan, row, { stage: 'acknowledged', objectId: ack.id });
      return await verify(plan, row, await grantFor(plan, 'read', signal), signal);
    } catch (error) {
      return proof(submitted ? 'unknown' : 'blocked', codePattern.test(error?.code) ? error.code : 'PUBLICATION_UNAVAILABLE');
    }
  }

  async function reconcile(input) {
    const signal = AbortSignal.timeout(25000);
    try {
      const plan = intent(input);
      const row = await journal.get(plan.outputId);
      if (!row) return proof('unknown', 'SCREENSHOT_EVIDENCE_UNAVAILABLE');
      const previous = existing(plan, row);
      if (previous.state !== 'unknown' || !['submitted', 'acknowledged'].includes(row.stage)) return previous;
      if (row.objectId !== null && (typeof row.objectId !== 'string' || !idPattern.test(row.objectId))) {
        return proof('unknown', 'SCREENSHOT_EVIDENCE_UNAVAILABLE');
      }
      return await verify(plan, row, await grantFor(plan, 'read', signal), signal);
    } catch (error) {
      return proof('unknown', codePattern.test(error?.code) ? error.code : 'PUBLICATION_UNAVAILABLE');
    }
  }

  return { publish, reconcile };
}
