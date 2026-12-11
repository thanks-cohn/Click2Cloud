import { byteLimit, equalData, issue } from './contract.mjs';
import { sha256 } from './operations.mjs';

export const scope = 'https://www.googleapis.com/auth/drive.file';
export const origin = 'https://www.googleapis.com';
const files = '/drive/v3/files';
const upload = '/upload/drive/v3/files';
const folderType = 'application/vnd.google-apps.folder';
const miniMarker = 'redown-managed-folder-v1';
const folderMarkers = [
  { name: 'redown', key: 'redownDestination', value: 'v1' },
  { name: 'ReDown', key: 'redown', value: miniMarker }
];
const [regularFolder] = folderMarkers;
const transient = new Set(['GOOGLE_NETWORK', 'GOOGLE_QUOTA', 'GOOGLE_PROVIDER_UNAVAILABLE']);
const quotaReasons = new Set(['rateLimitExceeded', 'userRateLimitExceeded', 'quotaExceeded',
  'dailyLimitExceeded', 'storageQuotaExceeded', 'sharingRateLimitExceeded', 'downloadQuotaExceeded']);
const connectionKey = 'redown-mini.google.connection.v1';
const foldersKey = 'redown-mini.google.folders.v1';
const idPattern = /^[a-zA-Z0-9_-]{1,128}$/u;
const isId = value => typeof value === 'string' && idPattern.test(value);
const stop = code => { throw issue(code); };

async function bounded(response, limit) {
  if (!response.body) stop('GOOGLE_RESPONSE_INVALID');
  const reader = response.body.getReader();
  const bytes = new Uint8Array(limit);
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return bytes.subarray(0, length);
      if (length + value.length > limit) stop('GOOGLE_RESPONSE_TOO_LARGE');
      bytes.set(value, length);
      length += value.length;
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

function endpoint(value) {
  try {
    const url = new URL(value);
    if (url.origin === origin && url.pathname === upload && !url.username && !url.password && !url.hash &&
        url.searchParams.get('upload_id')) return url.href;
  } catch { /* invalid redirect or session endpoint */ }
  stop('GOOGLE_SESSION_INVALID');
}

export function createGoogle({ registration, identity, storage, request = fetch, changed = () => {} }) {
  const registered = Boolean(identity && /^\d+-[a-z0-9]+\.apps\.googleusercontent\.com$/u.test(registration?.client_id ?? '') &&
    equalData(registration?.scopes, [scope]));
  let generation = 0;
  let current;
  let connecting;
  let connectingInteractive;
  let disconnecting;
  let folderWork;
  let folderError;
  let connectionError;

  async function persist(key, value) {
    await storage.set({ [key]: value });
    if (!equalData((await storage.get(key))[key], value)) stop('GOOGLE_STATE_UNCONFIRMED');
  }

  function assertEpoch(epoch) {
    if (epoch !== generation) stop('GOOGLE_AUTH_CHANGED');
  }

  async function send(path, token, epoch, signal, options = {}) {
    const url = new URL(path, origin);
    if (url.origin !== origin) stop('GOOGLE_ORIGIN_INVALID');
    const safe = !options.method || options.method === 'GET';
    for (let attempt = 0; ; attempt++) {
      assertEpoch(epoch);
      let response;
      try {
        response = await request(url.href, { ...options, signal, credentials: 'omit', cache: 'no-store',
          redirect: 'error', referrerPolicy: 'no-referrer', headers: { ...options.headers, Authorization: 'Bearer ' + token } });
      } catch {
        assertEpoch(epoch);
      }
      if (response?.ok && !response.redirected && epoch === generation) return response;
      let code = 'GOOGLE_NETWORK';
      if (response?.status === 403) {
        const data = await bounded(response, 65536)
          .then(bytes => JSON.parse(new TextDecoder().decode(bytes))).catch(() => null);
        const errors = data?.error?.errors;
        code = Array.isArray(errors) && errors.some(error => quotaReasons.has(error?.reason))
          ? 'GOOGLE_QUOTA' : 'GOOGLE_ACCESS_DENIED';
      } else if (response) {
        await response.body?.cancel().catch(() => {});
        code = response.status === 401 ? 'GOOGLE_TOKEN_EXPIRED'
          : response.status === 404 ? 'GOOGLE_OBJECT_NOT_FOUND'
          : response.status === 409 ? 'GOOGLE_OBJECT_CONFLICT'
          : response.status === 429 ? 'GOOGLE_QUOTA'
          : response.status >= 500 ? 'GOOGLE_PROVIDER_UNAVAILABLE' : 'GOOGLE_HTTP_REJECTED';
      }
      assertEpoch(epoch);
      if (!safe || attempt >= 2 || !transient.has(code) || signal.aborted) stop(code);
      const retryAfter = response?.headers.get('Retry-After');
      const seconds = retryAfter === null || retryAfter === undefined ? 0 : Number(retryAfter);
      if (!Number.isFinite(seconds) || seconds > 2) stop(code);
      await new Promise(resolve => setTimeout(resolve, Math.max(200 * 2 ** attempt, seconds * 1000)));
    }
  }

  async function json(path, token, epoch, signal, options) {
    const response = await send(path, token, epoch, signal, options);
    const bytes = await bounded(response, 65536);
    try { return JSON.parse(new TextDecoder().decode(bytes)); }
    catch { stop('GOOGLE_RESPONSE_INVALID'); }
  }

  async function browserGrant(interactive) {
    const grant = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(issue('GOOGLE_AUTH_TIMEOUT')), interactive ? 120000 : 4000);
      Promise.resolve().then(() => identity.getAuthToken({ interactive, scopes: [scope], enableGranularPermissions: true }))
        .then(resolve, () => reject(issue('GOOGLE_AUTH_REQUIRED'))).finally(() => clearTimeout(timer));
    });
    // Regular accepts the Chrome callback string and the modern TokenDetails.
    const token = typeof grant === 'string' ? grant : grant?.token;
    if (!token) stop('GOOGLE_AUTH_REQUIRED');
    if (typeof grant !== 'string' && !equalData(grant.grantedScopes, [scope])) stop('GOOGLE_SCOPE_REQUIRED');
    return token;
  }

  async function auth(interactive, expected, epoch) {
    if (!registered) stop('GOOGLE_REGISTRATION_REQUIRED');
    let token = await browserGrant(interactive);
    assertEpoch(epoch);
    const signal = AbortSignal.timeout(12000);
    const probe = () => json('/drive/v3/about?fields=user(permissionId)', token, epoch, signal);
    let data;
    try { data = await probe(); }
    catch (error) {
      if (error.code !== 'GOOGLE_TOKEN_EXPIRED') throw error;
      await identity.removeCachedAuthToken({ token }).catch(() => {});
      assertEpoch(epoch);
      token = await browserGrant(false);
      data = await probe();
    }
    assertEpoch(epoch);
    const accountId = data.user?.permissionId;
    if (!isId(accountId)) stop('GOOGLE_ACTOR_UNVERIFIED');
    if (expected && expected !== accountId) {
      invalidate();
      stop('GOOGLE_AUTH_CHANGED');
    }
    return { token, accountId, signal };
  }

  function readiness() {
    if (!current) return {};
    const { accountId, root, folder, epoch } = current;
    return {
      'general-cloud': { accountId, parentId: root, epoch },
      ...(folder && { 'redown-folder': { accountId, parentId: folder, epoch } })
    };
  }

  function status() {
    return { state: !registered ? 'unregistered' : current ? 'connected' : connecting ? 'connecting' : 'disconnected',
      folderReady: Boolean(current?.folder), folderPending: Boolean(folderWork), folderError, connectionError };
  }

  function invalidate() {
    generation++;
    current = undefined;
    changed();
  }

  function connect(interactive = true) {
    if (!registered) return Promise.reject(issue('GOOGLE_REGISTRATION_REQUIRED'));
    if (disconnecting) return Promise.reject(issue('GOOGLE_CONNECT_BUSY'));
    if (connecting) return interactive ? Promise.reject(issue('GOOGLE_CONNECT_BUSY')) : connecting;
    connectingInteractive = interactive;
    connecting = (async () => {
      const operation = ++generation;
      const saved = (await storage.get(connectionKey))[connectionKey];
      if (!interactive && !saved?.accountId) return status();
      current = undefined;
      folderError = undefined;
      connectionError = undefined;
      const { token, accountId, signal } = await auth(interactive, interactive ? null : saved.accountId, operation);
      const root = await json(files + '/root?fields=id,mimeType,trashed', token, operation, signal);
      if (!isId(root.id) || root.mimeType !== folderType || root.trashed !== false) stop('GOOGLE_ROOT_UNVERIFIED');
      assertEpoch(operation);
      const epoch = interactive ? crypto.randomUUID() : saved.epoch;
      if (typeof epoch !== 'string' || !/^[a-f0-9-]{36}$/u.test(epoch)) stop('GOOGLE_AUTH_CHANGED');
      if (interactive) await persist(connectionKey, { accountId, epoch });
      assertEpoch(operation);
      current = { accountId, root: root.id, epoch, token };
      const folder = (await storage.get(foldersKey))[foldersKey]?.[accountId];
      if (isId(folder?.id)) {
        const known = await readFolder(folder.id, current, { token, signal }, operation).catch(error => {
          if (operation === generation) folderError = error.code ?? 'GOOGLE_FOLDER_UNVERIFIED';
          return null;
        });
        if (known && operation === generation && current) current.folder = known.id;
      }
      assertEpoch(operation);
      return status();
    })().catch(error => {
      connectionError = error.code ?? 'GOOGLE_AUTH_REQUIRED';
      throw error;
    }).finally(() => { connecting = undefined; connectingInteractive = undefined; changed(); });
    changed();
    return connecting;
  }

  async function restore() {
    if (connecting) {
      if (connectingInteractive) return {};
      await connecting;
    } else if (!current) await connect(false);
    return readiness();
  }

  function disconnect() {
    if (disconnecting) return disconnecting;
    disconnecting = (async () => {
      const token = current?.token;
      const suspended = connecting;
      folderError = undefined;
      connectionError = undefined;
      invalidate();
      await suspended?.catch(() => {});
      await persist(connectionKey, null);
      connectionError = undefined;
      if (token) await identity.removeCachedAuthToken({ token }).catch(() => {});
      return status();
    })().finally(() => { disconnecting = undefined; });
    return disconnecting;
  }

  async function readFolder(id, entry, grant, epoch) {
    const { token, signal } = grant;
    const fields = 'id,name,mimeType,parents,trashed,appProperties,capabilities(canAddChildren)';
    const metadata = await json(files + '/' + id + '?fields=' + fields, token, epoch, signal);
    const marker = folderMarkers.some(({ name, key, value }) => metadata.name === name && metadata.appProperties?.[key] === value);
    if (metadata.id !== id || !marker || metadata.trashed !== false || metadata.mimeType !== folderType ||
        !equalData(metadata.parents, [entry.root]) || metadata.capabilities?.canAddChildren !== true) stop('GOOGLE_FOLDER_UNVERIFIED');
    return metadata;
  }

  function prepareFolder() {
    if (folderWork) return folderWork;
    folderError = undefined;
    folderWork = (async () => {
      if (!current) stop('GOOGLE_AUTH_REQUIRED');
      const entry = current;
      const epoch = generation;
      const grant = await auth(false, entry.accountId, epoch);
      const prior = (await storage.get(foldersKey))[foldersKey] ?? {};
      let id = prior[entry.accountId]?.id;
      if (id) {
        await readFolder(id, entry, grant, epoch);
      } else {
        const { token, signal } = grant;
        const markers = folderMarkers.map(({ key, value }) => `appProperties has { key='${key}' and value='${value}' }`);
        const query = new URLSearchParams({ q: `'${entry.root}' in parents and trashed = false and mimeType = '${folderType}' and (${markers.join(' or ')})`,
          spaces: 'drive', pageSize: '2', fields: 'nextPageToken,incompleteSearch,files(id)' });
        const result = await json(files + '?' + query, token, epoch, signal);
        if (!Array.isArray(result.files) || result.files.length > 1 || result.nextPageToken || result.incompleteSearch) stop('GOOGLE_FOLDER_AMBIGUOUS');
        if (result.files.length) {
          id = result.files[0].id;
          if (!isId(id)) stop('GOOGLE_FOLDER_UNVERIFIED');
          await readFolder(id, entry, grant, epoch);
          if (Object.keys(prior).length >= 16) stop('GOOGLE_FOLDER_LEDGER_FULL');
          assertEpoch(epoch);
          await persist(foldersKey, { ...prior, [entry.accountId]: { id } });
        } else {
          if (Object.keys(prior).length >= 16) stop('GOOGLE_FOLDER_LEDGER_FULL');
          const reserved = await json(files + '/generateIds?count=1&space=drive', token, epoch, signal);
          id = reserved.ids?.[0];
          if (!isId(id)) stop('GOOGLE_FOLDER_UNVERIFIED');
          assertEpoch(epoch);
          await persist(foldersKey, { ...prior, [entry.accountId]: { id } });
          try {
            const created = await json(files + '?fields=id', token, epoch, signal, {
              method: 'POST', headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ id, name: regularFolder.name, mimeType: folderType, parents: [entry.root],
                appProperties: { [regularFolder.key]: regularFolder.value } })
            });
            if (created.id !== id) stop('GOOGLE_FOLDER_UNVERIFIED');
          } catch (error) {
            if (error.code !== 'GOOGLE_OBJECT_CONFLICT') throw error;
          }
          await readFolder(id, entry, grant, epoch);
        }
      }
      assertEpoch(epoch);
      entry.folder = id;
      return status();
    })().catch(error => {
      if (current) folderError = error.code ?? 'GOOGLE_FOLDER_UNVERIFIED';
      throw error;
    }).finally(() => { folderWork = undefined; changed(); });
    changed();
    return folderWork;
  }

  async function context(target) {
    if (!current || !target || !Object.values(readiness()).some(value => equalData(value, target))) stop('GOOGLE_AUTH_CHANGED');
    const entry = current;
    const epoch = generation;
    let grant;
    try { grant = await auth(false, target.accountId, epoch); }
    catch (error) {
      if (epoch === generation && ['GOOGLE_AUTH_REQUIRED', 'GOOGLE_SCOPE_REQUIRED', 'GOOGLE_TOKEN_EXPIRED'].includes(error.code)) {
        connectionError = error.code;
        invalidate();
      }
      throw error;
    }
    assertEpoch(epoch);
    if (target.parentId !== entry.root) {
      if (target.parentId !== entry.folder) stop('GOOGLE_AUTH_CHANGED');
      try { await readFolder(target.parentId, entry, grant, epoch); }
      catch (error) {
        if (epoch === generation && current && !transient.has(error.code)) {
          current.folder = undefined;
          folderError = error.code;
          changed();
        }
        throw error;
      }
    }
    return { ...grant, epoch, signal: AbortSignal.timeout(25000) };
  }

  async function verify(target, output, objectId, grant) {
    const { token, epoch, signal } = grant;
    if (!objectId) {
      const query = new URLSearchParams({
        q: `'${target.parentId}' in parents and trashed = false and appProperties has { key='redownOutput' and value='${output.id}' }`,
        pageSize: '2', fields: 'nextPageToken,incompleteSearch,files(id)'
      });
      const search = await json(files + '?' + query, token, epoch, signal);
      if (search.files?.length !== 1 || search.nextPageToken || search.incompleteSearch) stop('GOOGLE_EVIDENCE_UNAVAILABLE');
      objectId = search.files[0].id;
    }
    if (!isId(objectId)) stop('GOOGLE_EVIDENCE_UNAVAILABLE');
    const resource = files + '/' + objectId;
    const data = await json(resource + '?fields=id,name,size,parents,trashed,sha256Checksum,appProperties', token, epoch, signal);
    if (data.id !== objectId || data.name !== output.filename || data.size !== String(output.bytes) || data.trashed !== false ||
        !equalData(data.parents, [target.parentId]) || data.appProperties?.redownOutput !== output.id) stop('GOOGLE_OBJECT_MISMATCH');
    let evidence = 'provider-checksum';
    if (data.sha256Checksum == null) {
      const response = await send(resource + '?alt=media', token, epoch, signal);
      const bytes = await bounded(response, output.bytes);
      if (bytes.length !== output.bytes || await sha256(bytes) !== output.sha256) stop('GOOGLE_BYTES_MISMATCH');
      evidence = 'provider-content-readback';
    } else if (typeof data.sha256Checksum !== 'string' || data.sha256Checksum.toLowerCase() !== output.sha256) {
      stop('GOOGLE_BYTES_MISMATCH');
    }
    assertEpoch(epoch);
    return { objectId, evidence };
  }

  async function publish(output, bytes, checkpoint) {
    const target = output.authority;
    if (!/^[a-z0-9-]{1,80}$/u.test(output.id) || !(bytes instanceof Uint8Array) ||
        bytes.length !== output.bytes || bytes.length > byteLimit || !bytes.length) stop('GOOGLE_INTENT_INVALID');
    const grant = await context(target);
    const { token, epoch, signal } = grant;
    const session = await send(upload + '?uploadType=resumable&fields=id', token, epoch, signal, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Upload-Content-Type': output.mime,
        'X-Upload-Content-Length': String(output.bytes) },
      body: JSON.stringify({ name: output.filename, mimeType: output.mime, parents: [target.parentId],
        appProperties: { redownOutput: output.id } })
    });
    let url;
    try { url = endpoint(session.headers.get('location')); }
    finally { await session.body?.cancel().catch(() => {}); }
    await checkpoint({ providerStage: 'submitted' });
    const result = await json(url, token, epoch, signal, {
      method: 'PUT', body: bytes, headers: { 'Content-Type': output.mime, 'Content-Range': `bytes 0-${output.bytes - 1}/${output.bytes}` }
    });
    if (!isId(result.id)) stop('GOOGLE_ACK_UNAVAILABLE');
    await checkpoint({ providerStage: 'acknowledged', objectId: result.id });
    return verify(target, output, result.id, grant);
  }

  async function reconcile(output) {
    return verify(output.authority, output, output.objectId, await context(output.authority));
  }

  return { connect, restore, disconnect, invalidate, prepareFolder, publish, reconcile, readiness, status };
}
