import {driveReplica} from './rdata/replicas.mjs';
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
const idPattern = /^[a-zA-Z0-9_-]+$/u;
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
    if (url.origin === origin && url.pathname.startsWith('/upload/drive/') && !url.username && !url.password && !url.hash) return url.href;
  } catch { /* invalid redirect or session endpoint */ }
  stop('GOOGLE_SESSION_INVALID');
}

export function createGoogle({ registration, identity, storage, request = fetch, emit = () => {}, changed = () => {} }) {
  const registered = Boolean(identity?.getAuthToken && registration?.client_id &&
    registration?.scopes?.includes(scope));
  let generation = 0;
  let current;
  let connecting;
  let connectingInteractive;
  let disconnecting;
  let folderWork;
  let folderError;
  let connectionError, authFailure;

  async function persist(key, value) {
    await storage.set({ [key]: value });
    if (!equalData((await storage.get(key))[key], value)) stop('GOOGLE_STATE_UNCONFIRMED');
  }

  function assertEpoch(epoch) {
    if (epoch !== generation) stop('GOOGLE_AUTH_CHANGED');
  }

  async function send(path, token, epoch, signal, options = {}, refs = {}) {
    const url = new URL(path, origin);
    if (url.origin !== origin) stop('GOOGLE_ORIGIN_INVALID');
    const safe = !options.method || options.method === 'GET';
    for (let attempt = 0; ; attempt++) {
      assertEpoch(epoch);
      const info = {...refs,provider:'google',method:options.method??'GET',retry:attempt,
        api:url.pathname.endsWith('/about')?'drive.about':url.pathname.startsWith('/upload/')?
          (options.method==='PUT'?'drive.upload':'drive.initiate'):url.pathname.endsWith('/generateIds')?
          'drive.generateIds':url.searchParams.get('alt')==='media'?'drive.media':'drive.files',startedAt:Date.now()};
      emit('google','api.begin',info);
      let response;
      try {
        response = await request(url.href, { ...options, signal, credentials: 'omit', cache: 'no-store',
          redirect: 'error', referrerPolicy: 'no-referrer', headers: { ...options.headers, Authorization: 'Bearer ' + token } });
      } catch {
        assertEpoch(epoch);
      }
      if (response?.ok && !response.redirected && epoch === generation) {
        emit('google','api',{...info,http:response.status,state:'returned'});
        return response;
      }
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
      emit('google','api',{...info,http:response?.status,state:'failed',code});
      assertEpoch(epoch);
      if (code==='GOOGLE_TOKEN_EXPIRED' && info.api!=='drive.about' && current?.token===token) {
        connectionError=code;
        authFailure={http:401,stage:info.api};
        emit('google','auth',{provider:'google',state:'disconnected',code,http:401,stage:info.api});
        invalidate();
        stop(code);
      }
      if (!safe || attempt >= 2 || !transient.has(code) || signal.aborted) stop(code);
      const retryAfter = response?.headers.get('Retry-After');
      const seconds = retryAfter === null || retryAfter === undefined ? 0 : Number(retryAfter);
      if (!Number.isFinite(seconds) || seconds > 2) stop(code);
      await new Promise(resolve => setTimeout(resolve, Math.max(200 * 2 ** attempt, seconds * 1000)));
    }
  }

  async function json(path, token, epoch, signal, options, refs) {
    const response = await send(path, token, epoch, signal, options, refs);
    const bytes = await bounded(response, 65536);
    try { return JSON.parse(new TextDecoder().decode(bytes)); }
    catch { stop('GOOGLE_RESPONSE_INVALID'); }
  }

  async function browserGrant(interactive) {
    const grant = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(issue('GOOGLE_AUTH_TIMEOUT')), interactive ? 120000 : 4000);
      Promise.resolve().then(() => identity.getAuthToken({ interactive, scopes: [scope], enableGranularPermissions: true }))
        .then(resolve, error => {
          // Translate Chrome's diagnostic without retaining its raw text.
          const message = error?.message ?? '';
          reject(issue(/not signed in|sign in to chrome/iu.test(message) ? 'GOOGLE_CHROME_SIGN_IN' :
            /invalid.client|bad client/iu.test(message) ? 'GOOGLE_CLIENT_REJECTED' :
            /cancel|did not approve/iu.test(message) ? 'GOOGLE_CONSENT_CANCELLED' : 'GOOGLE_AUTH_REQUIRED'));
        }).finally(() => clearTimeout(timer));
    });
    // Regular accepts the Chrome callback string and the modern TokenDetails.
    const token = typeof grant === 'string' ? grant : grant?.token;
    if (!token) stop('GOOGLE_AUTH_REQUIRED');
    if (typeof grant !== 'string' && Array.isArray(grant.grantedScopes) && !grant.grantedScopes.includes(scope)) stop('GOOGLE_SCOPE_REQUIRED');
    return token;
  }

  async function auth(interactive, expected, epoch) {
    if (!registered) stop('GOOGLE_REGISTRATION_REQUIRED');
    // Regular googleToken reuses a verified, memory-only grant. Chrome can
    // temporarily miss its own cache immediately after interactive consent.
    let token = current?.token;
    if (!token) {
      try { token = await browserGrant(interactive); }
      catch (error) {
        if (error.code !== 'GOOGLE_AUTH_REQUIRED' || interactive) throw error;
        await new Promise(resolve => setTimeout(resolve, 300));
        assertEpoch(epoch);
        token = await browserGrant(false);
      }
    }
    assertEpoch(epoch);
    const signal = AbortSignal.timeout(12000);
    const probe = () => json('/drive/v3/about?fields=user(permissionId)', token, epoch, signal)
      .catch(error => {
        if (error.code === 'GOOGLE_OBJECT_NOT_FOUND') stop('GOOGLE_ABOUT_NOT_FOUND');
        throw error;
      });
    let data;
    try { data = await probe(); }
    catch (error) {
      if (error.code !== 'GOOGLE_TOKEN_EXPIRED') throw error;
      emit('google','auth',{provider:'google',state:'renewal',code:error.code});
      await identity.removeCachedAuthToken({ token }).catch(() => {});
      assertEpoch(epoch);
      token = await browserGrant(false);
      data = await probe();
      emit('google','auth',{provider:'google',state:'renewed'});
    }
    assertEpoch(epoch);
    const accountId = data.user?.permissionId;
    if (!isId(accountId)) stop('GOOGLE_ACTOR_UNVERIFIED');
    if (expected && expected !== accountId) {
      invalidate();
      stop('GOOGLE_AUTH_CHANGED');
    }
    if (current) current.token = token;
    return { token, accountId, signal };
  }

  function readiness() {
    if (!current) return {};
    const { accountId, folder, epoch } = current;
    return {
      'general-cloud': { accountId, parentId: 'root', epoch },
      ...(folder && { 'redown-folder': { accountId, parentId: folder, epoch } })
    };
  }

  function status() {
    return { state: !registered ? 'unregistered' : current ? 'connected' : connecting ? 'connecting' : 'disconnected',
      folderReady: Boolean(current?.folder), folderPending: Boolean(folderWork), folderError, connectionError, ...(authFailure && {authFailure}) };
  }

  function invalidate() {
    generation++;
    current = undefined;
    folderWork = undefined;
    changed();
  }

  function connect(interactive = true) {
    if (!registered) return Promise.reject(issue('GOOGLE_REGISTRATION_REQUIRED'));
    if (disconnecting) return Promise.reject(issue('GOOGLE_CONNECT_BUSY'));
    if (connecting) {
      if (interactive && !connectingInteractive) return connecting.catch(() => {}).then(() => current ? status() : connect());
      return connecting;
    }
    emit('google','auth',{provider:'google',state:interactive?'interactive':'restore'});
    connectingInteractive = interactive;
    connecting = (async () => {
      const operation = ++generation;
      const saved = interactive ? null : (await storage.get(connectionKey))[connectionKey];
      if (!interactive && !saved?.accountId) return status();
      current = undefined;
      folderError = undefined;
      connectionError = undefined;
      authFailure = undefined;
      const { token, accountId } = await auth(interactive, interactive ? null : saved.accountId, operation);
      assertEpoch(operation);
      const epoch = interactive ? crypto.randomUUID() : saved.epoch;
      if (typeof epoch !== 'string' || !/^[a-f0-9-]{36}$/u.test(epoch)) stop('GOOGLE_AUTH_CHANGED');
      if (interactive) await persist(connectionKey, { accountId, epoch });
      assertEpoch(operation);
      current = { accountId, epoch, token };
      return status();
    })().catch(error => {
      connectionError = error.code ?? 'GOOGLE_AUTH_REQUIRED';
      throw error;
    }).finally(() => { connecting = undefined; connectingInteractive = undefined;
      emit('google','auth',{provider:'google',state:status().state,code:connectionError}); changed(); });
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
      authFailure = undefined;
      invalidate();
      await suspended?.catch(() => {});
      await persist(connectionKey, null);
      connectionError = undefined;
      authFailure = undefined;
      if (token) await identity.removeCachedAuthToken({ token }).catch(() => {});
      return status();
    })().finally(() => { disconnecting = undefined; });
    return disconnecting;
  }

  // Regular findDriveFolder / reserveDriveId / createDriveFolder. The list
  // scopes discovery to My Drive. Metadata returns a real ID, never the alias.
  const folderFields = 'id,name,mimeType,parents,trashed,appProperties,capabilities(canAddChildren)';
  function writable(folder) {
    return isId(folder?.id) && folder.trashed === false && folder.mimeType === folderType &&
      folder.capabilities?.canAddChildren === true && folderMarkers.some(({ name, key, value }) =>
        folder.name === name && folder.appProperties?.[key] === value);
  }

  async function lookup(id, { token, signal }, epoch) {
    try {
      const folder = await json(files + '/' + encodeURIComponent(id) + '?fields=' + folderFields, token, epoch, signal);
      if (folder.id !== id) stop('GOOGLE_FOLDER_UNVERIFIED');
      return folder;
    } catch (error) {
      if (error.code === 'GOOGLE_OBJECT_NOT_FOUND') return null;
      throw error;
    }
  }

  async function managedFolders({token,signal},epoch) {
    const markers = folderMarkers.map(({ name, key, value }) =>
      `(name = '${name}' and appProperties has { key='${key}' and value='${value}' })`);
    const query = new URLSearchParams({ spaces: 'drive', corpora: 'user', pageSize: '100',
      q: `'root' in parents and trashed = false and mimeType = '${folderType}' and (${markers.join(' or ')})`,
      fields: 'nextPageToken,incompleteSearch,files(' + folderFields + ')' });
    const result = await json(files + '?' + query, token, epoch, signal);
    if (!Array.isArray(result.files) || result.nextPageToken || result.incompleteSearch) stop('GOOGLE_FOLDER_AMBIGUOUS');
    return result.files;
  }

  async function resolveFolder(entry, grant, epoch) {
    const { token, signal } = grant;
    const prior = (await storage.get(foldersKey))[foldersKey] ?? {};
    const known = prior[entry.accountId];
    const direct = isId(known?.id) ? await lookup(known.id, grant, epoch) : null;
    if (direct && !direct.trashed && !writable(direct)) stop('GOOGLE_FOLDER_UNVERIFIED');
    if (writable(direct) && known.parent && direct.parents?.includes(known.parent)) return direct.id;

    const result = {files:await managedFolders(grant,epoch)};
    const match = result.files.find(folder => folder.id === direct?.id);
    if (!match && result.files.length > 1) stop('GOOGLE_FOLDER_AMBIGUOUS');
    if (writable(direct) && !match && !known.pending) stop('GOOGLE_FOLDER_UNVERIFIED');
    let folder = match ?? result.files[0];
    if (folder) {
      if (!isId(folder.id)) stop('GOOGLE_FOLDER_UNVERIFIED');
      if (!writable(folder)) folder = await lookup(folder.id, grant, epoch);
    } else if (writable(direct)) {
      folder = direct; // delayed listing after a previously interrupted creation
    } else {
      // Reserve before POST. Retry an interrupted reservation with the same ID.
      const id = known?.pending && isId(known.id) && !direct ? known.id :
        (await json(files + '/generateIds?count=1&space=drive&type=files', token, epoch, signal)).ids?.[0];
      if (!isId(id)) stop('GOOGLE_FOLDER_UNVERIFIED');
      assertEpoch(epoch);
      await persist(foldersKey, { ...prior, [entry.accountId]: { id, pending: true } });
      try {
        const created = await json(files + '?fields=id', token, epoch, signal, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id, name: regularFolder.name, mimeType: folderType, parents: ['root'],
            appProperties: { [regularFolder.key]: regularFolder.value } })
        });
        if (created.id !== id) stop('GOOGLE_FOLDER_UNVERIFIED');
      } catch (error) {
        if (!['GOOGLE_OBJECT_CONFLICT', 'GOOGLE_NETWORK', 'GOOGLE_PROVIDER_UNAVAILABLE'].includes(error.code)) throw error;
      }
      folder = await lookup(id, grant, epoch);
    }
    if (!writable(folder)) stop('GOOGLE_FOLDER_UNVERIFIED');
    assertEpoch(epoch);
    const parent = folder.parents?.[0];
    await persist(foldersKey, { ...prior, [entry.accountId]: { id: folder.id, ...(parent && { parent }) } });
    return folder.id;
  }

  async function authorized(entry, epoch) {
    try { return await auth(false, entry.accountId, epoch); }
    catch (error) {
      if (epoch === generation && ['GOOGLE_AUTH_REQUIRED', 'GOOGLE_CHROME_SIGN_IN', 'GOOGLE_SCOPE_REQUIRED', 'GOOGLE_TOKEN_EXPIRED'].includes(error.code)) {
        connectionError = error.code;
        invalidate();
      }
      throw error;
    }
  }

  function prepareFolder(grant) {
    if (folderWork) return folderWork;
    const entry = current;
    const epoch = generation;
    folderError = undefined;
    const work = (async () => {
      if (!entry) stop('GOOGLE_AUTH_REQUIRED');
      const id = await resolveFolder(entry, grant ?? await authorized(entry, epoch), epoch);
      assertEpoch(epoch);
      entry.folder = id;
    })().catch(error => {
      if (epoch === generation && current) {
        folderError = error.code ?? 'GOOGLE_FOLDER_UNVERIFIED';
        if (!transient.has(folderError)) delete current.folder;
      }
      throw error;
    }).finally(() => {
      if (folderWork === work) {
        emit('google','folder',{provider:'google',state:entry?.folder?'ready':'unavailable',code:folderError});
        folderWork = undefined; changed(); }
    }).then(status);
    folderWork = work;
    changed();
    return work;
  }

  async function context(target) {
    const entry = current;
    const epoch = generation;
    if (!entry || target?.accountId !== entry.accountId || target.epoch !== entry.epoch) stop('GOOGLE_AUTH_CHANGED');
    const grant = await authorized(entry, epoch);
    assertEpoch(epoch);
    return { ...grant, epoch, signal: AbortSignal.timeout(25000) };
  }

  function publicationRefs(output) {
    return {outputId:output.id,operationId:output.id.replace(/-\d+$/,'')};
  }
  async function verify(target, output, objectId, grant) {
    const { token, epoch, signal } = grant;
    if (!objectId) {
      const query = new URLSearchParams({
        q: `'${target.parentId}' in parents and trashed = false and appProperties has { key='redownOutput' and value='${output.id}' }`,
        pageSize: '2', fields: 'nextPageToken,incompleteSearch,files(id)'
      });
      const search = await json(files + '?' + query, token, epoch, signal, undefined, publicationRefs(output));
      if (search.files?.length !== 1 || search.nextPageToken || search.incompleteSearch) stop('GOOGLE_EVIDENCE_UNAVAILABLE');
      objectId = search.files[0].id;
    }
    if (!isId(objectId)) stop('GOOGLE_EVIDENCE_UNAVAILABLE');
    const resource = files + '/' + objectId;
    const data = await json(resource + '?fields=id,name,size,parents,trashed,sha256Checksum,appProperties', token, epoch, signal, undefined, publicationRefs(output));
    if (data.id !== objectId || data.name !== output.filename || data.size !== String(output.bytes) || data.trashed !== false ||
        (target.parentId !== 'root' && !data.parents?.includes(target.parentId)) || data.appProperties?.redownOutput !== output.id) stop('GOOGLE_OBJECT_MISMATCH');
    let evidence = 'provider-checksum';
    if (data.sha256Checksum == null) {
      const response = await send(resource + '?alt=media', token, epoch, signal, undefined, publicationRefs(output));
      const bytes = await bounded(response, output.bytes);
      if (bytes.length !== output.bytes || await sha256(bytes) !== output.sha256) stop('GOOGLE_BYTES_MISMATCH');
      evidence = 'provider-content-readback';
    } else if (typeof data.sha256Checksum !== 'string' || data.sha256Checksum.toLowerCase() !== output.sha256) {
      stop('GOOGLE_BYTES_MISMATCH');
    }
    assertEpoch(epoch);
    emit('google','verified',{...publicationRefs(output),provider:'google',objectId,
      parentId:data.parents?.length===1?data.parents[0]:null,proof:evidence,sha256:output.sha256,bytes:output.bytes});
    return { objectId, evidence };
  }

  async function publish(output, bytes, checkpoint) {
    let target = output.authority;
    if (!/^[a-z0-9-]{1,80}$/u.test(output.id) || !(bytes instanceof Uint8Array) ||
        bytes.length !== output.bytes || bytes.length > byteLimit || !bytes.length) stop('GOOGLE_INTENT_INVALID');
    const grant = await context(target);
    const { token, epoch, signal } = grant;
    // Re-check the managed destination on this click. A trashed folder can
    // be replaced before submission, but never redirect a save to General.
    const managed = output.position === 'redown-folder' || (!output.position && target.parentId !== 'root');
    if (!managed && target.parentId !== 'root') stop('GOOGLE_INTENT_INVALID');
    if (managed) {
      await prepareFolder(grant);
      assertEpoch(epoch);
      target = readiness()['redown-folder'];
    }
    const startSession = () => send(upload + '?uploadType=resumable&fields=id', token, epoch, signal, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Upload-Content-Type': output.mime,
        'X-Upload-Content-Length': String(output.bytes) },
      body: JSON.stringify({ name: output.filename, mimeType: output.mime, parents: [target.parentId],
        appProperties: { redownOutput: output.id } })
    }, publicationRefs(output));
    let session;
    try { session = await startSession(); }
    catch (error) {
      // The folder may have vanished between lookup and initiation. Only
      // retry a rejected session, never a possibly committed byte PUT.
      if (target.parentId === 'root' || error.code !== 'GOOGLE_OBJECT_NOT_FOUND') throw error;
      await prepareFolder(grant);
      assertEpoch(epoch);
      const replacement = readiness()['redown-folder'];
      if (replacement.parentId === target.parentId) throw error;
      target = replacement;
      session = await startSession();
    }
    let url;
    try { url = endpoint(session.headers.get('location')); }
    finally { await session.body?.cancel().catch(() => {}); }
    await checkpoint({ providerStage: 'submitted', authority: target });
    const result = await json(url, token, epoch, signal, {
      method: 'PUT', body: bytes, headers: { 'Content-Type': output.mime, 'Content-Range': `bytes 0-${output.bytes - 1}/${output.bytes}` }
    }, publicationRefs(output));
    if (!isId(result.id)) stop('GOOGLE_ACK_UNAVAILABLE');
    await checkpoint({ providerStage: 'acknowledged', objectId: result.id });
    return verify(target, output, result.id, grant);
  }

  async function reconcile(output) {
    // Older receipts contain a concrete root ID. Never rewrite their evidence.
    const target = output.authority;
    if (!isId(target?.parentId) || !/^[a-z0-9-]+$/u.test(output.id)) stop('GOOGLE_INTENT_INVALID');
    return verify(target, output, output.objectId, await context(target));
  }

  async function replica(free) {
    // Folder ambiguity belongs to the save destination resolver. For RData
    // only, inspect already-authorized, app-marked root folders to recover a
    // unique existing ledger; do not select a new save destination or create
    // another ledger in an ambiguous folder set.
    let ambiguous = false;
    if (!current?.folder) {
      try { await prepareFolder(); }
      catch (error) {
        if (error.code !== 'GOOGLE_FOLDER_AMBIGUOUS') throw error;
        ambiguous = true;
      }
    }
    const target = readiness()[ambiguous?'general-cloud':'redown-folder'];
    const grant = await context(target);
    const {token,epoch,signal} = grant;
    const key = 'google:'+target.accountId;
    async function inspect(parent,listed) {
      const folder = await lookup(parent,grant,epoch);
      if (!writable(folder) || (listed &&
          (listed.parents?.length!==1 || folder.parents?.length!==1 ||
           listed.parents[0]!==folder.parents[0]))) stop('GOOGLE_FOLDER_UNVERIFIED');
      return driveReplica(key,parent,async (path,options) => {
        await free();
        assertEpoch(epoch);
        if (current?.accountId !== target.accountId ||
            (!ambiguous && current.folder !== parent)) stop('GOOGLE_FOLDER_UNVERIFIED');
        return send(path,token,epoch,signal,options);
      });
    }
    if (!ambiguous) return inspect(target.parentId);
    const folders = await managedFolders(grant,epoch);
    // The original folder listing caps the search. A missing/invalid folder,
    // incomplete listing or duplicate ledger is not evidence of absence.
    if (folders.length < 2 || folders.length > 8 ||
        new Set(folders.map(f=>f.id)).size !== folders.length ||
        folders.some(f=>!writable(f))) stop('GOOGLE_FOLDER_AMBIGUOUS');
    const copies = [];
    for (const folder of folders) {
      const copy = await inspect(folder.id,folder);
      if (copy.bytes) copies.push(copy);
    }
    if (copies.length !== 1) stop('GOOGLE_FOLDER_AMBIGUOUS');
    return copies[0];
  }

  return { replica, connect, restore, disconnect, invalidate, prepareFolder, publish, reconcile, readiness, status };
}
