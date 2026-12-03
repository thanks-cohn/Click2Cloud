import {stageSettingsFields} from './settings-save.mjs';
import {readUploadReceiptSettings,uploadReceiptSettings,uploadReceiptSettingsKey} from '../src/chrome/upload-receipt-policy.mjs';

export async function mountUploadReceiptSettings(page,storage){
 const section=document.createElement('section');
 section.className='card';
 section.innerHTML=`<h2>Automatic upload receipts</h2>
  <label><input type="checkbox" data-policy="files"> Individual or selected-file uploads</label>
  <label><input type="checkbox" data-policy="folders"> Folder uploads</label>
  <label><input type="checkbox" data-policy="largeOnly"> Large uploads only</label>
  <div data-thresholds>
   <label><input type="checkbox" data-policy="sizeEnabled"> Use size threshold</label>
   <label>Size threshold (bytes) <input type="number" min="1" max="9007199254740991" step="1" required data-policy="sizeBytes"></label>
   <label><input type="checkbox" data-policy="countEnabled"> Use file-count threshold</label>
   <label>File-count threshold <input type="number" min="1" max="9007199254740991" step="1" required data-policy="count"></label>
   <label>Match <select data-policy="combine"><option value="or">Either enabled threshold</option><option value="and">Every enabled threshold</option></select></label>
  </div>
  <p role="status"></p>`;
 page.append(section);
 const fields=[...section.querySelectorAll('[data-policy]')],status=section.querySelector('[role=status]');
 const thresholds=section.querySelector('[data-thresholds]');
 const checkboxes=fields.filter(field=>field.type==='checkbox');
 const field=key=>fields.find(input=>input.dataset.policy===key);
 const toggle=()=>{thresholds.hidden=!field('largeOnly').checked;};
 try{
  const policy=await readUploadReceiptSettings(storage);
  for(const input of fields){
   if(checkboxes.includes(input))input.checked=policy[input.dataset.policy];
   else input.value=policy[input.dataset.policy];
  }
  toggle();
 }catch{status.textContent='Upload receipt preferences could not be loaded.';return;}
 stageSettingsFields(section,fields,{
  status,preview:toggle,valid:()=>fields.every(input=>input.checkValidity()),
  read:async()=>{
   const saved=await readUploadReceiptSettings(storage);
   return fields.map(input=>input.type==='checkbox'?saved[input.dataset.policy]:String(saved[input.dataset.policy]));
  },
  async write(changes){
   const saved=await readUploadReceiptSettings(storage);
   for(const {field,value} of changes)saved[field.dataset.policy]=field.type==='number'?Number(value):value;
   let policy;
   try{policy=uploadReceiptSettings(saved);}
   catch{throw Error('Enable at least one threshold for large uploads.');}
   await storage.set({[uploadReceiptSettingsKey]:policy});
   const readback=await readUploadReceiptSettings(storage);
   if(JSON.stringify(readback)!==JSON.stringify(policy))throw Error('Could not verify the saved upload receipt preferences.');
   return 'Saved for future upload selections.';
  }
 });
}
