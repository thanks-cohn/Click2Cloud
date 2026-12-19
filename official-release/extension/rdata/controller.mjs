import { POOLS, createEnrollment, validate, reserve, available, settle, renew, reconcile, anniversary, currentPeriod } from './accounting.mjs';
import { transact } from './store.mjs';
import { createStoryRegistry } from './story-codec.mjs';
import { cachedAccess } from '../premium.mjs';
import { JSON_V1 } from './codec.mjs';
import { journalKey, proofKey, updateProofs } from '../operations.mjs';

const codec = createStoryRegistry();
const iso = () => new Date().toISOString();
const pending = r => POOLS.some(k => r.pools[k].pending.length);
const signal = () => {
  const channel = new BroadcastChannel('redown-allowance');
  channel.postMessage('changed');
  channel.close();
};

function advance(state, time) {
  const r = validate(state.record);
  if (!time || time < r.nextReset) return;
  const next = renew(r, time, {boundaryVerified:true});
  if (pending(r)) state.history.push(r);
  state.record = next.record;
}

// Preserve older reservations separately. No late proof can debit the new month.
export function applyProof(state, output) {
  const result = {complete:'verified_success', failed:'definitive_no_delivery'}[output.state];
  if (!result) return;
  function finish(record) {
    const key = POOLS.find(k => record.pools[k].pending.includes(output.id));
    return key ? settle(record,key,output.id,result,record.updated) : record;
  }
  state.record = finish(state.record);
  state.history = state.history.map(finish).filter(pending);
}

export function admit(state, outputs, kind, now) {
  const decisions = {};
  const action = kind === 'screenshot' ? kind : 'right-click';
  for (const key of POOLS) {
    const group = [...new Map(outputs.filter(o => o.provider+':'+action === key).map(o=>[o.id,o])).values()];
    if (!group.length) continue;
    let r = state.record;
    let ok = available(r,key) >= group.length;
    for (const o of group) {
      if (!ok) break;
      const result = reserve(r,key,o.id,now);
      ok = result.decision === 'RESERVED';
      r = result.record;
    }
    if (ok) state.record = r;
    for (const o of group) decisions[o.id] = ok ? 'RESERVED' : 'GROUP_QUOTA_EXHAUSTED';
  }
  return decisions;
}

export function merge(state, remote, time) {
  validate(remote);
  if (!time || Date.parse(time)+999 < Date.parse(remote.updated)) throw Error('CLOCK_RECOVERY_PENDING');
  advance(state,time);
  const local = state.record;
  const first = [local,remote].sort((a,b) => a.anchor.localeCompare(b.anchor) || a.enrollment.localeCompare(b.enrollment))[0];
  const period = currentPeriod(first.anchor,time);
  const start = anniversary(first.anchor,period);
  const common = {anchor:first.anchor,enrollment:first.enrollment,period,nextReset:anniversary(first.anchor,period+1)};
  const rows = [local,remote].map((r,i) => {
    if (r.updated < start) {
      if (pending(r) && !state.history.some(h => h.enrollment===r.enrollment && h.period===r.period)) state.history.push(r);
      r = {...createEnrollment(first.enrollment,first.anchor),updated:start,revision:r.revision};
    }
    return {replicaId:String(i),location:i?'remote':'local',record:{...r,...common}};
  });
  state.record = reconcile(rows).record;
  state.provisional = false;
}

// Only apply an authenticated terminal decision to its original anniversary.
// An open dispute or an unsigned service failure cannot zero an allowance.
export function applyTransition(state, proof) {
  if (proof?.kind !== 'zero') return;
  const at = new Date(proof.checkedAt*1000).toISOString();
  const r = state.record;
  if (at < r.anchor || currentPeriod(r.anchor,at) !== r.period) return;
  if (POOLS.some(key=>r.pools[key].remaining)) {
    for (const key of POOLS) r.pools[key].remaining = 0;
    r.revision++;
    if (at > r.updated) r.updated = at;
  }
}

export function controller({providers,storage,access=cachedAccess,commit=transact,notify=signal,verifiedTime=()=>undefined,report=()=>{}}) {
  let active, again = false;
  // Internal diagnostics only; no IDs, paths, payloads, or tokens.
  function observed(stage,error) {
    const code = error?.code ?? error?.message;
    try { report({stage,code:/^[A-Z_]{1,64}$/.test(code??'')?code:'RDATA_SYNC_UNAVAILABLE'}); } catch {}
  }
  async function free() {
    const status = await access();
    if (status !== 'free' && status?.kind !== 'zero') throw Error('FREE_INACTIVE');
    return status;
  }
  async function transaction(fn, time=verifiedTime(), recovery) {
    const status = await free();
    const result = await commit(old => {
      let state = old ?? {record:createEnrollment(crypto.randomUUID(),time || iso()), provisional:true, history:[], known:{}, dirty:true};
      const before = JSON.stringify(old);
      try { validate(state.record); }
      catch (error) {
        // Never replace damaged internal evidence with a new grant.
        if (!recovery) throw error;
        state = {record:recovery,history:[],known:{},dirty:true,provisional:false,damaged:old};
      }
      advance(state,time);
      applyTransition(state,status);
      const value = fn(state);
      const changed = before !== JSON.stringify(state);
      if (changed) state.dirty = true;
      return {state,value,changed};
    });
    if (result.changed) {
      try { notify(); } catch { /* Presentation cannot veto committed work. */ }
    }
    return result.value;
  }
  function readSnapshot() {
    return transaction(s => ({provisional:s.provisional,pools:Object.fromEntries(POOLS.map(k =>
      [k,{available:available(s.record,k),pending:s.record.pools[k].pending.length}]))}));
  }
  async function snapshot() {
    const first = await readSnapshot();
    // Once a connected replica is being discovered, do not publish the fresh
    // local balance as if recovery already completed. Offline/failure still
    // permits a provisional allowance under the existing owner policy.
    if (!first.provisional || !providers.some(p=>p.status().state==='connected')) return first;
    await schedule();
    return readSnapshot();
  }
  async function reservePlan(outputs,kind) {
    if (await access() === 'paid') return null;
    try {
      const result = await transaction(s => {
        const now = verifiedTime() || iso();
        // A local clock jump alone cannot grant a new month.
        const stamp = now < s.record.updated || now >= s.record.nextReset ? s.record.updated : now;
        return admit(s,outputs,kind,stamp);
      });
      schedule();
      return result;
    } catch (e) {
      if (await access() === 'paid') return null;
      throw e;
    }
  }
  async function finish(output) {
    await transaction(s => applyProof(s,output));
    schedule();
  }
  async function sync() {
    await free();
    const rows = (await storage.get(journalKey))[journalKey] || [];
    const proofs = (await storage.get(proofKey))[proofKey] ?? {};
    const replay = s => {
      for (const [id,state] of Object.entries(proofs)) applyProof(s,{id,state});
      for (const row of rows) for (const o of row.outputs) {
        if (o.freeReservation && ['complete','failed'].includes(o.state)) applyProof(s,o);
      }
    };
    let damaged = false;
    try { await transaction(replay); }
    catch (error) { damaged = true; observed("local-recovery",error); }
    // Acknowledge only after durable replay. An interrupted acknowledgement
    // is safe because settlement consumes the matching reservation once.
    if (!damaged && Object.keys(proofs).length) {
      await free();
      await updateProofs(storage, current => {
        for (const [id,state] of Object.entries(proofs)) {
          if (current[id] === state) delete current[id];
        }
      });
    }
    const copies = [];
    let failed = false;
    for (const provider of providers) {
      if (provider.status().state !== 'connected') continue;
      await free();
      try {
        const copy = await provider.replica(free);
        await free();
        const remote = copy.bytes && codec.decode(copy.bytes).record;
        await transaction(s => {
          if (remote) {
            merge(s,remote,copy.time);
            s.known[copy.key] = copy.id;
            replay(s);
          } else if (s.known[copy.key]) throw Error('REPLICA_REMOVED');
        },copy.time,remote);
        damaged = false;
        copies.push({copy,provider});
      } catch (error) { failed = true; observed("replica-read",error); }
    }
    if (!copies.length || damaged) return;
    const record = await transaction(s => {
      if (!failed) s.provisional = false;
      return s.record;
    });
    const bytes = codec.encode(record, JSON_V1);
    for (const {copy,provider} of copies) {
      await free();
      try {
        if (copy.bytes && bytes.length === copy.bytes.length && bytes.every((b,i)=>b===copy.bytes[i])) continue;
        const id = await copy.write(bytes);
        await transaction(s => { s.known[copy.key] = id; });
        await free();
        const verified = await provider.replica(free);
        if (verified.key!==copy.key || verified.id!==id || verified.bytes?.length!==bytes.length ||
            !verified.bytes.every((b,i)=>b===bytes[i])) throw Error('REPLICA_WRITE_UNCONFIRMED');
      } catch (error) { failed = true; observed("replica-write",error); }
    }
    await free();
    await commit(state => {
      if (!failed && JSON.stringify(state.record) === JSON.stringify(record)) state.dirty = false;
      return {state};
    });
  }
  function schedule() {
    if (active) { again = true; return active; }
    // Join queued reruns as well as the current pass. A reconnect occurring
    // during a disconnected pass cannot make a waiting snapshot return early.
    active = (async()=>{
      do {
        again = false;
        try { await sync(); }
        catch (error) { if (error?.message!=='FREE_INACTIVE') observed("sync",error); }
      } while (again);
      active = null;
    })();
    return active;
  }
  return {reservePlan,finish,snapshot,schedule};
}
