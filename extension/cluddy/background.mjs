import {createScreenshotIntroduction,freshScreenshotProfile} from './session.mjs';
import {resolveAutomaticScreenshotDefault,screenshotProviderLabel} from '../../src/screenshot/connections.mjs';
import {screenshotError,screenshotTarget} from '../../src/screenshot/rules.mjs';

export function registerScreenshotIntroduction({chrome,settings,connections,cloudflareReady,verifyBasic,appSenderDecision}){
 let introduction;
 function notify(){
  void chrome.runtime.sendMessage({channel:'redown-screenshot-intro-changed'}).catch(()=>{});
 }
 function session(){
  return introduction??=createScreenshotIntroduction({
   settings:settings(),
   eligibleInstallation:async()=>(await chrome.storage.local.get(freshScreenshotProfile))[freshScreenshotProfile]===true,
   async verify(target){
    if(target.provider==='cloudflare')return;
    try{await verifyBasic(target);}
    catch{throw screenshotError('SCREENSHOT_DESTINATION_UNAVAILABLE');}
   },
   async candidates(completed){
    const output=[];
    const entries=await connections.connected();
    for(const entry of entries){
     const {provider,accountId}=entry.target;
     if(!entry.connected||completed.includes(provider)||output.some(item=>item.target.provider===provider))continue;
     let target;
     if(provider==='cloudflare'){
      const root=await cloudflareReady(accountId).catch(()=>null);
      if(root)target=screenshotTarget({...root,prefix:'screenshots/'});
     }else target=(await resolveAutomaticScreenshotDefault([entry])).target;
     const multiple=provider==='cloudflare'&&entries.filter(item=>item.connected&&item.target.provider===provider).length>1;
    if(target)output.push({target,label:screenshotProviderLabel(provider),sessionId:entry.sessionId??entry.connectedAt??null,
     ...(multiple&&entry.label?{accountLabel:entry.label}:{})});
    }
    return output;
   },notify,onFault:()=>chrome.storage.local.set({[freshScreenshotProfile]:false})
  });
 }
 chrome.runtime.onInstalled?.addListener(details=>{
  if(details.reason==='install')void chrome.storage.local.set({[freshScreenshotProfile]:true}).catch(()=>{});
 });
 chrome.runtime.onMessage.addListener((message,sender,respond)=>{
  if(message?.channel!=='redown-screenshot-intro'||!appSenderDecision(chrome.runtime,sender).accepted)return false;
  const owner=sender.documentId;
  if(typeof owner!=='string'){respond({ok:false,code:'SCREENSHOT_INVITATION_STALE'});return false;}
  Promise.resolve().then(()=>{
   switch(message.action){
    case 'present':return session().present(owner);
    case 'decide':return session().decide(owner,message);
    case 'release':return introduction?.release(owner);
    case 'fault':return introduction?.fault();
    default:throw screenshotError('SCREENSHOT_INVITATION_STALE');
   }
  }).then(data=>respond({ok:true,data}),error=>respond({ok:false,code:error.code??'SCREENSHOT_INVITATION_FAILED'}));
  return true;
 });
 return {inspect:()=>session().inspect()};
}
