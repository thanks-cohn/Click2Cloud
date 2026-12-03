import {createScreenshotBackground} from '/extension/screenshot-background.mjs';
import {screenshotCommands} from '/src/screenshot/rules.mjs';
import {createScreenshotConnections} from '/src/screenshot/connections.mjs';

export async function firstScreenshotJourney(bytes){
 const saved=[],results=[],pending=new Map();
 const events={addListener(){},removeListener(){}};
 const url='https://journey.example.net/fixture',tab={id:2,windowId:1,url};
 const image='data:image/png;base64,'+btoa(String.fromCharCode(...bytes));
 const storage={},local={
  async get(key){return {[key]:structuredClone(storage[key])};},
  async set(values){Object.assign(storage,structuredClone(values));}
 };
 const {bind}=createScreenshotConnections({});
 const chrome={
  storage:{local},
  runtime:{async sendMessage(message){
   window.fixtureNotify(message);
   if(message.channel==='screenshot-result'&&message.state!=='uploading'){
    results.push(message);pending.get('command')?.(message);
   }
  }},
  windows:{getLastFocused:async()=>({id:1,type:'normal',focused:true}),onFocusChanged:events},
  tabs:{query:async()=>[tab],onActivated:events,onUpdated:events,onRemoved:events,onReplaced:events,captureVisibleTab:async()=>image},
  webNavigation:{getFrame:async()=>({documentId:'fixture-document',url,documentLifecycle:'active'}),onCommitted:events,onHistoryStateUpdated:events}
 };
 const background=createScreenshotBackground({chrome,oauth:{async authority(){throw Error("Local must not authorize R2");}},screenshotConnections:{connected:async()=>[],bind},
  current:{async recordRemoteResult(){throw Error('Local output entered remote History');}},
  localSaves:{async screenshot(input){
   saved.push({id:input.id,operationId:input.operationId,filename:input.filename,matches:bytes.every((value,i)=>input.bytes[i]===value)});
   return {state:'complete'};
  }}
 });
 for(const command of screenshotCommands){
  const done=new Promise(resolve=>pending.set('command',resolve));
  background.onCommand(command,tab);
  await done;
 }
 return {saved,results:results.map(({state,local,recorded,operationId})=>({state,local,recorded,operationId}))};
}
