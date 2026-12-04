import {chromeCommandBindings} from '../src/chrome/command-bindings.mjs';
import {screenshotBudgetMessage} from './screenshot-page.mjs';
import {screenshotManifestMaxBytes} from '../src/screenshot/rules.mjs';

const messages={
 SCREENSHOT_CONFIGURATION_CHANGED:'Screenshot settings changed after validation. Choose the file again and confirm the replacement.',
 SCREENSHOT_MANIFEST_INVALID:'This file is not a valid Screenshot Manifest.',
 SCREENSHOT_MANIFEST_TOO_LARGE:'This Screenshot Manifest exceeds the size limit.',
 SCREENSHOT_MANIFEST_VERSION_UNSUPPORTED:'This Screenshot Manifest uses an unsupported schema version.',
};

export const screenshotManifestCard=`<section class="card" id="screenshot-manifest">
 <h2>Screenshot Manifest</h2>
 <p>Back up or replace your screenshot rules and default destination with a local JSON file.</p>
 <button type="button" data-export>Export Manifest</button>
 <button type="button" data-import>Import Manifest</button>
 <input type="file" aria-label="Screenshot Manifest file" accept=".json,application/json" hidden>
 <fieldset hidden>
  <legend>Replace screenshot configuration</legend>
  <p data-review></p>
  <p>This replaces all existing screenshot rules and settings. A limit in the file replaces this device’s limit. If the file omits the limit, this device keeps its current limit. Disconnected destinations stay configured and are unavailable until the original accounts reconnect.</p>
  <button type="button" data-apply>Replace Configuration</button>
  <button type="button" data-cancel>Cancel</button>
 </fieldset>
 <p role="status"></p>
</section>`;

export function mountScreenshotManifestPanel(root,{api}){
 const exportButton=root.querySelector('[data-export]');
 const importButton=root.querySelector('[data-import]');
 const fileInput=root.querySelector('input');
 const review=root.querySelector('fieldset');
 const apply=root.querySelector('[data-apply]');
 const cancel=root.querySelector('[data-cancel]');
 const status=root.querySelector('[role=status]');
 let busy=false,draft;

 function render(){
  root.setAttribute('aria-busy',String(busy));
  review.hidden=!draft;
  exportButton.disabled=importButton.disabled=busy||!!draft;
  apply.disabled=cancel.disabled=busy;
 }

 async function run(action,errorMessage){
  if(busy)return;
  busy=true;
  render();
  try{await action();}
  catch(error){status.textContent=error.diagnostic?.cardBudget?
   screenshotBudgetMessage(error.diagnostic.cardBudget,await chromeCommandBindings(chrome).catch(()=>null)):
   messages[error.code]??errorMessage;}
  finally{busy=false;render();}
 }

 exportButton.onclick=()=>run(async()=>{
  const {json}=await api('exportScreenshotManifest');
  if(!root.isConnected)return;
  const url=URL.createObjectURL(new Blob([json],{type:'application/json'}));
  try{
   const link=document.createElement('a');
   link.href=url;
   link.download='ReDown-Screenshot-Manifest.json';
   link.click();
   status.textContent='Export requested. Check Chrome Downloads for the JSON file.';
  }finally{setTimeout(()=>URL.revokeObjectURL(url),1000);}
 },'Could not export the Screenshot Manifest. Try again.');

 importButton.onclick=()=>fileInput.click();
 fileInput.oncancel=()=>{status.textContent='Import canceled.';};
 fileInput.onchange=async()=>{
  const file=fileInput.files[0];
  fileInput.value='';
  if(!file||busy||draft)return;
  await run(async()=>{
   status.textContent='Validating Screenshot Manifest…';
   if(file.size>screenshotManifestMaxBytes)throw Object.assign(Error(),{code:'SCREENSHOT_MANIFEST_TOO_LARGE'});
   const json=await file.text();
   const {revision,snapshot,ruleCount,cardBudget}=await api('validateScreenshotManifest',{json});
   if(!root.isConnected)return;
   draft={json,expectedRevision:revision,...(snapshot?{expectedSnapshot:snapshot}:{})};
   review.querySelector('[data-review]').textContent=`${file.name} contains ${ruleCount} screenshot ${ruleCount===1?'rule':'rules'}.`+(cardBudget?` The local limit is ${cardBudget.limit} active cards per shortcut.`:'');
   status.textContent='Manifest validated. Confirm the replacement or cancel.';
  },'Could not validate the Screenshot Manifest. Choose a file and try again.');
  if(draft)cancel.focus();
 };

 cancel.onclick=()=>{
  draft=undefined;
  render();
  status.textContent='Import canceled. Screenshot settings are unchanged.';
  importButton.focus();
 };

 apply.onclick=async()=>{
  if(!draft||!root.isConnected)return;
  await run(async()=>{
   const validated=draft;
   draft=undefined;
   status.textContent='Applying Screenshot Manifest…';
   const {ruleCount}=await api('applyScreenshotManifest',{...validated,confirmed:true});
   status.textContent=`Screenshot configuration saved with ${ruleCount} ${ruleCount===1?'rule':'rules'}.`;
  },'Could not confirm that the manifest was saved. Export the current configuration to check before retrying.');
  importButton.focus();
 };
}
