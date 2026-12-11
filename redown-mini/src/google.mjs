import { byteLimit, equalData, issue } from './contract.mjs';
import { sha256 } from './operations.mjs';

export const scope = 'https://www.googleapis.com/auth/drive.file';
export const origin = 'https://www.googleapis.com';
const files = '/drive/v3/files';
const upload = '/upload/drive/v3/files';
const folderType = 'application/vnd.google-apps.folder';
const appMarker = 'redown-managed-folder-v1';
const profileKey = 'redown-mini.google.profile.v1';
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

export function createGoogle({ registration, extensionId, identity, storage, request = fetch, changed = () => {} }) {
  const registered = Boolean(identity && /^\d+-[a-z0-9]+\.apps\.googleusercontent\.com$/u.test(registration?.client_id ?? '') &&
    equalData(registration?.scopes, [scope]));
  let generation = 0;
  let current;
  let connecting;
  let disconnecting;
  let folderWork;
  const profile = registered && extensionId ? extensionId + ':' + registration.client_id : null;

  async function ensureProfile() {
    if (!profile || (await storage.get(profileKey))[profileKey] === profile) return;
    // Clear previous Google authority before recording the replacement.
    // Persistent receipts and Local state are outside this boundary.
    await identity.clearAllCachedAuthTokens().catch(() => { stop('GOOGLE_PROFILE_RESET_UNCONFIRMED'); });
    await persist(connectionKey, null);
    await persist(foldersKey, {});
    await persist(profileKey, profile);
  }

  async function persist(key, value) {
    await storage.set({ [key]: value });
    if (!equalData((await storage.get(key))[key], value)) stop('GOOGLE_STATE_UNCONFIRMED');
  }

  function assertEpoch(epoch) {
    if (epoch !== generation) stop('GOOGLE_AUTH_CHANGED');
  }

  async function send(path, token, epoch, signal, options = {}) {
    assertEpoch(epoch);
    const url = new URL(path, origin);
    if (url.origin !== origin) stop('GOOGLE_ORIGIN_INVALID');
    const response = await request(url.href, { ...options, signal, credentials: 'omit', cache: 'no-store',
      redirect: 'error', referrerPolicy: 'no-referrer', headers: { ...options.headers, Authorization: 'Bearer ' + token } });
    if (epoch !== generation) {
      await response.body?.cancel().catch(() => {});
      stop('GOOGLE_AUTH_CHANGED');
    }
    if (!response.ok || response.redirected) {
      await response.body?.cancel().catch(() => {});
      if ([401, 403].includes(response.status)) {
        current = undefined;
        generation++;
        changed();
        stop('GOOGLE_AUTH_REQUIRED');
      }
      stop(response.status === 404 ? 'GOOGLE_OBJECT_NOT_FOUND' : response.status === 429 ? 'GOOGLE_QUOTA' : 'GOOGLE_HTTP_REJECTED');
    }
    return response;
  }

  async function json(path, token, epoch, signal, options) {
    const response = await send(path, token, epoch, signal, options);
    const bytes = await bounded(response, 65536);
    try { return JSON.parse(new TextDecoder().decode(bytes)); }
    catch { stop('GOOGLE_RESPONSE_INVALID'); }
  }

  async function auth(interactive, expected, epoch) {
    if (!registered) stop('GOOGLE_REGISTRATION_REQUIRED');
    const grant = await identity.getAuthToken({ interactive, scopes: [scope], enableGranularPermissions: true })
      .catch(() => { stop('GOOGLE_AUTH_REQUIRED'); });
    assertEpoch(epoch);
    if (!grant?.token || !equalData(grant.grantedScopes, [scope])) stop('GOOGLE_SCOPE_REQUIRED');
    const signal = AbortSignal.timeout(12000);
    const data = await json('/drive/v3/about?fields=user(permissionId)', grant.token, epoch, signal);
    const accountId = data.user?.permissionId;
    if (!isId(accountId)) stop('GOOGLE_ACTOR_UNVERIFIED');
    if (expected && expected !== accountId) {
      current = undefined;
      generation++;
      changed();
      stop('GOOGLE_AUTH_CHANGED');
    }
    return { token: grant.token, accountId, signal };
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
      folderReady: Boolean(current?.folder) };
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
    connecting = (async () => {
      const operation = ++generation;
      await ensureProfile();
      assertEpoch(operation);
      const saved = (await storage.get(connectionKey))[connectionKey];
      if (!interactive && !saved?.accountId) return status();
      current = undefined;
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
        const known = await readFolder(folder.id, current, { token, signal }, operation).catch(() => null);
        if (known && operation === generation && current) current.folder = known.id;
      }
      return status();
    })().finally(() => { connecting = undefined; changed(); });
    return connecting;
  }

  function disconnect() {
    if (disconnecting) return disconnecting;
    disconnecting = (async () => {
      const token = current?.token;
      const suspended = connecting;
      invalidate();
      await suspended?.catch(() => {});
      await persist(connectionKey, null);
      if (token) await identity.removeCachedAuthToken({ token }).catch(() => {});
      return status();
    })().finally(() => { disconnecting = undefined; });
    return disconnecting;
  }

  async function readFolder(id, entry, grant, epoch) {
    const { token, signal } = grant;
    const metadata = await json(files + '/' + id + '?fields=id,name,mimeType,parents,trashed,appProperties', token, epoch, signal);
    if (metadata.id !== id || metadata.name !== 'ReDown' || metadata.trashed !== false || metadata.mimeType !== folderType ||
        !equalData(metadata.parents, [entry.root]) || metadata.appProperties?.redown !== appMarker) stop('GOOGLE_FOLDER_UNVERIFIED');
    return metadata;
  }

  function prepareFolder() {
    if (folderWork) return folderWork;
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
        const query = new URLSearchParams({ q: `'${entry.root}' in parents and trashed = false and appProperties has { key='redown' and value='${appMarker}' }`,
          pageSize: '2', fields: 'nextPageToken,incompleteSearch,files(id)' });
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
          await json(files + '?fields=id', token, epoch, signal, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id, name: 'ReDown', mimeType: folderType, parents: [entry.root], appProperties: { redown: appMarker } })
          });
          await readFolder(id, entry, grant, epoch);
        }
      }
      assertEpoch(epoch);
      entry.folder = id;
      return status();
    })().finally(() => { folderWork = undefined; changed(); });
    return folderWork;
  }

  async function context(target) {
    if (!current || !target || !Object.values(readiness()).some(value => equalData(value, target))) stop('GOOGLE_AUTH_CHANGED');
    const epoch = generation;
    const grant = await auth(false, target.accountId, epoch);
    if (target.parentId === current.folder) {
      try { await readFolder(target.parentId, current, grant, epoch); }
      catch (error) {
        if (epoch === generation && current) { current.folder = undefined; changed(); }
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
    return verify(target, output, result.id, await context(target));
  }

  async function reconcile(output) {
    return verify(output.authority, output, output.objectId, await context(output.authority));
  }

  return { connect, disconnect, invalidate, prepareFolder, publish, reconcile, readiness, status };
}
