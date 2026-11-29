import {MAX_MANIFEST_BYTES,manifestCounts} from '../src/manifest/schema.mjs';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const physical=t=>t?`${t.provider} · ${t.accountId} · ${t.connectionId} · ${t.bucketName}/${t.prefix}`:'None';
export const manifestCard=`<div class="card" id="portable-menu-manifests"><h2>Portable Menu Manifests</h2><p>Save your Simple, Narrow and Depth destinations and restore them later. No Debug Mode required.</p><button id="export-menu-manifest">Export Menu Manifest</button> <button id="import-menu-manifest">Import Menu Manifest</button><input id="manifest-file" type="file" accept=".json,application/json" hidden><button id="resume-menu-manifest" hidden>Resume pending import</button> <button id="undo-menu-manifest" hidden>Undo last manifest Apply</button><p id="manifest-status" role="status" aria-live="polite"></p><div id="manifest-workspace"></div></div>`;
export async function saveManifestFile(manifest,{picker=globalThis.showSaveFilePicker?.bind(globalThis),downloads=globalThis.chrome?.downloads}={}){
 const document=Promise.resolve(manifest);
 // Start the browser's Save dialog from the export gesture before reading CURRENT.
 // Handle rejection even if the customer cancels the dialog before data arrives.
 void document.catch(()=>{});
 const filename='Click2Cloud-Personal-Restore.json';
 const blob=async()=>new Blob([JSON.stringify(await document,null,2)+'\n'],{type:'application/json'});
 if(picker){try{
  const handle=await picker({suggestedName:filename,types:[{description:'Personal Restore Manifest',accept:{'application/json':['.json']}}]});
  const contents=await blob(),writer=await handle.createWritable();
  try{await writer.write(contents);await writer.close();}catch(error){await writer.abort?.().catch(()=>{});throw error;}
  return 'Manifest saved locally.';
 }catch(error){if(error.name==='AbortError')return 'Export cancelled. No file saved.';throw error;}}
 if(downloads?.download){const url=URL.createObjectURL(await blob());try{const id=await downloads.download({url,filename,saveAs:true});return id==null?'Export cancelled.':'Local download requested. Check Chrome Downloads for completion or cancellation.';}catch(e){if(/cancel/i.test(e.message))return 'Export cancelled.';throw e;}finally{setTimeout(()=>URL.revokeObjectURL(url),60000);}}
 throw Error('A local save picker is unavailable in this browser. Use the installed Chrome extension.');
}
// Ordinary product controls. No Debug, recorder or diagnostic protocol dependency.
export function mountManifestPanel(root,{api,onApplied=async()=>{},getRevision=()=>null,accounts=()=>[]}={}){
 const q=s=>root.querySelector(s),body=q('#manifest-workspace'),status=q('#manifest-status');let ticket=0,busy=false,draft=null;
 const say=s=>{status.textContent=s;};
 const run=fn=>async()=>{if(busy)return;busy=true;root.setAttribute('aria-busy','true');try{await fn();}catch(e){say(`${e.message}. Your saved menu is kept. If configuration needs recovery, use Restore My Right-Click Menu.`);}finally{busy=false;root.removeAttribute('aria-busy');}};
 const clear=()=>{ticket++;body.replaceChildren();};
 const totals=m=>{const c=manifestCounts(m);return `${c.simple} Simple · ${c.narrow} Narrow · ${c.depth} Depth buckets · ${c.hidden} hidden · ${c.quick} Quick`;};
 const inspect=async(extra={})=>{const t=++ticket;say('Checking cloud locations…');const d=await api('inspectManifestBindings',{draftId:draft.id,autoMap:!extra.mapping,...extra});if(t===ticket&&root.isConnected){draft=d;render();say('Locations checked.');}};
 function render(){
  if(!root.isConnected)return;const d=draft,m=d.manifest,p=d.preview;
  q('#resume-menu-manifest').hidden=false;
  const rows=[...m.simple.map(r=>({...r,mode:'Simple'})),...m.narrow.map(r=>({...r,mode:'Narrow'})),...m.depth.map(r=>({...r,mode:'Depth'}))];
  const slots=new Map(m.bindings.map(b=>[b.slot,b]));
  const canApply=p&&!p.currentError&&p.results.every(result=>result.ready||p.creationPlan.some(action=>
   action.target.accountId===result.target.accountId&&action.target.connectionId===result.target.connectionId&&
   action.target.bucketName===result.target.bucketName&&action.prefixes.includes(result.target.prefix)));
  const requiresSetup=canApply&&p.ready<p.total;
  const mapped=[...new Set(Object.values(d.mapping).map(mapping=>accounts().find(account=>account.id===mapping.accountId)?.name??mapping.accountId))];
  body.innerHTML=`<h3>Apply imported menu</h3><p>${esc(totals(m))}. Existing destinations and preferences are kept by default.</p>
   ${mapped.length?'<p>Matched account'+(mapped.length===1?'':'s')+' · '+esc(mapped.join(', '))+'</p>':''}
   ${requiresSetup?`<p>Apply will prepare ${p.creationPlan.length} cloud ${p.creationPlan.length===1?'location':'locations'}, including any missing storage or save connections, and verify them with small files. Cloudflare charges may apply.</p>`:''}
   ${canApply?'<button id="manifest-apply">Apply</button>':p?'<p>Some locations need a matching account or permission. Review the details below before applying.</p>':''}
   <details ${p&&!canApply?'open':''}><summary>Advanced import options and status</summary><details><summary>Imported destinations, labels and preferences (read only)</summary><p>Default: ${esc(JSON.stringify(m.preferences.defaultTarget))}</p><pre>${esc(JSON.stringify(m.preferences,null,2))}</pre><table><thead><tr><th>Mode</th><th>Label / Depth</th><th>Physical location</th><th>Flags / level labels</th></tr></thead><tbody>${rows.map(r=>{const b=slots.get(r.target.slot);return `<tr><td>${r.mode}</td><td>${esc(r.label??r.maxDepth??'(natural label)')}</td><td>${esc(b.provider+' · '+b.accountHint+' · '+b.bucketName+'/'+r.target.prefix)}</td><td>${esc(JSON.stringify({hidden:r.hidden??false,quick:r.quick??false,visibilityMode:r.visibilityMode,levels:r.levels,order:r.order}))}</td></tr>`;}).join('')}</tbody></table></details>
   <h3>Account Mapping</h3><p>Original account hints match automatically only after authorization. To use another connected account, select it explicitly per bucket. Paths are preserved.</p>${m.bindings.map((b,i)=>`<label>${esc(b.slot+' · '+b.accountHint+' · '+b.bucketName)} <select data-manifest-map="${i}"><option value="">Original authorized account</option>${accounts().map((a,j)=>`<option value="${j}" ${d.mapping[b.slot]?.accountId===a.id?'selected':''}>${esc(a.name+' · '+a.id)}</option>`).join('')}</select></label>`).join('')}
   <label>Import choices <select id="manifest-policy"><option value="skip-identical">Add + Skip identical (recommended)</option><option value="add-alongside">Add alongside (distinct Narrow presentations)</option><option value="replace-selected">Replace explicitly selected matching entries</option></select></label>
   <details><summary>Select existing local presentations to replace (same physical target only)</summary>${(p?.existing?.entries??[]).map((r,i)=>`<label><input type="checkbox" data-manifest-replace="${i}" ${d.options.replaceIds.includes(r.id)?'checked':''}> ${esc(r.mode==='nested'?'Narrow':r.mode)} · ${esc(r.label)} · ${esc(physical(r.target))}</label>`).join('')||'<p>No existing Simple or Narrow entries.</p>'}</details>
   <label><input id="manifest-preferences" type="checkbox" ${d.options.applyPreferences?'checked':''}> Apply imported mode, provider visibility and placement preferences to this existing menu</label><p>Existing Default stays selected. On an empty menu the imported preferences and Default are restored automatically.</p>
   <button id="manifest-check">Check / refresh bindings and preview changes</button> <button id="manifest-close">Cancel activation · keep draft</button> <button id="manifest-discard">Discard pending draft</button>
   ${p?`<h3>Binding Status</h3><p>${p.ready} ready existing matches / ${p.total} required physical locations. ${esc(p.currentError??'')}</p><pre>${esc(JSON.stringify({existing:p.existing,changes:p.changes},null,2))}</pre><table><thead><tr><th>Exact location</th><th>Status</th><th>Next action</th></tr></thead><tbody>${p.results.map(r=>`<tr><td>${esc(physical(r.target))}</td><td>${esc(r.ready?'Existing + ready':r.state)} · ${esc(r.materialization??'')} · ${esc(r.code??'')}</td><td>${esc(r.ready?'Apply':r.state==='NEEDS_LOGIN'?'Reconnect the matching account in Remotes':r.state==='BUCKET_MISSING'?'Review creation plan below':r.state==='NO_PERMISSION'?'Obtain the required Cloudflare grant':'Review permission / Worker readiness; then refresh')}</td></tr>`).join('')}</tbody></table><details><summary>Narrow ancestor Save here permissions</summary><pre>${esc(JSON.stringify(p.ancestors,null,2))}</pre></details><h3>Exact Cloud Creation Plan</h3><p>Only listed feasible operations are covered by Create Yes. Unresolved or denied items above remain blocked. R2 folders are virtual prefixes; no empty-folder markers will be written. A readiness probe is a small retained object, not a directory.</p><pre>${esc(JSON.stringify(p.creationPlan,null,2))}</pre>${d.progress?.length?`<h3>Remote creation results (never automatically rolled back)</h3><pre>${esc(JSON.stringify(d.progress,null,2))}</pre>`:''}
   ${p.currentError?'<p>Apply is blocked. Use the existing Recovery controls; do not reset storage.</p>':p.ready===p.total?'':`<p>Some manifest locations could not be matched or verified. Maintain a partial implementation?</p><button id="manifest-partial-yes" ${!p.ready?'disabled':''}>Yes · activate verified matches only</button> <button id="manifest-partial-no">No · review create or cancel</button><div id="manifest-create-choice" hidden><p>Create missing cloud locations and fulfill the original manifest? Yes authorizes the exact plan shown above, including potential charges. There is no second approval.</p><button id="manifest-create-yes" ${!p.creationPlan.length?'disabled':''}>${d.creationApproved?'Resume the previously approved creation plan':'Yes · create the listed missing locations'}</button> <button id="manifest-create-no">No · cancel activation and keep draft</button></div>`}`:''}</details>`;
  q('#manifest-policy').value=d.options.policy;
  for(const control of root.querySelectorAll('[data-manifest-map], [data-manifest-replace], #manifest-policy, #manifest-preferences'))control.addEventListener('change',()=>{for(const b of root.querySelectorAll('#manifest-apply, #manifest-partial-yes, #manifest-create-yes'))b.disabled=true;say('Choices changed. Refresh bindings and preview changes before Apply or creation.');});
  q('#manifest-check').onclick=run(async()=>{const mapping={};for(const select of root.querySelectorAll('[data-manifest-map]'))if(select.value!==''){const a=accounts()[Number(select.value)];mapping[m.bindings[Number(select.dataset.manifestMap)].slot]={accountId:a.id,connectionId:'cloudflare:'+a.id};}await inspect({mapping,options:{policy:q('#manifest-policy').value,replaceIds:[...root.querySelectorAll('[data-manifest-replace]:checked')].map(input=>p.existing.entries[Number(input.dataset.manifestReplace)].id),applyPreferences:q('#manifest-preferences').checked}});});
  q('#manifest-close').onclick=()=>{clear();say('Activation cancelled. Pending draft kept for later; live menu unchanged.');};
  q('#manifest-discard').onclick=run(async()=>{await api('discardMenuManifest',{draftId:d.id});draft=null;clear();q('#resume-menu-manifest').hidden=true;say('Pending draft discarded. Live menu unchanged.');});
  const commit=async(partial,preview=p)=>{
   if((d.options.replaceIds.length||d.options.applyPreferences)&&!confirm('Apply the displayed local replacements and preferences? The previous menu is checkpointed.'))return;
   const r=await api('commitMenuManifest',{draftId:d.id,previewToken:preview.token,expectedRevision:preview.expectedRevision,idempotencyKey:crypto.randomUUID(),partial});
   clear();
   const pending=r.pending?.length??0;
   say(r.native?.state==='completed'
    ?`Configuration saved. Native menu acknowledged.${pending?' '+pending+' locations remain in the pending draft.':''}`
    :'Configuration saved. Native acknowledgement pending.');
   q('#undo-menu-manifest').hidden=false;q('#resume-menu-manifest').hidden=!pending;await onApplied(r);
   if(r.native?.state!=='completed'){
    const button=document.createElement('button');button.textContent='Reconcile native menu';
    button.onclick=run(async()=>{const config=await api('getConfiguration');const native=await api('reconcileNativeMenu',{expectedGeneration:config.generation.desired});
     say(native.state==='completed'?'Native menu acknowledged.':'Configuration saved. Native acknowledgement pending.');});body.append(button);
   }
  };
  const provision=()=>api('provisionMenuManifest',{draftId:d.id,previewToken:p.token,
   expectedRevision:p.expectedRevision,idempotencyKey:crypto.randomUUID()});
  if(q('#manifest-apply'))q('#manifest-apply').onclick=run(async()=>{
   if(!requiresSetup)return commit(false);
   say('Preparing the cloud locations…');
   const result=await provision();
   draft=result.draft;
   if(result.complete)return commit(false,draft.preview);
   render();
   say('Some cloud locations still need attention. The pending import is saved.');
  });
  if(q('#manifest-partial-yes'))q('#manifest-partial-yes').onclick=run(()=>commit(true));
  if(q('#manifest-partial-no'))q('#manifest-partial-no').onclick=()=>{q('#manifest-create-choice').hidden=false;q('#manifest-create-yes').focus();};
  if(q('#manifest-create-no'))q('#manifest-create-no').onclick=()=>{clear();say('Activation cancelled. Draft kept; live menu unchanged.');};
  if(q('#manifest-create-yes'))q('#manifest-create-yes').onclick=run(async()=>{say('Executing the disclosed creation plan. No automatic rollback or replay of uncertain writes.');const r=await api('provisionMenuManifest',{draftId:d.id,previewToken:p.token,expectedRevision:p.expectedRevision,idempotencyKey:crypto.randomUUID()});draft=r.draft;render();say(r.complete?'Locations verified. Review and Apply the imported menu.':'Creation incomplete. Exact results and remaining blockers are shown. Draft retained; live menu unchanged.');});
 }
 q('#export-menu-manifest').onclick=run(async()=>{
  const manifest=api('exportMenuManifest').then(result=>result.manifest);
  say(await saveManifestFile(manifest));
 });
 q('#import-menu-manifest').onclick=()=>q('#manifest-file').click();
 q('#manifest-file').onchange=run(async()=>{const file=q('#manifest-file').files[0];q('#manifest-file').value='';if(!file){say('Import cancelled.');return;}if(file.size>MAX_MANIFEST_BYTES)throw Error('Manifest exceeds the 2 MiB limit');draft=await api('previewMenuManifest',{json:await file.text()});render();say('Local preview staged. Check bindings to verify the selected cloud locations.');await inspect();});
 q('#resume-menu-manifest').onclick=run(async()=>{const r=await api('getMenuManifestDraft');draft=r.draft;if(!draft){clear();say('No pending import.');q('#resume-menu-manifest').hidden=true;return;}render();await inspect();});
 q('#undo-menu-manifest').onclick=run(async()=>{if(!confirm('Restore the local menu checkpoint from before the last manifest Apply? Concurrent edits block Undo. Cloud objects are kept.'))return;const r=await api('undoMenuManifest',{expectedRevision:getRevision(),idempotencyKey:crypto.randomUUID()});clear();await onApplied(r);q('#undo-menu-manifest').hidden=true;say('Previous local menu restored. '+(r.native?.state==='completed'?'Native acknowledged.':'Native acknowledgement pending.'));});
 void api('getMenuManifestDraft').then(r=>{if(root.isConnected){q('#resume-menu-manifest').hidden=!r.draft;q('#undo-menu-manifest').hidden=!r.undoAvailable;if(r.draft)say('A separate pending import is available to resume.');}}).catch(()=>{});
}
