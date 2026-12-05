import {revealDuration} from '../src/explorer/image-reveal.mjs';

export const cloudyAppearances=Object.freeze({
 mono:'Borderless Monochrome',gray:'LCD Gray',green:'LCD Green',console:'Black Console'
});
export const loadingPreferenceKey='redownLoadingPresentationV1';
const key=loadingPreferenceKey;
const speed=(value,fallback)=>Number.isFinite(value)&&value>=.25&&value<=2?Math.round(value*20)/20:fallback;
export function normalizeLoadingPreferences(value){
 return {
  appearance:Object.hasOwn(cloudyAppearances,value?.appearance)?value.appearance:'mono',
  full:value?.full===true,
  style:['retro','fade','instant'].includes(value?.style)?value.style:'retro',
  speeds:{retro:speed(value?.speeds?.retro,.25),fade:Number.isFinite(value?.speeds?.fade)?Math.round(Math.max(.25,Math.min(2,value.speeds.fade))*20)/20:1}
 };
}
export function createLoadingPreferences(storage){
 let value=normalizeLoadingPreferences(),ready,writes=Promise.resolve();
 const listeners=new Set();
 let changed=false;
 const accept=stored=>{
  value=normalizeLoadingPreferences(stored);
  for(const listener of listeners)listener();
 };
 ready=Promise.resolve().then(async()=>{
  const saved=await storage.local.get(key);
  if(!changed)accept(saved[key]);
 }).catch(()=>{});
 storage.onChanged?.addListener((changes,area)=>{
  if(area==='local'&&changes[key]){changed=true;accept(changes[key].newValue);}
 });
 return {
  ready,get value(){return value;},
  subscribe(listener){listeners.add(listener);return ()=>listeners.delete(listener);},
  update(change){
   const save=async()=>{
    await ready;
    const previous=normalizeLoadingPreferences((await storage.local.get(key))[key]);
    const next=normalizeLoadingPreferences(change(previous));
    await storage.local.set({[key]:next});
    const saved=(await storage.local.get(key))[key];
    accept(saved);
    if(!saved||JSON.stringify(value)!==JSON.stringify(next))throw Error('LOADING_PREFERENCE_UNCONFIRMED');
    return value;
   };
   writes=writes.catch(()=>{}).then(()=>navigator.locks?navigator.locks.request(key,save):save());
   return writes;
  },
  reveal(){
   const {style,speeds}=value;
   return {style,speed:speeds[style]??1};
  }
 };
}
export function visualSelection(summary,theme,defaults,prefs){
 const mode=summary?.revision===0&&!summary.warning||!summary
  ?theme==='onyx'?'cloudy':defaults :summary.mode;
 return {mode,appearance:prefs.appearance,full:prefs.full};
}
export function speedReadout(style,speed){
 return `${speed}× · ${Math.round(revealDuration(style,speed))} ms`;
}
