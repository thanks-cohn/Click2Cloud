import { resolveMenuAction } from '../core/action-resolver.mjs';
import { operationIdentity, passiveObservation } from '../core/boundary-observation.mjs';
import { stableId } from '../core/menu-identity.mjs';

// Chrome's callback is the only registration acknowledgement. A returned ID or
// a saved generation is never proof that Chrome installed a menu.
const freeze = Object.freeze;
function freezeTree(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) freezeTree(child);
    Object.freeze(value);
  }
  return value;
}
function signal(sink, event) { try { return (typeof sink === 'function' ? sink(event) : sink?.emit?.(event)) || 0; } catch { return 0; } }
function issue(code) { return Object.assign(new Error(code), { code }); }
const owners = new WeakMap();
const contextNames = new Set(['all', 'page', 'frame', 'selection', 'link', 'editable', 'image', 'video', 'audio', 'launcher', 'browser_action', 'page_action', 'action']);
const localItemId=stableId('provider-entry','local');
const localDividerId=stableId('provider-entry','local-divider');

export function generateChromePlan(spec) {
  if (!spec || spec.schemaVersion !== 1 || !Number.isSafeInteger(spec.generation) || spec.generation < 1 || !Array.isArray(spec.rows)) throw issue('INVALID_MENU_SPEC');
  const seen = new Set();
  const parents = new Map();
  const plan = [];
  const siblingCounts = new Map();
  for (const row of spec.rows) {
    if (!row || typeof row.id !== 'string' || !row.id || seen.has(row.id)) throw issue('DUPLICATE_OR_INVALID_ITEM');
    const parentKey = row.parentId ?? null;
    const expectedIndex = siblingCounts.get(parentKey) ?? 0;
    if (row.siblingIndex !== expectedIndex) throw issue('INVALID_SIBLING_INDEX');
    siblingCounts.set(parentKey, expectedIndex + 1);
    if (!['branch', 'save', 'separator', 'navigation', 'provider-action'].includes(row.role) || typeof row.enabled !== 'boolean' || typeof row.visible !== 'boolean') throw issue('INVALID_NATIVE_STATE');
    if (row.parentId != null && (!seen.has(row.parentId) || parents.get(row.parentId) !== 'branch')) throw issue('INVALID_MENU_PARENT');
    if (!['normal', 'separator'].includes(row.type) || !Array.isArray(row.contexts) || !row.contexts.length || row.contexts.some(x => !contextNames.has(x))) throw issue('INVALID_NATIVE_PROPERTIES');
    if (row.type === 'separator' && row.role !== 'separator') throw issue('INVALID_SEPARATOR');
    if (row.type === 'normal' && typeof row.label !== 'string') throw issue('INVALID_MENU_LABEL');
    const properties = { id: row.id, type: row.type, contexts: freeze([...row.contexts]), enabled: row.enabled !== false, visible: row.visible !== false };
    if (row.parentId != null) properties.parentId = row.parentId;
    if (row.type !== 'separator') properties.title = row.label;
    plan.push(freeze({ itemId: row.id, actionId: row.actionId ?? null, target: row.target ?? null, ...(row.basicTarget?{basicTarget:row.basicTarget}:{}), parentId: row.parentId ?? null, properties: freeze(properties) }));
    seen.add(row.id); parents.set(row.id, row.role);
  }
  return freeze({ schemaVersion: 1, generation: spec.generation, rows: freeze(plan), evidenceClass: 'generated' });
}

export function createChromeRegistrar({ chrome, timeoutMs = 3000, sink, persist, readRegistration, retiredRoots = [], epoch = 1, dispatch, dispatchAttention, isIndependentProvider=()=>false, getAuthorization, onOutcome, nextOperationId, beforeClick=async()=>{},beforeApply=async()=>{},onGesture, observeClick, depthClick, readDepthClickRow, dispatchOwnsAuthorization=false } = {}) {
  if (owners.has(chrome)) throw issue('REGISTRAR_ALREADY_OWNED');
  if (!chrome?.contextMenus?.create) throw issue('CHROME_UNAVAILABLE');
  if (!Number.isFinite(timeoutMs) || timeoutMs < 1) throw issue('INVALID_ACK_TIMEOUT');
  let queue = Promise.resolve();
  let desired = null;
  let generated = null;
  let acknowledged = null;
  let lastAcknowledged = null;
  let observed = null;
  const nextId = () => nextOperationId ? nextOperationId() : operationIdentity();
  let closed = false;
  let pending = 0;
  let lastOutcome = null;
  let acknowledgements = freeze([]);
  const accepted = new Map();
  const known = new Map(), installed = new Map(), inFlight = new Map();
  let registrationLoaded = false, registration;

  const emit = (stage, outcome, code, id, generation, requires = [], count = 0) => signal(sink, { stage, outcome, code, operationId: id, generation, epoch, requires, count });
  function native(method, args) {
    return new Promise((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => { if (!settled) { settled = true; reject(issue('CHROME_ACK_TIMEOUT')); } }, timeoutMs);
      const callback = () => {
        // runtime.lastError must be read inside the callback; never export its
        // message, which may contain labels, private paths or arbitrary text.
        const nativeError = chrome.runtime?.lastError;
        if (settled) return;
        settled = true; clearTimeout(timer);
        if (!nativeError) { resolve(); return; }
        // Only these exact Chromium errors inform discovery. Never retain raw
        // messages or interpret permission, callback or parent errors as absence.
        const itemId = typeof args[0] === 'string' ? args[0] : args[0].id;
        const code = nativeError.message === `Cannot find menu item with id ${itemId}` ? 'CHROME_ITEM_MISSING'
          : nativeError.message === `Cannot create item with duplicate id ${itemId}` ? 'CHROME_ITEM_EXISTS' : 'CHROME_API_ERROR';
        reject(issue(code));
      };
      try { chrome.contextMenus[method](...args, callback); }
      catch { if (!settled) { settled = true; clearTimeout(timer); reject(issue('CHROME_API_THROW')); } }
    });
  }
  async function upsert(properties, beforeCreate,abortSignal) {
    const { id, ...changes } = properties;
    const update = async () => { await native('update', [id, changes]); return 'update'; };
    const create = async () => {
      if(beforeCreate)await beforeCreate();
      await native('create', [properties]);return 'create';
    };
    if (!chrome.contextMenus.update) return create();
    try { return await update(); }
    catch (error) { if (error.code !== 'CHROME_ITEM_MISSING') throw error; }
    try { return await create(); }
    catch (error) {
      // Chrome may have created the row even though its callback never arrived.
      if (!['CHROME_ITEM_EXISTS', 'CHROME_ACK_TIMEOUT'].includes(error.code)) throw error;
      abortSignal?.throwIfAborted();
      try { return await update(); }
      catch (probe) { if (probe.code === 'CHROME_ITEM_MISSING') throw error; throw probe; }
    }
  }
  async function remove(itemId) {
    try { await native('remove', [itemId]); }
    catch (error) { if (error.code !== 'CHROME_ITEM_MISSING') throw error; }
    installed.delete(itemId);
  }
  async function save(value, id, generation) {
    if (!persist) return true;
    try { await persist(value); emit('persistence.commit', 'ok', 'REGISTRAR_STATE_SAVED', id, generation); return true; }
    catch { emit('persistence.commit', 'failed', 'REGISTRAR_STATE_WRITE_FAILED', id, generation); return false; }
  }
  function samePlan(a, b) {
    if (a.rows.length !== b.rows.length) return false;
    return a.rows.every((row, i) => {
      const x = row.properties, y = b.rows[i].properties;
      const target = row.target, otherTarget = b.rows[i].target;
      const sameTarget = target === otherTarget || !!target && !!otherTarget && ['provider','connectionId','accountId','bucketName','prefix'].every(key => target[key] === otherTarget[key]);
      return sameTarget && row.actionId === b.rows[i].actionId && x.id === y.id && x.parentId === y.parentId && x.title === y.title && x.type === y.type && x.enabled === y.enabled && x.visible === y.visible && x.contexts.join(',') === y.contexts.join(',');
    });
  }
  const nativePropertiesEqual = (a, b) => a && JSON.stringify(a) === JSON.stringify(b);
  const currentFailure = error => ['CONFIGURATION_RECORD_MISSING','CONFIGURATION_CORRUPT','CONFIGURATION_CONFLICT','STALE_GENERATION'].includes(error?.code) ? error.code : 'CURRENT_READ_UNAVAILABLE';
  function apply(spec,{signal:abortSignal}={}) {
    abortSignal?.throwIfAborted();
    if (closed) { emit('chrome.apply', 'blocked', 'REGISTRAR_CLOSED', nextId(), spec?.generation); return Promise.resolve(freeze({ state: 'blocked', code: 'REGISTRAR_CLOSED' })); }
    const id = nextId();
    let plan;
    try { plan = generateChromePlan(spec); freezeTree(spec); }
    catch (error) { emit('chrome.plan', 'failed', error.code, id, spec?.generation); return Promise.resolve(freeze({ state: 'failed', code: error.code })); }
    if (desired && spec.generation < desired.generation) {
      emit('chrome.plan', 'blocked', 'STALE_GENERATION', id, spec.generation);
      return Promise.resolve(freeze({ state: 'blocked', code: 'STALE_GENERATION', generation: spec.generation }));
    }
    const previous = accepted.get(spec.generation);
    if (previous && !samePlan(previous, plan)) { emit('chrome.plan', 'blocked', 'GENERATION_CONFLICT', id, spec.generation); return Promise.resolve(freeze({ state: 'blocked', code: 'GENERATION_CONFLICT', generation: spec.generation })); }
    if (inFlight.has(spec.generation)) return inFlight.get(spec.generation);
    if (!pending && (!persist || lastOutcome?.persistence === 'saved') && acknowledged?.generation === spec.generation && samePlan(generateChromePlan(acknowledged), plan)) {
      emit('chrome.apply', 'ok', 'UNCHANGED_ACK_REUSED', id, spec.generation);
      return Promise.resolve(freeze({ state: 'completed', code: 'UNCHANGED_ACK_REUSED', generation: spec.generation, appliedGeneration: acknowledged.generation, failedItems: 0, nativeMutations: 0 }));
    }
    accepted.set(spec.generation, plan);
    // Only retain desired/applied generation plans: this is not an unbounded
    // snapshot database. Historical models belong to the versioned menu store.
    for (const key of accepted.keys()) if (key < spec.generation - 1) accepted.delete(key);
    desired = spec; generated = plan; pending++;
    const planSignal = emit('chrome.plan', 'ok', 'PLAN_GENERATED', id, spec.generation, [], spec.rows.length);
    const work = async () => {
      const blocked = code => lastOutcome = freeze({ state: 'blocked', code, generation: spec.generation, appliedGeneration: null });
      try { abortSignal?.throwIfAborted();await beforeApply(spec);abortSignal?.throwIfAborted(); }
      catch (error) { return blocked(currentFailure(error)); }
      if (!registrationLoaded) {
        try { registration = await readRegistration?.(); abortSignal?.throwIfAborted(); registrationLoaded = true; }
        catch { emit('persistence.read','failed','REGISTRAR_STATE_READ_FAILED',id,spec.generation); }
        // The saved list is a mutation journal, never a fresh Chrome ACK.
        for (const rows of [registration?.desired?.rows, registration?.nativeRows]) {
          if (!Array.isArray(rows)) continue;
          for (const row of rows) if (typeof row?.id === 'string' && row.id && (row.parentId == null || typeof row.parentId === 'string')) known.set(row.id, row.parentId ?? null);
        }
        if (!Array.isArray(registration?.nativeRows)) for (const root of retiredRoots) known.set(root, null);
      }
      const acks = [];
      const failed = new Set();
      const wanted = new Map(plan.rows.map(row => [row.itemId, row.parentId]));
      const priorParents = new Map(known);
      const possible = new Map([...known, ...wanted]);
      const obsolete = [...known].filter(([itemId]) => !wanted.has(itemId));
      const hasLocal=wanted.has(localItemId),hadLocal=priorParents.has(localItemId);
      const hasDivider=wanted.has(localDividerId);
      const tailAcknowledged=registration?.state==='acknowledged'&&registration.localTailVersion===1;
      let moveLocalTail=hasLocal&&hadLocal&&(!tailAcknowledged||hasDivider&&!priorParents.has(localDividerId));
      // Existing builds without the journal are upgraded once. For an equal
      // acknowledged plan a cold worker only probes Chrome, with no disk writes.
      const stableRegistration = registration?.state === 'acknowledged' && registration.appliedGeneration === spec.generation &&
        Array.isArray(registration.nativeRows) && !obsolete.length && registration.nativeRows.length === wanted.size &&
        (!hasLocal||tailAcknowledged)&&registration.nativeRows.every(row => wanted.has(row.id) && wanted.get(row.id) === row.parentId);
      const record = (state, rows, appliedGeneration) => ({ desired: spec, appliedGeneration, epoch, state,
        nativeRows: [...rows].map(([id, parentId]) => ({ id, parentId })),
        ...(hasLocal&&state==='acknowledged'?{localTailVersion:1}:{}) });
      let journalStarted=false;
      async function startJournal(){
        abortSignal?.throwIfAborted();
        if(journalStarted)return;
        const receipt=record('applying',possible,null);
        if(!await save(receipt,id,spec.generation))throw issue('REGISTRAR_STATE_WRITE_FAILED');
        registration=receipt;
        journalStarted=true;
        abortSignal?.throwIfAborted();
      }
      if(!stableRegistration)try{await startJournal();}
      catch(error){return blocked(error.code);}
      try { abortSignal?.throwIfAborted();await beforeApply(spec);abortSignal?.throwIfAborted(); }
      catch (error) { return blocked(currentFailure(error)); }
      for (const [itemId, parent] of possible) known.set(itemId, parent);
      const applySignal = emit('chrome.apply', 'started', 'APPLY_STARTED', id, spec.generation, planSignal ? [planSignal] : []);
      const rowSignals = new Map();
      const failureSignals = [];
      let acknowledgedCount = 0;
      acknowledged = null; observed = null;
      for (let rowIndex = 0; rowIndex < plan.rows.length; rowIndex++) {
        abortSignal?.throwIfAborted();
        const row = plan.rows[rowIndex];
        const prerequisites = [applySignal, rowSignals.get(row.parentId)].filter(Boolean);
        if (row.parentId && failed.has(row.parentId)) {
          failed.add(row.itemId);
          acks.push(freeze({ method: 'create', itemId: row.itemId, state: 'blocked', code: 'PARENT_NOT_ACKNOWLEDGED' }));
          const rowSignal = emit('chrome.ack', 'blocked', 'PARENT_NOT_ACKNOWLEDGED', id, spec.generation, prerequisites, rowIndex + 1);
          rowSignals.set(row.itemId, rowSignal); if (rowSignal) failureSignals.push(rowSignal);
          continue;
        }
        try {
          const priorParent = priorParents.get(row.itemId);
          const precedingSibling=hasLocal&&hadLocal&&row.parentId===wanted.get(localItemId)&&
            row.itemId!==localItemId&&row.itemId!==localDividerId;
          const siblingAppended=precedingSibling?async()=>{
            moveLocalTail=true;
            if(!journalStarted){await startJournal();await beforeApply(spec);}
          }:undefined;
          if(siblingAppended&&priorParents.has(row.itemId)&&priorParent!==row.parentId)await siblingAppended();
          // Updating an existing Chrome row retains its creation position.
          // Repair only this tail after a preceding sibling was appended, or
          // when an older/partial journal has no proof of the tail order.
          if(moveLocalTail&&row.itemId===(hasDivider?localDividerId:localItemId)&&!failed.size){
            await startJournal();
            await beforeApply(spec);
            abortSignal?.throwIfAborted();
            if(hasDivider)await remove(localDividerId);
            abortSignal?.throwIfAborted();
            await remove(localItemId);
          }
          // Chrome update cannot detach a child to the top level. Canonical
          // generated IDs bind their parent, so this only affects supplied IDs.
          if (!row.parentId && (installed.get(row.itemId)?.parentId ?? priorParent)) await remove(row.itemId);
          abortSignal?.throwIfAborted();
          const method = nativePropertiesEqual(installed.get(row.itemId), row.properties) ? 'retain' : await upsert(row.properties,async()=>{await siblingAppended?.();abortSignal?.throwIfAborted();},abortSignal);
          installed.set(row.itemId, row.properties);
          acks.push(freeze({ method, itemId: row.itemId, state: 'acknowledged', code: 'CHROME_ACK' }));
          acknowledgedCount++;
          rowSignals.set(row.itemId, emit('chrome.ack', 'ok', 'ITEM_ACKNOWLEDGED', id, spec.generation, prerequisites, rowIndex + 1));
        } catch (error) {
          installed.delete(row.itemId);
          failed.add(row.itemId);
          acks.push(freeze({ method: 'create', itemId: row.itemId, state: error.code === 'CHROME_ACK_TIMEOUT' ? 'uncertain' : 'failed', code: error.code }));
          const rowSignal = emit('chrome.ack', error.code === 'CHROME_ACK_TIMEOUT' ? 'uncertain' : 'failed', error.code, id, spec.generation, prerequisites, rowIndex + 1);
          rowSignals.set(row.itemId, rowSignal); if (rowSignal) failureSignals.push(rowSignal);
        }
      }
      // Remove only known obsolete IDs after applying replacements. Descendant
      // removal first avoids cascading through a surviving or moved child.
      if (!failed.size) for (const [itemId] of obsolete.reverse()) {
        abortSignal?.throwIfAborted();
        try {
          await remove(itemId);
          known.delete(itemId);
          acks.push(freeze({ method:'remove', itemId, state:'acknowledged', code:'CHROME_ACK' }));
        } catch (error) {
          failed.add(itemId);
          acks.push(freeze({ method:'remove', itemId, state:'failed', code:error.code }));
          const rowSignal = emit('chrome.ack','failed',error.code,id,spec.generation);
          if (rowSignal) failureSignals.push(rowSignal);
        }
      }
      abortSignal?.throwIfAborted();
      acknowledgements = freeze(acks);
      if (!failed.size) acknowledged = lastAcknowledged = spec;
      const receipt = record(failed.size ? 'partial' : 'acknowledged', known, acknowledged?.generation ?? null);
      const durable = stableRegistration && !journalStarted && !failed.size || await save(receipt, id, spec.generation);
      if (durable) registration = receipt;
      lastOutcome = freeze({ state: failed.size ? 'partial' : durable ? 'completed' : 'partial', code: failed.size ? 'NATIVE_APPLY_INCOMPLETE' : durable ? 'NATIVE_ACKNOWLEDGED' : 'PERSISTENCE_FAILED', generation: spec.generation, appliedGeneration: acknowledged?.generation ?? null, failedItems: failed.size, persistence: durable ? 'saved' : 'failed' });
      emit('chrome.apply', failed.size ? 'partial' : 'ok', lastOutcome.code, id, spec.generation, failureSignals.length ? failureSignals : applySignal ? [applySignal] : [], acknowledgedCount);
      return lastOutcome;
    };
    const result = queue.then(work, work).finally(() => { pending--; inFlight.delete(spec.generation); });
    inFlight.set(spec.generation, result);
    queue = result.catch(() => {});
    return result;
  }
  function inspect() {
    return freeze({ schemaVersion: 1, epoch, pending, desired, generated, acknowledgedGeneration: acknowledged?.generation ?? null, lastAcknowledged, acknowledgements, observed, lastOutcome,
      coverage: freeze({ nativeApi: acknowledged ? 'acknowledged' : 'unknown', nativeBehavior: observed ? 'independently_observed' : 'not_observed', nativeRendering: observed?.rendering ? 'independently_observed' : 'not_observed', gaps: freeze([...(observed?.rendering ? [] : ['NATIVE_RENDERING_NOT_OBSERVED']), ...(observed && !observed.complete ? ['NATIVE_OBSERVATION_PARTIAL'] : [])]) }) });
  }
  function resolveClick(selection = {}) {
    const id = nextId();
    if (!acknowledged || desired?.generation !== acknowledged.generation || pending) {
      emit('resolver', 'blocked', 'NATIVE_GENERATION_UNACKNOWLEDGED', id, selection.generation);
      return freeze({ state: 'blocked', code: 'NATIVE_GENERATION_UNACKNOWLEDGED' });
    }
    const result = resolveMenuAction(acknowledged, { ...selection, acknowledgedGeneration: acknowledged.generation });
    emit('resolver', result.state === 'completed' ? 'ok' : 'blocked', result.code, id, acknowledged.generation);
    return result;
  }
  // A failed independent Basic root cannot erase a fully acknowledged R2 route.
  // Keep the global generation partial and require each exact ancestor ACK.
  function cloudflareRouteAcknowledged(itemId,generation) {
    if(pending||lastOutcome?.code!=='NATIVE_APPLY_INCOMPLETE'||lastOutcome.persistence!=='saved'||
      desired?.generation!==generation||lastOutcome.generation!==generation)return false;
    const rows=new Map(desired.rows.map(row=>[row.id,row]));
    const failed=acknowledgements.filter(ack=>ack.state!=='acknowledged');
    if(!failed.length||failed.some(ack=>{
      const row=rows.get(ack.itemId);
      return !row||!isIndependentProvider(row.providerAction??row.origin?.provider);
    }))return false;
    const row=rows.get(itemId);
    return row?.role==='save'&&row.target?.provider==='cloudflare'&&row.actionKind!=='attention'&&
      row.enabled&&row.visible&&exactAncestorsAcknowledged(row,rows);
  }
  function exactAncestorsAcknowledged(row,rows=new Map(desired.rows.map(row=>[row.id,row]))){
    const currentAcks=new Set(acknowledgements.filter(ack=>ack.state==='acknowledged').map(ack=>ack.itemId));
    while(row){
      if(!installed.has(row.id)||!currentAcks.has(row.id))return false;
      if(row.parentId===null)return true;
      row=rows.get(row.parentId);
    }
    return false;
  }
  async function handleClickBase(info = {}, tab, depthAuthorization, observation) {
    try{await beforeClick(info);}catch(error){const out=freeze({state:'blocked',code:error.code==='STALE_GENERATION'?'STALE_GENERATION':'CURRENT_AUTHORIZATION_REQUIRED'});try{onOutcome?.(out);}catch{}return out;}
    const itemId=String(info.menuItemId), row=desired?.rows.find(r=>r.id===itemId);
    const context=['video','audio'].includes(info.mediaType)?info.mediaType:info.srcUrl?'image':info.linkUrl?'link':'page';
    // Only targetless independent actions may use an individual Chrome ACK.
    // The owner's beforeClick validates CURRENT; the Basic API checks its own OAuth.
    const independent=!pending&&lastOutcome?.generation===desired?.generation&&
      lastOutcome?.code==='NATIVE_APPLY_INCOMPLETE'&&lastOutcome.persistence==='saved'&&
      row?.role==='provider-action'&&!row.target&&isIndependentProvider(row.providerAction)&&
      (row.basicTarget?exactAncestorsAcknowledged(row):installed.has(row.id));
    const scopedCloudflare=dispatchOwnsAuthorization&&cloudflareRouteAcknowledged(itemId,desired?.generation);
    const providerPlan=independent||scopedCloudflare?desired:acknowledged;
    // Passive identity join after cold-start hydration; never authorizes a route.
    passiveObservation(observation,{stage:'native.identity',row:providerPlan?.rows.find(r=>r.id===itemId),menuGeneration:providerPlan?.generation});
    if(providerPlan?.rows.some(r=>r.id===itemId&&r.role==='provider-action')){
      const selection={itemId,generation:providerPlan.generation,context,authorizedTargets:[]};
      const r=independent?resolveMenuAction(providerPlan,{...selection,acknowledgedGeneration:providerPlan.generation}):resolveClick(selection);
      if(r.state!=='completed'||!dispatch)return r;
      try{const out=await dispatch(r.action,{info,tab,observation,...(depthAuthorization?{depthAuthorization}:{}),generation:r.generation});onOutcome?.(out);return out;}catch{return {state:'failed',code:'PROVIDER_ACTION_FAILED'};}
    }
    // If only part of Chrome's tree acknowledged, a confirmed provider-only
    // row can still open attention. This path never supplies a save source.
    if(dispatchAttention&&!pending&&lastOutcome?.generation===desired?.generation&&
      lastOutcome?.code==='NATIVE_APPLY_INCOMPLETE'&&row?.role==='provider-action'&&
      !isIndependentProvider(row.providerAction)&&row.enabled&&row.visible&&row.contexts.includes(context)&&installed.has(row.id)){
      let result;
      try{result=await dispatchAttention(row.providerAction,info);}
      catch{result=freeze({state:'failed',code:'PROVIDER_ACTION_FAILED'});}
      try{onOutcome?.(result);}catch{}
      return result;
    }
    // The product engine already validates durable CURRENT, ACK, context,
    // exact action binding and fresh authority. Do not do a second resolution
    // with a different authority observation before sending it the gesture.
    if(dispatchOwnsAuthorization){
      const generation=scopedCloudflare?desired.generation:acknowledged?.generation;
      if(!pending&&generation!=null&&desired?.generation===generation&&row?.role==='save'&&dispatch){
        let result;
        try{result=await dispatch(row,{info,tab,generation,observation,depthAuthorization});}
        catch{result={state:'failed',code:'DISPATCH_FAILED'};}
        try{onOutcome?.(result);}catch{}
        return result;
      }
    }
    let authorization;
    try { authorization = await (depthAuthorization??getAuthorization)?.(depthAuthorization?row.target:info, tab); }
    catch { authorization = null; }
    if (!authorization || !Array.isArray(authorization.authorizedTargets)) {
      const row=acknowledged?.rows.find(r=>r.id===String(info.menuItemId)&&(r.setupProvider==='cloudflare'||r.role==='save'&&r.target?.provider==='cloudflare'));
      if(row&&dispatch&&!pending&&desired?.generation===acknowledged.generation){try{const out=await dispatch({providerAction:'cloudflare',reconnectOnly:true,target:row.target,itemId:row.id},{info,tab,observation,...(depthAuthorization?{depthAuthorization}:{})});onOutcome?.(out);return out;}catch{return {state:'blocked',code:'PROVIDER_ACTION_FAILED'};}}
      const result = freeze({ state: 'blocked', code: 'CURRENT_AUTHORIZATION_REQUIRED' });
      emit('auth.check', 'blocked', result.code, nextId(), acknowledged?.generation);
      try { onOutcome?.(result); } catch {}
      return result;
    }
    const result = resolveClick({ itemId: String(info.menuItemId), generation: acknowledged?.generation, context: ['video','audio'].includes(info.mediaType)?info.mediaType:info.mediaType === 'image' || info.srcUrl ? 'image' : info.linkUrl ? 'link' : 'page', authorizedTargets: authorization.authorizedTargets });
    if(result.state!=='completed'&&['SCOPE_UNAUTHORIZED','ITEM_DISABLED'].includes(result.code)){const row=acknowledged?.rows.find(r=>r.id===String(info.menuItemId)&&(r.setupProvider==='cloudflare'||r.role==='save'&&r.target?.provider==='cloudflare'));if(row&&dispatch){try{const out=await dispatch({providerAction:'cloudflare',reconnectOnly:true,target:row.target,itemId:row.id},{info,tab,observation,...(depthAuthorization?{depthAuthorization}:{})});onOutcome?.(out);return out;}catch{}}}
    if (result.state !== 'completed') { try { onOutcome?.(result); } catch {} return result; }
    if (!dispatch) {
      const blocked = freeze({ state: 'blocked', code: 'AUTHORIZED_DISPATCHER_REQUIRED' });
      emit('intent', 'blocked', blocked.code, nextId(), acknowledged?.generation);
      try { onOutcome?.(blocked); } catch {} return blocked;
    }
    try { const outcome = await dispatch(result.action, { info, tab, observation, authorization, ...(depthAuthorization?{depthAuthorization}:{}), generation:result.generation }); try { onOutcome?.(outcome); } catch {} return outcome; }
    catch { const failed = freeze({ state: 'failed', code: 'DISPATCH_FAILED' }); emit('intent', 'failed', failed.code, nextId(), acknowledged?.generation); try { onOutcome?.(failed); } catch {} return failed; }
  }
  async function handleClick(info = {}, tab) {
    let observation;
    try { const candidate=observeClick?.({attemptId:crypto.randomUUID(),timestampUtc:new Date().toISOString(),monotonicMs:performance.now(),menuGeneration:(desired??acknowledged)?.generation,info,tab,row:(desired??acknowledged)?.rows.find(r=>r.id===String(info.menuItemId))});if(typeof candidate==='function')observation=candidate;else if(candidate&&typeof candidate.then==='function')void Promise.resolve(candidate).catch(()=>{}); } catch {}
    const observed=(stage,extra={})=>passiveObservation(observation,{stage,...extra});
    let outcome;
    try {
      let row=(desired??acknowledged)?.rows.find(r=>r.id===String(info.menuItemId));
      if(!desired&&!acknowledged&&readDepthClickRow){try{row=await readDepthClickRow(String(info.menuItemId));}catch{}}
      outcome=row?.origin?.mode==='depth'&&typeof depthClick==='function'
        ?await depthClick(row,info,tab,authorization=>handleClickBase(info,tab,authorization,observation))
        :await handleClickBase(info,tab,undefined,observation);
      return outcome;
    } finally { observed('native.terminal',{result:outcome??{state:'uncertain'}}); }
  }
  const listener = (info, tab) => {
    try{onGesture?.(info,tab);}catch{}
    void handleClick(info, tab).catch(()=>{});
  };
  chrome.contextMenus.onClicked?.addListener(listener);
  const owner = freeze({ apply, inspect, resolveClick, handleClick, cloudflareRouteAcknowledged,
    async recover(spec) {
      emit('chrome.recovery', 'interrupted', 'PREVIOUS_PROCESS_ACK_NOT_CURRENT', nextId(), spec?.generation);
      // Persisted ACKs are historical, never installed evidence for this epoch.
      return apply(spec);
    },
    addObservedEvidence(evidence) {
      if (!evidence || pending || desired?.generation !== acknowledged?.generation || evidence.generation !== acknowledged?.generation || typeof evidence.testId !== 'string' || !evidence.testId || !Array.isArray(evidence.itemIds) || new Set(evidence.itemIds).size !== evidence.itemIds.length || evidence.itemIds.some(id => !acknowledged.rows.some(row => row.id === id))) throw issue('INVALID_OBSERVED_EVIDENCE');
      observed = freeze({ evidenceClass: 'independently_observed', generation: evidence.generation, testId: evidence.testId, itemIds: freeze([...evidence.itemIds]), complete: evidence.complete === true && evidence.itemIds.length === acknowledged.rows.length, rendering: evidence.rendering === true });
      return observed;
    },
    close() { closed = true; chrome.contextMenus.onClicked?.removeListener(listener); owners.delete(chrome); }
  });
  owners.set(chrome, owner);
  return owner;
}
