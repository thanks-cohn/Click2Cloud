import assert from 'node:assert/strict';
import {AUTH_SCOPES,basicAuthKey} from '../../src/basic/lib/auth.js';
import {createScreenshotConnections} from '../../src/screenshot/connections.mjs';
import {screenshotDefaultCard,virginScreenshotDefaults} from '../../src/screenshot/rules.mjs';
import {createScreenshotBackground} from '../../extension/screenshot-background.mjs';
const providers=['google','dropbox','onedrive','cloudflare'];
const permutations=items=>items.length===0?[[]]:items.flatMap(item=>permutations(items.filter(other=>other!==item)).map(tail=>[item,...tail]));
const build=()=>{
 const records={};
 const chrome={storage:{local:{
  get:async keys=>Object.fromEntries([keys].flat().map(key=>[key,structuredClone(records[key])])),
  set:async patch=>Object.assign(records,structuredClone(patch)),
 }},runtime:{sendMessage:async()=>{}}};
 const account='fixture-r2-account', cloudSession='fixture-r2-session', graphRoot='fixture-onedrive-root', dropboxRoot='fixture-dropbox-root';
 const explicit={provider:'local'};
 const permission={google:[],onedrive:[graphRoot],dropbox:[dropboxRoot]};
 const identities=Object.fromEntries(Object.entries(permission).map(([p,root])=>[p,['account-'+p,...root]]));
 let cloudReady=false;
 const oauth={
  authority:async()=>({sessionId:cloudSession,accounts:[{id:account}]}),
  request:async()=>cloudReady?Response.json({success:true,result:{name:'redown'}}):Response.json({success:false},{status:404}),
 };
 const screenshotConnections=createScreenshotConnections({chrome,trustedStorage:async()=>{}});
 const create=()=>createScreenshotBackground({chrome,oauth,screenshotConnections});
 const connect=(p,at)=>{
  if(p==='cloudflare')records.click2cloudOAuth={sessionId:cloudSession,accounts:[{id:account}],accessToken:'disposable-fixture',
   expiresAt:Date.now()+600000,screenshotConnections:[{id:account,at}]};
  else records[basicAuthKey(p)]={connected:true,scopes:AUTH_SCOPES[p],identity:identities[p],
   refreshToken:p==='google'?undefined:'disposable-fixture',screenshotConnectedAt:at};
 };
 const ready=p=>{
  if(p==='cloudflare')cloudReady=true;
  else records['redownRemoteBasicV1:destination:'+p]={[JSON.stringify(identities[p])]:{version:1,state:'ready',
   folder:{id:'fixture-parent-'+p},checkedAt:1}};
 };
 return {create,connect,ready,explicit};
};
const counts={firstReady:0,secondReady:0,explicitLocal:0,confirmedEmpty:0,simultaneous:0};
for (const order of permutations(providers)) {
 for (const policy of Object.keys(counts)) {
  const fixture=build();
  let host=fixture.create();
  await host.settings.initializeVirgin();
  for (const [index,provider] of order.entries()){
   fixture.connect(provider,index+1);
   if(policy==='firstReady'||(policy==='secondReady'&&index===1))fixture.ready(provider);
   if(policy==='simultaneous')continue;
   await host.completeDefault();
   if(index===0){
    if(policy==='explicitLocal')await host.request('select-default',{target:fixture.explicit,expectedRepresentative:null});
    if(policy==='confirmedEmpty')await host.settings.change('replace-manifest',{json:'{"schemaVersion":1,"rules":[]}',
     expectedRevision:(await host.request('read')).revision,approve:async()=>{}});
    host=fixture.create();
   }
  }
  for (const p of order)fixture.ready(p);
  await host.completeDefault();
  const final=await host.request('read');
  const observed=screenshotDefaultCard(final)?.destinations[0]?.provider??null;
  const expected=policy==='firstReady'?order[0]:policy==='secondReady'?order[1]:policy==='explicitLocal'?'local':
   policy==='simultaneous'?order.find(provider=>provider!=='cloudflare'):null;
  assert.equal(observed,expected,JSON.stringify({order,policy}));
  assert.equal(virginScreenshotDefaults(final),false);
  counts[policy]++;
 }
}
console.log(JSON.stringify(counts));
