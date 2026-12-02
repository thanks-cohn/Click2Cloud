import {PROVIDERS} from '../basic/lib/common.js';
import {basicAuthKey,basicScreenshotConnection} from '../basic/lib/auth.js';
import {cloudflareOAuthKey,cloudflareScreenshotConnections} from '../auth/cloudflare-oauth.mjs';
import {redownRoot} from '../cloudflare/default.mjs';
import {compare} from '../core/menu-identity.mjs';
import {screenshotTarget,screenshotTargetKey} from './rules.mjs';

export const screenshotProviders=Object.freeze([
 ...PROVIDERS,{id:'cloudflare',label:'Cloudflare R2'}
]);
export const screenshotProviderLabel=id=>screenshotProviders.find(provider=>provider.id===id)?.label;
export const screenshotConnectionKeys=[...PROVIDERS.map(({id})=>basicAuthKey(id)),cloudflareOAuthKey];

export function createScreenshotConnections({chrome,trustedStorage,basicConnection=basicScreenshotConnection,readCloudflareDefault}){
 async function connected({pointer=false}={}){
  await trustedStorage();
  // Read persisted connection metadata only. Live authorization and all R2
  // API calls belong to the assigned output, never to selection.
  const saved=await chrome.storage.local.get(screenshotConnectionKeys);
  const basic=PROVIDERS.flatMap(({id,label})=>{
   const connection=basicConnection(id,saved[basicAuthKey(id)]);
   return connection?[{target:screenshotTarget({provider:id,accountId:connection.identity[0],rootId:connection.identity[1]}),
    label,connected:connection.connected,connectedAt:connection.connectedAt,
    ...(pointer?{pointerLoginId:saved[basicAuthKey(id)]?.pointerLoginId}: {})}]:[];
  });
  const cloudflare=cloudflareScreenshotConnections(saved[cloudflareOAuthKey]).map(({id,name,connectedAt})=>({
   target:screenshotTarget({...redownRoot(id),prefix:'screenshots/'}),
   label:name||id,sessionId:saved[cloudflareOAuthKey].sessionId,connected:true,connectedAt
  }));
  // Legacy accounts have unknown chronology. They precede new accounts, in
  // the fixed former Cloudflare-first order, then canonical account order.
  const order=['cloudflare','google','dropbox','onedrive'];
  return [...basic,...cloudflare].sort((a,b)=>(a.connectedAt??0)-(b.connectedAt??0)||
   order.indexOf(a.target.provider)-order.indexOf(b.target.provider)||
   compare(screenshotTargetKey(a.target),screenshotTargetKey(b.target)));
 }
 function bind(plan,connections){
  return plan.outputs.map(({target})=>connections.find(entry=>entry.connected!==false&&(target.provider==='cloudflare'?
   entry.target.provider===target.provider&&entry.target.accountId===target.accountId:
   screenshotTargetKey(entry.target)===screenshotTargetKey(target))));
 }
 async function resolveDefault(target){
  if(target?.provider!=='cloudflare'||!readCloudflareDefault)return target;
  const destination=await readCloudflareDefault(target.accountId);
  return destination?screenshotTarget({...destination,prefix:target.prefix}):null;
 }
 return {connected,bind,resolveDefault};
}
