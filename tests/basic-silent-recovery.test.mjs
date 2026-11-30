import {test} from 'node:test';
import assert from 'node:assert/strict';
import {IDBFactory, IDBKeyRange} from 'fake-indexeddb';
import {createCoordinator} from '../src/basic/lib/coordinator.js';
import {createSaveIntents, CONTINUE_WINDOW_MS} from '../src/basic/lib/intent.js';
import {openStore} from '../src/basic/lib/store.js';
import {fail} from '../src/basic/lib/common.js';

globalThis.IDBKeyRange = IDBKeyRange;
const content = Uint8Array.of(137,80,78,71,13,10,26,10);
const identity = ['qa-account','qa-root'];
const grant = {accessToken:'fixture-only',identity};
const error = code => fail(code,code);
async function fixture(t, provider, auth, maxAuthRecoveryAttempts) {
  const db = new IDBFactory(), data = {};
  const chrome = {storage:{session:{
    async get(key) {return {[key]:structuredClone(data[key])};},
    async set(patch) {Object.assign(data, structuredClone(patch));},
    async remove(key) {delete data[key];},
  }}};
  const intents = createSaveIntents(chrome, async () => {});
  const store = await openStore(db, 'silent-recovery');
  t.after(() => store.close());
  const counts = {read:0,write:0};
  const delays = [];
  let now = Date.now();
  const coordinator = (repository = store, budget = maxAuthRecoveryAttempts) => createCoordinator({
    store:repository, intents, auth:{binding:() => identity, ...auth}, maxAuthRecoveryAttempts:budget, now:() => now,
    delay:async ms => {delays.push(ms); now += ms;},
    acquire:async () => {counts.read++; return {bytes:content,filename:'a.png',mime:'image/png'};},
    adapters:{[provider]:{async upload(input) {
      counts.write++;
      input.onCommitting();
      assert.deepEqual(input.bytes,content);
      return {confirmed:true,provider,id:'qa-object',name:input.filename,size:input.bytes.length};
    }}},
  });
  return {coordinator, counts, delays, store, db, intents, data, clock:() => now,
    input:{requestId:'original-save',provider,sourceUrl:'https://fixture.test/a.png'}};
}

for (const [provider, firstError] of [['dropbox','AUTH_NETWORK'],['google','AUTH_CHANGED'],['onedrive','AUTH_CHECK_TIMEOUT']]) {
  for (const succeedsAt of [1,2,3,Infinity]) {
    test(`${provider} ${firstError}: silent readiness ${succeedsAt} retains one original operation`, async t => {
      let checks = 0, logins = 0;
      const f = await fixture(t,provider,{
        async authorization() {if(checks++ < succeedsAt) throw error(firstError); return grant;},
        async connect() {logins++; throw Error('unexpected prompt');},
      });
      const row = await f.coordinator().start(f.input,{native:true});
      const saved = Number.isFinite(succeedsAt);
      assert.equal(row.id,f.input.requestId);
      assert.equal(row.state,saved?'SAVED':'FAILED');
      assert.equal(checks,1+Math.min(3,succeedsAt));
      assert.equal(logins,0);
      assert.deepEqual(f.delays,[500,1000].slice(0,checks-2));
      assert.deepEqual(f.counts,{read:+saved,write:+saved});
      const events = (await f.store.diagnosticsForAttempt(row.id)).items;
      assert.deepEqual(events.filter(row => row.stage==='AUTH_RECOVERY_CHECK').map(row => row.ordinal).sort(),
        [1,2,3].slice(0,checks-1));
      assert.equal(await f.intents.get(provider),undefined);
    });
  }
}

test('login already in progress waits without spending a check and concurrent completion joins the original', async t => {
  const transition = Promise.withResolvers(), waiting = Promise.withResolvers();
  let checks = 0, logins = 0, settled = false;
  const f = await fixture(t,'dropbox',{
    async authorization() {checks++; if(!settled)throw error('AUTH_CONNECTING'); return grant;},
    authorizationTransition() {waiting.resolve(); return settled ? null : transition.promise;},
    async connect() {logins++;},
  });
  const c = f.coordinator();
  const first = c.start(f.input,{native:true});
  await waiting.promise;
  assert.equal(checks,1);
  assert.equal((await f.intents.get('dropbox')).recovery.used,0);
  const second = c.start({...f.input,requestId:'later-click'},{native:true});
  // Simulate the authorization still in progress for the overlapping click.
  // Its own recovery cannot replace the already admitted intent.
  assert.equal((await second).code,'PENDING_SAVE_EXISTS');
  const a = c.afterLogin('dropbox'), b = c.afterLogin('dropbox');
  settled = true;
  transition.resolve();
  const completed = await Promise.all([first,a,b]);
  assert.equal(completed[0].state,'SAVED');
  assert.equal(completed[1].id,completed[0].id);
  assert.equal(completed[2].id,completed[0].id);
  assert.equal(logins,0);
  assert.deepEqual(f.counts,{read:1,write:1});
});

test('dismissed login and changed account end recovery without source read or publication', async t => {
  for(const terminal of ['AUTH_CANCELLED','AUTH_ACCOUNT_CHANGED','AUTH_POLICY_BLOCKED']) {
    let checks = 0;
    const f = await fixture(t,'dropbox',{
      async authorization() {
        if(!checks++)throw error('AUTH_CHANGED');
        if(terminal==='AUTH_ACCOUNT_CHANGED')return {identity:['different','qa-root']};
        throw error(terminal);
      },
    });
    const row = await f.coordinator().start(f.input,{native:true});
    assert.equal(row.code,terminal);
    assert.equal(checks,2);
    assert.deepEqual(f.counts,{read:0,write:0});
  }
});

test('a first Dropbox consent exchange network failure does not fabricate or re-prompt for credentials', async t => {
  let checks=0, logins=0;
  const f=await fixture(t,'dropbox',{
    binding:()=>null,
    async authorization(){checks++; throw error('AUTH_REQUIRED');},
    async connect(){logins++; throw error('AUTH_NETWORK');},
  });
  const row=await f.coordinator().start(f.input,{native:true});
  assert.equal(row.code,'AUTH_NETWORK');
  assert.equal(checks,2);
  assert.equal(logins,1);
  assert.equal(f.counts.write,0);
});

test('trusted configuration accepts zero and alternate budgets and rejects invalid values', async t => {
  for(const budget of [0,1,4]) {
    let checks = 0;
    const f = await fixture(t,'google',{async authorization() {checks++; throw error('AUTH_CHANGED');}},budget);
    assert.equal((await f.coordinator().start(f.input,{native:true})).state,'FAILED');
    assert.equal(checks,budget+1);
    for(const invalid of [-1,11,1.5,NaN,'3',null]) assert.throws(() => f.coordinator(f.store,invalid),RangeError);
  }
});

test('worker reopening uses the persisted reservation and original deadline', async t => {
  let checks = 0;
  const f = await fixture(t,'google',{async authorization() {checks++; throw error('AUTH_CHANGED');}});
  const cancelled = Promise.withResolvers();
  const first = createCoordinator({
    store:f.store,intents:f.intents,adapters:{},now:f.clock,
    auth:{authorization() {
      if(!checks++)return Promise.reject(error('AUTH_CHANGED'));
      cancelled.resolve();
      return new Promise(() => {});
    }},
  });
  void first.start(f.input,{native:true});
  await cancelled.promise;
  const saved = await f.intents.get('google');
  assert.equal(saved.recovery.used,1);
  assert(saved.expiresAt-Date.now() <= CONTINUE_WINDOW_MS);
  const reopened = await openStore(f.db,'silent-recovery');
  t.after(() => reopened.close());
  await reopened.recover(undefined,new Map([['google',saved]]));
  const result = await f.coordinator(reopened).afterLogin('google');
  assert.equal(result.id,f.input.requestId);
  assert.equal(result.state,'FAILED');
  assert.equal(checks,4);
  assert.equal(f.counts.write,0);
});

test('Chrome shutdown loses the session intent and marks the retained pending save expired', async t => {
  const f = await fixture(t,'dropbox',{
    async authorization(){throw error('AUTH_REQUIRED');},
    async connect(){throw error('AUTH_GESTURE_REQUIRED');},
  });
  assert.equal((await f.coordinator().start(f.input,{native:true})).state,'AWAITING_AUTH');
  await f.intents.remove('dropbox',f.input.requestId);
  await f.store.recover(undefined,new Map());
  assert.equal((await f.store.getAttempt(f.input.requestId)).code,'PENDING_SAVE_EXPIRED');
  assert.equal(f.counts.write,0);
});

test('an explicit login finishing while the save parks does not open another OAuth window',async t=>{
 let checks=0,epoch=0,prompts=0;
 const auth={
  epoch:()=>epoch,
  async authorization(){if(!checks++)throw error('AUTH_REQUIRED');return grant;},
  async connect(){prompts++;throw Error('A redundant OAuth window would open');},
 };
 const f=await fixture(t,'dropbox',auth);
 const keep=f.intents.keep;
 f.intents.keep=async (...args)=>{
  if(!epoch)epoch++;
  return keep(...args);
 };
 const saved=await f.coordinator().start(f.input,{native:true});
 assert.equal(saved.state,'SAVED');
 assert.equal(saved.id,f.input.requestId);
 assert.equal(checks,2);
 assert.equal(prompts,0);
 assert.deepEqual(f.counts,{read:1,write:1});
});
