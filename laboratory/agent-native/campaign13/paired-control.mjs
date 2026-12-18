// Offline test only. Real Mini journal + recorder with simulated Chrome/Drive boundaries.
import { createInterface } from 'node:readline';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import { recorder, exportReport } from '../../../redown-mini/src/recorder.mjs';
import { createOperations } from '../../../redown-mini/src/operations.mjs';
const { IDBFactory, IDBKeyRange }=createRequire(import.meta.url)('fake-indexeddb');
globalThis.IDBKeyRange=IDBKeyRange;
const factory=new IDBFactory();
const recording=recorder(createRequire(import.meta.url)("../../../redown-mini/src/manifest.json").version,{factory});
const storage={data:{},get:async()=>structuredClone(storage.data),set:async row=>Object.assign(storage.data,structuredClone(row))};
const files=[];
const downloads={
  async download({url,filename}) {
    const data=Buffer.from(url.split(',')[1],'base64');
    const path=join(process.argv[2],filename);
    await mkdir(dirname(path),{recursive:true});
    await writeFile(path,data,{flag:'wx'});
    const id=files.length+1;
    files.push({id,url,filename:path,state:'complete',byExtensionId:'test',fileSize:data.length});
    return id;
  },
  async search({id}){return files.filter(f=>f.id===id);}
};
const google={async publish(output,bytes,checkpoint){
  await checkpoint({providerStage:'submitted'});
  return {objectId:'control-'+output.id,evidence:'provider-checksum'};
}};
const dropbox={async publish(output,bytes,checkpoint){
  await checkpoint({providerStage:'submitted'});
  const {dropboxHash}=await import('../../../redown-mini/src/dropbox-upload.mjs');
  return {objectId:'id:control-'+output.id,evidence:'provider-checksum',rev:'test-rev',
    dropboxContentHash:await dropboxHash(bytes),
    observedPath:(output.position==='dropbox-folder'?'/redown/':'/')+output.filename};
}};
const onedrive={async publish(output,bytes,checkpoint){
  await checkpoint({providerStage:'submitted'});
  return {objectId:'test!'+output.id,evidence:'provider-content-readback',rev:'test-etag',
    observedPath:(output.position==='onedrive-folder'?'/redown/':'/')+output.filename};
}};
const ops=createOperations(storage,downloads,{extensionId:'test',google,dropbox,onedrive,emit:recording.emit});
await recording.ready;
await recording.control('start',{mode:'light',name:'CONTROLLED TEST · simulated browser and provider'});
for await (const line of createInterface({input:process.stdin})) {
  const req=JSON.parse(line);
  if (req.stop) {
    const {current}=await recording.control('stop');
    console.log(await (await exportReport(current,'json',factory)).text().then(s=>JSON.stringify(JSON.parse(s))));
    break;
  }
  const {kind,name,data,routes}=req;
  const targets=routes.map(id=>id.includes('-') ?
    {provider:id.startsWith('onedrive-')?'onedrive':id.startsWith('dropbox-')?'dropbox':'google',id,authority:{parentId:'test-parent',driveId:'test-drive'}} :
    {provider:'local',id,path:id==='redown'?'ReDown':''});
  await ops.run(kind,1,async()=>({data,name,targets,claims:targets.map(()=>[])}));
  console.log(JSON.stringify((await ops.list())[0]));
}
