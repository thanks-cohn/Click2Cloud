import {createScreenshotBackground} from '/extension/screenshot-background.mjs';
import {createScreenshotRules,screenshotCommands} from '/src/screenshot/rules.mjs';
import {createScreenshotConnections} from '/src/screenshot/connections.mjs';

export async function screenshotJourney(bytes,{generated=false}={}){
 const saved=[],remote=new Map(),objects=new Map(),results=[];
 const events={addListener(){},removeListener(){}};
 const url='https://journey.example.net/fixture',tab={id:2,windowId:1,url};
 const target={provider:'cloudflare',accountId:'fixture',connectionId:'cloudflare:fixture',bucketName:'redown',prefix:'screenshots/'};
 const image='data:image/png;base64,'+btoa(String.fromCharCode(...bytes));
 const storage={};
 const local={
  async get(key){return {[key]:structuredClone(storage[key])};},
  async set(values){Object.assign(storage,structuredClone(values));}
 };
 const {bind,resolveAutomaticDefault}=createScreenshotConnections({});
 let terminal,discovery=0,automatic=0;
 const chrome={
  storage:{local},
  runtime:{async sendMessage(message){
   window.fixtureNotify(message);
   if(message.channel==='screenshot-result'&&message.state!=='uploading'){results.push(message);terminal(message);}
  }},
  windows:{getLastFocused:async()=>({id:1,type:'normal',focused:true}),onFocusChanged:events},
  tabs:{query:async()=>[tab],onActivated:events,onUpdated:events,onRemoved:events,onReplaced:events,captureVisibleTab:async()=>image},
  webNavigation:{getFrame:async()=>({documentId:'fixture-document',url,documentLifecycle:'active'}),onCommitted:events,onHistoryStateUpdated:events}
 };
 const oauth={
  async authority(){
   if(!generated)throw Error('Fresh Local must not authorize R2');
   return {sessionId:'fixture',accounts:[{id:target.accountId}]};
  },
  async request(path,options){
   const [bucket,key]=path.split('/buckets/')[1].split('/objects/');
   if(!key)return Response.json({success:true,result:{name:bucket}});
   if(options.method==='PUT'){
    options.onSend?.();
    const payload=new Uint8Array(await options.body.arrayBuffer());
    objects.set(path,payload);
    return Response.json({success:true,result:{key:key.split('/').map(decodeURIComponent).join('/'),size:payload.length}});
   }
   return objects.has(path)?new Response(objects.get(path)):new Response(null,{status:404});
  }
 };
 const background=createScreenshotBackground({chrome,oauth,screenshotConnections:{
  connected:async()=>{discovery++;return generated?[{target,sessionId:'fixture'}]:[];},
  bind,...(resolveAutomaticDefault?{resolveAutomaticDefault:entries=>{automatic++;return resolveAutomaticDefault(entries);}}:{})
 },
 current:{async recordRemoteResult(row){remote.set(row.operationId,structuredClone(row));},async readRemoteResult(id){return remote.get(id);}},
 fileApi:{noteRemoteWrite(){}},
 localSaves:{async screenshot(input){
  saved.push({id:input.id,operationId:input.operationId,filename:input.filename,matches:equalBytes(input.bytes)});
  return {state:'complete'};
 }}});
 if(generated){
  if(background.observeDefault)await background.observeDefault(target);
  else await createScreenshotRules({storage:local,discoverDefault:async()=>target}).change('initialize-default');
 }else await background.request('select-default',{target:{provider:'local'}});
 function equalBytes(actual){return actual.length===bytes.length&&bytes.every((value,i)=>actual[i]===value);}
 return {
  request:background.request,
  start(index){return new Promise(resolve=>{terminal=resolve;background.onCommand(screenshotCommands[index],tab);});},
  result(){
   return {saved,discovery,automatic,r2Objects:[...objects.values()].map(equalBytes),
    remote:[...remote.values()].map(({operationId,screenshot:{plan,outputs,state}})=>({
     operationId,state,targets:plan.outputs.map(output=>output.target),outputs:outputs.map(({outputId,checksum})=>({outputId,checksum}))
    })),
    results:results.map(({state,local,recorded,operationId})=>({state,local,recorded,operationId}))};
  }
 };
}

export async function firstScreenshotJourney(bytes){
 const fixture=await screenshotJourney(bytes);
 for(const index of screenshotCommands.keys())await fixture.start(index);
 return fixture.result();
}
