import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';

const appUrl='chrome-extension://ajppphdiamdobknpamcheohmdbdbeoal/extension/app.html';

export async function openInstalledShelf(context){
 const opener=await context.newPage();
 await opener.goto(appUrl);
 const openerSession=await context.newCDPSession(opener);
 const {targetInfo:{targetId:openerId}}=await openerSession.send('Target.getTargetInfo');
 async function panelAction(action){
  const result=await openerSession.send('Runtime.evaluate',{
   expression:`(async()=>{const {id:windowId}=await chrome.windows.getCurrent();
     await chrome.sidePanel.${action}({windowId});return windowId;})()`,
   userGesture:true,awaitPromise:true,returnByValue:true
  });
  assert(!result.exceptionDetails,JSON.stringify(result.exceptionDetails));
  return result.result.value;
 }
 const windowId=await panelAction('open');
 const browser=await context.browser().newBrowserCDPSession();
 let target;
 for(let attempt=0;attempt<80&&!target;attempt++){
  const contexts=await opener.evaluate(()=>chrome.runtime.getContexts({contextTypes:['SIDE_PANEL']}));
  if(contexts.some(item=>item.documentUrl===appUrl))
   target=(await browser.send('Target.getTargets')).targetInfos.find(item=>item.url===appUrl&&item.targetId!==openerId);
  if(!target)await delay(100);
 }
 assert(target,'Chrome did not expose the actual Shelf target');
 const {sessionId}=await browser.send('Target.attachToTarget',{targetId:target.targetId,flatten:false});
 const pending=new Map();
 let sequence=0;
 browser.on('Target.receivedMessageFromTarget',event=>{
  if(event.sessionId!==sessionId)return;
  const {id,error,result}=JSON.parse(event.message),task=pending.get(id);
  if(!task)return;
  clearTimeout(task.timer);pending.delete(id);
  if(error)task.reject(Error(error.message));else task.resolve(result);
 });
 function command(method,params){
  return new Promise((resolve,reject)=>{
   const id=++sequence;
   const timer=setTimeout(()=>{pending.delete(id);reject(Error('SHELF_COMMAND_TIMEOUT'));},10000);
   pending.set(id,{resolve,reject,timer});
   void browser.send('Target.sendMessageToTarget',{sessionId,message:JSON.stringify({id,method,params})})
    .catch(error=>{clearTimeout(timer);pending.delete(id);reject(error);});
  });
 }
 async function evaluate(fn,input){
  const result=await command('Runtime.evaluate',{
   expression:`(${fn})(${JSON.stringify(input)??''})`,userGesture:true,awaitPromise:true,returnByValue:true
  });
  assert(!result.exceptionDetails,JSON.stringify(result.exceptionDetails));
  return result.result.value;
 }
 async function close(){
  await panelAction('close');
  for(let attempt=0;attempt<80;attempt++){
   if(!(await opener.evaluate(()=>chrome.runtime.getContexts({contextTypes:['SIDE_PANEL']}))).length)break;
   await delay(100);
  }
  assert.equal((await opener.evaluate(()=>chrome.runtime.getContexts({contextTypes:['SIDE_PANEL']}))).length,0);
  await opener.close();
  await browser.detach();
 }
 return {evaluate,close,opener,windowId};
}
