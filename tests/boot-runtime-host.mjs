// Dependency fixtures only. Both app and background below are the production modules.
import {createCurrentStore} from '../src/persistence/current-store.mjs';
import {applyConfigChanges} from '../src/api/config.mjs';
const fixture=window.bootFixture,originalIDB=indexedDB,fetchOriginal=fetch,mode=new URLSearchParams(location.search).get('case')??'healthy';
const c=createCurrentStore(),t={provider:'cloudflare',connectionId:'cloudflare:fixture-account',accountId:'fixture-account',bucketName:'fixture-bucket',prefix:'kept/'};
if(mode!=='workflow'&&!localStorage.bootSeeded){const s=await c.read(),next=applyConfigChanges(s,[{type:'createDestination',mode:'simple',target:t,label:'Keep Simple'},{type:'updateDestination',mode:'simple',id:applyConfigChanges(s,[{type:'createDestination',mode:'simple',target:t}]).configs.simple.destinations[0].id,quick:true,hidden:true},{type:'createDestination',mode:'nested',target:t,label:'Keep Narrow'},{type:'setDepthDisplayBuckets',scopes:[{target:{...t,prefix:''},maxDepth:20}]},{type:'makeDefault',target:t}]);await c.commitProduct({...next,expectedRevision:0,idempotencyKey:'seed',fingerprint:'seed'});await c.writeSetupOperation('approval:fixture-account',{accountId:'fixture-account',approved:true});localStorage.bootSeeded='1';}
fixture.forensicMetadata=async()=>{const h=await c.inspect();return {remainingRecords:h.remainingRecords,journalCount:h.journal.count,checkpointCount:h.checkpoints.count};};
fixture.snapshot=async()=>{const s=await c.read();return {product:s.product,configs:s.configs,approval:await c.readSetupOperation('approval:fixture-account')};};fixture.before=await fixture.snapshot().catch(e=>({code:e.code}));await c.close();
if(['corrupt','missing','lost'].includes(mode)&&!localStorage.bootCorrupted){await new Promise((ok,no)=>{const r=originalIDB.open('click2cloud-current-v1');r.onsuccess=()=>{const db=r.result,tx=db.transaction(['state','journal','checkpoints'],'readwrite');if(mode==='lost'){/* Exact owner census: all records gone, native Chrome-local history survives. Disposable profile only. */tx.objectStore('state').clear();tx.objectStore('journal').clear();tx.objectStore('checkpoints').clear();}else mode==='missing'?tx.objectStore('state').delete('mode:simple'):tx.objectStore('state').put({id:'mode:simple',value:{}});tx.oncomplete=()=>{db.close();ok();};tx.onerror=()=>no(tx.error);};});localStorage.bootCorrupted='1';}
fixture.rawSnapshot=()=>new Promise((ok,no)=>{const r=originalIDB.open('click2cloud-current-v1');r.onsuccess=()=>{const db=r.result,tx=db.transaction('state','readonly'),read=tx.objectStore('state').getAll();read.onsuccess=()=>ok(JSON.stringify(read.result));read.onerror=()=>no(read.error);tx.oncomplete=()=>db.close();};r.onerror=()=>no(r.error);});fixture.rawBefore=await fixture.rawSnapshot();
fixture.counts={opens:0,native:0,oauth:0,token:0,identity:0,otherCloud:0,resourceWrites:0,access:0};
Object.defineProperty(window,'indexedDB',{configurable:true,value:{cmp:originalIDB.cmp.bind(originalIDB),open(...args){fixture.counts.opens++;if(mode==='transient'&&fixture.counts.opens===1)throw Object.assign(Error('fixture open'),{name:'UnknownError'});const req=originalIDB.open(...args);return mode==='slow'?new Proxy(req,{get:(o,k)=>Reflect.get(o,k,o),set(o,k,v){if(k==='onsuccess')o[k]=e=>setTimeout(()=>v(e),1200);else o[k]=v;return true;}}):req;}}});
for(const [kind,key] of [['local','bootChromeLocal'],['session','bootChromeSession']])chrome.storage[kind]={setAccessLevel:async()=>{fixture.counts.access++;if(mode==='acl'&&fixture.counts.access===1)throw Object.assign(Error(),{name:'UnknownError'});},get:async k=>{const data=JSON.parse(localStorage.getItem(key)??'{}');return typeof k==='string'?{[k]:data[k]}:data;},set:async v=>{const data=JSON.parse(localStorage.getItem(key)??'{}');localStorage.setItem(key,JSON.stringify({...data,...v}));if(kind==='local')fixture.storageChanged?.(data,v);},remove:async k=>{const d=JSON.parse(localStorage.getItem(key)??'{}');delete d[k];localStorage.setItem(key,JSON.stringify(d));}};
if(mode==='lost'&&!localStorage.bootNativeLost){await chrome.storage.local.set({nativeRegistration:{desired:{generation:583,rows:[{role:'save',target:t}]},appliedGeneration:583,state:'applied'}});localStorage.bootNativeLost='1';}
chrome.identity={getRedirectURL:()=> 'https://ajppphdiamdobknpamcheohmdbdbeoal.chromiumapp.org/cloudflare',launchWebAuthFlow:async({url})=>{fixture.counts.oauth++;const u=new URL(url),reply=u.searchParams.get('redirect_uri')+'?state='+encodeURIComponent(u.searchParams.get('state'))+'&code=fixture-code';if(fixture.holdLogin)return new Promise(ok=>fixture.completeLogin=()=>ok(reply));return reply;}};
const nativeBurst=new URLSearchParams(location.search).get('audit')==='native';
const menuItems=new Map(nativeBurst?JSON.parse(localStorage.burstNativeRows??'[]'):[]);
const nativeEvents=[],nativeDispatches=[];
const persistFixtureRows=()=>{if(nativeBurst)localStorage.burstNativeRows=JSON.stringify([...menuItems]);};
function observeNative(operation,id,error){
 if(nativeBurst&&nativeEvents.length<512)nativeEvents.push({operation,id,error,at:Math.round(performance.now())});
}
if(nativeBurst){
 let interactiveGoogle=0,permissionRequests=0;
 const runtimeBuild=(await import((window.bootCodeRoot??'')+'/src/build-info.mjs')).BUILD_INFO;
 chrome.runtime.getManifest=()=>({version:runtimeBuild.extensionVersion,oauth2:{client_id:'fixture-google-client'}});
 chrome.identity.getRedirectURL=path=>'https://'+chrome.runtime.id+'.chromiumapp.org/'+(path??'cloudflare');
 chrome.identity.getAuthToken=async ({interactive})=>{
  if(interactive)interactiveGoogle++;
  return 'fixture-google';
 };
 chrome.permissions.request=async()=>{permissionRequests++;return false;};
 fixture.burstPrompts=()=>({google:interactiveGoogle,oauth:fixture.counts.oauth,permissions:permissionRequests});
 fixture.inspectNative=()=>({rows:[...menuItems.values()],events:nativeEvents,dispatches:nativeDispatches});
 fixture.invokeNative=(id,context,url)=>{
  const row=menuItems.get(id);
  if(!row?.visible||!row.enabled||!row.contexts.includes(context))throw Error('Fixture context is ineligible');
  if(nativeDispatches.length<512)nativeDispatches.push({id,context,filename:new URL(url).pathname.slice(1),at:Math.round(performance.now())});
  fixture.nativeClick({menuItemId:id,pageUrl:'https://example.com/fixture',
   ...(context==='link'?{linkUrl:url}:{srcUrl:url,mediaType:context})},{id:1});
 };
}
function nativeCallback(callback,message,commit,operation,id){
 fixture.counts.native++;
 const finish=()=>{
  const failure=fixture.failNative?'fixture denied':message;
  if(!failure){commit();persistFixtureRows();}
  observeNative(operation,id,failure);
  chrome.runtime.lastError=failure?{message:failure}:null;
  try{callback();}finally{chrome.runtime.lastError=null;}
 };
 if(fixture.holdNative)fixture.nativeCallbacks.push(finish);
 else finish();
}
const missing=id=>'Cannot find menu item with id '+id;
chrome.contextMenus.create=(properties,callback)=>{
 fixture.nativeEntries??=[];fixture.nativeEntries.push(properties);
 return nativeCallback(callback,menuItems.has(properties.id)?'Cannot create item with duplicate id '+properties.id:null,
  ()=>menuItems.set(properties.id,properties),'create',properties.id);
};
chrome.contextMenus.update=(id,patch,callback)=>nativeCallback(callback,menuItems.has(id)?null:missing(id),
 ()=>menuItems.set(id,{...menuItems.get(id),...patch}),'update',id);
chrome.contextMenus.remove=(id,callback)=>nativeCallback(callback,menuItems.has(id)?null:missing(id),()=>menuItems.delete(id),'remove',id);
chrome.contextMenus.removeAll=callback=>{menuItems.clear();persistFixtureRows();observeNative('removeAll',null,null);callback();};
window.fetch=async(url,options={})=>{const path=String(url);
 if(nativeBurst&&/^https:\/\/(?:raw\.githubusercontent\.com|www\.googleapis\.com|api\.dropboxapi\.com|content\.dropboxapi\.com|graph\.microsoft\.com|login\.microsoftonline\.com|tenant\.sharepoint\.com)\//.test(path))
  return fetchOriginal('/fixture-basic?path='+encodeURIComponent(path),options);
 if(path==='https://dash.cloudflare.com/oauth2/token'){fixture.counts.token++;if(fixture.tokenOffline)throw TypeError('fixture token offline');return Response.json({access_token:'synthetic-access',refresh_token:'synthetic-refresh',expires_in:3600});}if(path.startsWith('https://api.cloudflare.com/client/v4/accounts?')){fixture.counts.identity++;if(fixture.offline)throw TypeError('fixture offline');return Response.json({success:true,result:[{id:'fixture-account',name:'Fixture account'}]});}if(path.startsWith('https://api.cloudflare.com')||path.includes('.workers.dev')){if(mode==='workflow'){fixture.counts.otherCloud++;return fetchOriginal('/fixture-'+(path.includes('.workers.dev')?'worker':'cloud')+'?path='+encodeURIComponent(path),options);}fixture.counts.otherCloud++;if(!['GET','HEAD'].includes(options.method??'GET'))fixture.counts.resourceWrites++;throw Error('FIXTURE_CLOUD_WORK_FORBIDDEN');}return fetchOriginal(url,options);};
fixture.failNative=mode==='native-fail';fixture.holdNative=mode==='native-hold';fixture.holdLogin=mode==='cancel';fixture.offline=mode==='offline';fixture.tokenOffline=mode==='token-offline';fixture.nativeCallbacks=[];
await import((window.bootCodeRoot??'')+'/extension/background.mjs');fixture.engine=globalThis.click2cloud;fixture.hostReady=true;
