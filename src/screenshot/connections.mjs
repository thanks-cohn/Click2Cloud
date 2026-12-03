import {PROVIDERS} from '../basic/lib/common.js';
import {basicAuthKey,basicScreenshotConnection,identityMatches} from '../basic/lib/auth.js';
import {cloudflareOAuthKey,cloudflareScreenshotConnections} from '../auth/cloudflare-oauth.mjs';
import {redownRoot} from '../cloudflare/default.mjs';
import {compare} from '../core/menu-identity.mjs';
import {localScreenshotTarget,screenshotTarget,screenshotTargetKey} from './rules.mjs';
import {basicDestinationKeys,basicDestinationRecord,basicLocations,generalCloud,redownFolder,resolveBasicDestination}
 from '../basic/lib/destinations.js';

export const screenshotProviders=Object.freeze([
 ...PROVIDERS,{id:'cloudflare',label:'Cloudflare R2'},{id:'local',label:'Local'}
]);
export const screenshotProviderLabel=id=>screenshotProviders.find(provider=>provider.id===id)?.label;
export const screenshotConnectionKeys=[...PROVIDERS.map(({id})=>basicAuthKey(id)),cloudflareOAuthKey];

export async function resolveAutomaticScreenshotDefault(connections,readCloudflareDefault){
 const first=connections.find(entry=>entry.connected!==false);
 if(!first)return {target:localScreenshotTarget};
 const {target,readiness}=first;
 if(target.provider==='local')return {target:localScreenshotTarget};
 if(target.provider==='cloudflare'){
  if(!readCloudflareDefault)return {target};
  const destination=await readCloudflareDefault(target.accountId);
  return {target:destination?screenshotTarget({...destination,prefix:target.prefix}):null};
 }
 const {provider,accountId,rootId}=target;
 const identity=[accountId,...(rootId?[rootId]:[])];
 return {target:screenshotTarget({...target,location:redownFolder}),
  effectiveDestination:resolveBasicDestination(provider,identity,redownFolder,readiness)};
}

export function createScreenshotConnections({chrome,trustedStorage,basicConnection=basicScreenshotConnection,readCloudflareDefault}){
 async function connected(){
  await trustedStorage();
  // Read persisted connection metadata only. Live authorization and all R2
  // API calls belong to the assigned output, never to selection.
  const saved=await chrome.storage.local.get([...screenshotConnectionKeys,...basicDestinationKeys]);
  const basic=PROVIDERS.flatMap(({id,label})=>{
   const connection=basicConnection(id,saved[basicAuthKey(id)]);
   return connection?[{target:screenshotTarget({provider:id,accountId:connection.identity[0],rootId:connection.identity[1]}),
    label,connected:connection.connected,connectedAt:connection.connectedAt,
    readiness:basicDestinationRecord(id,connection.identity,saved)}]:[];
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
  return plan.outputs.map(({target})=>target.provider==='local'?{target}:connections.find(entry=>entry.connected!==false&&(target.provider==='cloudflare'?
   entry.target.provider===target.provider&&entry.target.accountId===target.accountId:
   entry.target.provider===target.provider&&identityMatches(target.provider,
    [target.accountId,...(target.rootId?[target.rootId]:[])],
    [entry.target.accountId,...(entry.target.rootId?[entry.target.rootId]:[])]))));
 }
 async function choices(){
  const remote=(await connected()).flatMap(({target,label,connected,readiness})=>{
   if(target.provider==='cloudflare')return [{target,label,connected}];
   const {provider,accountId,rootId}=target;
   const identity=[accountId,...(rootId?[rootId]:[])];
   return basicLocations.map(location=>({target:screenshotTarget({...target,location}),label,connected,
    readiness:location===redownFolder?readiness?.state??'pending':'authorized-location',
    effectiveDestination:connected?resolveBasicDestination(provider,identity,location,readiness):null}));
  });
  return [...remote,{target:localScreenshotTarget,label:'Local',connected:true}];
 }
 async function deliberatelyDisconnected(target){
  const storage=chrome.storage.local;
  if(target.provider==='cloudflare')return (await storage.get(cloudflareOAuthKey))[cloudflareOAuthKey]===undefined;
  const key=basicAuthKey(target.provider),record=(await storage.get(key))[key];
  return record?.signedOut===true&&identityMatches(target.provider,
   [target.accountId,...(target.rootId?[target.rootId]:[])],record.identity);
 }
 return {connected,bind,choices,deliberatelyDisconnected,resolveAutomaticDefault:entries=>resolveAutomaticScreenshotDefault(entries,readCloudflareDefault)};
}

// Both selectors survive configuration. Only an actual same-account root
// binding can merge their physical outputs within one capture.
export function bindBasicScreenshotPlan(plan, bindings) {
 const roots=new Map();
 const accountKey=(provider,accountId,rootId)=>JSON.stringify([provider,accountId,rootId??null]);
 const outputs=plan.outputs.map((output,index)=>{
  const bound=bindings[index];
  const {target}=output;
  if(!bound||!target.location)return output;
  const {accountId,rootId}=bound.target;
  const effectiveDestination=resolveBasicDestination(target.provider,
   [accountId,...(rootId?[rootId]:[])],target.location,bound.readiness);
  if(effectiveDestination.location===generalCloud){
   const key=accountKey(target.provider,accountId,rootId);
   const root=roots.get(key)??{first:index,indexes:[],locations:new Set()};
   root.indexes.push(index);
   root.locations.add(target.location);
   roots.set(key,root);
  }
  return {...output,effectiveDestination};
 });
 const removed=new Set();
 for(const {first,indexes,locations} of roots.values()){
  if(locations.size<2)continue;
  const requestedTargets=indexes.map(index=>{
   const {target,ruleIds,automatic,effectiveDestination}=outputs[index];
   return {target,ruleIds,...(automatic?{automatic}:{}),
    ...(effectiveDestination.fallbackReason?{fallbackReason:effectiveDestination.fallbackReason}:{})};
  });
  const ruleIds=[...new Set(requestedTargets.flatMap(item=>item.ruleIds))];
  outputs[first]={...outputs[first],ruleIds,requestedTargets};
  for(const index of indexes.slice(1))removed.add(index);
 }
 for(const output of outputs){
  const {effectiveDestination:actual}=output;
  if(!actual?.folderId)continue;
  const general=roots.get(accountKey(actual.provider,actual.accountId,actual.rootId));
  if(general?.locations.has(generalCloud))output.fallbackOutputId=outputs[general.first].outputId;
 }
 return {plan:{...plan,outputs:outputs.filter((_,index)=>!removed.has(index))},
  bindings:bindings.filter((_,index)=>!removed.has(index))};
}
