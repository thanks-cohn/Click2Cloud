import {wait} from '../../../right2cloud-module/src/common.mjs';
import { fail, providerId, safeUrl, safeError, WAITING, PROVIDERS } from "./common.js";
import { acquireSource, publicSource } from "./source.js";
import { identityMatches } from "./auth.js";
import { CONTINUE_WINDOW_MS, pendingExpired } from "./intent.js";
import {passiveObservation} from '../../core/boundary-observation.mjs';
const stopped=()=>fail('SAVE_CANCELLED','Save cancelled before the provider committed the file.');
const MAX_ACTIVE_SAVES = 2;
const authorizeOnClick = new Set(["AUTH_REQUIRED", "AUTH_REVOKED", "AUTH_SCOPE_REQUIRED"]);
const transientAuth = new Set(['AUTH_CHANGED', 'AUTH_CONNECTING', 'AUTH_NETWORK', 'AUTH_CHECK_TIMEOUT']);
export const DEFAULT_AUTH_RECOVERY_ATTEMPTS = 3;
const authRecoveryDelay = ordinal => ordinal === 0 ? 0 : ordinal === 1 ? 500 : 1000;
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const authChanged = () => fail('AUTH_CHANGED', 'Authorization changed while checking access.');
const expired = () => fail("PENDING_SAVE_EXPIRED", "This pending save expired or its browser session ended.",
  "Start a fresh save from the original item.");
export function createCoordinator({
  store,
  auth,
  adapters,
  acquire = acquireSource,
  notify = () => {},
  observe = () => {},
  intents,
  onVerified = () => {},
  now = () => Date.now(),
  maxAuthRecoveryAttempts = DEFAULT_AUTH_RECOVERY_ATTEMPTS,
  delay = pause,
}) {
  if (!Number.isSafeInteger(maxAuthRecoveryAttempts) || maxAuthRecoveryAttempts < 0 || maxAuthRecoveryAttempts > 10)
    throw new RangeError('maxAuthRecoveryAttempts must be an integer between 0 and 10');
  const running = new Map(),
    warnings = new Set(), cancelling = new Set(), retrying = new Set();
  let stopping=false;
  async function event(a, stage, outcome = "Uncertain", extra = {}) {
    try { void Promise.resolve(observe(a)).catch(() => {}); } catch { /* History is optional. */ }
    try {
      await store.event({
        timestamp: new Date().toISOString(),
        attemptId: a.id,
        provider: a.provider,
        stage,
        outcome,
        hostUrl: a.hostUrl,
        sourceUrl: a.sourceUrl,
        ...extra,
      });
    } catch {
      warnings.add(a.id);
      try {
        await store.noteDiagnosticsWarning(a.id);
      } catch {
        /* Core save remains independent of optional log quota. */
      }
    }
  }
  async function keepRetry(provider,descriptor){
    const evicted=await intents.keepRetry(provider,descriptor,now());
    for(const id of evicted??[]){
      const row=await store.disableRetry?.(id).catch(()=>null);
      if(row)try{void Promise.resolve(observe(row)).catch(()=>{});}catch{}
    }
  }
  async function publish(attempt) {
    try { await notify(attempt); } catch {}
    return attempt;
  }
  async function execute(input, id, {native = false, resume, interactive = native, onAccepted, retry, capture, retryCaptured}, job) {
    const {provider} = input;
    const {signal}=job.controller;
    const waitFor=promise=>wait(promise,signal);
    const createdAt = new Date().toISOString();
    const digest = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(job.identity),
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
      ...(capture?{kind:'screenshot'}:{}),
      ...(retry?{parentAttemptId:retry.id}:{})
    };
    if (resume) {
      a = await store.getAttempt(id);
      if (!a || a.provider !== provider || a.requestHash !== requestHash || !WAITING.has(a.state))
        throw fail("PENDING_SAVE_NOT_RESUMABLE", "The original save is no longer waiting.");
    } else {
      const started = await store.begin(a, retryCaptured);
      if (!started.created) return started.attempt;
      await event(a, "RECEIVED");
    }
    const canWait = native && !!intents;
    let retained = resume, keepWaiting = false, binding=resume?.identity??retry?.identity??capture?.identity;
    async function park(state, error, recovery = retained?.recovery) {
      const intent = {id, input, identity: binding,
        expiresAt: retained?.expiresAt ?? now() + CONTINUE_WINDOW_MS,
        ...(recovery ? {recovery} : {})};
      if (pendingExpired(intent, now())) throw expired();
      signal.throwIfAborted();
      await intents.keep(provider, intent, now());
      retained = intent;
      const info = safeError(error);
      a = await store.patch(id, {state, ...info, resumeUntil: intent.expiresAt});
      await event(a, state, "Uncertain", {code: info.code});
    }
    const verify = () => auth.authorization
      ? auth.authorization(provider)
      : auth.token(provider).then(accessToken => ({accessToken}));
    const bind = grant => {
      if (binding && !identityMatches(provider, binding, grant.identity))
        throw fail('AUTH_ACCOUNT_CHANGED', 'This pending save belongs to the original account or root.');
      if (grant.isCurrent?.() === false) throw authChanged();
      binding = grant.identity;
      return grant;
    };
    const withinIntent = async work => {
      if (pendingExpired(retained, now())) throw expired();
      const deadline = AbortSignal.timeout(retained.expiresAt - now());
      try { return await wait(work(), AbortSignal.any([signal, deadline])); }
      catch (error) { if (deadline.aborted && !signal.aborted) throw expired(); throw error; }
    };
    async function recoverAuthorization(initialError) {
      if (!canWait) throw initialError;
      let error = initialError;
      const recovery = retained?.recovery ?? {used: 0, limit: maxAuthRecoveryAttempts, nextCheckAt: now()};
      if (!recovery.limit) throw error;
      binding ??= auth.binding?.(provider);
      await park('AWAITING_AUTH', error, recovery);
      while (recovery.used < recovery.limit) {
        const remainingDelay = recovery.nextCheckAt - now();
        if (remainingDelay > 0) await withinIntent(() => delay(remainingDelay));
        let transition = auth.authorizationTransition?.(provider);
        if (transition) {
          const began = now();
          try { await withinIntent(() => transition); }
          catch (failure) { if (!transientAuth.has(failure.code)) throw failure; error = failure; }
          await event(a, 'AUTH_WAIT', 'Uncertain', {durationMs: Math.max(0, now() - began)});
        }
        if (pendingExpired(retained, now())) throw expired();
        signal.throwIfAborted();
        // Persist the reservation before checking credentials. An interrupted
        // check consumes its reservation and never extends the original lease.
        const ordinal = ++recovery.used;
        recovery.nextCheckAt = now() + authRecoveryDelay(ordinal);
        await intents.keep(provider, {...retained, recovery}, now());
        const began = now();
        try {
          let grant;
          for (;;) {
            try { grant = bind(await withinIntent(verify)); break; }
            catch (failure) {
              transition = failure.code === 'AUTH_CONNECTING' && auth.authorizationTransition?.(provider);
              if (!transition) throw failure;
              await withinIntent(() => transition);
            }
          }
          await event(a, 'AUTH_RECOVERY_CHECK', 'Success', {ordinal, budget: recovery.limit, durationMs: Math.max(0, now() - began)});
          return grant;
        } catch (failure) {
          await event(a, 'AUTH_RECOVERY_CHECK', 'Failure', {ordinal, budget: recovery.limit,
            code: safeError(failure).code, durationMs: Math.max(0, now() - began)});
          if (!transientAuth.has(failure.code)) {
            // A failed first consent exchange cannot manufacture a grant.
            if (failure.code === 'AUTH_REQUIRED' && error.code === 'AUTH_NETWORK') throw error;
            throw failure;
          }
          error = failure;
          recovery.nextCheckAt = now() + authRecoveryDelay(ordinal);
          await intents.keep(provider, {...retained, recovery}, now());
        }
      }
      await event(a, 'AUTH_RECOVERY_EXHAUSTED', 'Failure', {code: safeError(error).code,
        ordinal: recovery.used, budget: recovery.limit});
      throw error;
    }
    const setStage = async state => {
      a = await store.patch(id, {state, code: undefined, message: undefined, nextAction: undefined});
      await event(a, state);
    };
    let uploadStarted = false;
    let transferBegan;
    try {
      signal.throwIfAborted();
      if (!capture) publicSource(input.sourceUrl);
      if (resume && pendingExpired(resume, now())) throw expired();
      if (!resume) await setStage("AUTH_CHECK");
      // Obtain a live, account-verified token once. Shelf status is only a
      // projection and cannot authorize a durable save.
      let grant;
      if (resume?.recovery) grant = await recoverAuthorization(fail(a.code ?? 'AUTH_CHANGED', a.message));
      else {
        const authEpoch = auth.epoch?.(provider);
        try { grant = bind(await waitFor(verify())); }
        catch (error) {
          signal.throwIfAborted();
          if (transientAuth.has(error.code)) grant = await recoverAuthorization(error);
          else {
            if (!canWait || !interactive || !authorizeOnClick.has(error.code) && error.code !== 'AUTH_GESTURE_REQUIRED') throw error;
            binding ??= auth.binding?.(provider);
            await park('AWAITING_AUTH', error);
            try {
              if (auth.epoch?.(provider)!==authEpoch||auth.authorizationTransition?.(provider))throw authChanged();
              const began = now();
              try { await withinIntent(() => auth.connect(provider)); }
              finally { await event(a, 'AUTH_WAIT', 'Uncertain', {durationMs: Math.max(0, now() - began)}); }
              grant = bind(await withinIntent(verify));
            } catch (loginError) {
              signal.throwIfAborted();
              if (transientAuth.has(loginError.code)) grant = await recoverAuthorization(loginError);
              else if (loginError.code === 'AUTH_GESTURE_REQUIRED') {
                a = await store.patch(id, safeError(loginError));
                keepWaiting = true;
                return await publish(a);
              } else throw loginError;
            }
          }
        }
      }
      if (retained && pendingExpired(retained, now())) throw expired();
      await setStage("SOURCE_CHECK");
      let source;
      try {
        source = capture?.source ?? await acquire(input,signal);
        signal.throwIfAborted();
        if(retry?.filename)source.filename=retry.filename;
      }
      catch (error) {
        if (!canWait || error.code !== "SOURCE_PERMISSION_REQUIRED") throw error;
        await park("AWAITING_SOURCE", error, null);
        keepWaiting = true;
        return await publish(a);
      }
      signal.throwIfAborted();
      if (retained && pendingExpired(retained, now())) throw expired();
      if (capture) {
        passiveObservation(() => capture.prepare?.(grant));
        await event(a, 'DESTINATION_RESOLVED', 'Success', {requestedMode:capture.mode,
          destinationMode:capture.folder?'redown':'direct', ...(capture.fallback?{code:'PREFERRED_FOLDER_NOT_READY'}:{})});
      }
      for (;;) {
        if (grant.isCurrent?.() === false) grant = await recoverAuthorization(authChanged());
        a = await store.patch(id, {
          filename: source.filename,
          mime: source.mime,
          bytes: source.bytes.byteLength,
          preview: source.preview,
          state: "UPLOADING",
          cancellable:true,
        });
        await event(a, "UPLOADING", 'Uncertain', {requestedBytes:source.bytes.byteLength});
        if (grant.isCurrent?.() !== false) break;
      }
      if (native && !resume) passiveObservation(onAccepted);
      transferBegan = now();
      signal.throwIfAborted();
      if (retained && pendingExpired(retained, now())) throw expired();
      uploadStarted = true;
      const receipt = await adapters[provider].upload({
        bytes: source.bytes,
        signal,
        onCommitting:()=>{
          signal.throwIfAborted();
          job.committing=true;
          void store.patch(id,{cancellable:false}).then(row=>{
            try{void Promise.resolve(observe(row)).catch(()=>{});}catch{}
          }).catch(()=>{});
        },
        filename: source.filename,
        mime: source.mime,
        token: grant.accessToken,
        expectedRoot: provider === "onedrive" ? grant.identity?.[1] : undefined,
        ...(capture?.folder?{folder:capture.folder}:{}),
        attemptId: id,
        onConfirming: async () => {
          a = await store.patch(id, { state: "CONFIRMING" });
          await event(a, "CONFIRMING");
        },
      });
      if (a.state !== "CONFIRMING") {
        a = await store.patch(id, { state: "CONFIRMING" });
        await event(a, "CONFIRMING");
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
      const durationMs = Math.max(0, now() - transferBegan);
      const savedTo = {
        provider, accountId: grant.identity?.[0],
        ...(capture?{mode:capture.folder?'redown':'direct',folder:capture.folder??null}:{}),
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
        ...(warnings.has(id)
          ? { diagnosticsWarning: "DIAGNOSTICS_STORAGE_UNAVAILABLE" }
          : {}),
        message: "Provider confirmed the saved file.",
        nextAction: "View the file on the provider website.",
      }, capture ? undefined : onVerified);
      await event(a, "SAVED", "Success", {
        bytes: a.bytes,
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
      const state=cancelled?'CANCELLED':e.uncertain||(uploadStarted&&!e.definitive)?'UNCERTAIN':'FAILED';
      let expiresAt;
      const until=retained?.expiresAt??retry?.expiresAt??now()+CONTINUE_WINDOW_MS;
      if(state!=='UNCERTAIN'&&!job.committing&&binding?.[0]&&intents?.keepRetry&&
          !pendingExpired({expiresAt:until},now())&&!['AUTH_ACCOUNT_CHANGED','PENDING_SAVE_EXISTS'].includes(error.code)){
        try{
          await keepRetry(provider,{id,input,identity:binding,
            ...(uploadStarted?{filename:a.filename}:{}),expiresAt:until});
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
        ...(capture?{captureNoPublication:state==='FAILED'&&!job.committing,
          captureFolderUnavailable:state==='FAILED'&&!job.committing&&e.folderUnavailable===true}:{}),
        ...error,
        ...(warnings.has(id)
          ? { diagnosticsWarning: "DIAGNOSTICS_STORAGE_UNAVAILABLE" }
          : {}),
      });
      await event(a, state, state === "FAILED" ? "Failure" : state === "CANCELLED" ? "Cancelled" : "Uncertain", {
        code: error.code,
        cause: error.message,
        ...(uploadStarted?{requestedBytes:a.bytes,durationMs:Math.max(0,now()-transferBegan)}:{}),
        ...(Number.isInteger(e.httpStatus) ? { httpStatus: e.httpStatus } : {}),
      });
    } finally {
      if (retained && !keepWaiting) await intents.remove(provider, id).catch(() => {});
    }
    if (warnings.has(id))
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
    const identity = JSON.stringify(options.capture ? [input.provider, options.capture.identity,
      options.capture.mode,options.capture.digest,options.capture.source.filename] : [
        input.provider,
        input.sourceUrl,
        input.hostUrl || "",
        input.filename || "",
      ]);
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
      if (running.size >= MAX_ACTIVE_SAVES)
        throw fail("RESOURCE_BUSY", "Two provider saves are already running.", "Wait for a save to finish, then try again.");
      const job={identity,provider:input.provider,controller:new AbortController(),committing:false};
      const promise = execute(input, id, options,job).finally(() => {
        running.delete(id);
        warnings.delete(id);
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
      await event(result,'CANCELLED','Cancelled');
      await publish(result);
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
          await event(result,'FAILED','Failure',{code:result.code});
          await publish(result);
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
      if(stopping||running.size>=MAX_ACTIVE_SAVES)throw fail('RESOURCE_BUSY','Wait for an active save to finish.');
      if(!await intents.takeRetry(provider,id))throw expired();
      const result=await start({...intent.input,requestId:crypto.randomUUID()},{retry:intent});
      if(store.disableRetry){
        const updated=await store.disableRetry(id,result.id);
        try{void Promise.resolve(observe(updated)).catch(()=>{});}catch{}
      }
      return result;
    }finally{retrying.delete(id);}
  }
  return {
    start, pending, resume, cancel, cancelAll, expirePending, retry,
    async afterLogin(provider) {
      const intent = await intents?.get(provider);
      const active = intent && running.get(intent.id);
      if (active) return active.promise;
      const waiting = await pending(provider);
      if (waiting?.state === "AWAITING_AUTH") return resume(provider, waiting.id, false);
    },
  };
}
