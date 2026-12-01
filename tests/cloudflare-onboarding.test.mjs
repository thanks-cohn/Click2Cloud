import test from 'node:test';import assert from 'node:assert/strict';
import {createCloudflareOnboarding} from '../src/cloudflare/onboarding.mjs';
import {productState} from '../src/api/config.mjs';
import {cf_default,redownRoot} from '../src/cloudflare/default.mjs';
import {createEngineApi,toolRegistry} from '../src/api/service.mjs';
import {createPermissions} from '../src/api/permissions.mjs';
const t={provider:'cloudflare',connectionId:'cloudflare:a',accountId:'a',bucketName:'photos',prefix:'selected/'};
function fixture({chosen=null,initialized=false,buckets=['redown','photos'],connected=true,failure=null,privateBucket=true}={}){
 let s={product:productState({defaultTarget:chosen,cloudflare:{initialized:initialized?['a']:[],pending:[],selectedAccountId:'a'}}),configs:{simple:{destinations:[]},nested:{destinations:[]},depth:{scopes:[]}}};const calls=[],reserved=new Set(),setupRecords=new Map();let ready=false;
 const current={readSetupOperation:async id=>setupRecords.get(id),writeSetupOperation:async(id,value)=>setupRecords.set(id,structuredClone(value)),read:async()=>structuredClone(s),commitProduct:async n=>{assert.equal(n.expectedRevision,s.product.revision);s={configs:n.configs,product:{...n.product,revision:s.product.revision+1}};
 if(n.cloudflareSetup){const {accountId,idempotencyKey,record}=n.cloudflareSetup;setupRecords.set(accountId+':'+idempotencyKey,record);}},reserveOperation:async id=>{if(reserved.has(id))return false;reserved.add(id);return true;}};
 current.admitCloudflareInitialization=async({accountId,target,idempotencyKey,sessionId,expectedRevision,expectedSetupId,reuseApprovalOnly})=>{
  assert.equal(expectedRevision,s.product.revision);
  const pointer='initialization:'+accountId,key=expectedSetupId??idempotencyKey,id=accountId+':'+key;
  if(!reuseApprovalOnly)setupRecords.set('approval:'+accountId,{accountId,approved:true,privateRedown:true});
  setupRecords.set(id,{accountId,target,stage:'approved',initialDefault:true,...setupRecords.get(id),sessionId});
  setupRecords.set(pointer,{idempotencyKey:key});
  return {idempotencyKey:key};
 };
 const oauth={status:async()=>({state:connected?'CONNECTED':'DISCONNECTED',accounts:connected?[{id:'a',name:'A'}]:[]}),authority:async()=>{if(!connected)throw Object.assign(Error(),{code:'AUTH_REQUIRED'});return {sessionId:'s',accounts:[{id:'a'}],scopes:['workers-scripts.admin','workers-r2.read','workers-r2.write','workers-scripts.content_read','workers-scripts.edit'],scopeEvidence:'provider-returned'};},connect:async()=>{connected=true;calls.push('login');},request:async(_path,o={})=>{calls.push(o.method??'GET');if(o.method==='POST'){buckets.push('redown');return Response.json({success:true});}return failure?Response.json({success:false,errors:[{message:failure}]},{status:failure==='permission'?403:400}):Response.json({success:true,result:{buckets:buckets.map(name=>({name}))}});}};
 const transport={probe:async i=>{calls.push({target:i.target,probe:true});assert(await i.authorize());return {state:'verified',operationId:i.operationId,receipt:{key:i.target.prefix+'.click2cloud-readiness/readiness.txt'}};},status:async()=>({state:ready?'READY':'PREPARED'}),save:async i=>{calls.push({target:i.target,source:i.source});assert(await i.authorize());return {state:'verified',operationId:'verified',receipt:{key:i.target.prefix+i.source.filename}};}};
 const provisioner={prepare:async target=>{calls.push({prepare:target});},markVerified:async()=>{ready=true;}};const c=createCloudflareOnboarding({current,oauth,transport,provisioner,inspectInitialBucketPrivacy:async()=>{calls.push('privacy-inspection');return privateBucket;},openShelf:async(provider)=>{calls.push(provider==='manage-destinations'?'manage':'shelf');},openActivation:async()=>{calls.push('activation');}});
 return {c,current,oauth,transport,provisioner,calls,get state(){return s;}};
}
test('approved first setup establishes the provider default and verifies readiness without assigning the routing default',async()=>{const f=fixture({buckets:[]});const r=await f.c.setup({accountId:'a',expectedRevision:0,idempotencyKey:'once'});assert.equal(r.code,'CLOUDFLARE_READY');assert.equal(f.calls.filter(x=>x==='POST').length,1);assert.equal(f.state.product.defaultTarget,null);assert.equal(cf_default(f.state.product,'a').bucketName,'redown');assert.deepEqual(f.state.product.cloudflare.initialized,['a']);});
test('returning custom default always wins, and no missing selected bucket is recreated',async()=>{const f=fixture({chosen:t,initialized:true,buckets:['photos']});await f.current.writeSetupOperation('approval:a',{accountId:'a',approved:true});await f.c.setup({accountId:'a',expectedRevision:0,idempotencyKey:'custom',repair:true,target:t});assert.deepEqual(f.state.product.defaultTarget,t);assert(!f.calls.includes('POST'));const missing=fixture({chosen:t,initialized:true,buckets:['redown']});await missing.current.writeSetupOperation('approval:a',{accountId:'a',approved:true});assert.equal((await missing.c.setup({accountId:'a',expectedRevision:0,idempotencyKey:'missing',repair:true,target:t})).code,'DESTINATION_UNAVAILABLE');assert(!missing.calls.includes('POST'));});
test('intentional removal, missing permission, outage and positive inactive status stay distinct',async()=>{const removed=fixture({initialized:true});assert.equal((await removed.c.check('a')).state,'SETUP_APPROVAL_RECORD_MISSING');assert.equal((await removed.c.admitInitialization({reuseApprovalOnly:true})).code,'SETUP_APPROVAL_RECORD_MISSING');await removed.current.writeSetupOperation('approval:a',{accountId:'a',approved:true});assert.equal((await removed.c.setup({accountId:'a',expectedRevision:0,idempotencyKey:'removed'})).code,'CLOUDFLARE_READY');const denied=fixture({failure:'permission'});assert.equal((await denied.c.check('a')).state,'UNKNOWN');assert.equal((await denied.c.activation('a')).code,'R2_MANUAL_ACTION_REQUIRED');assert(!denied.calls.includes('activation'));const inactive=fixture({failure:'R2 is not enabled'});assert.equal((await inactive.c.check('a')).state,'NOT_ACTIVATED');await inactive.c.activation('a');assert(!inactive.calls.includes('activation'));assert(!inactive.calls.includes('POST'));});
test('passive click does not initialize an empty account outside the next explicit login',async()=>{
 const f=fixture({initialized:true,buckets:[]});
 const result=await f.c.invoke({provider:'cloudflare',source:{url:'https://source.org/file',filename:'file'}});
 assert.equal(result.code,'SETUP_APPROVAL_RECORD_MISSING');
 assert.equal(f.calls.filter(c=>c==='shelf').length,1);
 assert.equal(f.calls.includes('POST'),false);
 assert.equal(f.calls.some(c=>c?.source),false);
});

test('login and unavailable providers never replay pending sources or claim success',async()=>{const f=fixture({connected:false});const r=await f.c.invoke({provider:'cloudflare',source:{url:'https://source.org/private',filename:'file'}});assert.equal(r.code,'LOGIN_REQUIRED');assert(!f.calls.includes('login'));assert(!f.calls.some(x=>x?.source));assert.equal((await f.c.invoke({provider:'dropbox'})).code,'PROVIDER_NOT_IMPLEMENTED');});
test('readiness never silently falls back after setup and custom selection is preserved during reconnect',async()=>{const f=fixture({chosen:t,initialized:true});await f.current.writeSetupOperation('approval:a',{accountId:'a',approved:true});assert.equal((await f.c.invoke({provider:'cloudflare',source:{url:'https://source.org/file',filename:'file'},requestedTarget:t})).code,'REPAIR_REQUIRED');assert.deepEqual(f.state.product.defaultTarget,t);assert(!f.calls.some(x=>x?.source));});
test('new API operations have closed schemas, account grants and separate provisioning confirmation',async()=>{
 const f=fixture(),permissions=createPermissions();const api=createEngineApi({current:f.current,engine:{},authorize:r=>permissions.authorize(r),confirm:r=>permissions.confirm(r),cloudflare:f.c});
 permissions.issue({actor:'test',methods:['approveCloudflareSetup','checkCloudflareR2'],accounts:['a'],expiresAt:Date.now()+10000});
 const call=(method,params)=>api.invoke({version:'3+1.1',method,params},'test');
 assert.equal((await call('checkCloudflareR2',{accountId:'b'})).code,'PERMISSION_DENIED');assert.equal((await call('checkCloudflareR2',{accountId:'a',token:'secret'})).code,'INVALID_REQUEST');
 assert.equal((await call('approveCloudflareSetup',{accountId:'a',expectedRevision:0,idempotencyKey:'x'})).code,'CONFIRMATION_REQUIRED');assert.equal(f.calls.length,0);
 for(const method of ['inspectCloudflare','checkCloudflareR2','selectCloudflareAccount','openCloudflareActivation','approveCloudflareSetup','repairCloudflareDestination','invokeProviderAction','inspectRemoteHistory','inspectRemoteReceipt'])assert(toolRegistry.some(t=>t.name===method));
});


test('OAuth API remains human-interactive: trusted host must issue an auth grant and approve the exact operation',()=>{const p=createPermissions();const grant={actor:'agent',methods:['loginBegin'],accounts:['a'],expiresAt:Date.now()+10000};p.issue(grant);assert.equal(p.authorize({actor:'agent',method:'loginBegin',params:{}}),false);p.issue({...grant,interactiveAuth:true});assert.equal(p.confirm({actor:'agent',method:'loginBegin',params:{}}),false);p.approve('agent','loginBegin',{});assert.equal(p.confirm({actor:'agent',method:'loginBegin',params:{}}),true);assert.equal(p.confirm({actor:'agent',method:'loginBegin',params:{}}),false);});


test('repair of a configured non-default destination never changes the global default',async()=>{const f=fixture({chosen:t,initialized:true,buckets:['photos','archive']});await f.current.writeSetupOperation('approval:a',{accountId:'a',approved:true});const other={...t,bucketName:'archive',prefix:'kept/'};f.state.configs.simple.destinations.push({id:'other',target:other});const r=await f.c.setup({accountId:'a',target:other,repair:true,expectedRevision:0,idempotencyKey:'repair-extra'});assert.equal(r.state,'completed');assert.deepEqual(f.state.product.defaultTarget,t);assert(f.calls.some(x=>x?.prepare?.bucketName==='archive'));assert(!f.calls.includes('POST'));});


test('one verified account needs no extra account-selection step; multiple accounts remain explicit',async()=>{const f=fixture();f.state.product.cloudflare.selectedAccountId=null;assert.equal((await f.c.check()).state,'SETUP_APPROVAL_REQUIRED');f.oauth.authority=async()=>({sessionId:'s',accounts:[{id:'a'},{id:'b'}]});f.oauth.status=async()=>({state:'CONNECTED',accounts:[{id:'a'},{id:'b'}]});assert.equal((await f.c.check()).state,'ACCOUNT_AMBIGUOUS');assert(!f.calls.includes('POST'));});


test('setup completion loss resumes by read-only probe identity without redeploy or duplicate readiness write',async()=>{
 const f=fixture({buckets:['redown']});const mark=f.provisioner.markVerified;f.provisioner.markVerified=async()=>{throw Error('synthetic local completion loss');};
 const first=await f.c.setup({accountId:'a',expectedRevision:0,idempotencyKey:'resume'});assert.equal(first.code,'SETUP_COMPLETION_PENDING');
 const counts=()=>({prepare:f.calls.filter(x=>x?.prepare).length,probe:f.calls.filter(x=>x?.probe).length,post:f.calls.filter(x=>x==='POST').length});const before=counts();
 f.provisioner.markVerified=mark;let reads=0;f.transport.probeStatus=async(target,id)=>{reads++;assert.equal(id,first.operationId);return {state:'verified',operationId:id,receipt:{key:'.click2cloud-readiness/'+id+'/readiness.txt'}};};
 const result=await f.c.setup({accountId:'a',expectedRevision:f.state.product.revision,idempotencyKey:'resume'});assert.equal(result.code,'CLOUDFLARE_READY');assert.equal(reads,1);assert.deepEqual(counts(),before);
 const replay=await f.c.setup({accountId:'a',expectedRevision:0,idempotencyKey:'resume'});assert.deepEqual(replay,result);assert.deepEqual(counts(),before);
});

test('approved setup and Explorer Default reconcile one lost readiness reply before reporting ready',async()=>{
 for(const entry of ['approved setup','Explorer Default']){
  const f=fixture({chosen:t,initialized:true}),writes=[],reads=[];
  await f.current.writeSetupOperation('approval:a',{accountId:'a',approved:true});
  f.provisioner.lookup=async()=>({state:'ready',prefixScope:''});
  f.transport.filePlanCurrent=()=>true;
  f.transport.probe=async({target,operationId,authorize})=>{
   assert(await authorize());writes.push({target,operationId});
   return {state:'uncertain',code:'READINESS_RECONCILE_REQUIRED',operationId};
  };
  f.transport.probeStatus=async(target,operationId)=>{
   reads.push({target,operationId});return {state:'verified',operationId};
  };
  if(entry==='approved setup'){
   const result=await f.c.setup({accountId:'a',target:t,repair:true,expectedRevision:0,idempotencyKey:'returning'});
   assert.equal(result.code,'CLOUDFLARE_READY');assert.deepEqual(f.state.product.defaultTarget,t);
  }else{
   await f.c.ensureFileWorker(t,{authorizeSetup:true,requireWriteProof:true});
   await f.c.ensureFileWorker(t,{requireWriteProof:true});
   assert(!f.calls.some(call=>call.prepare));
  }
  assert.equal(writes.length,1,entry);assert.deepEqual(reads,writes,entry);assert.deepEqual(writes[0].target,t);
 }
});

test('missing provider setup approval does not redirect to the routing default',async()=>{const f=fixture({chosen:t,initialized:true});const result=await f.c.invoke({provider:'cloudflare',source:{url:'https://public.org/file',filename:'file'}});assert.equal(result.code,'SETUP_APPROVAL_RECORD_MISSING');assert(!f.calls.some(x=>x?.source||x==='POST'));assert(f.calls.includes('shelf'));});

export {fixture,t};

// Login is the complete approved entry point; fixtures below explicitly stop
// at dependency boundaries. Workerd and installed/browser receipts are separate.
function loginApi(f,{allowed=true,nativeFailure=false}={}){
 f.oauth.connect=async()=>{f.calls.push('login');return f.oauth.status();};
 return createEngineApi({current:f.current,engine:{compile:async()=>({}),apply:async()=>({state:nativeFailure?'blocked':'completed',code:nativeFailure?'NATIVE_ACK_ERROR':'OK'})},oauth:f.oauth,cloudflare:f.c,getInventory:async()=>({}),authorize:async r=>r.method!=='initializeCloudflare'||allowed,confirm:async()=>true});
}
test('explicit Login admits approved redown before preparation and returning login retains the exact destination',async()=>{
 const f=fixture({buckets:[]}),api=loginApi(f),call=()=>api.invoke({version:'3+1.1',method:'loginBegin',params:{}},'gui');
 const r=await call();
 assert.equal(r.state,'completed');assert.equal(r.data.state,'CONNECTED');
 assert.equal(r.data.initialization.code,'CLOUDFLARE_PREPARING');
 assert.equal(f.state.product.defaultTarget,null);assert.deepEqual(f.calls,['login']);
 assert.equal((await f.current.readSetupOperation('approval:a')).approved,true);
 const prepared=await api.resumeCloudflare('a',{expectedSetupId:r.data.initialization.operationId});
 assert.equal(prepared.code,'CLOUDFLARE_READY');
 assert.equal(f.state.product.defaultTarget,null);assert.equal(cf_default(f.state.product,'a').bucketName,'redown');
 assert.equal(f.state.configs.simple.destinations.length,1);
 for(let i=0;i<2;i++){
  const login=await call();
  assert.equal(login.data.initialization.code,'CLOUDFLARE_READY');
  assert.deepEqual(login.data.initialization.target,redownRoot('a'));
 }
 for(const predicate of [x=>x==='POST',x=>x?.prepare,x=>x?.probe])assert.equal(f.calls.filter(predicate).length,1);
});
test('Login cannot silently acquire an agent provisioning grant; authentication remains connected',async()=>{
 const f=fixture({buckets:[]}),api=loginApi(f,{allowed:false}),r=await api.invoke({version:'3+1.1',method:'loginBegin',params:{}},'agent');assert.equal(r.state,'completed');assert.equal(r.data.state,'CONNECTED');assert.equal(r.data.initialization.code,'PERMISSION_DENIED');assert.equal(r.data.initialization.stage,'authorization');assert(!f.calls.includes('POST'));assert.equal(await f.current.readSetupOperation('approval:a'),undefined);
});
test('Login preserves a custom default; blocked native acknowledgement never claims saving ready',async()=>{
 const f=fixture({chosen:t,initialized:true}),api=loginApi(f,{nativeFailure:true}),r=await api.invoke({version:'3+1.1',method:'loginBegin',params:{}},'gui');assert.equal(r.state,'completed');assert.equal(r.data.state,'CONNECTED');assert.equal(r.data.initialization.code,'CLOUDFLARE_PREPARING');assert.equal((await api.resumeCloudflare('a')).state,'completed');assert.notEqual((await api.reconcile()).state,'completed');assert.deepEqual(f.state.product.defaultTarget,t);assert(!f.calls.includes('POST'));assert.deepEqual(f.state.configs.simple.destinations.map(row=>row.target),[t,cf_default(f.state.product,'a')]);
});
test('Login reports real R2 activation or permission failures while preserving auth and avoiding writes',async()=>{
 for(const failure of ['R2 is not enabled','permission']){const f=fixture({failure}),api=loginApi(f),r=await api.invoke({version:'3+1.1',method:'loginBegin',params:{}},'gui');assert.equal(r.state,'completed');assert.equal(r.data.state,'CONNECTED');assert.equal(r.data.initialization.state,'pending');const result=await api.resumeCloudflare('a');assert.equal(result.state,'blocked');assert.notEqual(result.code,'CLOUDFLARE_READY');assert(!f.calls.includes('POST'));assert(!f.calls.some(x=>x?.prepare));}
});

test('new Worker route propagation retries read-only capability before exactly one readiness write',async()=>{
 const f=fixture({buckets:[]}),status=f.transport.status;let attempts=0;f.transport.status=async()=>++attempts<4?{state:'blocked',code:'RESPONSE_INVALID'}:status();const api=loginApi(f),r=await api.invoke({version:'3+1.1',method:'loginBegin',params:{}},'gui');assert.equal(r.data.initialization.state,'pending');assert.equal((await api.resumeCloudflare('a')).state,'completed');assert(attempts>=4);assert.equal(f.calls.filter(x=>x?.probe).length,1);assert.equal(f.calls.filter(x=>x?.prepare).length,1);assert.equal(f.calls.filter(x=>x==='POST').length,1);
});
test('denied capability stops before readiness write rather than retrying or claiming a usable destination',async()=>{
 const f=fixture({buckets:[]});f.transport.status=async()=>({state:'blocked',code:'CAPABILITY_DENIED'});const api=loginApi(f),r=await api.invoke({version:'3+1.1',method:'loginBegin',params:{}},'gui');assert.equal(r.data.state,'CONNECTED');assert.equal(r.data.initialization.state,'pending');const result=await api.resumeCloudflare('a');assert.equal(result.state,'blocked');assert.equal(result.code,'CAPABILITY_DENIED');assert.equal(result.stage,'worker-capability');assert(!f.calls.some(x=>x?.probe));assert.equal(f.state.product.defaultTarget,null);assert.equal(cf_default(f.state.product,'a').bucketName,'redown');assert.deepEqual(f.state.product.cloudflare.initialized,[]);
});

test('approved populated R2 setup creates redown and preserves the configured custom route',async()=>{
 const f=fixture({chosen:t,buckets:['photos'],initialized:true});
 f.state.configs.simple.destinations.push({id:'custom',target:t,hidden:true});
 const saved=structuredClone(f.state.configs);
 await f.current.writeSetupOperation('approval:a',{accountId:'a',approved:true});
 const legacy=await f.c.admitInitialization({reuseApprovalOnly:true});
 assert.equal((await f.c.initialize({accountId:'a',expectedSetupId:legacy.operationId,pendingOnly:true})).code,'SETUP_APPROVAL_REQUIRED');
 assert(!f.calls.includes('POST'));
 const approved=await f.c.admitInitialization();
 assert.equal(approved.operationId,legacy.operationId);
 assert.equal((await f.c.initialize({accountId:'a',expectedSetupId:approved.operationId,pendingOnly:true})).state,'completed');
 assert.equal(f.calls.filter(call=>call==='POST').length,1);
 assert.equal(cf_default(f.state.product,'a')?.bucketName,'redown');
 assert.deepEqual(f.state.product.defaultTarget,t);
 assert.deepEqual(f.state.configs.simple.destinations[0],saved.simple.destinations[0]);
 assert.deepEqual(f.state.configs.simple.destinations[1].target,cf_default(f.state.product,'a'));
 assert.equal((await f.c.check('a')).target.bucketName,'redown');
 assert.equal((await f.c.check('a',t)).target.bucketName,'photos');
});

test('authorized public redown is reused without checking or changing public access',async()=>{
 const f=fixture({privateBucket:false});
 const {operationId}=await f.c.admitInitialization();
 assert.equal((await f.c.initialize({accountId:'a',expectedSetupId:operationId,pendingOnly:true})).code,'CLOUDFLARE_READY');
 assert.equal(cf_default(f.state.product,'a').bucketName,'redown');
 assert.equal(f.state.configs.simple.destinations.length,1);
 assert(!f.calls.includes('POST'));
 assert(!f.calls.includes('privacy-inspection'));
 assert.equal(f.calls.filter(call=>call?.probe).length,1);
});

test('an approved provider-default recheck reproves recreated redown and preserves exact save routing',async()=>{
 const buckets=['redown','photos'],f=fixture({buckets});
 const {operationId}=await f.c.admitInitialization();
 assert.equal((await f.c.initialize({accountId:'a',expectedSetupId:operationId,pendingOnly:true})).state,'completed');
 const prior=structuredClone(f.state.configs),target=cf_default(f.state.product,'a');
 buckets.shift();
 assert.equal((await f.c.check('a',target)).code,'SELECTED_BUCKET_MISSING');
 assert.equal((await f.c.check('a')).code,'SETUP_RESUME_REQUIRED');
 assert.equal(f.calls.filter(x=>x==='POST').length,0);
 assert.equal((await f.c.initialize()).code,'CLOUDFLARE_READY');
 assert.equal(f.calls.filter(x=>x==='POST').length,1);
 assert.equal(f.calls.filter(x=>x?.probe).length,2);
 assert.deepEqual(f.state.configs,prior);
 assert.equal(f.state.product.defaultTarget,null);
});


test('legacy removal recovery requires an intact routing-only journal transition',async()=>{
 for(const caseName of ['routing-clear','delete-route','missing-history']){
  const f=fixture({initialized:true});
  const root=redownRoot('a'),before=productState({...f.state.product,revision:4,defaultTarget:t});
  const after=productState({...before,revision:5,defaultTarget:null,
   cloudflare:{...before.cloudflare,removed:['a']}});
  f.state.product=after;
  const initial={kind:'product',current:before};
  const change={kind:'product',previous:before,current:after};
  const deletion={kind:'config',previous:{destinations:[{target:root}]},current:{destinations:[]}};
  f.current.journal=async()=>({rows:caseName==='missing-history'?[change]:
   [initial,...(caseName==='delete-route'?[deletion]:[]),change],next:null});
  await f.current.writeSetupOperation('approval:a',{accountId:'a',approved:true,privateRedown:true});
  assert.equal((await f.c.initialize()).state,'completed');
  assert.equal(f.state.product.defaultTarget,null);
  assert.deepEqual(cf_default(f.state.product,'a'),root);
  const recovers=caseName==='routing-clear';
  assert.equal(f.state.product.cloudflare.removed.includes('a'),!recovers,caseName);
  assert.equal(f.state.configs.simple.destinations.some(row=>row.target.bucketName==='redown'),recovers,caseName);
 }
});

test('the preparation relay recovers explicit session consent before admission and coalesces repeated signals',async()=>{
 const f=fixture({buckets:[]}),authority=f.oauth.authority;
 assert.equal((await f.c.prepareInitialization()).code,'SETUP_APPROVAL_REQUIRED');
 assert.equal(await f.c.pendingInitialization('a'),null);
 f.oauth.authority=async()=>({...await authority(),setupConsent:{prepare:true,accountId:'a',windowId:42}});
 assert.equal((await f.c.prepareInitialization({expectedSession:'old'})).code,'AUTHORIZATION_REVOKED');
 assert.equal((await f.c.prepareInitialization({accountId:'different'})).code,'WRONG_ACCOUNT');
 assert.equal(await f.current.readSetupOperation('approval:a'),undefined);
 const admitted=await Promise.all(Array.from({length:4},()=>f.c.prepareInitialization({accountId:'a',expectedSession:'s'})));
 assert.equal(new Set(admitted.map(result=>result.operationId)).size,1);
 assert.equal((await f.c.pendingInitialization('a')).idempotencyKey,admitted[0].operationId);
 const result=await f.c.initialize({accountId:'a',resume:true,expectedSession:'s',expectedSetupId:admitted[0].operationId});
 assert.equal(result.code,'CLOUDFLARE_READY');
 const callCount=f.calls.length;
 assert.equal((await f.c.prepareInitialization()).code,'CLOUDFLARE_READY');
 assert.equal(f.calls.length,callCount);
 f.state.product.cloudflare.removed=['a'];
 assert.equal((await f.c.prepareInitialization()).code,'CHOOSE_DESTINATION');
 assert.equal(f.calls.length,callCount);
});
