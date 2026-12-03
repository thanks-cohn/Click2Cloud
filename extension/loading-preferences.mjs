import {revealDuration} from '../src/explorer/image-reveal.mjs';

export const cloudyAppearances=Object.freeze({
 mono:'Borderless Monochrome',gray:'LCD Gray',green:'LCD Green',console:'Black Console'
});
const key='redownLoadingPresentationV1';
const speed=(value,fallback=1)=>Number.isFinite(value)?Math.round(Math.max(.25,Math.min(2,value))*20)/20:fallback;
export function normalizeLoadingPreferences(value){
 return {
  appearance:Object.hasOwn(cloudyAppearances,value?.appearance)?value.appearance:'mono',
  full:value?.full===true,
  style:['retro','fade','instant'].includes(value?.style)?value.style:'retro',
  speeds:{retro:speed(value?.speeds?.retro,.25),fade:speed(value?.speeds?.fade)}
 };
}
export function createLoadingPreferences(storage){
 let value=normalizeLoadingPreferences(),ready,writes=Promise.resolve();
 const accept=stored=>{value=normalizeLoadingPreferences(stored);};
 ready=Promise.resolve().then(async()=>accept((await storage.local.get(key))[key])).catch(()=>{});
 storage.onChanged?.addListener((changes,area)=>{if(area==='local'&&changes[key])accept(changes[key].newValue);});
 return {
  ready,get value(){return value;},
  update(change){
   const save=async()=>{
    await ready;
    const previous=normalizeLoadingPreferences((await storage.local.get(key))[key]);
    const next=normalizeLoadingPreferences(change(previous));
    await storage.local.set({[key]:next});
    const saved=normalizeLoadingPreferences((await storage.local.get(key))[key]);
    if(JSON.stringify(saved)!==JSON.stringify(next))throw Error('LOADING_PREFERENCES_CHANGED');
    accept(saved);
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
