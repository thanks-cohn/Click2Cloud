// Independent onboarding state. No credential, destination, or save writer.
export const firstCloudKey='redownFirstCloudTutorialV1';
export const firstCloudLabels=Object.freeze({google:'Google Drive',dropbox:'Dropbox',onedrive:'OneDrive',cloudflare:'Cloudflare R2'});
const pendingR2=value=>value?.state==='pending'&&value.provider==='cloudflare'&&value.afterWelcome!==true;
export function pendingFirstCloud(value){
 return value?.state==='pending'&&!pendingR2(value)&&Object.hasOwn(firstCloudLabels,value.provider)?value.provider:null;
}
export function returningAuthentication(tutorial,connections,startedAt){
 const hadVerifiedConnection=connections.some(entry=>entry.connectedAt==null||entry.connectedAt<startedAt);
 if(hadVerifiedConnection)return true;
 // A late read can already include the attempt that advanced the tutorial.
 return !connections.some(entry=>entry.connectedAt>=startedAt)&&
  ['pending','dismissed','awaiting-true-remote'].includes(tutorial?.state);
}
export function createFirstCloudTracker({storage,connections}){
 let tail=Promise.resolve();
 function serial(work){const task=tail.then(work);tail=task.catch(()=>{});return task;}
 async function check(){
  const saved=(await storage.get(firstCloudKey))[firstCloudKey];
  if(pendingR2(saved)){
   await storage.set({[firstCloudKey]:{state:'dismissed'}});
   return;
  }
  if(saved?.state!=='armed')return;
  const entries=await connections();
  // Existing connection selector orders verified connections chronologically.
  const first=entries.find(entry=>entry.connected===true&&Object.hasOwn(firstCloudLabels,entry.target?.provider));
  if(!first)return;
  // Only the background writes armed/pending. Re-read before committing.
  if((await storage.get(firstCloudKey))[firstCloudKey]?.state!=='armed')return;
  const provider=first.target.provider;
  await storage.set({[firstCloudKey]:{state:provider==='cloudflare'?'awaiting-true-remote':'pending',provider}});
 }
 return {
  arm:()=>serial(async()=>{
   if((await storage.get(firstCloudKey))[firstCloudKey]===undefined)
    await storage.set({[firstCloudKey]:{state:'armed'}});
   await check();
  }),
  observe:()=>serial(check),
  afterTrueRemote:()=>serial(async()=>{
   const saved=(await storage.get(firstCloudKey))[firstCloudKey];
   if(saved?.state==='awaiting-true-remote'&&saved.provider==='cloudflare')
    await storage.set({[firstCloudKey]:{state:'pending',provider:'cloudflare',afterWelcome:true}});
  })
 };
}
