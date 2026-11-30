import {createApi} from './lib/api.js';
import {createAuth} from './lib/auth.js';
import {createCoordinator} from './lib/coordinator.js';
import {openStore} from './lib/store.js';
import {acquireSource, browserSourceAccess} from './lib/source.js';
import {createSaveIntents, pendingExpired} from './lib/intent.js';
import {fail, projectOutcome, PROVIDERS, safeError} from './lib/common.js';
import {createAdapters} from './providers/index.js';

export const BASIC_CHANNEL = 'redown-basic-v1';
const menuProviders = new Map([
  ['google-drive', 'google'], ['onedrive', 'onedrive'], ['dropbox', 'dropbox'],
]);
export const basicMenuProvider = id => menuProviders.get(id);
export const basicCaptureIdentity = ({accountId,rootId}) => rootId ? [accountId,rootId] : [accountId];

export function basicSourceFromClick(provider, {srcUrl, linkUrl, pageUrl}, tab) {
  return {provider, sourceUrl: srcUrl || linkUrl || '', hostUrl: pageUrl || tab?.url || ''};
}

const storageFailure = detail => fail('STORAGE_UNAVAILABLE', detail,
  'Retry when Basic storage is available. Check the provider before retrying any interrupted save.');

export function createBasicHost({chrome, trustedStorage, indexedDB = globalThis.indexedDB, storageTimeoutMs = 8000,
  onVerified, observeAttempt, maxAuthRecoveryAttempts}) {
  const intents = createSaveIntents(chrome, trustedStorage);
  const adapters = createAdapters({});
  const auth = createAuth({chrome, trustedStorage, onStatus: status => {
    void chrome.runtime.sendMessage?.({channel: 'redown-basic-status', status}).catch(() => {});
  }});
  const folderReadiness = new Map();
  const folderKey = target => JSON.stringify([target.provider,...basicCaptureIdentity(target)]);
  function prepareCaptureFolder(target, grant) {
    if (target.mode!=='redown') return;
    const key = folderKey(target), known = folderReadiness.get(key), now = Date.now();
    if (known?.work || known?.until > now) return;
    const state = {folder:null,until:0};
    folderReadiness.set(key,state);
    state.work = adapters[target.provider].prepareFolder({token:grant.accessToken,identity:grant.identity,
      isCurrent:grant.isCurrent,signal:AbortSignal.timeout(10_000),async reserveGoogleId(allocate) {
        await trustedStorage?.();
        const reservation = 'redownBasicFolderId:'+key;
        const existing = (await chrome.storage.local.get(reservation))[reservation];
        if (typeof existing==='string' && existing) return existing;
        const id=await allocate();
        if (typeof id!=='string' || !id || grant.isCurrent?.()===false) return null;
        await chrome.storage.local.set({[reservation]:id});
        return id;
      }}).then(folder => {
      if (grant.isCurrent?.()!==false) state.folder=folder;
    }).catch(() => {}).finally(() => {
      state.work=null;
      state.until=Date.now()+(state.folder ? 60_000 : 15_000);
    });
  }
  function resolveCaptureTarget(target) {
    const state = folderReadiness.get(folderKey(target));
    const folder = target.mode==='redown' && state?.until>Date.now() ? state.folder : null;
    return {folder, identity:basicCaptureIdentity(target), mode:target.mode,
      fallback:target.mode==='redown'&&!folder};
  }
  async function captureAttemptId(store, outputId) {
    const bytes=new TextEncoder().encode((await store.captureSalt())+':'+outputId);
    return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),
      value=>value.toString(16).padStart(2,'0')).join('');
  }
  let ready, opening;
  async function sessionIntents() {
    return new Map(await Promise.all(PROVIDERS.map(async ({id}) => [id, await intents.get(id)])));
  }
  function durable() {
    if (ready) return ready;
    if (opening) return opening;

    const controller = new AbortController();
    const {signal} = controller;
    let stage = 'opening';
    const aborted = new Promise((_, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), {once: true});
    });
    const timeout = setTimeout(() => {
      controller.abort(storageFailure(`Basic database timed out while ${stage}.`));
    }, storageTimeoutMs);
    const work = (async () => {
      let store;
      try {
        store = await openStore(indexedDB, undefined, {
          signal,
          onBlocked: () => controller.abort(storageFailure('Another connection is blocking the Basic database.')),
        });
        stage = 'recovering interrupted attempts';
        await store.recover(signal, await sessionIntents().catch(() => undefined));
        signal.throwIfAborted();
        const coordinator = createCoordinator({
          store, auth, intents, onVerified,
          observe:attempt=>attempt.kind==='screenshot'?undefined:observeAttempt?.(attempt), adapters, maxAuthRecoveryAttempts,
          acquire: (input,signal) => acquireSource(input, {signal,hasAccess: browserSourceAccess(chrome.permissions)}),
          notify: attempt => chrome.runtime.sendMessage({
            channel: 'redown-basic-attempt',
            attempt: {id: attempt.id, provider: attempt.provider, ...projectOutcome(attempt),
              ...(attempt.state === 'SAVED' && attempt.confirmed === true ? {confirmed:true} : {})},
          }).catch(() => {}),
        });
        ready = {store, coordinator};
        return ready;
      } catch {
        store?.close();
        throw signal.aborted ? signal.reason : storageFailure(`Basic database failed while ${stage}.`);
      }
    })().finally(() => { opening = undefined; });
    // IndexedDB cannot cancel an open request. Keep its slot until the browser
    // settles it. A late open is closed, and an active recovery transaction aborts.
    opening = Promise.race([work, aborted]).finally(() => clearTimeout(timeout));
    return opening;
  }
  const api = createApi({auth, chrome, durable, previewAdapters:adapters, afterAuth(provider) {
    void (async () => {
      if (!await intents.get(provider)) return;
      const {coordinator} = await durable();
      await coordinator.afterLogin(provider);
    })().catch(() => {});
  }});
  async function click(provider, info, tab, onAccepted) {
    try {
      const attempt = await api.invoke('saves.start', basicSourceFromClick(provider, info, tab), {native:true,onAccepted});
      return {state: {SAVED: 'completed', FAILED: 'failed', UNCERTAIN: 'uncertain',
        AWAITING_AUTH: 'pending', AWAITING_SOURCE: 'pending', CANCELLED:'cancelled'}[attempt.state] ?? 'uncertain',
        code: attempt.code ?? attempt.state, attemptId: attempt.id};
    } catch (error) {
      const {code} = safeError(error);
      if (code === 'STORAGE_UNAVAILABLE') return {state: 'failed', code: 'BASIC_STORAGE_UNAVAILABLE'};
      if (code === 'UNEXPECTED_ERROR') return {state: 'uncertain', code: 'BASIC_SAVE_STATUS_UNKNOWN'};
      return {state: 'failed', code};
    }
  }
  async function verifiedCount(range) {
    if (!ready && !opening && typeof indexedDB.databases === 'function' &&
        !(await indexedDB.databases()).some(db => db.name === 'redown-remote-basic-v1'))
      return {count:0, complete:true};
    return (await durable()).store.verifiedCount(range);
  }
  async function resumeRecovery() {
    const saved = await sessionIntents();
    await Promise.allSettled([...saved].filter(([, intent]) => intent?.recovery && !pendingExpired(intent, Date.now()))
      .map(async ([provider]) => (await durable()).coordinator.afterLogin(provider)));
  }
  async function captureDestinations(selected) {
    return Promise.all(PROVIDERS.filter(({id})=>!selected||id===selected).map(async ({id:provider,label}) => {
      const status = await auth.snapshot(provider);
      const [accountId,rootId] = auth.binding(provider) ?? [];
      return {provider,label,accounts:status.ready&&accountId?[{accountId,...(rootId?{rootId}:{})}]:[],
        reason:status.reason,modes:[{id:'redown',label:'ReDown folder',default:true},{id:'direct',label}]};
    }));
  }
  async function readCapturedAttempt({outputId,target}) {
    const {store} = await durable();
    const row = await store.getAttempt(await captureAttemptId(store,outputId));
    if (row?.kind!=='screenshot'||row.provider!==target.provider) return null;
    return row;
  }
  async function capturedHistory(method,output,requestId,owner) {
    const row=await readCapturedAttempt(output);
    if(row?.state!=='SAVED'||row.confirmed!==true||row.destination?.accountId!==output.target.accountId)
      throw fail('PREVIEW_RECORD_UNAVAILABLE','The confirmed screenshot record is unavailable.');
    const provider=output.target.provider;
    if(method==='go-to')return api.invoke('providers.goTo',{provider});
    if(method==='preview-consent')return api.invoke('auth.reconnect',{provider,previewId:row.id});
    return api.invoke('history.readImagePreview',{id:row.id,provider,accountId:row.destination.accountId,
      objectId:row.objectId,requestId},undefined,owner);
  }
  async function publishCapture({output,image,digest,hostUrl,retry}) {
    const {store,coordinator} = await durable();
    const {target,resolved,outputId,key} = output;
    const requestId = await captureAttemptId(store,outputId);
    const capture = {...resolved,digest,
      source:{bytes:new Uint8Array(await image.arrayBuffer()),filename:key,mime:'image/png'},
      prepare:grant=>prepareCaptureFolder(output.preparePreferred?{...target,mode:'redown'}:target,grant)};
    const row=await coordinator.start({provider:target.provider,hostUrl,requestId}, {capture,retryCaptured:retry});
    if(row.captureFolderUnavailable)folderReadiness.delete(folderKey(target));
    return row;
  }
  return {request:api.message,click,verifiedCount,
    cancel:async (provider,id)=>(await durable()).coordinator.cancel(provider,id),
    cancelAll:async ()=>(await durable()).coordinator.cancelAll(),
    expirePending:()=>ready?.coordinator.expirePending(),
    resumeRecovery,
    resolveCaptureTarget,captureDestinations,publishCapture,readCapturedAttempt,capturedHistory,
    cancelCapturedPreview:(requestId,owner)=>api.invoke('history.cancelImagePreview',{requestId},undefined,owner),
    retry:async (provider,id)=>(await durable()).coordinator.retry(provider,id),
    historySource: async cursor => (await durable()).store.historySource(cursor)};
}
