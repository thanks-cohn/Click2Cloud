// Base V4 src/basic/lib/auth.js, narrowed to the registered OneDrive public client.
import { equalData, issue } from './contract.mjs';
import { createGraph, validId } from './onedrive-upload.mjs';

export const clientId = 'a8e034a8-6462-4022-b3f3-a79ffb6b1b84';
export const scopes = ['Files.ReadWrite','User.Read','offline_access'];
const key = 'redown-mini.onedrive.connection.v1';
const loginBase = 'https://login.microsoftonline.com/common/oauth2/v2.0/';
const normalize = scope => scope.toLowerCase().replace(/^https:\/\/graph\.microsoft\.com\//u, '');
const stop = code => { throw issue(code); };
const b64 = (value) =>
  btoa(String.fromCharCode(...new Uint8Array(value)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

async function pkce(identity, extensionId) {
  if (!identity?.getRedirectURL || !identity.launchWebAuthFlow) stop('ONEDRIVE_BROWSER_UNSUPPORTED');
  const redirect = identity.getRedirectURL('onedrive');
  if (extensionId !== 'ajppphdiamdobknpamcheohmdbdbeoal' || redirect !== 'https://' + extensionId + '.chromiumapp.org/onedrive') stop('ONEDRIVE_CONFIG_REQUIRED');
  const nonce = b64(crypto.getRandomValues(new Uint8Array(32)));
  const verifier = b64(crypto.getRandomValues(new Uint8Array(32)));
  const challenge = b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
  const authorize = new URL(loginBase + 'authorize');
  authorize.search = new URLSearchParams({
    client_id: clientId, response_type: 'code', redirect_uri: redirect,
    code_challenge: challenge, code_challenge_method: 'S256', state: nonce,
    scope: scopes.join(' '), prompt:'select_account', response_mode:'query'
  });
  let response, timeout;
  try {
    response = await Promise.race([
      identity.launchWebAuthFlow({url: authorize.href, interactive: true}),
      new Promise((_,reject) => { timeout = setTimeout(() => reject(issue('ONEDRIVE_LOGIN_TIMEOUT')), 600000); })
    ]);
  } catch (error) {
    if (error.code === 'ONEDRIVE_LOGIN_TIMEOUT') throw error;
    stop(/cancel|closed|did not approve/i.test(error.message) ? 'ONEDRIVE_CANCELLED' : 'ONEDRIVE_WINDOW_FAILED');
  } finally { clearTimeout(timeout); }
  let callback;
  try { callback = new URL(response); } catch { stop('ONEDRIVE_CALLBACK_INVALID'); }
  const params = callback.searchParams;
  if (callback.origin + callback.pathname !== redirect || callback.hash || callback.username || callback.password ||
      params.getAll('state').length !== 1 || params.get('state') !== nonce) stop('ONEDRIVE_CALLBACK_INVALID');
  if (params.has('error')) stop(params.get('error') === 'access_denied' ? 'ONEDRIVE_CANCELLED' : 'ONEDRIVE_CONFIG_REQUIRED');
  if (params.getAll('code').length !== 1 || !params.get('code')) stop('ONEDRIVE_CALLBACK_INVALID');
  return {grant_type: 'authorization_code', code: params.get('code'), code_verifier: verifier, redirect_uri: redirect};
}

export function createOneDrive({ identity, extensionId, storage, request = fetch, changed = () => {}, emit = () => {} }) {
  let current, folder, login, checking, preparing, connectionError, folderError;
  let generation = 0;
  let writes = Promise.resolve();
  const ensure = ticket => { if (ticket !== generation) stop('ONEDRIVE_AUTH_CHANGED'); };
  const secured = async () => storage.setAccessLevel({accessLevel:'TRUSTED_CONTEXTS'});
  function persist(record, ticket) {
    const work = writes.then(async () => {
      await secured();
      ensure(ticket);
      await storage.set({[key]:record});
      if (!equalData((await storage.get(key))[key], record)) stop('ONEDRIVE_STORAGE_FAILED');
      ensure(ticket);
    });
    writes = work.catch(() => {});
    return work;
  }

  const graph = createGraph({request,emit});
  async function exchange(parameters, prior) {
    let response;
    try {
      response = await request(loginBase+'token', {method:'POST', credentials:'omit', redirect:'error',
        referrerPolicy:'no-referrer', signal:AbortSignal.timeout(20000),
        body:new URLSearchParams({client_id:clientId,scope:scopes.join(' '),...parameters})});
    } catch { stop('ONEDRIVE_NETWORK'); }
    emit('onedrive','api',{provider:'onedrive',api:'oauth.token',http:response.status});
    if (response.status === 429) stop('PROVIDER_RATE_LIMIT');
    if (response.status >= 500) stop('ONEDRIVE_NETWORK');
    const data = await response.json().catch(() => stop('ONEDRIVE_RESPONSE_INVALID'));
    if (['invalid_client','unauthorized_client','invalid_scope','invalid_request'].includes(data?.error) ||
        data?.error_codes?.some?.(n => [50011,700016,7000218,9002326,9002327].includes(n))) stop('ONEDRIVE_CONFIG_REQUIRED');
    if (['invalid_grant','interaction_required'].includes(data?.error)) stop('ONEDRIVE_RECONNECT');
    const refreshToken = data?.refresh_token || prior?.refreshToken;
    if (!response.ok || typeof data?.access_token !== 'string' || !data.access_token ||
        typeof refreshToken !== 'string' || !refreshToken || !Number.isFinite(data.expires_in) ||
        data.expires_in <= 0 || String(data.token_type).toLowerCase() !== 'bearer') stop('ONEDRIVE_TOKEN_REJECTED');
    const granted = typeof data.scope === 'string' ? data.scope.split(/\s+/u).map(normalize) : prior?.scopes;
    if (!scopes.filter(s => s !== 'offline_access').every(s => granted?.includes(normalize(s)))) stop('ONEDRIVE_SCOPE_REQUIRED');
    return {accessToken:data.access_token, refreshToken, expiresAt:Date.now()+1000*data.expires_in, scopes:granted};
  }

  async function probe(record, expected) {
    const {user,drive,root} = await graph.probe(record.accessToken);
    const accountId=user?.id, driveId=drive?.id, rootId=root?.id;
    if (![accountId,driveId,rootId].every(validId) || !root.folder || root.deleted || root.remoteItem ||
        (root.parentReference?.driveId && root.parentReference.driveId !== driveId)) stop('ONEDRIVE_ROOT_UNAVAILABLE');
    if (expected && (expected.accountId !== accountId || expected.driveId !== driveId || expected.rootId !== rootId))
      stop('ONEDRIVE_AUTH_CHANGED');
    return {...record, accountId, driveId, rootId, label:String(user.mail || user.userPrincipalName || user.displayName || accountId).slice(0,160)};
  }

  async function authorize(ticket, interactive, rejected) {
    try {
      await secured();
      await writes;
      const saved = (await storage.get(key))[key];
      ensure(ticket);
      let record;
      if (interactive) {
        const code = await pkce(identity, extensionId);
        ensure(ticket);
        const grant = await exchange(code);
        ensure(ticket);
        record = await probe(grant, saved);
        record.epoch = crypto.randomUUID();
      } else {
        if (!saved) { current = folder = null; return; }
        if (!saved.refreshToken || !saved.accountId || !saved.driveId || !saved.rootId || !saved.epoch) stop('ONEDRIVE_RECONNECT');
        record = saved;
        let renewed = false;
        async function renew() {
          ensure(ticket);
          const grant = await exchange({grant_type:'refresh_token',refresh_token:saved.refreshToken}, saved);
          record = {...saved,...grant};
          await persist(record,ticket);
          renewed = true;
        }
        if (saved.accessToken === rejected || !saved.accessToken || !(saved.expiresAt > Date.now()+60000)) await renew();
        try { record = await probe(record, saved); }
        catch (error) {
          if (renewed || error.code !== 'ONEDRIVE_TOKEN_EXPIRED') throw error;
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
      connectionError = typeof error.code === 'string' ? error.code : 'ONEDRIVE_STORAGE_FAILED';
      throw issue(connectionError);
    }
  }

  function verify(rejected) {
    if (login) return login;
    if (!checking) {
      const ticket = generation;
      checking = authorize(ticket,false,rejected).finally(() => {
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
    const {accountId,driveId,rootId,epoch} = current;
    return {'onedrive-root':{accountId,driveId,rootId,epoch,parentId:rootId},
      ...(folder && {'onedrive-folder':{accountId,driveId,rootId,epoch,parentId:folder.id}})};
  }
  function status() {
    return {state:login?'connecting':current?'connected':'disconnected', label:current?.label,
      folderReady:!!folder, folderPending:!!preparing, connectionError, folderError};
  }
  async function restore() {
    if (!current || current.expiresAt <= Date.now()+60000) await verify();
    return readiness();
  }

  // Refresh only a rejected Graph credential. Never retry an opaque PUT.
  function session(grant,ticket) {
    return graph.session(grant, () => ensure(ticket), async rejected => {
      const fresh = await verify(rejected);
      ensure(ticket);
      if (fresh?.epoch !== grant.epoch) stop('ONEDRIVE_AUTH_CHANGED');
      return fresh.accessToken;
    });
  }
  function prepareFolder(verified) {
    if (preparing) return preparing;
    const ticket = generation;
    preparing = (async () => {
      const grant = verified ?? await verify();
      ensure(ticket);
      if (!grant) stop('ONEDRIVE_RECONNECT');
      const remote = session(grant,ticket);
      let found = await remote.findFolder();
      if (!found) {
        let created;
        try { created = await remote.createFolder(); }
        catch (error) {
          if (!['ONEDRIVE_NETWORK','ONEDRIVE_RESPONSE_INVALID','ONEDRIVE_CONFLICT','ONEDRIVE_SERVICE'].includes(error.code)) throw error;
        }
        found = await remote.findFolder();
        if (!found || (created && found.id !== created.id)) stop('REDOWN_FOLDER_UNVERIFIED');
      }
      ensure(ticket);
      folder = found;
      folderError = null;
      return found;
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
    if (!grant || grant.accountId !== authority?.accountId || grant.driveId !== authority.driveId || grant.rootId !== authority.rootId ||
        (bytes && grant.epoch !== authority.epoch)) stop('ONEDRIVE_AUTH_CHANGED');
    const managed = output.position === 'onedrive-folder';
    if (!managed && (output.position !== 'onedrive-root' || authority.parentId !== grant.rootId)) stop('ONEDRIVE_DESTINATION_UNAVAILABLE');
    const resolved = managed && bytes ? await prepareFolder(grant) : null;
    const parentId = resolved?.id ?? authority.parentId;
    if (!validId(parentId) || (managed && authority.parentId && authority.parentId !== parentId)) stop('REDOWN_FOLDER_UNVERIFIED');
    const remote = session(grant,ticket);
    const checkParent = async () => {
      if (managed && (await remote.findFolder())?.id !== parentId) stop('REDOWN_FOLDER_UNVERIFIED');
      ensure(ticket);
    };
    await checkParent();
    const acknowledgement = bytes ? await remote.upload(bytes,output.filename,parentId,async () => {
      await checkParent();
      await checkpoint({providerStage:'submitted',authority:{...authority,parentId}});
      ensure(ticket);
    }) : output.acknowledgement;
    if (bytes) await checkpoint({providerStage:'acknowledged',acknowledgement});
    const proof = await remote.prove(output,parentId,acknowledgement);
    await checkParent();
    return {...proof, observedPath:(managed ? '/redown/' : '/')+proof.observedBasename};
  }
  async function replica(free) {
    await restore();
    const grant = current;
    if (!folder) await prepareFolder(grant);
    if (!grant || grant !== current) stop('ONEDRIVE_AUTH_CHANGED');
    const remote = session(grant,generation);
    const parent = folder.id;
    if ((await remote.findFolder())?.id !== parent) stop('REDOWN_FOLDER_UNVERIFIED');
    return remote.replica(parent,clientId,free);
  }
  return {replica,status,readiness,connect,disconnect,restore,prepareFolder,publish:transfer,reconcile:output=>transfer(output)};
}
