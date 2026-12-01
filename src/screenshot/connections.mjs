import {PROVIDERS} from '../basic/lib/common.js';
import {screenshotTarget,screenshotTargetKey} from './rules.mjs';

const orderKey='screenshotConnectionOrderV1';
const cloudflareKey='click2cloudOAuth';
const providers=['cloudflare',...PROVIDERS.map(provider=>provider.id)];
const credentialKey=provider=>provider==='cloudflare'?cloudflareKey:'redownRemoteBasicV1:auth:'+provider;

function targets(provider,record){
 if(provider==='cloudflare'){
  if(!record?.accessToken||record.identityPending||record.reconnectRequired||
     !(record.expiresAt>Date.now()||record.refreshToken))return [];
  return (record.accounts??[]).map(account=>({
   target:screenshotTarget({provider,accountId:account.id,connectionId:'cloudflare:'+account.id,
    bucketName:'redown',prefix:'screenshots/'}),
   label:account.name||account.id,sessionId:record.sessionId,
  }));
 }
 if(!record?.connected||!record.identity?.[0]||provider!=='google'&&!record.refreshToken)return [];
 return [{target:screenshotTarget({provider,accountId:record.identity[0],rootId:record.identity[1]}),
  label:PROVIDERS.find(item=>item.id===provider).label}];
}

const connectionKey=target=>JSON.stringify([target.provider,target.accountId,target.rootId??null]);

export function createScreenshotConnections({chrome,trustedStorage}){
 const storage=chrome.storage.local;
 let changes=Promise.resolve();
 chrome.storage.onChanged?.addListener((patch,area)=>{
  if(area!=='local'||!providers.some(provider=>Object.hasOwn(patch,credentialKey(provider))))return;
  changes=changes.catch(()=>{}).then(async()=>{
   await trustedStorage();
   const previous=(await storage.get(orderKey))[orderKey]??[];
   let next=[...previous];
   for(const provider of providers){
    const change=patch[credentialKey(provider)];
    if(!change)continue;
    const old=targets(provider,change.oldValue).map(item=>connectionKey(item.target));
    const current=targets(provider,change.newValue).map(item=>connectionKey(item.target));
    if(change.newValue===undefined)next=next.filter(key=>JSON.parse(key)[0]!==provider);
    for(const id of current)if(!old.includes(id)&&!next.includes(id))next.push(id);
   }
   if(JSON.stringify(next)!==JSON.stringify(previous))await storage.set({[orderKey]:next});
  });
  void changes.catch(()=>{});
 });
 async function connected(){
  await trustedStorage();
  await changes.catch(()=>{});
  const saved=await storage.get([...providers.map(credentialKey),orderKey]);
  const order=saved[orderKey]??[];
  const rank=entry=>order.indexOf(connectionKey(entry.target));
  // Profiles predating this preference have no known login chronology.
  // They come first in the fixed legacy provider order without synthetic dates.
  return providers.flatMap(provider=>targets(provider,saved[credentialKey(provider)]))
   .sort((a,b)=>rank(a)-rank(b));
 }
 function bind(plan,available){
  return plan.outputs.map(({target})=>available.find(entry=>target.provider==='cloudflare'?
   entry.target.provider===target.provider&&entry.target.accountId===target.accountId:
   screenshotTargetKey(entry.target)===screenshotTargetKey(target)));
 }
 return {connected,bind};
}
