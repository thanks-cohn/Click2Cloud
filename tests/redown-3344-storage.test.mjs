import test from 'node:test';
import assert from 'node:assert/strict';
import {IDBFactory, forceCloseDatabase} from 'fake-indexeddb';
import {createHistoryStore} from '../src/queue/store.mjs';
import {createCurrentStore} from '../src/persistence/current-store.mjs';

function disposableStorage() {
  const native = new IDBFactory();
  const state = {opens:0, failOpen:false, failTransaction:false};
  const indexedDB = {
    databases:() => native.databases(),
    open(...args) {
      state.opens++;
      if (state.failOpen) throw new DOMException('fixture unavailable', 'UnknownError');
      const request = native.open(...args);
      request.addEventListener('success', () => {
        state.connection = request.result;
        const transaction = request.result.transaction.bind(request.result);
        request.result.transaction = (...params) => {
          const tx = transaction(...params);
          if (state.failTransaction) queueMicrotask(() => tx.abort());
          return tx;
        };
      });
      return request;
    },
  };
  return {native,state,indexedDB};
}

test('same History owner reopens after failed open, aborted write and unexpected close with populated data',async () => {
  const {indexedDB,state} = disposableStorage();
  const store = createHistoryStore({indexedDB});
  await store.sourceCheckpoint('fixture','sentinel');
  forceCloseDatabase(state.connection);
  state.failOpen=true;
  await assert.rejects(store.sourceCheckpoint('fixture'),{name:'UnknownError'});
  state.failOpen=false;
  assert.equal(await store.sourceCheckpoint('fixture'),'sentinel');
  state.failTransaction=true;
  await assert.rejects(store.sourceCheckpoint('fixture','must-not-commit'));
  state.failTransaction=false;
  assert.equal(await store.sourceCheckpoint('fixture'),'sentinel');
  const opens=state.opens;
  forceCloseDatabase(state.connection);
  assert.deepEqual(await Promise.all([store.sourceCheckpoint('fixture'),store.sourceCheckpoint('fixture')]),['sentinel','sentinel']);
  assert.equal(state.opens,opens+1);
  await store.sourceCheckpoint('fixture','new-sentinel');
  assert.equal(await store.sourceCheckpoint('fixture'),'new-sentinel');
  await store.close();
});

test('blocked History upgrade drains one request and resumes without retry storm', async () => {
  const {native,indexedDB,state}=disposableStorage();
  const old=await new Promise((resolve,reject)=>{
    const request=native.open('blocked-fixture',1);
    request.onupgradeneeded=()=>{
      request.result.createObjectStore('jobs',{keyPath:'recordId'});
      request.result.createObjectStore('state').put('sentinel','source:fixture');
    };
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
  const store=createHistoryStore({indexedDB,database:'blocked-fixture'});
  for(let i=0;i<4;i++)await assert.rejects(store.sourceCheckpoint('fixture'),{message:'HISTORY_STORAGE_BLOCKED'});
  assert.equal(state.opens,1);
  old.close();
  for(let attempt=0;attempt<20;attempt++){
    try{
      assert.equal(await store.sourceCheckpoint('fixture'),'sentinel');
      assert.equal(state.opens,2);
      await store.close();
      return;
    }catch(error){
      if(error.message!=='HISTORY_STORAGE_BLOCKED')throw error;
      await new Promise(resolve=>setImmediate(resolve));
    }
  }
  assert.fail('blocked open did not drain after the old connection closed');
});

test('CURRENT reconnects with its established records and continues to reject genuinely missing data',async()=>{
  const {native,indexedDB,state}=disposableStorage();
  let proof={};
  const store=createCurrentStore({indexedDB,readEstablishment:async()=>proof,retainEstablishment:async value=>{proof=value;}});
  const initial=await store.read();
  await store.commitProduct({...initial,product:{...initial.product,theme:'light'},expectedRevision:0,
    idempotencyKey:'fixture-current',fingerprint:'fixture-current'});
  const before=await store.evidence();
  assert.equal(proof.established,true);
  forceCloseDatabase(state.connection);
  assert.deepEqual(await store.evidence(),before);
  state.failTransaction=true;
  await assert.rejects(store.writeSetupOperation('aborted',{approved:true}));
  state.failTransaction=false;
  await store.writeSetupOperation('new-sentinel',{approved:true});
  assert.deepEqual(await store.readSetupOperation('new-sentinel'),{approved:true});
  assert.equal((await store.read()).product.theme,'light');
  await store.close();
  await new Promise((resolve,reject)=>{
    const request=native.deleteDatabase('click2cloud-current-v1');
    request.onsuccess=resolve;request.onerror=()=>reject(request.error);
  });
  await assert.rejects(store.read(),{code:'CONFIGURATION_RECORD_MISSING',subreason:'ESTABLISHED_BOUNDARY_MISSING'});
  assert.deepEqual(await native.databases(),[]);
});
