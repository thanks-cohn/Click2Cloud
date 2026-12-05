// Independent onboarding state. No credential, destination, or save writer.
export const firstCloudKey='redownFirstCloudTutorialV1';
export const firstCloudLabels=Object.freeze({google:'Google Drive',dropbox:'Dropbox',onedrive:'OneDrive',cloudflare:'Cloudflare R2'});
export function pendingFirstCloud(value){
 return value?.state==='pending'&&Object.hasOwn(firstCloudLabels,value.provider)?value.provider:null;
}
export function createFirstCloudTracker({storage,connections}){
 let tail=Promise.resolve();
 function serial(work){const task=tail.then(work);tail=task.catch(()=>{});return task;}
 async function check(){
  const saved=(await storage.get(firstCloudKey))[firstCloudKey];
  if(saved?.state!=='armed')return;
  const entries=await connections();
  // Existing connection selector orders verified connections chronologically.
  const first=entries.find(entry=>entry.connected===true&&Object.hasOwn(firstCloudLabels,entry.target?.provider));
  if(!first)return;
  // Only the background writes armed/pending. Re-read before committing.
  if((await storage.get(firstCloudKey))[firstCloudKey]?.state!=='armed')return;
  await storage.set({[firstCloudKey]:{state:'pending',provider:first.target.provider}});
 }
 return {
  arm:()=>serial(async()=>{
   if((await storage.get(firstCloudKey))[firstCloudKey]===undefined)
    await storage.set({[firstCloudKey]:{state:'armed'}});
   await check();
  }),
  observe:()=>serial(check)
 };
}
