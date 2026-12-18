// Base V4 src/basic/lib/auth.js, narrowed to the registered Dropbox public client.
import { equalData, issue } from './contract.mjs';
import { createAdapters, dropboxHash } from './dropbox-upload.mjs';

export const clientId = 'h0mbahfonf0zkul';
export const scopes = ['account_info.read', 'files.metadata.read', 'files.content.write'];
const key = 'redown-mini.dropbox.connection.v1';
const origin = 'https://api.dropboxapi.com';
const stop = code => { throw issue(code); };
const b64 = (value) =>
  btoa(String.fromCharCode(...new Uint8Array(value)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

async function pkce(identity, extensionId) {
  if (!identity?.getRedirectURL || !identity.launchWebAuthFlow) stop('DROPBOX_BROWSER_UNSUPPORTED');
  const redirect = identity.getRedirectURL('dropbox');
  if (redirect !== 'https://' + extensionId + '.chromiumapp.org/dropbox') stop('DROPBOX_CONFIG_REQUIRED');
  const nonce = b64(crypto.getRandomValues(new Uint8Array(32)));
  const verifier = b64(crypto.getRandomValues(new Uint8Array(32)));
  const challenge = b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
  const authorize = new URL('https://www.dropbox.com/oauth2/authorize');
  authorize.search = new URLSearchParams({
    client_id: clientId, response_type: 'code', redirect_uri: redirect,
    code_challenge: challenge, code_challenge_method: 'S256', state: nonce,
    scope: scopes.join(' '), token_access_type: 'offline'
  });
  let response, timeout;
  try {
    response = await Promise.race([
      identity.launchWebAuthFlow({url: authorize.href, interactive: true}),
      new Promise((_,reject) => { timeout = setTimeout(() => reject(issue('DROPBOX_LOGIN_TIMEOUT')), 600000); })
    ]);
  } catch (error) {
    if (error.code === 'DROPBOX_LOGIN_TIMEOUT') throw error;
    stop(/cancel|closed|did not approve/i.test(error.message) ? 'DROPBOX_CANCELLED' : 'DROPBOX_WINDOW_FAILED');
  } finally { clearTimeout(timeout); }
  let callback;
  try { callback = new URL(response); } catch { stop('DROPBOX_CALLBACK_INVALID'); }
  const params = callback.searchParams;
  if (callback.origin + callback.pathname !== redirect || callback.hash || callback.username || callback.password ||
      params.getAll('state').length !== 1 || params.get('state') !== nonce) stop('DROPBOX_CALLBACK_INVALID');
  if (params.has('error')) stop(params.get('error') === 'access_denied' ? 'DROPBOX_CANCELLED' : 'DROPBOX_CONFIG_REQUIRED');
  if (params.getAll('code').length !== 1 || !params.get('code')) stop('DROPBOX_CALLBACK_INVALID');
  return {grant_type: 'authorization_code', code: params.get('code'), code_verifier: verifier, redirect_uri: redirect};
}

export function createDropbox({ identity, extensionId, storage, request = fetch, changed = () => {}, emit = () => {} }) {
  let current, folder, login, checking, preparing, connectionError, folderError;
  let generation = 0;
  let writes = Promise.resolve();
  const ensure = ticket => { if (ticket !== generation) stop('DROPBOX_AUTH_CHANGED'); };
  const secured = async () => storage.setAccessLevel({accessLevel:'TRUSTED_CONTEXTS'});
  function persist(record, ticket) {
    const work = writes.then(async () => {
      await secured();
      ensure(ticket);
      await storage.set({[key]:record});
      if (!equalData((await storage.get(key))[key], record)) stop('DROPBOX_STORAGE_FAILED');
      ensure(ticket);
    });
    writes = work.catch(() => {});
    return work;
  }

  async function http(path, options) {
    let response;
    try {
      response = await request(origin + path, {method:'POST', credentials:'omit', redirect:'error',
        referrerPolicy:'no-referrer', signal:AbortSignal.timeout(20000), ...options});
    } catch { stop('DROPBOX_NETWORK'); }
    emit('dropbox','api',{provider:'dropbox', api:path.slice(1).replaceAll('/','.'), http:response.status});
    if (response.status === 429) stop('PROVIDER_RATE_LIMIT');
    if (response.status >= 500) stop('DROPBOX_NETWORK');
    if (path !== '/oauth2/token' && response.status === 401) stop('DROPBOX_TOKEN_EXPIRED');
    return response;
  }

  async function exchange(parameters, prior) {
    const response = await http('/oauth2/token', {body:new URLSearchParams({client_id:clientId,...parameters})});
    const data = await response.json().catch(() => stop('DROPBOX_RESPONSE_INVALID'));
    if (data?.error === 'invalid_client') stop('DROPBOX_CONFIG_REQUIRED');
    if (data?.error === 'invalid_grant') stop('DROPBOX_RECONNECT');
    const refreshToken = data?.refresh_token || prior?.refreshToken;
    if (!response.ok || typeof data?.access_token !== 'string' || !data.access_token ||
        typeof refreshToken !== 'string' || !refreshToken || !Number.isFinite(data.expires_in) ||
        data.expires_in <= 0) stop('DROPBOX_TOKEN_REJECTED');
    const granted = typeof data.scope === 'string' ? data.scope.split(/\s+/u) : prior?.scopes;
    if (!scopes.every(s => granted?.includes(s))) stop('DROPBOX_SCOPE_REQUIRED');
    return {accessToken:data.access_token, refreshToken, expiresAt:Date.now()+1000*data.expires_in,
      scopes:granted, accountId:data.account_id ?? prior?.accountId};
  }

  async function probe(record, expected) {
    const headers = {Authorization:'Bearer '+record.accessToken, 'Content-Type':'application/json'};
    const response = await http('/2/users/get_current_account',{headers,body:'null'});
    if (!response.ok) stop('DROPBOX_ACCOUNT_UNAVAILABLE');
    const data = await response.json().catch(() => stop('DROPBOX_RESPONSE_INVALID'));
    const accountId = data?.account_id, rootId = data?.root_info?.home_namespace_id;
    if (typeof accountId !== 'string' || !accountId || typeof rootId !== 'string' ||
        !/^\d+$/u.test(rootId)) stop('DROPBOX_RESPONSE_INVALID');
    if ((record.accountId && record.accountId !== accountId) ||
        (expected && (expected.accountId !== accountId || expected.rootId !== rootId))) stop('DROPBOX_AUTH_CHANGED');
    const root = await http('/2/files/list_folder', {headers:{...headers,'Dropbox-API-Path-Root':'{".tag":"home"}'},
      body:'{"path":"","limit":1}'});
    if (!root.ok) stop('DROPBOX_ROOT_UNAVAILABLE');
    await root.body?.cancel().catch(() => {});
    return {...record, accountId, rootId, label:String(data.email || data.name?.display_name || accountId).slice(0,160)};
  }

  async function authorize(ticket, interactive) {
    try {
      await secured();
      await writes;
      const saved = (await storage.get(key))[key];
      ensure(ticket);
      let record;
      if (interactive) {
        const code = await pkce(identity, extensionId);
        ensure(ticket);
        record = await probe(await exchange(code), saved);
        record.epoch = crypto.randomUUID();
      } else {
        if (!saved) { current = folder = null; return; }
        if (!saved.refreshToken || !saved.accountId || !saved.rootId || !saved.epoch) stop('DROPBOX_RECONNECT');
        record = saved;
        let renewed = false;
        async function renew() {
          const grant = await exchange({grant_type:'refresh_token',refresh_token:saved.refreshToken}, saved);
          if (grant.accountId !== saved.accountId) stop('DROPBOX_AUTH_CHANGED');
          record = {...saved,...grant};
          await persist(record,ticket);
          renewed = true;
        }
        if (!saved.accessToken || !(saved.expiresAt > Date.now()+60000)) await renew();
        try { record = await probe(record, saved); }
        catch (error) {
          if (renewed || error.code !== 'DROPBOX_TOKEN_EXPIRED') throw error;
          await renew();
          record = await probe(record, saved);
        }
      }
      ensure(ticket);
      if (!equalData(record,saved)) await persist(record,ticket);
      ensure(ticket);
      current = record;
      connectionError = null;
      return record;
    } catch (error) {
      ensure(ticket);
      current = folder = null;
      connectionError = error.code || 'DROPBOX_STORAGE_FAILED';
      throw issue(connectionError);
    }
  }

  function verify() {
    if (login) return login;
    if (!checking) {
      const ticket = generation;
      checking = authorize(ticket,false).finally(() => {
        if (ticket === generation) { checking = null; changed(); }
      });
    }
    return checking;
  }
  function connect() {
    if (login) return login.then(status);
    const ticket = ++generation;
    current = folder = preparing = checking = folderError = connectionError = null;
    login = authorize(ticket,true).finally(() => {
      if (ticket === generation) { login = null; changed(); }
    });
    changed();
    return login.then(status);
  }
  async function disconnect() {
    const ticket = ++generation;
    current = folder = preparing = checking = login = folderError = connectionError = null;
    changed();
    await persist(null,ticket);
    return status();
  }
  function readiness() {
    if (!current) return {};
    const {accountId,rootId,epoch} = current;
    return {'dropbox-root':{accountId,rootId,epoch,parentId:rootId},
      ...(folder && {'dropbox-folder':{accountId,rootId,epoch,parentId:folder.id}})};
  }
  function status() {
    return {state:login?'connecting':current?'connected':'disconnected', label:current?.label,
      folderReady:!!folder, folderPending:!!preparing, connectionError, folderError};
  }
  async function restore() {
    if (!current || current.expiresAt <= Date.now()+60000) await verify();
    return readiness();
  }

  const adapters = createAdapters({fetch:async (url,options) => {
    const response = await request(url,options);
    emit('dropbox','api',{provider:'dropbox',api:new URL(url).pathname.slice(1).replaceAll('/','.'),http:response.status});
    return response;
  }});
  function prepareFolder(verified) {
    if (preparing) return preparing;
    const ticket = generation;
    preparing = (async () => {
      const grant = verified ?? await verify();
      ensure(ticket);
      if (!grant) stop('DROPBOX_RECONNECT');
      const args = {token:grant.accessToken};
      let found = await adapters.findDropboxFolder(args);
      let createdHere = false;
      if (!found) {
        ensure(ticket);
        let created;
        try { created = await adapters.createDropboxFolder(args); createdHere = true; }
        catch (error) {
          if (!error.uncertain || error.httpStatus === 429) throw error;
        }
        found = await adapters.findDropboxFolder(args);
        if (!found || (created && found.id !== created.id)) stop('REDOWN_FOLDER_UNVERIFIED');
      }
      ensure(ticket);
      folder = found;
      folderError = null;
      return {...found, createdHere};
    })().catch(error => {
      ensure(ticket);
      folder = null;
      folderError = error.code || 'REDOWN_FOLDER_UNVERIFIED';
      throw issue(folderError);
    }).finally(() => {
      if (ticket === generation) { preparing = null; changed(); }
    });
    changed();
    return preparing;
  }

  async function transfer(output, bytes, checkpoint) {
    const ticket = generation;
    const grant = await verify();
    const authority = output.authority;
    ensure(ticket);
    if (!grant || grant.accountId !== authority?.accountId || grant.rootId !== authority.rootId ||
        (bytes && grant.epoch !== authority.epoch)) stop('DROPBOX_AUTH_CHANGED');
    const managed = output.position === 'dropbox-folder';
    if (!managed && (output.position !== 'dropbox-root' || authority.parentId !== grant.rootId)) stop('DROPBOX_DESTINATION_UNAVAILABLE');
    const resolved = managed && bytes ? await prepareFolder(grant) : null;
    const parentId = resolved?.id ?? authority.parentId;
    if (!parentId || (managed && !resolved?.createdHere && authority.parentId && authority.parentId !== parentId)) stop('REDOWN_FOLDER_UNVERIFIED');
    const destination = {location:output.position, ...(managed && {folderId:parentId})};
    const evidence = {byteLength:output.bytes, dropboxContentHash:bytes ? await dropboxHash(bytes) : output.dropboxContentHash};
    ensure(ticket);
    const args = {token:grant.accessToken, filename:output.filename, destination, evidence};
    const proof = bytes ? await adapters.dropbox({...args,bytes,
      beforeCommit:async () => {
        ensure(ticket);
        await checkpoint({providerStage:'submitted', authority:{...authority,parentId}, dropboxContentHash:evidence.dropboxContentHash});
        ensure(ticket);
      },
      onAcknowledged:acknowledgement => checkpoint({providerStage:'acknowledged', acknowledgement})
    }) : await adapters.reconcileDropbox({...args,acknowledgement:output.acknowledgement});
    return {objectId:proof.id, rev:proof.rev, dropboxContentHash:proof.contentHash, observedPath:proof.path ?? ((managed ? '/redown/' : '/') + proof.name),
      observedBasename:proof.name, observedSize:proof.size, targetMatches:true, evidence:'provider-checksum'};
  }
  return {status,readiness,connect,disconnect,restore,prepareFolder,publish:transfer,reconcile:output=>transfer(output)};
}
