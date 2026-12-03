import {screenshotError,screenshotTargetKey,localScreenshotTarget} from '../../src/screenshot/rules.mjs';

export const freshScreenshotProfile='redownScreenshotFreshV1';
const providers=['google','onedrive','dropbox','cloudflare'];
const stale=()=>screenshotError('SCREENSHOT_INVITATION_STALE');
const same=(a,b)=>a&&b&&screenshotTargetKey(a)===screenshotTargetKey(b);

// The offer is a short-lived presentation capability. Only the canonical
// screenshot configuration stores decisions and the actual capture target.
export function createScreenshotIntroduction({settings,eligibleInstallation,candidates,verify=async()=>{},notify=()=>{},onFault=()=>{},clock=Date.now}){
 let offer,disabled=false;
 function suppress(){
  const visible=Boolean(offer);
  offer=undefined;
  if(visible)try{notify();}catch{}
 }
 function fault(){
  if(disabled)return;
  disabled=true;suppress();
  void Promise.resolve().then(onFault).catch(()=>{});
 }
 async function eligible(config){
  if(disabled||['committed','accepted-retired'].includes(config.defaultOrigin))return null;
  const completed=config.screenshotIntro;
  if(completed!==undefined&&(!Array.isArray(completed)||completed.length>=providers.length||
      new Set(completed).size!==completed.length||completed.some(id=>!providers.includes(id)))){
   fault();return null;
  }
  const newProfile=config.defaultOrigin==='initial'&&config.defaultTarget?.provider==='local'&&config.rules.every(rule=>rule.ruleId===config.automaticRuleId);
  if(!(newProfile||config.defaultOrigin==='accepted'&&completed)||!await eligibleInstallation())return null;
  return completed??[];
 }
 const resultFor=({id,revision,target,label,from,accountLabel})=>({id,revision,provider:target.provider,target,label,from,...(accountLabel?{accountLabel}:{})});
 async function inspect(){
  if(disabled)return {state:'unavailable'};
  try{
   const config=await settings.read(),completed=await eligible(config);
   if(!completed)return {state:disabled?'unavailable':'retired'};
   return {state:'eligible',revision:config.revision,completed,
    ...(offer?.revision===config.revision&&offer.expires>clock()?{offer:resultFor(offer)}:{})};
  }catch{fault();return {state:'unavailable'};}
 }
 async function present(owner){
  if(disabled)return null;
  try{
   let visible=null;
   await settings.change('intro-transaction',{async apply(config){
    const completed=await eligible(config);
    if(!completed){suppress();return false;}
    const available=await candidates(completed);
    if(disabled)return false;
    if(offer&&(offer.expires<=clock()||offer.revision!==config.revision||
       !available.some(item=>same(item.target,offer.target)&&item.sessionId===offer.sessionId)))suppress();
    if(!offer&&available.length){
     offer={...available[0],owner,id:crypto.randomUUID(),revision:config.revision,
      from:config.defaultTarget?.provider??'local',expires:clock()+60_000};
    }
    if(offer?.owner===owner)visible=resultFor(offer);
    return false;
   }});
   return visible;
  }catch{fault();return null;}
 }
 async function decide(owner,{id,revision,decision}){
  if(!['yes','no','dismiss'].includes(decision))throw stale();
  let accepted;
  try{
   const config=await settings.change('intro-transaction',{async apply(config,selectDefault){
    const pending=offer,completed=await eligible(config);
    if(disabled||!pending||!completed||pending.owner!==owner||pending.id!==id||
       pending.revision!==revision||config.revision!==revision||pending.expires<=clock())throw stale();
    if(decision==='yes'){
     const available=await candidates(completed);
     if(offer!==pending||!available.some(item=>same(item.target,pending.target)&&item.sessionId===pending.sessionId))throw stale();
     await verify(pending.target);
     if(offer!==pending)throw stale();
     await selectDefault(pending.target);
     config.defaultOrigin='accepted';
     accepted={from:pending.from,provider:pending.target.provider};
    }
    const next=[...completed,pending.target.provider];
    if(next.length===providers.length){
     if(!config.defaultTarget)await selectDefault(localScreenshotTarget);
     config.defaultOrigin=config.defaultOrigin==='accepted'?'accepted-retired':'committed';
     delete config.screenshotIntro;
    }else config.screenshotIntro=next;
    return true;
   }});
   suppress();
   return {revision:config.revision,accepted};
  }catch(error){
   suppress();
   if(!['SCREENSHOT_INVITATION_STALE','SCREENSHOT_DESTINATION_UNAVAILABLE','SCOPE_UNAUTHORIZED'].includes(error?.code))fault();
   throw error;
  }
 }
 return {inspect,present,decide,fault,release(owner){if(offer?.owner===owner)suppress();}};
}
