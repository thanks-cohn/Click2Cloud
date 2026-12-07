import test from 'node:test';import assert from 'node:assert/strict';
import {createCloudflareOAuth,diagnoseCloudflare} from '../src/auth/cloudflare-oauth.mjs';import {createShelfAttention} from '../src/chrome/provider-panel.mjs';
function fixture(handler){const local={},session={},listeners=[],calls=[];const storage=data=>({get:async k=>({[k]:data[k]}),set:async v=>Object.assign(data,v),remove:async k=>delete data[k]});const chrome={storage:{local:storage(local),session:storage(session)},webNavigation:{onBeforeNavigate:{addListener:fn=>listeners.push(fn)}},identity:{getRedirectURL:()=> 'https://ajppphdiamdobknpamcheohmdbdbeoal.chromiumapp.org/cloudflare',launchWebAuthFlow:async({url})=>chrome.identity.getRedirectURL()+'?code=one-use&state='+new URL(url).searchParams.get('state')}};const fetch=async(u,o)=>{calls.push({u,method:o?.method??'GET',authorization:o?.headers?new Headers(o.headers).get('authorization'):null});return handler(u,o);};const auth=createCloudflareOAuth({chrome,fetch});const seed=(expiry=Date.now()+3600000)=>local.click2cloudOAuth={sessionId:'session',accessToken:'fixture-old-token',refreshToken:'fixture-refresh-token',expiresAt:expiry,accounts:[{id:'a',name:'A'}],scopes:['workers-r2.read','workers-r2.write']};return {chrome,auth,fetch,local,session,calls,listeners,seed};}
const token=()=>Response.json({access_token:'fixture-new-token',refresh_token:'fixture-rotated-token',expires_in:3600});
test('single refresh on expired token rotates credentials; simultaneous reads share refresh',async()=>{let refreshes=0;const f=fixture(async(u)=>{if(u.includes('/oauth2/token')){refreshes++;return token();}return Response.json({success:true,result:{buckets:[]}});});f.seed(1);await Promise.all([f.auth.request('/accounts/a/r2/buckets'),f.auth.request('/accounts/a/r2/buckets')]);assert.equal(refreshes,1);assert.equal(f.local.click2cloudOAuth.refreshToken,'fixture-rotated-token');assert.equal((await f.auth.status()).state,'CONNECTED');});
test('temporary refresh outage retains the session; invalid_grant alone requires reconnect',async()=>{for(const permanent of [false,true]){const f=fixture(async()=>permanent?Response.json({error:'invalid_grant'},{status:400}):Response.json({error:'temporarily_unavailable'},{status:503}));f.seed(1);await assert.rejects(f.auth.request('/accounts/a/r2/buckets'),{code:permanent?'REAUTH_REQUIRED':'TRANSIENT_API_FAILURE'});assert.equal(!!f.local.click2cloudOAuth.reconnectRequired,permanent);assert.equal(f.local.click2cloudOAuth.refreshToken,'fixture-refresh-token');assert.equal((await f.auth.status()).state,permanent?'DISCONNECTED':'CONNECTED');}});
test('read retries once only for actual auth rejection; generic403 never refreshes',async()=>{for(const rejected of [true,false]){let reads=0,refreshes=0;const f=fixture(async(u)=>{if(u.includes('/oauth2/token')){refreshes++;return token();}reads++;return rejected&&reads===1?Response.json({errors:[{message:'access token expired',code:10000}]},{status:403,headers:{'www-authenticate':'Bearer error="invalid_token"'}}):!rejected?Response.json({errors:[{message:'opaque denial',code:10000}]},{status:403}):Response.json({success:true});});f.seed();const r=await f.auth.request('/accounts/a/r2/buckets');assert.equal(r.status,rejected?200:403);assert.equal(refreshes,rejected?1:0);assert.equal(reads,rejected?2:1);}});
test('rejected write is never replayed, while a valid refresh is preserved',async()=>{let writes=0;const f=fixture(async(u)=>{if(u.includes('/oauth2/token'))return token();writes++;return Response.json({errors:[]},{status:401});});f.seed();await assert.rejects(f.auth.request('/accounts/a/r2/buckets',{method:'POST',body:'{}'}),{code:'TOKEN_EXPIRED'});assert.equal(writes,1);assert.equal((await f.auth.status()).state,'CONNECTED');});
test('diagnosis distinguishes grants, token challenge, wrong account, inactive R2, policy and unknown403 without raw text',()=>{
 const cases=[[{status:403},{},'R2_STATUS_UNKNOWN'],[{status:403,headers:{'www-authenticate':'Bearer error="insufficient_scope"'}},{},'INSUFFICIENT_SCOPE'],[{status:403},{errors:[{message:'R2 is not enabled'}]},'R2_CONFIRMED_INACTIVE'],[{status:401},{},'REAUTH_REQUIRED'],[{status:403},{errors:[{message:'invalid account identifier'}]},'WRONG_ACCOUNT'],[{status:503},{},'TRANSIENT_API_FAILURE']];
 for(const [options,body,expected] of cases){const d=diagnoseCloudflare(new Response(null,options),body);assert.equal(d.code,expected);assert(!JSON.stringify(d).includes('message'));}assert.equal(diagnoseCloudflare(new Response(null,{status:403}),{error:'unauthorized_client'}).code,'PROVIDER_AUTH_POLICY_DENIED');
});
test('wrong account is rejected locally and does not send a request with another account token',async()=>{const f=fixture(async()=>{throw Error('must not fetch');});f.seed();await assert.rejects(f.auth.request('/accounts/foreign/r2/buckets'),{code:'WRONG_ACCOUNT'});assert.equal(f.calls.length,0);});
test('token issuance followed by temporary identity failure remains pending and can recover read-only',async()=>{let down=true;const f=fixture(async(u)=>u.includes('/oauth2/token')?token():down?Response.json({errors:[]},{status:503}):Response.json({success:true,result:[{id:'a',name:'A'}]}));await assert.rejects(f.auth.connect(),{code:'TRANSIENT_API_FAILURE'});assert.equal((await f.auth.status()).state,'VERIFYING');assert(f.local.click2cloudOAuth.accessToken);down=false;assert.deepEqual((await f.auth.authority()).accounts,[{id:'a',name:'A'}]);assert.equal((await f.auth.status()).state,'CONNECTED');assert.equal(f.calls.filter(c=>c.u.includes('/oauth2/token')).length,1);});
test('persisted callback can finish in restarted owner; duplicate callback exchanges one code only',async()=>{let release,flowURL,exchanges=0;const f=fixture(async(u)=>{if(u.includes('/oauth2/token')){exchanges++;return token();}return Response.json({success:true,result:[{id:'a'}]});});f.chrome.identity.launchWebAuthFlow=({url})=>{flowURL=url;return new Promise(ok=>release=ok);};const original=f.auth.connect();while(!release)await new Promise(ok=>setImmediate(ok));const restarted=createCloudflareOAuth({chrome:f.chrome,fetch:f.fetch}),url=f.chrome.identity.getRedirectURL()+'?code=one-use&state='+new URL(flowURL).searchParams.get('state');for(const fn of f.listeners)fn({frameId:0,url});for(let i=0;i<100&&(await restarted.status()).state!=='CONNECTED';i++)await new Promise(ok=>setImmediate(ok));assert.equal((await restarted.status()).state,'CONNECTED');release(url);await original;assert.equal(exchanges,1);assert(!JSON.stringify(await restarted.status()).includes('fixture-new-token'));});
test('Shelf gesture keeps existing open policy while OFF and rejected-open fallback stay OS-silent',async()=>{
 for(const mode of ['on','off','rejected']){
  const calls=[],data={},badges=[];
  const chrome={runtime:{getURL:p=>p,sendMessage:async m=>calls.push({message:m})},storage:{session:{get:async k=>({[k]:data[k]}),set:async v=>Object.assign(data,v)}},sidePanel:{open:()=>{calls.push('open');return mode==='rejected'?Promise.reject(Error('may only be called in response to a user gesture')):Promise.resolve();}},notifications:{create:async(_id,v)=>calls.push({osNotification:v})},action:{setBadgeText:async v=>badges.push(v.text)},windows:{getLastFocused:async()=>({id:1})}};
  const shelf=createShelfAttention({chrome,preference:()=>mode!=='off',notify:async()=>calls.push('refresh-daily-badge')}),info={};
  const context=shelf.gesture(info,{id:7,windowId:1},{provider:'cloudflare',enabled:true,needsAttention:true});
  assert.equal(calls.includes('open'),mode!=='off','user-gesture opening policy remains separate from OS notifications');
  await shelf.attend('cloudflare',undefined,{code:'CHOOSE_DESTINATION',context});
  assert.equal(calls.filter(x=>x==='open').length,mode==='off'?0:1);
  assert.equal(calls.filter(x=>x?.osNotification).length,0,'ordinary fallback must never create a desktop notification');
  assert.equal((await shelf.read()).code,'CHOOSE_DESTINATION');
  assert.equal(calls.includes('refresh-daily-badge'),mode!=='on');assert.deepEqual(badges,[]);
  if(mode==='rejected')assert.equal((await shelf.read()).opening.code,'SIDE_PANEL_GESTURE_REQUIRED');
 }
});

test('repeated concurrent attention failures stay OS-silent and retain the latest existing Shelf state',async()=>{
 const data={},calls=[],badges=[];
 const chrome={runtime:{getURL:p=>p,sendMessage:async m=>calls.push({message:m})},storage:{session:{get:async k=>({[k]:data[k]}),set:async v=>Object.assign(data,v)}},notifications:{create:async(...args)=>calls.push({osNotification:args})},action:{setBadgeText:async v=>badges.push(v.text)},tabs:{create:()=>{throw Error('unexpected tab');}},identity:{launchWebAuthFlow:()=>{throw Error('unexpected OAuth');}}};
 const shelf=createShelfAttention({chrome,preference:()=>false,notify:async()=>calls.push('refresh-daily-badge')});
 const codes=['WORKER_SETUP_REQUIRED','TRANSIENT_API_FAILURE','CHOOSE_DESTINATION'];
 await Promise.all(codes.map(code=>shelf.attend('cloudflare',undefined,{code})));
 assert.equal(calls.filter(c=>c.osNotification).length,0);assert(calls.includes('refresh-daily-badge'));assert.deepEqual(badges,[]);
 assert.equal((await shelf.read()).code,'CHOOSE_DESTINATION');assert.equal(data.shelfAttention.code,'CHOOSE_DESTINATION');
 assert(calls.some(c=>c.message?.channel==='shelf-attention'),'existing in-app state notification remains available');
});

test('R2 unavailable, unknown403 and outage never provision or navigate an activation site',async()=>{
 const {createCloudflareOnboarding}=await import('../src/cloudflare/onboarding.mjs'),{productState}=await import('../src/api/config.mjs');
 for(const [httpStatus,message,expected] of [[400,'R2 is not enabled','R2_CONFIRMED_INACTIVE'],[403,'unexplained','R2_STATUS_UNKNOWN'],[503,'temporary','TRANSIENT_API_FAILURE']]){let changes=0;const current={read:async()=>({product:productState(),configs:{simple:{destinations:[]},nested:{destinations:[]},depth:{scopes:[]}}}),commitProduct:async()=>{changes++;},reserveOperation:async()=>{changes++;return true;}};
 const c=createCloudflareOnboarding({current,oauth:{authority:async()=>({sessionId:'s',accounts:[{id:'a'}],scopes:['workers-r2.read','workers-r2.write']}),status:async()=>({state:'CONNECTED',accounts:[{id:'a'}]}),request:async()=>Response.json({success:false,errors:[{message}]},{status:httpStatus})},provisioner:{prepare:async()=>{changes++;}},transport:{probe:async()=>{changes++;}},openActivation:async()=>{changes++;}});
 const result=await c.setup({accountId:'a',expectedRevision:0,idempotencyKey:'disallowed'});assert.equal(result.code,expected);assert.equal(changes,0);assert.equal((await c.activation('a')).code,'R2_MANUAL_ACTION_REQUIRED');assert.equal(changes,0);
 }
});
test('native listener calls the Shelf gesture hook before awaiting cold boot',async()=>{
 const {createChromeRegistrar}=await import('../src/chrome/registrar.mjs');let listener,release;const order=[],boot=new Promise(ok=>release=ok),chrome={runtime:{},contextMenus:{create:(_p,cb)=>cb(),removeAll:cb=>cb(),onClicked:{addListener:fn=>listener=fn,removeListener(){}}}};
 const registrar=createChromeRegistrar({chrome,onGesture:()=>order.push('gesture'),beforeClick:async()=>{order.push('boot-wait');await boot;},getAuthorization:async()=>null});listener({},{});assert.deepEqual(order,['gesture','boot-wait']);release();await new Promise(ok=>setImmediate(ok));registrar.close();
});
test('notification preference uses canonical config API independently of provider visibility and has no arbitrary batch ceiling',async()=>{
 const {createEngineApi}=await import('../src/api/service.mjs'),{productState}=await import('../src/api/config.mjs');let state={product:productState(),configs:{simple:{destinations:[]},nested:{destinations:[]},depth:{scopes:[]}}};
 const api=createEngineApi({current:{read:async()=>structuredClone(state),findRetry:async()=>null,commitProduct:async next=>{state={product:{...next.product,revision:1},configs:next.configs};return {};}},engine:{compile:async()=>({rows:[]}),apply:async()=>({state:'completed'})},getInventory:async()=>({scopes:[]}),recovery:{writeVerified:async()=>({})},authorize:async()=>true});
 const result=await api.invoke({version:'3+1.1',method:'commitConfigChange',params:{expectedRevision:0,idempotencyKey:'preferences',changes:[...Array.from({length:65},()=>({type:'setTheme',theme:'light'})),{type:'setAutoOpenAttention',visible:false}]}},'gui');assert.equal(result.state,'completed',JSON.stringify(result));assert.equal(state.product.autoOpenAttention,false);assert(state.product.providerVisibility.cloudflare);assert.equal(state.product.defaultTarget,null);
});
test('the browser navigation callback and launch result share the verified OAuth result',async()=>{
 let tokenStarted,releaseToken,tokenCount=0;
 const exchanging=new Promise(resolve=>{tokenStarted=resolve;});
 const waitForToken=new Promise(resolve=>{releaseToken=resolve;});
 const f=fixture(async url=>{
  if(url.endsWith('/oauth2/token')){
   tokenCount++;
   tokenStarted();
   await waitForToken;
   return token();
  }
  return Response.json({success:true,result:[{id:'a'}]});
 });
 f.chrome.identity.launchWebAuthFlow=async({url})=>{
  const callback=f.chrome.identity.getRedirectURL()+'?code=one-use&state='+new URL(url).searchParams.get('state');
  f.listeners[0]({frameId:0,url:callback});
  await exchanging;
  return callback;
 };
 const login=f.auth.connect();
 const early=await Promise.race([login,new Promise(resolve=>setTimeout(()=>resolve(null),30))]);
 releaseToken();
 assert.equal(early,null,'login must wait for the callback that is exchanging the code');
 assert.equal((await login).state,'CONNECTED');
 assert.equal(tokenCount,1);
});

test('Cloudflare closes a proven popup, coalesces four Connect clicks, and ignores the retired callback', async () => {
 const f=fixture(async url=>url.endsWith('/oauth2/token')?token():Response.json({success:true,result:[{id:'a'}]}));
 const opening=Promise.withResolvers(),firstResponse=Promise.withResolvers();
 let count=0,oldURL;
 const redirect=url=>f.chrome.identity.getRedirectURL()+'?code=once&state='+new URL(url).searchParams.get('state');
 f.chrome.identity.launchWebAuthFlow=({url})=>{
  if(++count===1){oldURL=url;opening.resolve();return firstResponse.promise;}
  return Promise.resolve(redirect(url));
 };
 f.chrome.windows={getAll:async()=>[{id:5,type:'popup',tabs:[{url:oldURL}]}],
  remove:async id=>{assert.equal(id,5);firstResponse.resolve(redirect(oldURL));}};
 const first=f.auth.connect(),retired=assert.rejects(first,{code:'OAUTH_CANCELLED'});
 await opening.promise;
 const results=await Promise.all(Array.from({length:4},()=>f.auth.connect()));
 await retired;
 assert(results.every(result=>result.state==='CONNECTED'));
 assert.equal(count,2);
 assert.equal(f.calls.filter(call=>call.u.endsWith('/oauth2/token')).length,1);
});

test('Cloudflare failed replacement keeps verified credentials and logout fences a held exchange',async()=>{
 const started=Promise.withResolvers(),release=Promise.withResolvers();
 let hold=false;
 const f=fixture(async url=>{
  if(url.endsWith('/oauth2/token')){if(hold){started.resolve();await release.promise;}return token();}
  return Response.json({success:false,errors:[]},{status:503});
 });
 f.seed();
 const prior=structuredClone(f.local.click2cloudOAuth);
 await assert.rejects(f.auth.connect(),{code:'TRANSIENT_API_FAILURE'});
 assert.deepEqual(f.local.click2cloudOAuth,prior);
 hold=true;
 const login=f.auth.connect(),rejected=assert.rejects(login,{code:'OAUTH_CANCELLED'});
 await started.promise;
 assert.equal((await f.auth.disconnect()).state,'DISCONNECTED');
 release.resolve();
 await rejected;
 const restarted=createCloudflareOAuth({chrome:f.chrome,fetch:f.fetch});
 assert.equal((await restarted.status()).state,'DISCONNECTED');
 assert.equal(f.local.click2cloudOAuth,undefined);
});

test('REDOWN-NOTICE-ISOLATION: Shelf attention attempts commit without waiting for badge or renderer acknowledgement', {timeout:3000},async t=>{
 const {setTimeout:delay}=await import('node:timers/promises');
 for(const fault of ['badge','renderer'])await t.test(fault,async()=>{
  const slots={},events=[];
  let release;
  const pending=new Promise(resolve=>{release=resolve;});
  const chrome={runtime:{sendMessage(message){
   events.push(message.channel);
   return fault==='renderer'?pending:Promise.resolve();
  }},storage:{session:{async get(key){return {[key]:slots[key]};},async set(values){Object.assign(slots,values);}}}};
  const shelf=createShelfAttention({chrome,preference:()=>false,notify(){
   events.push('badge');
   return fault==='badge'?pending:Promise.resolve();
  }});
  const attempt=shelf.attend('cloudflare',undefined,{code:'CHOOSE_DESTINATION'});
  try{
   const result=await Promise.race([attempt,delay(250,'waiting-for-optional-recipient',{ref:false})]);
   assert.deepEqual(result,{state:'badge-only',code:'AUTO_ATTENTION_DISABLED'},fault);
   assert.equal(slots.shelfAttention.code,'CHOOSE_DESTINATION');
   assert.deepEqual(slots.shelfAttention.opening,result);
   assert.deepEqual(events,['badge','shelf-attention']);
  }finally{release();await attempt;}
 });
});

test('REDOWN-NOTICE-ISOLATION: verified OAuth completion is independent of the connected presentation hook',{timeout:3000},async()=>{
 const {setTimeout:delay}=await import('node:timers/promises');
 const f=fixture(async url=>url.endsWith('/oauth2/token')?token():Response.json({success:true,result:[{id:'a'}]}));
 let release;
 const held=new Promise(resolve=>{release=resolve;});
 let observed=0;
 const oauth=createCloudflareOAuth({chrome:f.chrome,fetch:f.fetch,onConnected(){observed++;return held;}});
 const connection=oauth.connect();
 try{
  const result=await Promise.race([connection,delay(500,{state:'waiting'},{ref:false})]);
  assert.equal(result.state,'CONNECTED');
  assert.equal(observed,1);
  assert.deepEqual((await oauth.authority()).accounts.map(account=>account.id),['a']);
  assert.equal(f.calls.filter(call=>call.u.endsWith('/oauth2/token')).length,1);
 }finally{release();await connection;}
});
