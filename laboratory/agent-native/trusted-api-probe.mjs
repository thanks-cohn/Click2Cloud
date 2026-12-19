// Exercise selected inherited source-only 3+1.1 methods through the real in-process dispatcher.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const runtime=resolve(process.argv[2]??'.');
const load=path=>import(pathToFileURL(resolve(runtime,path)));
const requireAtRuntime=createRequire(resolve(runtime,'package.json'));
requireAtRuntime('fake-indexeddb/auto');
const {createCurrentStore}=await load('src/persistence/current-store.mjs');
const {createEngineApi}=await load('src/api/service.mjs');
const {BUILD_INFO}=await load('dist/click2cloud/src/build-info.mjs');
const current=createCurrentStore({dbName:'agent-native-trusted-api-fixture'});
const methods=new Map(),calls=[];
const historyPrefs={range:'weekly',previews:'closed',timezone:'UTC',expandScreenshotHostURL:true};
let historyNotices=0;
const authorization=({actor,method,scope,bindings,phase})=>{
 calls.push({actor,method,scope,phase:phase??(bindings===undefined?'request':'resolved')});
 return actor==='fixture-editor'||actor==='fixture-reader'&&scope==='inspect';
};
const api=createEngineApi({
 current,engine:{},authorize:authorization,
 oauth:{status:async()=>({state:'DISCONNECTED',accounts:[]})},
 attention:{read:async()=>null},
 recovery:{status:async()=>({state:'ATTACH_REQUIRED'})},
 onHistoryPreferenceChange:()=>historyNotices++,
});
const invoke=async(method,params,expected,{actor='fixture-editor',version='3+1.1',reject}={})=>{
 const start=calls.length;
 const result=await api.invoke({version,method,params},actor);
 const observed={actor,requestedVersion:version,result:result.state,code:result.code,
  authorization:calls.slice(start).map(call=>call.phase)};
 const entry=methods.get(method)??{method,cases:[],outcome:'PASS'};
 entry.cases.push(observed);
 methods.set(method,entry);
 try{
  assert.equal(result.version,'3+1.1');
  if(reject){
   assert.notEqual(result.state,'completed');
   assert.equal(result.code,reject);
   assert.deepEqual(observed.authorization,expected);
  }else{
   assert.equal(result.state,'completed');
   assert.deepEqual(result.data,expected);
   assert.deepEqual(observed.authorization,['request','resolved','response']);
  }
 }catch(error){
  entry.outcome='FAIL';
  throw error;
 }
};
const evidence={testId:'ANC-API-01',tier:'trusted dispatcher in-process; fake IndexedDB-backed real store and scripted boundary dependencies',
 build:BUILD_INFO,methods:[]};
try{
 await invoke('setHistoryPreferences',historyPrefs,historyPrefs);
 assert.deepEqual(await current.readHistoryPreferences(),historyPrefs);
 assert.equal(historyNotices,1);
 await invoke('setHistoryPreferences',{...historyPrefs,range:'daily'},['request'],
  {actor:'fixture-reader',reject:'PERMISSION_DENIED'});
 assert.deepEqual(await current.readHistoryPreferences(),historyPrefs);
 assert.equal(historyNotices,1);
 await invoke('getHistoryPreferences',{},historyPrefs,{actor:'fixture-reader'});
 await invoke('getHistoryPreferences',{},[],{version:'3+1.0',reject:'VERSION_OR_METHOD_UNSUPPORTED'});
 await invoke('getGalleryLoadingVisual',{context:'history'},{revision:0,mode:'harmonic',media:null});
 await invoke('setGalleryLoadingVisual',{context:'history',mode:'plain',expectedRevision:0},{revision:1,mode:'plain',media:null});
 assert.deepEqual(await current.readGalleryLoadingVisual(false,'history'),{revision:1,mode:'plain',media:null});
 await invoke('setGalleryLoadingVisual',{context:'history',mode:'cloudy',expectedRevision:0},['request','resolved'],{reject:'REVISION_CONFLICT'});
 await invoke('getGalleryLoadingVisual',{context:'history'},{revision:1,mode:'plain',media:null});
 await invoke('getGalleryLoadingVisual',{}, {revision:0,mode:'math',media:null});
 await invoke('getProviderConnections',{}, {state:'DISCONNECTED',accounts:[]});
 await invoke('loginStatus',{}, {state:'DISCONNECTED',accounts:[]});
 await invoke('inspectShelfAttention',{},null);
 await invoke('inspectBackupRoots',{}, {state:'ATTACH_REQUIRED'});
 evidence.status='PASS';
}catch(error){
 evidence.status='FAIL';
 evidence.error=error.message;
 process.exitCode=1;
}finally{
 evidence.methods=[...methods.values()];
 await current.close();
 console.log(JSON.stringify(evidence,null,2));
}
