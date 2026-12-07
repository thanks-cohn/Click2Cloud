import {wait} from '../../../right2cloud-module/src/common.mjs';
import { fail, providerId, safeUrl, safeError, WAITING, PROVIDERS } from "./common.js";
import { acquireSource, publicSource } from "./source.js";
import { identityMatches } from "./auth.js";
import { CONTINUE_WINDOW_MS, pendingExpired } from "./intent.js";
import {passiveObservation} from '../../core/boundary-observation.mjs';
import {dropboxHash,sha256} from '../providers/index.js';
import {generalCloud,redownFolder,resolveBasicDestination} from './destinations.js';
const stopped=()=>fail('SAVE_CANCELLED','Save cancelled before the provider committed the file.');
const MAX_ACTIVE_SAVES = 2;
const authorizeOnClick = new Set(["AUTH_REQUIRED", "AUTH_REVOKED", "AUTH_SCOPE_REQUIRED"]);
const awaitGesture = new Set(["AUTH_CONNECTING", "AUTH_GESTURE_REQUIRED"]);
const inputIdentity = ({provider,sourceUrl,hostUrl,filename,location,accountId,rootId}) =>
  JSON.stringify([provider,sourceUrl,hostUrl||'',filename||'',...(location||accountId?[location??null,accountId??null,rootId??null]:[])]);
const expired = () => fail("PENDING_SAVE_EXPIRED", "This pending save expired or its browser session ended.",
  "Start a fresh save from the original item.");
export function createCoordinator({
  store,
  auth,
  adapters,
  destinations,
  acquire = acquireSource,
  notify: reportAttempt = () => {},
  observe = () => {},
  intents,
  onVerified = () => {},
  now = () => Date.now(),
}) {
  const running = new Map(),
    cancelling = new Set(), retrying = new Set();
  let stopping=false;
  const activeSaves=provider=>[...running.values()].filter(job=>job.provider===provider&&!job.awaitingAuthorization);
  function event(a, stage, outcome = "Pending", extra = {}, onFailure = () => true) {
    try { void Promise.resolve(observe(a)).catch(() => {}); } catch { /* Queue observation is independent. */ }
    void Promise.resolve().then(() => store.event({
      timestamp: a.updatedAt,
      attemptId: a.id,
      provider: a.provider,
      stage,
      outcome,
      hostUrl: a.hostUrl,
      sourceUrl: a.sourceUrl,
      ...extra,
    })).catch(async () => {
      if (onFailure()) await store.noteDiagnosticsWarning(a.id);
    }).catch(() => {});
  }
  async function keepRetry(provider,descriptor){
    const evicted=await intents.keepRetry(provider,descriptor,now());
    for(const id of evicted??[]){
      const row=await store.disableRetry?.(id).catch(()=>null);
      if(row)try{void Promise.resolve(observe(row)).catch(()=>{});}catch{}
    }
  }
  function publish(attempt) {
    // The attempt event carries authoritative status. A Shelf reply is observational.
    passiveObservation(reportAttempt, attempt);
    return attempt;
  }
  async function execute(input, id, {native = false, resume, interactive = native, onAccepted, retry}, job) {
    const {provider} = input;
    const {signal}=job.controller;
    const waitFor=promise=>wait(promise,signal);
    const createdAt = new Date().toISOString();
    const identity = inputIdentity(input);
    const digest = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(identity),
    );
    const requestHash = Array.from(new Uint8Array(digest), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("");
    let a = {
      id,
      requestHash,
      provider,
      filename: "download",
      hostUrl: safeUrl(input.hostUrl),
      sourceUrl: safeUrl(input.sourceUrl),
      createdAt,
      updatedAt: createdAt,
      state: "RECEIVED",
      ...(retry?{parentAttemptId:retry.id}:{})
    };
    let diagnosticsFailed = false;
    const record = (stage, outcome, extra) => event(a, stage, outcome, extra, () => {
      if (diagnosticsFailed) return false;
      diagnosticsFailed = true;
      return true;
    });
    if (resume) {
      a = await store.getAttempt(id);
      if (!a || a.provider !== provider || a.requestHash !== requestHash || !WAITING.has(a.state))
        throw fail("PENDING_SAVE_NOT_RESUMABLE", "The original save is no longer waiting.");
    } else {
      const started = await store.begin(a);
      if (!started.created) return started.attempt;
      record("RECEIVED");
    }
    const canWait = native && !!intents;
    const selectedIdentity=input.accountId?[input.accountId,...(input.rootId?[input.rootId]:[])]:null;
    let retained = resume, keepWaiting = false, binding=resume?.identity??retry?.identity??selectedIdentity;
    let phase = "SOURCE_VALIDATION", authorizationStarted, authorizationMs, uploadStartedAt, acknowledgedAt;
    let requestedDestination, effectiveDestination=retry?.effectiveDestination, evidence;
    const elapsed = (start, end = performance.now()) =>
      start === undefined ? undefined : Math.max(0, end - start);
    const transferEvidence = () => ({
      bytes: a.bytes,
      requestedDestination,
      authorizationMs,
      uploadMs: elapsed(uploadStartedAt, acknowledgedAt),
      providerAcknowledged: acknowledgedAt === undefined ? undefined : true,
    });
    async function park(state, error, identity) {
      const intent = {id, input, identity,
        expiresAt: retained?.expiresAt ?? now() + CONTINUE_WINDOW_MS};
      if (pendingExpired(intent, now())) throw expired();
      signal.throwIfAborted();
      await intents.keep(provider, intent, now());
      retained = intent;
      const info = safeError(error);
      a = await store.patch(id, {state, ...info, resumeUntil: intent.expiresAt});
      record(state, "Pending", {code: info.code, cause: info.message, authorizationMs, requestedDestination});
    }
    const verify = () => auth.authorization
      ? auth.authorization(provider)
      : auth.token(provider).then(accessToken => ({accessToken}));
    const setStage = async (state, evidence) => {
      a = await store.patch(id, {state, code: undefined, message: undefined, nextAction: undefined});
      phase = state;
      record(state, undefined, evidence);
    };
    let uploadStarted = false;
    try {
      signal.throwIfAborted();
      publicSource(input.sourceUrl);
      if (resume && pendingExpired(resume, now())) throw expired();
      await setStage("AUTH_CHECK");
      // Obtain a live, account-verified token once. Shelf status is only a
      // projection and cannot authorize a durable save.
      let grant;
      authorizationStarted = performance.now();
      try {
        grant = await waitFor(verify());
      } catch (error) {
        signal.throwIfAborted();
        if (selectedIdentity || !canWait || !interactive || !(authorizeOnClick.has(error.code) || awaitGesture.has(error.code))) throw error;
        authorizationMs = elapsed(authorizationStarted);
        await park("AWAITING_AUTH", error, retained?.identity ?? auth.binding?.(provider));
        job.awaitingAuthorization = true;
        try { await waitFor(auth.connect(provider)); }
        catch (loginError) {
          signal.throwIfAborted();
          if (!awaitGesture.has(loginError.code)) throw loginError;
          const info = safeError(loginError);
          a = await store.patch(id, info);
          record("AWAITING_AUTH", "Pending", {code: info.code, cause: info.message,
            authorizationMs: elapsed(authorizationStarted)});
          keepWaiting = true;
          return publish(a);
        }
        grant = await waitFor(auth.authorizationAfterConnect?.(provider) ?? verify());
        // Interactive sign-in is provider-local. Rejoin the existing transfer
        // budget only when another transfer has made room.
        for (let active = activeSaves(provider); active.length >= MAX_ACTIVE_SAVES; active = activeSaves(provider))
          await waitFor(Promise.race(active.map(save => save.promise.catch(() => {}))));
        signal.throwIfAborted();
        job.awaitingAuthorization = false;
      }
      authorizationMs = elapsed(authorizationStarted);
      if (binding && !identityMatches(provider, binding, grant.identity))
        throw fail("AUTH_ACCOUNT_CHANGED", "This pending save belongs to the original account or root.");
      if (retained && pendingExpired(retained, now())) throw expired();
      binding=grant.identity;
      if(input.location&&!effectiveDestination){
        const readiness=input.location===redownFolder?
          await destinations?.read(provider,binding).catch(()=>undefined):undefined;
        effectiveDestination=resolveBasicDestination(provider,binding,input.location,readiness);
      }
      if(input.location===redownFolder)void destinations?.prepare(provider,grant).catch(()=>{});
      requestedDestination = {
        provider, accountId: grant.identity?.[0],
        ...(input.location?{location:input.location}:{}),
        ...(provider === "dropbox" ? {namespace: grant.identity?.[1]}
          : {rootId: provider === "onedrive" ? grant.identity?.[1] : "root"}),
      };
      await setStage("SOURCE_CHECK", {authorizationMs, requestedDestination});
      let source;
      try {
        source = await acquire(input,signal);
        signal.throwIfAborted();
        if(retry?.filename)source.filename=retry.filename;
      }
      catch (error) {
        if (!canWait || error.code !== "SOURCE_PERMISSION_REQUIRED") throw error;
        await park("AWAITING_SOURCE", error, grant.identity);
        keepWaiting = true;
        return publish(a);
      }
      signal.throwIfAborted();
      if (retained && pendingExpired(retained, now())) throw expired();
      if(input.location){
        evidence={byteLength:source.bytes.length,imageDigest:await sha256(source.bytes),
          ...(provider==='dropbox'?{dropboxContentHash:await dropboxHash(source.bytes)}:{})};
        if(retry?.imageDigest&&retry.imageDigest!==evidence.imageDigest)
          throw fail('BASIC_ORIGINAL_BYTES_CHANGED','The original source bytes are no longer available.');
      }
      a = await store.patch(id, {
        filename: source.filename,
        ...(input.location?{requestedDestination,effectiveDestination}:{}),
        mime: source.mime,
        bytes: source.bytes.byteLength,
        preview: source.preview,
        state: "UPLOADING",
        cancellable:true,
      });
      if (native && !resume) passiveObservation(onAccepted);
      requestedDestination = {...requestedDestination, filename: source.filename,
        ...(provider === "dropbox" ? {path: "/" + source.filename} : {})};
      phase = "UPLOADING";
      record(phase, undefined, {bytes: a.bytes, requestedDestination, authorizationMs});
      const began = now();
      signal.throwIfAborted();
      uploadStarted = true;
      uploadStartedAt = performance.now();
      const upload = () => adapters[provider].upload({
        bytes: source.bytes,
        signal,
        ...(input.location?{
          destination:effectiveDestination,evidence,reservePublicationId:provider==='google',
          async beforeCommit(publicationId){
            if(!grant.isCurrent())throw fail('AUTH_ACCOUNT_CHANGED','The verified account changed before publication.');
            a=await store.patch(id,{publication:{destination:effectiveDestination,identity:binding,evidence,
              filename:source.filename,publicationId},cancellable:false});
            signal.throwIfAborted();
          },
          async onAcknowledged(acknowledgement){
            a=await store.patch(id,{publication:{...a.publication,acknowledgement}});
          }
        }:{}),
        onCommitting:()=>{
          signal.throwIfAborted();
          if(input.location&&!grant.isCurrent())throw fail('AUTH_ACCOUNT_CHANGED','The verified account changed before publication.');
          job.committing=true;
          void store.patch(id,{cancellable:false}).then(row=>{
            try{void Promise.resolve(observe(row)).catch(()=>{});}catch{}
          }).catch(()=>{});
        },
        filename: source.filename,
        mime: source.mime,
        token: grant.accessToken,
        expectedRoot: provider === "onedrive" ? grant.identity?.[1] : undefined,
        attemptId: id,
        onConfirming: async () => {
          acknowledgedAt = performance.now();
          a = await store.patch(id, { state: "CONFIRMING" });
          phase = "CONFIRMING";
          record(phase, undefined, transferEvidence());
        },
      });
      let receipt;
      try{receipt=await upload();}
      catch(error){
        if(!effectiveDestination?.folderId||!error.folderRejected||!grant.isCurrent())throw error;
        const rejected=effectiveDestination, fallbackReason=safeError(error).code;
        effectiveDestination={...resolveBasicDestination(provider,binding,generalCloud),fallbackReason};
        a=await store.patch(id,{effectiveDestination,publication:undefined,cancellable:true});
        job.committing=false;
        void destinations?.invalidate(provider,grant,rejected.folderId,fallbackReason).catch(()=>{});
        signal.throwIfAborted();
        receipt=await upload();
      }
      if (a.state !== "CONFIRMING") {
        a = await store.patch(id, { state: "CONFIRMING" });
        phase = "CONFIRMING";
        record(phase, undefined, {bytes: a.bytes, requestedDestination, authorizationMs});
      }
      if (
        receipt?.confirmed !== true ||
        receipt.provider !== provider ||
        !receipt.id ||
        !(
          receipt.name === source.filename ||
          receipt.requestedName === source.filename
        ) ||
        Number(receipt.size) !== source.bytes.byteLength
      )
        throw Object.assign(
          fail(
            "CONFIRMATION_MISMATCH",
            "Provider confirmation did not match the intended file.",
            "Inspect the provider before retrying to avoid duplicates.",
          ),
          { uncertain: true },
        );
      const durationMs = Math.max(0, now() - began);
      const transfer = {...transferEvidence(), verificationMs: elapsed(acknowledgedAt)};
      const savedTo = {
        ...effectiveDestination,provider, accountId: grant.identity?.[0],
        ...(provider === "dropbox" ? {namespace: grant.identity?.[1], path: receipt.path ?? null} : {}),
        ...(provider === "onedrive" ? {rootId: grant.identity?.[1]} : {}),
      };
      a = await store.finish(id, {
        state: "SAVED",
        code: undefined,
        resumeUntil: undefined,
        filename: receipt.name,
        confirmed: true,
        objectId: receipt.id,
        destination: savedTo,
        durationMs,
        ...(diagnosticsFailed
          ? { diagnosticsWarning: "DIAGNOSTICS_STORAGE_UNAVAILABLE" }
          : {}),
        message: "Provider confirmed the saved file.",
        nextAction: "View the file on the provider website.",
      }, onVerified);
      record("SAVED", "Success", {
        ...transfer,
        providerAcknowledged: true,
        providerConfirmed: true,
        byteVerification: receipt.byteVerification ?? "unavailable",
        durationMs,
        objectId: a.objectId,
        destination: savedTo,
        filename: a.filename,
        speedBps:
          durationMs > 0 ? Math.round((a.bytes * 1000) / durationMs) : null,
      });
    } catch (e) {
      const cancelled=signal.aborted&&!job.committing;
      const error=safeError(cancelled?stopped():e);
      if (phase === "AUTH_CHECK") authorizationMs = elapsed(authorizationStarted);
      const transfer = {...transferEvidence(), verificationMs: elapsed(acknowledgedAt)};
      const uncertain=e.uncertain||(input.location?job.committing:uploadStarted&&!e.definitive);
      const state=cancelled?'CANCELLED':uncertain?'UNCERTAIN':'FAILED';
      let expiresAt;
      const until=retained?.expiresAt??retry?.expiresAt??now()+CONTINUE_WINDOW_MS;
      if(state!=='UNCERTAIN'&&!job.committing&&binding?.[0]&&intents?.keepRetry&&
          !pendingExpired({expiresAt:until},now())&&!['AUTH_ACCOUNT_CHANGED','PENDING_SAVE_EXISTS'].includes(error.code)){
        try{
          await keepRetry(provider,{id,input,identity:binding,
            ...(uploadStarted?{filename:a.filename}:{}),...(effectiveDestination?{effectiveDestination}:{}),
            ...(evidence?{imageDigest:evidence.imageDigest}:{}),expiresAt:until});
          expiresAt=until;
        }catch{/* Retry is optional. */}
      }
      // If durable finalization fails, never show SAVED or increment in a separate transaction.
      a = await store.finish(id, {
        state,
        resumeUntil: undefined,
        preview: undefined,
        retryable: expiresAt!==undefined,
        retryExpiresAt: expiresAt,
        ...error,
        ...(diagnosticsFailed
          ? { diagnosticsWarning: "DIAGNOSTICS_STORAGE_UNAVAILABLE" }
          : {}),
      });
      const outcome = cancelled || error.code === "AUTH_CANCELLED" ? "Cancelled" :
        state === "FAILED" ? "Failure" : "Uncertain";
      record(state, outcome, {
        ...transfer,
        failedStage: phase,
        code: error.code,
        cause: e.providerDetail??error.message,
        ...(Number.isInteger(e.httpStatus) ? { httpStatus: e.httpStatus } : {}),
      });
    } finally {
      if (retained && !keepWaiting) await intents.remove(provider, id).catch(() => {});
    }
    if (diagnosticsFailed)
      a = { ...a, diagnosticsWarning: "DIAGNOSTICS_STORAGE_UNAVAILABLE" };
    return publish(a);
  }
  function start(input, options = {}) {
      providerId(input.provider);
      const id = input.requestId || crypto.randomUUID();
      if (typeof id !== "string" || !/^[a-zA-Z0-9_-]{8,100}$/.test(id))
        throw fail(
          "INVALID_REQUEST_ID",
          "Use an 8–100 character request ID containing letters, numbers, underscores or hyphens.",
        );
      const identity = inputIdentity(input);
      if(cancelling.has(id)||stopping&&(options.resume||options.retry))throw stopped();
      if (running.has(id)) {
        const existing = running.get(id);
        if (existing.identity !== identity)
          throw fail(
            "IDEMPOTENCY_CONFLICT",
            "This request ID belongs to a different save.",
            "Use a new request ID for a new save.",
          );
        return existing.promise;
      }
      if (activeSaves(input.provider).length >= MAX_ACTIVE_SAVES)
        throw fail("RESOURCE_BUSY", "Two saves for this provider are already running.", "Wait for a save to finish, then try again.");
      const job={identity,provider:input.provider,controller:new AbortController(),committing:false};
      const promise = execute(input, id, options,job).finally(() => {
        running.delete(id);
      });
      job.promise=promise;
      running.set(id, job);
      return promise;
  }
  async function pending(provider) {
    const intent = await intents?.get(provider);
    if (!intent) return null;
    const row = await store.getAttempt(intent.id);
    if (!row || row.provider !== provider || !WAITING.has(row.state)) return null;
    if (pendingExpired(intent, now())) return null;
    return {id: row.id, provider, state: row.state, expiresAt: intent.expiresAt};
  }
  async function resume(provider, id, interactive = true) {
    const intent = await intents?.get(provider);
    if (intent?.id !== id || intent.input?.provider !== provider)
      throw fail("PENDING_SAVE_NOT_FOUND", "The pending save is no longer available in this browser session.");
    return start({...intent.input, requestId: id}, {native: true, resume: intent, interactive});
  }
  async function cancel(provider,id){
    const live=running.get(id);
    if(live?.provider===provider){
      if(live.committing)return {state:'unsupported',code:'PROVIDER_COMMIT_IN_PROGRESS'};
      if(!live.controller.signal.aborted){
        live.controller.abort(stopped());
        void store.patch(id,{cancelRequested:true}).then(row=>{
          try{void Promise.resolve(observe(row)).catch(()=>{});}catch{}
        }).catch(()=>{});
      }
      return {state:'cancelling'};
    }
    if(cancelling.has(id))return {state:'cancelling'};
    cancelling.add(id);
    try{
      const intent=await intents?.get(provider);
      const row=await store.getAttempt(id);
      if(!row||row.provider!==provider||!WAITING.has(row.state))return {state:'unsupported',code:'SAVE_NOT_CANCELLABLE'};
      let expiresAt;
      if(intent?.id===id&&intent.identity?.[0]&&!pendingExpired(intent,now())&&intents.keepRetry){
        try{await keepRetry(provider,intent);expiresAt=intent.expiresAt;}catch{}
      }
      const result=await store.finish(id,{state:'CANCELLED',...safeError(stopped()),resumeUntil:undefined,
        retryable:expiresAt!==undefined,retryExpiresAt:expiresAt});
      await intents?.remove(provider,id).catch(()=>{});
      event(result,'CANCELLED','Cancelled',{failedStage:row.state,code:result.code,cause:result.message});
      publish(result);
      return {state:result.state==='CANCELLED'?'cancelled':'finished'};
    }finally{cancelling.delete(id);}
  }
  async function cancelAll(){
    if(stopping)return [];
    stopping=true;
    try{
      const live=[...running].map(([id,job])=>cancel(job.provider,id));
      const waiting=PROVIDERS.map(async({id:provider})=>{
        const intent=await intents?.get(provider);
        return intent&&!running.has(intent.id)?cancel(provider,intent.id):null;
      });
      return (await Promise.allSettled([...live,...waiting]))
        .map(result=>result.status==='fulfilled'?result.value:{state:'unsupported'}).filter(Boolean);
    }finally{stopping=false;}
  }
  async function expirePending(){
    for(const {id:provider} of PROVIDERS){
      const intent=await intents?.get(provider);
      if(!intent||running.has(intent.id)||cancelling.has(intent.id)||!pendingExpired(intent,now()))continue;
      cancelling.add(intent.id);
      try{
        const row=await store.getAttempt(intent.id);
        if(row?.provider===provider&&WAITING.has(row.state)){
          const result=await store.finish(row.id,{state:'FAILED',...safeError(expired()),resumeUntil:undefined});
          event(result,'FAILED','Failure',{failedStage:row.state,code:result.code,cause:result.message});
          publish(result);
        }
        await intents.remove(provider,intent.id);
      }finally{cancelling.delete(intent.id);}
    }
  }
  async function retry(provider,id){
    providerId(provider);
    if(retrying.has(id))throw fail('SAVE_RETRY_IN_PROGRESS','This save is already being retried.');
    retrying.add(id);
    try{
      const row=await store.getAttempt(id);
      if(row?.provider!==provider||!row.retryable||row.retryAttemptId||!['FAILED','CANCELLED'].includes(row.state))
        throw fail('SAVE_RETRY_UNAVAILABLE','The original save cannot be safely retried.');
      const intent=await intents?.getRetry?.(provider,id);
      if(intent?.id!==id||!intent.identity?.[0]||pendingExpired(intent,now()))throw expired();
      const grant=await auth.authorization(provider);
      if(!identityMatches(provider,intent.identity,grant.identity))
        throw fail('AUTH_ACCOUNT_CHANGED','Reconnect the original account to retry this save.');
      if(stopping||activeSaves(provider).length>=MAX_ACTIVE_SAVES)throw fail('RESOURCE_BUSY','Wait for an active save to finish.');
      if(!await intents.takeRetry(provider,id))throw expired();
      const result=await start({...intent.input,requestId:crypto.randomUUID()},{retry:intent});
      if(store.disableRetry){
        const updated=await store.disableRetry(id,result.id);
        try{void Promise.resolve(observe(updated)).catch(()=>{});}catch{}
      }
      return result;
    }finally{retrying.delete(id);}
  }
  async function reconcile(provider,id){
    providerId(provider);
    const row=await store.getAttempt(id);
    if(row?.provider!==provider||!['SAVED','UNCERTAIN'].includes(row.state))
      throw fail('SAVE_RECONCILIATION_UNAVAILABLE','The original publication cannot be reconciled.');
    if(row.state==='SAVED')return row;
    const original=row.publication;
    if(!original?.acknowledgement&&!original?.publicationId)return row;
    const grant=await auth.authorization(provider);
    if(!identityMatches(provider,original.identity,grant.identity))
      throw fail('AUTH_ACCOUNT_CHANGED','Reconnect the original account to inspect this save.');
    const receipt=await adapters[provider].reconcileScreenshot({...original,token:grant.accessToken,
      expectedRoot:grant.identity[1],signal:AbortSignal.timeout(25_000)}).catch(()=>null);
    if(!receipt?.confirmed||!receipt.id||!grant.isCurrent())return row;
    const destination={...original.destination,
      ...(provider==='dropbox'?{namespace:grant.identity[1],path:receipt.path??null}:{})};
    const saved=await store.finish(id,{state:'SAVED',confirmed:true,objectId:receipt.id,filename:receipt.name,destination,
      code:undefined,message:'Provider confirmed the saved file.',nextAction:'View the file on the provider website.'},
      onVerified,{reconciled:true});
    event(saved,saved.state,saved.state==='SAVED'?'Success':'Uncertain');
    return publish(saved);
  }
  return {
    start, pending, resume, cancel, cancelAll, expirePending, retry, reconcile,
    async afterLogin(provider) {
      const waiting = await pending(provider);
      if (waiting?.state === "AWAITING_AUTH") return resume(provider, waiting.id, false);
    },
  };
}
