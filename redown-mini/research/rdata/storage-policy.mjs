// Research only: placement policy, no storage API calls.
export const RECORD_NAME='rdata.json';
export const LOCAL_KEY='redown-mini.rdata.v1';
export const STORAGE_SLOTS=Object.freeze(['local','google','dropbox','onedrive']);
export function storagePlan(connected){
 if(!Array.isArray(connected)||connected.some(x=>!STORAGE_SLOTS.slice(1).includes(x)))throw Error('RDATA_PROVIDER_UNKNOWN');
 return [{provider:'local',key:LOCAL_KEY},...STORAGE_SLOTS.slice(1).filter(p=>connected.includes(p)).map(provider=>({provider,folder:'redown',name:RECORD_NAME}))];
}
