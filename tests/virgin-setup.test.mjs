import assert from 'node:assert/strict';
import test from 'node:test';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const root=process.env.C2C_COMPARE_REFERENCE;
const source=path=>root?pathToFileURL(resolve(root,path)):new URL('../'+path,import.meta.url);
const {createCloudflareOnboarding}=await import(source('src/cloudflare/onboarding.mjs'));
const {productState}=await import(source('src/api/config.mjs'));
const {cf_default}=root?{cf_default:(await import(source('src/api/config.mjs'))).cloudflareDefault}:await import(source('src/cloudflare/default.mjs'));
const accountId='fixture';
const scopes=['workers-scripts.admin','workers-r2.read','workers-r2.write'];

function fixture({buckets=[],inventoryDown=false,privacy=true}={}){
 let state={product:productState(),configs:{simple:{destinations:[]},nested:{destinations:[]},depth:{scopes:[]}}};
 let ready=false;
 const records=new Map(),observed={creates:0,probes:0,workerStarts:[],pending:[]};
 const current={
  read:async()=>structuredClone(state),
  admitCloudflareInitialization:async({accountId,target,idempotencyKey,sessionId})=>{
   records.set('approval:'+accountId,{accountId,approved:true,privateRedown:true});
   records.set('initialization:'+accountId,{idempotencyKey});
   records.set(accountId+':'+idempotencyKey,{accountId,target,sessionId,stage:'approved',initialDefault:true});
   return {idempotencyKey};
  },
  readSetupOperation:async key=>structuredClone(records.get(key)),
  writeSetupOperation:async (key,value)=>records.set(key,structuredClone(value)),
  commitProduct:async next=>{
   assert.equal(next.expectedRevision,state.product.revision);
   state={configs:next.configs,product:{...next.product,revision:state.product.revision+1}};
  }
 };
 const oauth={
  status:async()=>({state:'CONNECTED',accounts:[{id:accountId}]}),
  authority:async()=>({sessionId:'fixture-session',accounts:[{id:accountId}],scopes,scopeEvidence:'provider-returned'}),
  request:async (path,options={})=>{
   assert(path.startsWith('/accounts/'+accountId+'/'));
   if(inventoryDown)return Response.json({success:false,errors:[]},{status:503});
   if(options.method==='POST'){
    observed.creates++;
    assert.deepEqual(JSON.parse(options.body),{name:'redown'});
    buckets.push('redown');
    return Response.json({success:true,result:{name:'redown'}});
   }
   return Response.json({success:true,result:{buckets:buckets.map(name=>({name}))}});
  }
 };
 const environment={current,oauth,inspectInitialBucketPrivacy:async()=>privacy,
  onInitializationPending:(...data)=>observed.pending.push(data),
  provisioner:{
   prepare:async()=>observed.workerStarts.push({target:cf_default((await current.read()).product,accountId),ready}),
   markVerified:async()=>{ready=true;}
  },
  transport:{
   status:async()=>({state:ready?'READY':'PREPARED'}),
   probe:async input=>{
    observed.probes++;
    assert(await input.authorize());
    return {state:'verified',operationId:input.operationId,receipt:{key:'.click2cloud-readiness/readiness.txt'}};
   }
  }
 };
 const create=()=>createCloudflareOnboarding(environment);
 return {current,observed,restoreInventory:()=>{inventoryDown=false;},create,
  async login(){
   const client=create(),{operationId}=await client.admitInitialization();
   return client.initialize({accountId,pendingOnly:true,expectedSetupId:operationId,resume:true});
  }};
}

test('virgin login commits the independently confirmed root before preparation starts',async()=>{
 const f=fixture(),result=await f.login();
 assert.equal(result.code,'CLOUDFLARE_READY');
 assert.equal(f.observed.creates,1);
 assert.equal(f.observed.probes,1);
 assert.deepEqual(f.observed.workerStarts,[{target:result.target,ready:false}]);
 assert.equal(result.target.prefix,'');
 assert.equal((await f.current.read()).configs.simple.destinations.length,1);
});

test('discovery outage retains authorized virgin intent for restart without prewarming',async()=>{
 const f=fixture({inventoryDown:true});
 assert.equal((await f.login()).code,'TRANSIENT_API_FAILURE');
 assert.equal(f.observed.creates,0);
 const before=await f.current.readSetupOperation('initialization:'+accountId);
 assert(before?.idempotencyKey);
 f.restoreInventory();
 const result=await f.create().initialize({accountId,pendingOnly:true,resume:true});
 assert.equal(result.code,'CLOUDFLARE_READY');
 assert.equal(f.observed.creates,1);
 assert.equal(f.observed.probes,1);
 assert.deepEqual(await f.current.readSetupOperation('initialization:'+accountId),before);
});

test('automatic login reuses public redown while keeping product routing independent',async()=>{
 const f=fixture({buckets:['redown'],privacy:false});
 const result=await f.login();
 assert.equal(result.code,'CLOUDFLARE_READY');
 assert.equal(f.observed.creates,0);
 assert.equal(f.observed.probes,1);
 assert.equal((await f.current.read()).product.defaultTarget,null);
});

test('authorized setup creates redown in populated R2 without assigning an overall default',async()=>{
 const f=fixture({buckets:['archive','photos']});
 const result=await f.login();
 assert.equal(result.code,'CLOUDFLARE_READY');
 assert.equal(f.observed.creates,1);
 assert.equal(f.observed.probes,1);
 assert.equal((await f.current.read()).product.defaultTarget,null);
});
