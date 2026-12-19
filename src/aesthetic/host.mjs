import {standard,minimal,onyx,onyxArcade,palettes,themePackages,busyCursorPackages} from './packages.mjs';

export const AESTHETIC_API_VERSION='1.1';
export const AESTHETIC_PREFERENCE_KEY='aestheticPreferenceV1';
export const PALETTE_PREFERENCE_KEY='aestheticPalettePreferenceV1';
export const BUSY_CURSOR_PREFERENCE_KEY='aestheticBusyCursorV1';
const isOnyx=id=>id===onyx.id||id===onyxArcade.id;
const onyxFinishes=['onyx','platinum','gunmetal','obsidian','azure','midnight-violet'];
export const onyxArcadePreference=finish=>({schemaVersion:1,id:onyxArcade.id,onyxFinish:onyxFinishes.includes(finish)?finish:onyx.id});
const colorNames=['background','surface','raised','text','muted','border','accent','selection','focus'];
const fontRoles=['heading','body','control'];
const plain=value=>!!value&&Object.getPrototypeOf(value)===Object.prototype;
const hex=value=>typeof value==='string'&&/^#[\da-f]{6}$/i.test(value);
const fontFamily=value=>typeof value==='string'&&value.length>0&&value.length<160&&/^[a-zA-Z ,"'-]+$/.test(value);

export function validatePalette(scheme){
 if(!plain(scheme)||Object.keys(scheme).some(key=>!['id','name','colors','fonts'].includes(key))||
   !/^[a-z][a-z0-9-]{0,47}$/.test(scheme.id??'')||typeof scheme.name!=='string'||!scheme.name.trim())return false;
 const {colors,fonts}=scheme;
 if(!plain(colors)||Object.keys(colors).length!==colorNames.length||!plain(fonts)||Object.keys(fonts).length!==fontRoles.length)return false;
 return colorNames.every(name=>Array.isArray(colors[name])&&colors[name].length===2&&colors[name].every(hex))&&
  fontRoles.every(role=>Array.isArray(fonts[role])&&fonts[role].length===2&&fontFamily(fonts[role][0])&&
   Number.isInteger(fonts[role][1])&&fonts[role][1]>=400&&fonts[role][1]<=750);
}
const schemes=new Map(palettes.map(scheme=>{
 if(!validatePalette(scheme))throw Error('BUILT_IN_PALETTE_INVALID');
 return [scheme.id,scheme];
}));

// Each optional stylesheet stamps its own scoped rule. Missing or disabled CSS
// leaves the built-in styles available without loading any other scripts.
function hasStylesheet(root,id){
 const view=root?.ownerDocument?.defaultView;
 return !view||view.getComputedStyle(root).getPropertyValue('--a-package').trim()===id;
}

export function createAestheticHost({root,storage,packages=themePackages,busyPackages=busyCursorPackages,onlyOnyxArcade=false}={}){
 const themes=new Map([minimal,standard,...packages].map(theme=>[theme.id,theme]));
 const styles=themes.get('nostalgia')?.styles??[];
 const defaultStyle=styles[0]?.id;
 let nostalgiaStyle=defaultStyle;
 let onyxFinish='onyx';
 const applied=new Set();
 let active=onlyOnyxArcade&&themes.has(onyxArcade.id)?onyxArcade.id:minimal.id;
 let palette=palettes[0].id,lastError=null,sequence=0,writes=Promise.resolve();
 const systemCursor=busyCursorPackages[0];
 const cursors=new Map([systemCursor,...busyPackages.filter(item=>item?.id&&item.name&&item.enabled!==false&&item.id!==systemCursor.id)].map(item=>[item.id,item]));
 let busyCursor=systemCursor.id,cursorRevision=0;
 function setCursor(id){
  busyCursor=cursors.has(id)?id:systemCursor.id;
  if(root)root.dataset.busyCursor=busyCursor;
 }
 async function applyBusyCursor(id){
  cursorRevision++;setCursor(id);
  try{await persistPreference(BUSY_CURSOR_PREFERENCE_KEY,{schemaVersion:1,id:busyCursor});return {id:busyCursor,error:null};}
  catch{return {id:busyCursor,error:'PREFERENCE_WRITE_FAILED'};}
 }
 function paint(){
  if(!root)return;
  for(const name of applied)root.style.removeProperty(name);
  applied.clear();
  // A derived theme shares the existing Onyx layout and behavior selectors.
  root.dataset.aesthetic=isOnyx(active)?onyx.id:active;
  if(active===onyxArcade.id)root.dataset.aestheticVariant=onyxArcade.id;
  else delete root.dataset.aestheticVariant;
  if(active==='nostalgia')root.dataset.nostalgiaStyle=nostalgiaStyle;
  else delete root.dataset.nostalgiaStyle;
  if(isOnyx(active))root.dataset.onyxFinish=onyxFinish;
  else delete root.dataset.onyxFinish;
  if(active!==minimal.id&&active!=='frames')return;
  const {colors,fonts}=schemes.get(palette);
  const set=(key,value)=>{root.style.setProperty(key,String(value));applied.add(key);};
  for(const [name,[light,dark]] of Object.entries(colors)){
   set('--a-color-'+name+'-light',light);set('--a-color-'+name+'-dark',dark);
  }
  for(const [role,[family,weight]] of Object.entries(fonts)){
   set('--a-font-'+role,family);set('--a-weight-'+role,weight);
  }
 }
 function persistPreference(key,preference){
  writes=writes.catch(()=>{}).then(()=>{
   if(!storage?.set)throw Error('PREFERENCE_WRITE_FAILED');
   return storage.set({[key]:preference});
  });
  return writes;
 }
 const getActive=()=>({apiVersion:AESTHETIC_API_VERSION,id:active,version:themes.get(active).version,error:lastError});
 async function apply({id=minimal.id,style=nostalgiaStyle,finish=onyxFinish,persist=true}={}){
  if(onlyOnyxArcade)id=onyxArcade.id;
  const ticket=++sequence;
  const theme=themes.get(id),variant=id==='nostalgia'?styles.find(item=>item.id===style):undefined;
  lastError=!theme||id==='nostalgia'&&!variant?'PACKAGE_UNAVAILABLE':null;
  active=lastError?minimal.id:id;
  const previousStyle=nostalgiaStyle,previousFinish=onyxFinish;
  if(isOnyx(id)&&onyxFinishes.includes(finish))onyxFinish=finish;
  if(variant)nostalgiaStyle=variant.id;
  paint();
  const stylesheet=theme?.stylesheet??variant?.stylesheet;
  if(stylesheet&&!hasStylesheet(root,stylesheet)){
   nostalgiaStyle=previousStyle;
   onyxFinish=previousFinish;
   active=minimal.id;
   lastError='PACKAGE_UNAVAILABLE';
   paint();
  }
  const result=getActive();
  if(persist&&!lastError)try{
   await persistPreference(AESTHETIC_PREFERENCE_KEY,onlyOnyxArcade?onyxArcadePreference(onyxFinish):{schemaVersion:1,id,
    ...(nostalgiaStyle?{nostalgiaStyle}:{}),...(onyxFinish!==onyx.id||isOnyx(id)?{onyxFinish}:{})});
  }catch{
   if(sequence===ticket)lastError='PREFERENCE_WRITE_FAILED';
   return {...result,error:'PREFERENCE_WRITE_FAILED'};
  }
  return result;
 }
 async function applyPalette(id){
  if(onlyOnyxArcade||!schemes.has(id))return {id:palette,error:'PALETTE_UNAVAILABLE'};
  sequence++;palette=id;
  paint();
  try{await persistPreference(PALETTE_PREFERENCE_KEY,{schemaVersion:1,id});return {id,error:null};}
  catch{return {id,error:'PREFERENCE_WRITE_FAILED'};}
 }
 const isPreference=value=>plain(value)&&value.schemaVersion===1&&typeof value.id==='string';
 async function restore(){
  const ticket=sequence,cursorTicket=cursorRevision;
  try{
   const values=await storage?.get([AESTHETIC_PREFERENCE_KEY,PALETTE_PREFERENCE_KEY,BUSY_CURSOR_PREFERENCE_KEY]);
   const cursor=values?.[BUSY_CURSOR_PREFERENCE_KEY];
   if(cursorTicket===cursorRevision&&isPreference(cursor))setCursor(cursor.id);
   if(ticket!==sequence)return getActive();
   const saved=values?.[AESTHETIC_PREFERENCE_KEY],scheme=values?.[PALETTE_PREFERENCE_KEY];
   if(onlyOnyxArcade){
    const finish=onyxFinishes.includes(saved?.onyxFinish)?saved.onyxFinish:onyx.id;
    const migrate=saved!==undefined&&(!isPreference(saved)||saved.id!==onyxArcade.id||saved.onyxFinish!==finish);
    return apply({id:onyxArcade.id,finish,persist:migrate});
   }
   if(isPreference(scheme)&&schemes.has(scheme.id))palette=scheme.id;
   // Keep the durable IDs for Minimal and Remote V1 and read old Bit o' Polish
   // preferences as Minimal. The independently saved palette stays intact.
   if(saved===undefined)return apply({id:themes.has(onyx.id)?onyx.id:minimal.id,persist:false});
   if(isPreference(saved)&&saved.id==='high-polish')return apply({persist:false});
   if(isPreference(saved)){
    const style=saved.nostalgiaStyle===undefined?defaultStyle:saved.nostalgiaStyle;
    if(styles.some(item=>item.id===style))nostalgiaStyle=style;
    if(onyxFinishes.includes(saved.onyxFinish))onyxFinish=saved.onyxFinish;
    if(themes.has(saved.id))return apply({id:saved.id,style,persist:false});
   }
   active=minimal.id;
   lastError='PREFERENCE_INVALID';
  }catch{if(ticket===sequence)lastError='PREFERENCE_READ_FAILED';}
  if(ticket===sequence)paint();
  return getActive();
 }
 paint();setCursor(systemCursor.id);
 return Object.freeze({apply,getActive,list:()=>[...themes.values()].filter(theme=>!onlyOnyxArcade||theme.id===onyxArcade.id).map(({id,name})=>({id,name})),
  feedbackAccent:()=>root?.ownerDocument?.defaultView?.getComputedStyle(root).getPropertyValue('--accent').trim(),
  listPalettes:()=>palettes.map(({id,name,colors})=>({id,name,preview:{light:colors.accent[0],dark:colors.accent[1]}})),
  getPalette:()=>palette,applyPalette,restore,
  listNostalgiaStyles:()=>styles.map(({id,name})=>({id,name})),
  getNostalgiaStyle:()=>nostalgiaStyle,
  applyNostalgiaStyle:style=>apply({id:'nostalgia',style}),
  listOnyxFinishes:()=>onyxFinishes.map(id=>({id,name:id==='midnight-violet'?'Midnight Violet':id[0].toUpperCase()+id.slice(1)})),
  getOnyxFinish:()=>onyxFinish,
  applyOnyxFinish:finish=>apply({id:isOnyx(active)?active:onyx.id,finish}),
  listBusyCursors:()=>[...cursors.values()].map(({id,name})=>({id,name})),
  getBusyCursor:()=>busyCursor,applyBusyCursor});
}
