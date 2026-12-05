import {basicDestinationKey,readBasicMenuLocations,replaceBasicMenuLocations,validBasicMenuLocation} from '../basic/lib/destinations.js';
import {sameJSON} from '../core/json-value.mjs';
import {AESTHETIC_PREFERENCE_KEY,BUSY_CURSOR_PREFERENCE_KEY,PALETTE_PREFERENCE_KEY} from '../aesthetic/host.mjs';
import {themePackages,minimal,standard,onyx,nostalgia,palettes,busyCursorPackages} from '../aesthetic/packages.mjs';
import {validateHistoryPreferences} from '../history/model.mjs';
import {normalizeChord,uiCommands,apiShortcutMetadata} from '../api/shortcuts.mjs';
import {normalizeVisualFeedback,visualFeedbackKey} from '../aesthetic/visual-feedback.mjs';
import {downloadReceiptPreferenceKey} from '../chrome/local-download-service.mjs';
import {uploadReceiptSettings,uploadReceiptSettingsKey} from '../chrome/upload-receipt-policy.mjs';
import {showUploadsInHistoryKey} from '../history/upload-preference.mjs';
import {historyV2ViewKey,normalizeHistoryV2View} from '../../extension/history-v2-preferences.mjs';
import {queueViewKey,normalizeQueueView} from '../../extension/queue-service.mjs';
import {navigationPreferenceKey,normalizeNavigationPreference} from '../../extension/navigation.mjs';
import {loadingPreferenceKey,normalizeLoadingPreferences} from '../../extension/loading-preferences.mjs';
import {queueRetentionDefaults} from '../queue/store.mjs';

const keys=Object.freeze({appearance:AESTHETIC_PREFERENCE_KEY,palette:PALETTE_PREFERENCE_KEY,
 cursor:BUSY_CURSOR_PREFERENCE_KEY,visualFeedback:visualFeedbackKey,downloadReceipts:downloadReceiptPreferenceKey,
 uploadReceipts:uploadReceiptSettingsKey,showUploads:showUploadsInHistoryKey,historyFields:historyV2ViewKey,
 historyView:queueViewKey,navigation:navigationPreferenceKey,loading:loadingPreferenceKey});
const normalizers={visualFeedback:normalizeVisualFeedback,downloadReceipts:value=>value===true,
 uploadReceipts:uploadReceiptSettings,showUploads:value=>value!==false,historyFields:normalizeHistoryV2View,
 historyView:normalizeQueueView,navigation:normalizeNavigationPreference,loading:normalizeLoadingPreferences};
const plain=value=>value&&Object.getPrototypeOf(value)===Object.prototype;
const known=(value,fields)=>plain(value)&&Object.keys(value).every(field=>fields.includes(field));
const minutes=value=>Number.isSafeInteger(value)&&value>0;
const invalid=()=>{throw Error('MANIFEST_INVALID');};
const commandIds=[...uiCommands,...Object.values(apiShortcutMetadata)].map(command=>command.commandId);
function valid(key,value){
 if(key==='appearance')return known(value,['schemaVersion','id','onyxFinish','nostalgiaStyle'])&&
  value.schemaVersion===1&&[minimal,standard,...themePackages].some(theme=>theme.id===value.id)&&
  (value.onyxFinish===undefined||['onyx','platinum','gunmetal','obsidian','azure'].includes(value.onyxFinish))&&
  (value.nostalgiaStyle===undefined||nostalgia.styles.some(style=>style.id===value.nostalgiaStyle));
 if(key==='palette'||key==='cursor')return known(value,['schemaVersion','id'])&&value.schemaVersion===1&&
  (key==='palette'?palettes:busyCursorPackages).some(item=>item.id===value.id);
 if(key==='history'){
  if(!known(value,['range','previews','timezone','expandScreenshotHostURL'])||typeof value.timezone!=='string')return false;
  try{validateHistoryPreferences(value);return true;}catch{return false;}
 }
 if(key==='queue')return known(value,Object.keys(queueRetentionDefaults))&&
  (value.normalMinutes===null||minutes(value.normalMinutes))&&minutes(value.errorMinutes)&&typeof value.keepErrors==='boolean';
 if(key==='basicDestinations'){
  if(!Array.isArray(value)||value.length>256||value.some(route=>!known(route,['provider','accountId','rootId','location'])||!validBasicMenuLocation(route)))return false;
  return new Set(value.map(({location,...identity})=>basicDestinationKey(identity))).size===value.length;
 }
 if(key==='historyRetention')return known(value,['cap','autoDelete'])&&
  (value.cap===null||minutes(value.cap))&&typeof value.autoDelete==='boolean';
 if(Object.hasOwn(normalizers,key)){
  try{return sameJSON(value,normalizers[key](value));}catch{return false;}
 }
 if(key==='shortcuts'){
  if(!known(value,commandIds)||Object.keys(value).length!==commandIds.length)return false;
  const chords=Object.values(value).filter(chord=>chord!==null);
  return chords.every(chord=>typeof chord==='string'&&normalizeChord(chord)===chord)&&new Set(chords).size===chords.length;
 }
 return false;
}
export function validateLocalPreferences(value){
 if(!plain(value)||Object.entries(value).some(([key,entry])=>!valid(key,entry)))invalid();
 return value;
}
function byBasicKey(a,b){
 const key=({provider,accountId,rootId})=>JSON.stringify([provider,accountId,rootId??null]);
 return key(a)<key(b)?-1:key(a)>key(b)?1:0;
}
export function createManifestPreferences({storage,current,queue,shortcuts,afterWrite=()=>{}}){
 async function read(){
  const [appearanceResult,historyResult,queueResult,shortcutResult,retentionResult,basicResult]=await Promise.allSettled([
   storage.get(Object.values(keys)),current.readHistoryPreferences(),queue.queuePolicy(),shortcuts.read(),queue.policy(),readBasicMenuLocations(storage)
  ]);
  const candidates={};
  if(basicResult.status==='fulfilled')candidates.basicDestinations=basicResult.value;
  if(historyResult.status==='fulfilled')candidates.history=historyResult.value;
  if(queueResult.status==='fulfilled')candidates.queue=queueResult.value;
  if(shortcutResult.status==='fulfilled')candidates.shortcuts=shortcutResult.value;
  const policy=retentionResult.value;
  if(policy)candidates.historyRetention={cap:policy.cap??null,autoDelete:!!policy.deleteSince};
  const saved=appearanceResult.value;
  if(saved){
   candidates.appearance=saved[keys.appearance]??{schemaVersion:1,id:onyx.id,onyxFinish:'onyx'};
   if(candidates.appearance?.id==='high-polish')candidates.appearance={schemaVersion:1,id:minimal.id};
   candidates.palette=saved[keys.palette]??{schemaVersion:1,id:palettes[0].id};
   candidates.cursor=saved[keys.cursor]??{schemaVersion:1,id:'system'};
   for(const [name,normalize] of Object.entries(normalizers))
    try{
     const history=candidates.history;
     const legacy=name==='historyView'?{...history,...(history?.previews==='first'?{basicPreviews:'first'}:{}),
      ...(policy?.deleteSince?{timer:'delete'}:{})}:undefined;
     candidates[name]=normalize(saved[keys[name]]??legacy);
    }catch{}
  }
  return Object.fromEntries(Object.entries(candidates).filter(([key,value])=>valid(key,value)));
 }
 async function write(preferences){
  validateLocalPreferences(preferences);
  const storageValues=Object.fromEntries(Object.entries(keys).filter(([name])=>Object.hasOwn(preferences,name))
   .map(([name,key])=>[key,preferences[name]]));
  if(Object.keys(storageValues).length)await storage.set(storageValues);
  if(preferences.basicDestinations)await replaceBasicMenuLocations(storage,preferences.basicDestinations);
  if(preferences.history)await current.setHistoryPreferences(preferences.history);
  if(preferences.queue)await queue.setQueuePolicy(preferences.queue);
  if(preferences.historyRetention){
   const previous=await queue.policy();
   await queue.setPolicy({cap:preferences.historyRetention.cap,
    deleteSince:preferences.historyRetention.autoDelete?(previous.deleteSince??Date.now()):null},{confirmed:true});
  }
  if(preferences.shortcuts)await shortcuts.replace(preferences.shortcuts);
  await afterWrite();
  const observed=await read();
  return Object.keys(preferences).every(key=>sameJSON(key==='basicDestinations'?[...preferences[key]].sort(byBasicKey):preferences[key],observed[key]));
 }
 return {read,write,fields:[...Object.keys(keys),'history','queue','shortcuts','historyRetention','basicDestinations']};
}
