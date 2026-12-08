import {basicDestinationKeys,basicLocationLabel,redownFolder} from '../src/basic/lib/destinations.js';
import {screenshotConnectionKeys,screenshotProviderLabel,screenshotProviders} from '../src/screenshot/connections.mjs';
import {localScreenshotTarget,screenshotCardBudget,screenshotCardLimit,screenshotCommands,screenshotDefaultCard,screenshotPreference,screenshotRepresentative,screenshotRulePageSize,screenshotTargetKey,unrestrictedScreenshotScope,virginScreenshotDefaults,visibleScreenshotRules,websiteCondition} from '../src/screenshot/rules.mjs';
import {chromeCommandBindings,openChromeShortcuts,screenshotShortcutSetupKey} from '../src/chrome/command-bindings.mjs';

const scopes=[['all','All websites'],['domain','Entire domain + subdomains'],['host','Exact hostname'],['url','Specific full URL']];
const scopeName=kind=>scopes.find(([id])=>id===kind)?.[1];
const describeSite=site=>site.value?`${site.value} · ${scopeName(site.kind)}`:scopeName(site.kind);
import {accountLabel,destinationPath} from './cloudflare-labels.mjs';
const screenshotMessages={
 SCREENSHOT_HOST_INVALID:'Enter a hostname such as example.com.',
 SCREENSHOT_URL_INVALID:'Enter a full HTTP or HTTPS page URL.',
 SCREENSHOT_RULE_CHANGED:'This rule changed in another Shelf. Reopen it to edit the latest version.',
 SCREENSHOT_RULE_NOT_FOUND:'This rule was deleted. Reopen Screenshots to refresh the cards.',
 SCREENSHOT_FOLDER_REQUIRED:'Choose a Cloudflare directory.',
 SCREENSHOT_FOLDER_UNAVAILABLE:'This folder could not be verified in Cloudflare. Select an available directory.',
 SCREENSHOT_FOLDER_REQUEST_EXPIRED:'The screenshot folder request expired.',
 SCREENSHOT_PAGE_CHANGED:'The active tab or page changed during capture.',
 SCREENSHOT_PAGE_UNSUPPORTED:'Chrome can capture supported HTTP and HTTPS webpages.',
 SCREENSHOT_PERMISSION_REQUIRED:'Chrome did not grant access to capture this tab.',
 CHROME_CAPTURE_PERMISSION_DENIED:'Chrome did not grant permission to capture this tab.',
 TAB_URL_UNAVAILABLE:'Chrome did not provide the active page URL. Focus the webpage and press the shortcut again.',
 SCREENSHOT_WINDOW_UNAVAILABLE:'Focus a normal Chrome window and try again.',
 SCREENSHOT_PNG_INVALID:'Chrome returned an invalid screenshot image.',
 SCREENSHOT_NO_MATCHING_RULES:'Create or enable a matching rule in More → Screenshots.',
 SCREENSHOT_DEFAULT_LOCATION_PENDING:'The first screenshot destination is still being prepared.',
 SCREENSHOT_DEFAULT_MULTIPLE_TARGETS:'This default card has several destinations. Edit the card to choose which destination to change.',
 SCREENSHOT_AUTOMATIC_REQUIRES_DECISION:'Choose an exact destination or deactivate the default card.',
 REDOWN_FOLDER_UNAVAILABLE:'The ReDown Folder could not be verified. Check Remotes or choose another destination.',
 R2_BUCKET_ACCESS_DENIED:'Check your Cloudflare access to this bucket, then retry from History.',
 SELECTED_BUCKET_MISSING:'This bucket is no longer available to the connected Cloudflare account.',
 INSUFFICIENT_SCOPE:'Reconnect Cloudflare with permission to read and write R2 objects.',
 WRONG_ACCOUNT:'Reconnect the Cloudflare account that owns this bucket.',
 AUTH_SESSION_CHANGED:'The Cloudflare session changed. Reconnect the original account and retry.',
 REAUTH_REQUIRED:'Reconnect Cloudflare in Remotes and retry from History.',
 TRANSIENT_API_FAILURE:'Cloudflare could not be reached. Retry from History.',
 R2_OBJECT_UNCONFIRMED:'R2 did not return the exact file for verification.',
 R2_OBJECT_CONFLICT:'R2 returned different bytes at this key. This file needs inspection.',
 R2_UPLOAD_METADATA_MISMATCH:'R2 reported an unexpected object key or size. This file needs inspection.',
 SCREENSHOT_CAPTURE_RATE_LIMIT:'Chrome limited capture frequency. Wait before pressing a shortcut again.',
 SCREENSHOT_BUSY:'Two screenshots are in progress. Try the shortcut again when one finishes.',
 SCREENSHOT_CARD_LIMIT_EXCEEDED:'This shortcut exceeds its active card limit. Deactivate a card or review the limit in Settings.',
 SCREENSHOT_CARD_LIMIT_INVALID:'Enter a whole number within the supported range.',
 SCREENSHOT_WORKER_UPDATE_REQUIRED:'Update the existing Click2Cloud Worker to enable screenshots.',
 SCREENSHOT_CROSS_BUCKET_UNSUPPORTED:'This capture can write to one account and bucket. This directory is outside its Worker binding.',
 SCREENSHOT_ORIGINAL_UNAVAILABLE:'The original image is unavailable for retry.',
 SCREENSHOT_OBJECT_UNCONFIRMED:'The Worker could not independently confirm this file.',
 WORKER_SETUP_REQUIRED:'Prepare this bucket’s Click2Cloud Worker in Remotes.',
 WORKER_DESTINATION_SCOPE_REQUIRED:'The existing Worker does not authorize this directory.',
 AUTH_REQUIRED:'Connect the selected provider in Remotes.',
 SCREENSHOT_DESTINATION_UNAVAILABLE:'The selected screenshot destination is unavailable. Check Remotes.',
 SCREENSHOT_AUTOMATIC_DESTINATION_UNAVAILABLE:'No connected remote screenshot destination. Connect a provider in Remotes or explicitly select Local in Screenshots.',
 SCREENSHOT_EVIDENCE_UNAVAILABLE:'The provider could not prove the original publication.',
 SCREENSHOT_PUBLICATION_UNCERTAIN:'The provider publication is unconfirmed. Check the receipt in History.',
 SCREENSHOT_RECEIPT_STORAGE_UNAVAILABLE:'Screenshot recovery storage is unavailable.',
 SCOPE_UNAUTHORIZED:'This Cloudflare account is unavailable or unauthorized.'
};
export const screenshotMessage=(code,fallback)=>screenshotMessages[code]??fallback;
// Presentation severity only: an unresolved Local download is not a confirmed failure.
export function screenshotFeedbackIsError({local,state,confirmed,retryable,recorded}){
 if(local===true&&['pending','unknown'].includes(state))return false;
 return state!=='uploading'&&(!confirmed||retryable>0||recorded===false);
}
export function screenshotFeedback({state,confirmed,total,retryable,code,recorded,transient,destinations=[],storageFullDestinations=[],local,hasLocal}){
 if(local){
  if(state==='uploading')return 'Saving screenshot to Local…';
  if(confirmed===total&&confirmed>0)return 'Screenshot saved to Downloads.';
  if(['pending','unknown','partial'].includes(state))return 'You can check your screenshot in Downloads.';
  return screenshotMessage(code,'The screenshot could not be saved. Check Downloads for any attempted files.');
 }
 if(state==='uploading')return `Screenshot captured. Uploading to ${total} ${total===1?'folder':'folders'}…`;
 if(storageFullDestinations.length)return 'Storage Full: '+storageFullDestinations.join(', ')+'.'+
  (confirmed?' Saved to '+confirmed+' of '+total+' destinations.':'')+
  (recorded===false?' The result could not be added to History. Check the provider before retrying.':
   ' Free up space. Check the receipt in History before retrying.');
 if(recorded===false)return 'The screenshot result could not be added to History.';
 if(confirmed)return `Saved to ${confirmed} of ${total} destinations.${hasLocal?' Check Downloads for Local status.':''}${retryable?` Retry remaining ${retryable} in History.`:''}`;
 if(code==='SCREENSHOT_DESTINATION_UNAVAILABLE'&&destinations.length)return destinations.join(', ')+' is unavailable. Check Remotes.';
 if(transient)return screenshotMessage(code,'The screenshot could not start. Try again after checking the selected destination.');
 return screenshotMessage(code,retryable?'Screenshot captured. Upload delayed. Retry in History.':'Open History for the screenshot result.');
}
export function screenshotBudgetMessage(details,bindings){
 if(!details?.commands?.length)return screenshotMessages.SCREENSHOT_CARD_LIMIT_EXCEEDED;
 const names=details.commands.map(id=>`${bindings?.get(id)||
  (id===screenshotCommands[0]?'Alt+Q':'Ctrl+Shift+Y')+' command'} (${details.usage[id]}/${details.limit})`);
 return `Active card limit exceeded for ${names.join(' and ')}. Deactivate a card or review the limit in Settings.`;
}
export async function screenshotRequest(method,params={}){
 const result=await chrome.runtime.sendMessage({channel:'screenshot',method,params});
 if(result?.state==='completed')return result.data;
 throw Object.assign(Error(result?.code??'SCREENSHOT_REQUEST_FAILED'),{code:result?.code,httpStatus:result?.httpStatus,providerCodes:result?.providerCodes,details:result?.details});
}

export function providerScreenshotDefaultState(config,connections){
 const current=screenshotDefaultCard(config),selected=current?.destinations.length===1?current.destinations[0]:null;
 const choices=new Map();
 if(current?.destinations.length>1)return {selected,choices};
 for(const provider of ['google','onedrive','dropbox']){
  const available=connections.filter(entry=>entry.target.provider===provider&&entry.connected!==false);
  const saved=selected?.provider===provider?[selected]:visibleScreenshotRules(config).flatMap(rule=>
   rule.destinations.filter(target=>target.provider===provider));
  const configured=new Map(saved.map(target=>[screenshotTargetKey(target),target]));
  if(configured.size>1)continue;
  const target=configured.size?[...configured.values()][0]:available.find(entry=>
   entry.target.location===redownFolder&&entry.readiness==='ready')?.target;
  if(target&&available.some(entry=>entry.target.accountId===target.accountId&&
      (!target.rootId||entry.target.rootId===target.rootId)&&
      (!target.location||entry.target.location===target.location)&&
      (entry.target.location!==redownFolder||entry.readiness==='ready')))
    choices.set(provider,target);
 }
 return {selected,choices};
}

export async function readProviderScreenshotDefault(){
 const [config,connections]=await Promise.all([screenshotRequest('read'),screenshotRequest('destinations')]);
 return {...providerScreenshotDefaultState(config,connections),representative:screenshotRepresentative(config)};
}
export async function selectDefaultScreenshot(target,expectedRepresentative){
 return screenshotRequest('select-default',{target,expectedRepresentative});
}
export const providerScreenshotDefaultKeys=[screenshotPreference,...screenshotConnectionKeys,...basicDestinationKeys];

export function createScreenshotPage({api,dialog,closeDialog,esc,connectedAccounts=()=>[]}){
 let mounted;
 function stop(){mounted?.stop();mounted=undefined;}
 const describeTarget=target=>{
  if(target?.provider==='local')return 'Local';
  if(target?.provider&&target.provider!=='cloudflare')
   return screenshotProviderLabel(target.provider)+' · '+(target.location?basicLocationLabel(target.location):'Account default');
  const accounts=connectedAccounts(),account=accounts.find(item=>item.id===target?.accountId);
  return 'Cloudflare R2 · '+destinationPath(target)+(account&&accounts.length>1?' · '+accountLabel(account,accounts):'');
 };
 const element=(tag,text)=>Object.assign(document.createElement(tag),text===undefined?{}:{textContent:text});
 const button=(label,action)=>{
  const control=element('button',label);
  control.type='button';control.onclick=action;
  return control;
 };
 function sites(holder,websites=[],editable=false){
  function add(site,focus=false){
   const row=element('div');
   row.className='screenshot-site';
   row.innerHTML=`<select aria-label="Website scope">${scopes.map(([id,label])=>`<option value="${id}">${label}</option>`).join('')}</select>
    <input aria-label="Website" type="text" autocomplete="off" spellcheck="false">`;
   const scope=row.querySelector('select'),input=row.querySelector('input');
   scope.value=site.kind;input.value=site.value??'';
   function sync(){
    input.required=scope.value!=='all';input.hidden=!input.required;
    input.placeholder=scope.value==='url'?'https://example.com/page':'example.com';
   }
   scope.onchange=sync;sync();
   if(editable)row.append(button('Remove',()=>row.remove()));
   holder.append(row);
   if(focus)scope.focus();
  }
  for(const website of websites)add(website);
  if(editable)holder.after(button('Add website',()=>add({kind:'domain'},true)));
  return ()=>[...holder.children].map(row=>websiteCondition({kind:row.querySelector('select').value,value:row.querySelector('input').value}));
 }
 function picker(holder,toggle,isSelected){
  let ticket=0,accounts=[];
  function view(place={}){void page(place);}
  async function page(place,cursor=''){
   const requested=++ticket;
   if(!cursor)holder.replaceChildren();
   const oldMore=holder.querySelector('[data-picker-more]');
   if(oldMore)oldMore.remove();
   const {account,target}=place;
   if(!cursor){
    const title=element('strong',target?target.bucketName+'/'+target.prefix:account?accountLabel(account,accounts):'Cloudflare accounts');
    const path=element('div');path.className='screenshot-picker-path';path.append(title);
    if(account)path.prepend(button('Back',()=>{
     if(!target){view();return;}
     if(!target.prefix){view({account});return;}
     const trimmed=target.prefix.slice(0,-1);
     view({account,target:{...target,prefix:trimmed.slice(0,trimmed.lastIndexOf('/')+1)}});
    }));
    holder.append(path);
   }
   const progress=element('p','Loading…');progress.setAttribute('role','status');holder.append(progress);
   try{
    let result;
    if(target)result=await api('listFolders',{source:target,...(cursor?{cursor}:{})},{quiet:true});
    else if(account)result=await api('listAuthorizedBuckets',{accountId:account.id,...(cursor?{cursor}:{})},{quiet:true});
    else result=await api('listAccounts',{}, {quiet:true});
    if(requested!==ticket||!holder.isConnected)return;
    if(result.state!=='completed')throw Error(result.code);
    const data=result.data,rows=target?data.entries.filter(item=>item.folder):account?data.buckets:data.accounts;
    if(!target&&!account)accounts=data.accounts;
    if(!cursor&&!rows.length)progress.textContent=target?'No subfolders.':account?'No authorized buckets.':'Connect Cloudflare in Remotes to select a directory.';
    else progress.remove();
    for(const item of rows){
     const name=target?item.displayName??item.key:account?item.name:accountLabel(item,accounts);
     const next=target?{account,target:{...target,prefix:item.key}}:account?{account,target:{
      provider:'cloudflare',accountId:account.id,connectionId:'cloudflare:'+account.id,bucketName:item.name,prefix:''}}:{account:item};
     if(!next.target){holder.append(button(name,()=>view(next)));continue;}
     const row=element('div'),label=element('label'),check=element('input');
     row.className='screenshot-picker-row';
     check.type='checkbox';check.dataset.directoryKey=screenshotTargetKey(next.target);check.dataset.directory=JSON.stringify(next.target);check.checked=isSelected(next.target);
     check.onchange=()=>toggle(next.target);
     label.append(check,' '+name);
     const browse=button('›',()=>view(next));browse.setAttribute('aria-label','Browse '+name);
     row.append(label,browse);holder.append(row);
    }
    if(data.cursor&&data.cursor!==cursor){
     const more=button('Load more',()=>void page(place,data.cursor));more.dataset.pickerMore='';holder.append(more);
    }
   }catch(error){if(requested===ticket)progress.textContent=screenshotMessage(error.code,'Could not list Cloudflare directories. Check access in Remotes.');}
  }
  view();
 }
 function providerChoices(select,connections,{placeholder='Choose a provider',retained}={}){
  const choices=new Map();
  const options=[Object.assign(new Option(placeholder,''),{disabled:true})];
  for(const {id,label} of screenshotProviders){
   if(id==='local'){
    choices.set('local',localScreenshotTarget);
    options.push(new Option(label,'local'));
    continue;
   }
   const entries=connections.filter(({target,connected})=>target.provider===id&&connected!==false);
   if(id==='cloudflare'){
    options.push(Object.assign(new Option(label+(entries.length?' · Connected':' · Unavailable'),id),
     {disabled:!entries.length}));
    continue;
   }
   if(!entries.length)options.push(Object.assign(new Option(label+' · Unavailable',id),{disabled:true}));
   for(const {target} of entries){
    const key=screenshotTargetKey(target);
    choices.set(key,target);
    options.push(new Option(target.location?label+' · '+basicLocationLabel(target.location):label+' · Connected',key));
   }
   if(retained?.provider===id&&!choices.has(screenshotTargetKey(retained))){
    const key=screenshotTargetKey(retained);
    const available=!retained.location&&entries.some(({target})=>target.accountId===retained.accountId&&
     (!retained.rootId||target.rootId===retained.rootId));
    if(available)choices.set(key,retained);
    options.push(Object.assign(new Option(describeTarget(retained)+(available?'':' · Unavailable'),key),{disabled:!available}));
   }
  }
  select.replaceChildren(...options);
  return choices;
 }
 function cloudflareDirectories(holder,toggle,isSelected){
  const field=element('fieldset'),browser=element('div');
  field.append(element('legend','Cloudflare Directories'));
  browser.className='screenshot-picker';
  browser.hidden=true;
  const open=button('Choose folders',()=>{
   browser.hidden=!browser.hidden;
   open.textContent=browser.hidden?'Choose folders':'Hide folders';
   open.setAttribute('aria-expanded',String(!browser.hidden));
   if(!browser.hidden&&!browser.hasChildNodes())picker(browser,toggle,isSelected);
  });
  open.setAttribute('aria-expanded','false');
  field.append(open,browser);
  holder.append(field);
  return {field,sync(){
   for(const check of browser.querySelectorAll('[data-directory-key]'))check.checked=isSelected(JSON.parse(check.dataset.directory));
  }};
 }
 function destinations(holder,initial,connectionSnapshot){
  let targets=[...initial],connections=connectionSnapshot,active=targets.length?0:-1,pendingFolder=false;
  let choices;
  const editLabel=element('label','Destination to edit '),edit=element('select');
  edit.dataset.destinationToEdit='';
  editLabel.append(edit);
  const providerLabel=element('label','Destination provider '),provider=element('select');
  provider.dataset.ruleProvider='';
  provider.size=screenshotProviders.length+1;
  providerLabel.append(provider);
  const status=element('p'),list=element('div');
  status.setAttribute('aria-live','polite');
  holder.append(editLabel,providerLabel,status,list);
  const folders=cloudflareDirectories(holder,folder=>{
   if(active<0){
    const key=screenshotTargetKey(folder),index=targets.findIndex(item=>screenshotTargetKey(item)===key);
    if(index<0)targets.push(folder);
    else targets.splice(index,1);
   }else{
    const same=targets.findIndex(target=>screenshotTargetKey(target)===screenshotTargetKey(folder));
    if(same>=0&&same!==active){
     targets.splice(active,1);
     active=same>active?same-1:same;
     choose();
     renderTargets('Already assigned. This rule will write one copy to that destination.');
     return;
    }
    targets[active]=folder;
   }
   pendingFolder=false;
   renderTargets();
  },folder=>active<0?targets.some(item=>screenshotTargetKey(item)===screenshotTargetKey(folder)):
   targets[active]&&screenshotTargetKey(folder)===screenshotTargetKey(targets[active]));

  function renderTargets(message=''){
   edit.replaceChildren(...targets.map((target,index)=>new Option(describeTarget(target),String(index))),new Option('Add destination','-1'));
   edit.value=String(active);
   editLabel.hidden=!targets.length;
   const unique=new Set(targets.map(screenshotTargetKey)).size;
   status.textContent=message||(targets.length?unique+' assigned': 'No destinations selected');
   list.replaceChildren(...targets.map((target,index)=>{
    const row=element('div');row.className='screenshot-destination';
    const remove=button('Remove',()=>{
     targets.splice(index,1);
     if(active===index)active=-1;
     else if(active>index)active--;
     choose();
    });
    remove.setAttribute('aria-label','Remove '+describeTarget(target));
    row.append(element('span',describeTarget(target)),remove);
    return row;
   }));
   folders.sync();
  }
  function choose(){
   pendingFolder=false;
   const prior=targets[active];
   choices=providerChoices(provider,connections,{retained:prior});
   provider.value=prior?.provider==='cloudflare'?'cloudflare':prior?screenshotTargetKey(prior):'';
   folders.field.hidden=provider.value!=='cloudflare';
   provider.onchange=()=>{
    const selected=provider.value,target=choices.get(selected);
    folders.field.hidden=selected!=='cloudflare';
    pendingFolder=selected==='cloudflare'&&targets[active]?.provider!=='cloudflare';
    if(target){
     const same=targets.findIndex(other=>screenshotTargetKey(other)===screenshotTargetKey(target));
     if(active>=0&&same>=0&&same!==active){
      targets.splice(active,1);
      active=same>active?same-1:same;
      choose();
      renderTargets('Already assigned. This rule will write one copy to that destination.');
      return;
     }
     if(active<0){
      if(same<0){targets.push(target);active=targets.length-1;}
      else active=same;
     }else targets[active]=target;
     choose();
     return;
    }
    renderTargets(pendingFolder?'Choose a Cloudflare directory.':'');
   };
   renderTargets();
  }
  edit.onchange=()=>{active=Number(edit.value);choose();};
  choose();
  return {refresh(next){
   connections=next;
   const selection=provider.value,prior=targets[active];
   choices=providerChoices(provider,connections,{retained:prior});
   if([...provider.options].some(option=>option.value===selection))provider.value=selection;
   folders.field.hidden=provider.value!=='cloudflare';
  },read(){
   if(pendingFolder)throw Object.assign(Error(),{code:'SCREENSHOT_FOLDER_REQUIRED'});
   return targets;
  }};
 }
 async function editor(initial,after,representative=false){
  const [bindings,connections]=await Promise.all([chromeCommandBindings(chrome).catch(()=>new Map()),
   screenshotRequest('destinations').catch(()=>[])]);
  dialog(representative?'Edit Default Screenshots':'Edit Screenshot Rule','<form id="screenshot-editor"><label>Name <input name="rule-name" required></label><fieldset><legend>Websites · Any Match</legend><div data-websites></div></fieldset><fieldset><legend>Destinations</legend><div data-directories></div></fieldset><button class="primary">Save</button> <button type="button" data-cancel>Cancel</button><p role="status"></p></form>');
  const form=document.querySelector('#screenshot-editor'),name=form.elements['rule-name'];
  name.value=initial.name;name.readOnly=representative;
  form.querySelector('[data-cancel]').onclick=closeDialog;
  const readSites=sites(form.querySelector('[data-websites]'),initial.websites,true);
  const draft=destinations(form.querySelector('[data-directories]'),initial.destinations,connections);
  const shortcut=shortcutField(form,initial.shortcut,bindings);
  wireSave(form,()=>({shortcut:shortcut.value,ruleId:initial.ruleId,expectedRevision:initial.revision,name:name.value,websites:readSites(),destinations:draft.read()}),config=>{
   closeDialog();after(config,initial.ruleId);
  });
 }
 function wireSave(form,fields,after,method='save'){
  const save=[...form.querySelectorAll('button')].find(control=>control.type==='submit'),feedback=form.querySelector('[role=status]');
  form.onsubmit=async event=>{
   event.preventDefault();
   if(save.disabled)return;
   save.disabled=true;
   try{
    const params=fields();
    if(!params.destinations.length){feedback.textContent='Choose a screenshot destination.';return;}
    const config=await screenshotRequest(method,params);
    if(form.isConnected)after(config);
   }catch(error){feedback.textContent=error.details?screenshotBudgetMessage(error.details,await chromeCommandBindings(chrome).catch(()=>null)):
     screenshotMessage(error.code,'Could not save this screenshot rule.');}
   finally{save.disabled=false;}
  };
 }
 function shortcutField(form,value,bindings){
  const label=element('label','Screenshot Shortcut ');
  const select=element('select');
  select.append(new Option('None',''),...screenshotCommands.map(id=>new Option(shortcutLabel(id,bindings),id)));
  select.value=value??'';label.append(select);
  form.querySelector('button[type=submit],button.primary').before(label);
  return select;
 }
 const suggestedKey=id=>chrome.runtime.getManifest?.()?.commands?.[id]?.suggested_key?.default??
  (id===screenshotCommands[0]?'Alt+Q':'Ctrl+Shift+Y');
 const shortcutLabel=(id,bindings)=>bindings?.get(id)??(suggestedKey(id)+(bindings?' command (unassigned)':' command (suggested)'));
 function shortcutStatus(hint,updateLabels){
  let bindings,offered=false,revision=0;
  const statuses=element('p'),help=element('span'),feedback=element('span');
  statuses.setAttribute('aria-live','polite');feedback.setAttribute('role','status');
  const labels=screenshotCommands.map(id=>{
   const label=element('span');
   label.dataset.shortcutStatus=id;return label;
  });
  statuses.append(labels[0],' · ',labels[1],help);
  const change=button('Chrome shortcut settings',()=>{
   feedback.textContent='';
   void openChromeShortcuts(chrome).catch(()=>{feedback.textContent=' Open chrome://extensions/shortcuts in Chrome.';});
  });
  const notice=element('p','Set up missing screenshot shortcut ');
  notice.dataset.shortcutSetup='';
  notice.append(button('Dismiss',finish));
  hint.append(statuses,change,feedback,notice);
  function finish(){
   offered=false;notice.hidden=true;
   void chrome.storage.local.set({[screenshotShortcutSetupKey]:false}).catch(()=>{
    if(hint.isConnected)feedback.textContent=' The browser could not save this dismissal.';
   });
  }
  function paint(){
   const missing=bindings&&screenshotCommands.some(id=>!bindings.get(id));
   for(const [index,id] of screenshotCommands.entries()){
    const suggested=suggestedKey(id),key=bindings?.get(id);
    const text=key?key+' — Assigned'+(key!==suggested?' (suggested '+suggested+')':''):
     suggested+' — '+(bindings?'Unassigned':bindings===null?'Status unavailable':'Checking assignment…');
    if(labels[index].textContent!==text)labels[index].textContent=text;
   }
   const tip=missing?' · Choose a shortcut in Chrome.':'';
   if(help.textContent!==tip)help.textContent=tip;
   change.hidden=bindings===undefined||Boolean(bindings&&!missing);
   notice.hidden=!offered||!missing;
   if(offered&&bindings&&!missing)finish();
  }
  paint();
  return {
   async refresh(){
    const ticket=++revision;
    const next=typeof chrome.commands?.getAll==='function'?await chromeCommandBindings(chrome).catch(()=>null):null;
    if(ticket!==revision||!hint.isConnected)return;
    bindings=next;updateLabels(next);paint();
   },
   setOffer(value){if(hint.isConnected){offered=value===true;paint();}},
  };
 }
 async function mount(parent){
  stop();
  const page=element('section');page.className='page screenshot-page';
  page.innerHTML='<h1>Screenshots</h1><div id="screenshot-capture-status" class="muted" role="status"></div><div class="muted" data-keys></div><label>Default screenshot destination <select data-default-target size="6" disabled><option value="">Choose a destination</option><option value="local">Local</option></select></label><div data-default-folder></div><p data-default-status role="status"></p><h2>Add Screenshot Rule</h2><form id="screenshot-form"><fieldset><legend>Website</legend><div data-websites></div></fieldset><fieldset><legend>Destinations</legend><div data-directories></div></fieldset><button class="primary">Save</button><p role="status"></p></form><section><h2>Saved Screenshot Rules</h2><p class="muted">All active cards that match the website and shortcut contribute their destinations.</p><div data-cards></div><div class="screenshot-pagination" data-pages></div><p data-rule-status role="status"></p></section>';
  parent.replaceChildren(page);
  const form=page.querySelector('form'),cards=page.querySelector('[data-cards]'),pager=page.querySelector('[data-pages]'),feedback=page.querySelector('[data-rule-status]');
  const budgetStatus=element('p');budgetStatus.setAttribute('role','status');feedback.before(budgetStatus);
  const readSites=sites(form.querySelector('[data-websites]'),[{kind:'all'}]);
  const draft=destinations(form.querySelector('[data-directories]'),[],[]);
  let config,pageIndex=0,bindings=null,connected=[],editingCloudflare=false,savingDefault=false;
  const selection=page.querySelector('[data-default-target]');
  const defaultStatus=page.querySelector('[data-default-status]');
  const defaultFolder=page.querySelector('[data-default-folder]');
  const selectionStatus=element('p');selectionStatus.className='muted';
  defaultFolder.before(selectionStatus);
  let selectedFolder,folderRepresentative;
  const folders=cloudflareDirectories(defaultFolder,folder=>{
   if(!editingCloudflare){
    folderRepresentative=screenshotRepresentative(config);
    editingCloudflare=true;
   }
   selectedFolder=folder;
   folderStatus.textContent=describeTarget(folder);
   applyFolder.disabled=false;
   folders.sync();
  },folder=>selectedFolder&&screenshotTargetKey(folder)===screenshotTargetKey(selectedFolder));
  const folderStatus=element('p'),applyFolder=button('Save default folder',()=>void saveDefault(selectedFolder,folderRepresentative));
  folders.field.append(folderStatus,applyFolder);
  const saveInitialLocal=button('Save Local as default',()=>void saveDefault(localScreenshotTarget,screenshotRepresentative(config)));
  defaultFolder.after(saveInitialLocal);
  function paintSelection(){
   const rule=config&&screenshotDefaultCard(config);
   const multiple=rule?.destinations.length>1;
   const implicit=config&&virginScreenshotDefaults(config);
   const chosen=multiple?undefined:rule?.destinations[0]??(implicit?localScreenshotTarget:undefined);
   saveInitialLocal.hidden=!implicit||editingCloudflare;
   saveInitialLocal.disabled=savingDefault;
   const choices=providerChoices(selection,connected,{retained:chosen,placeholder:multiple?'Multiple destinations':'Choose a destination'});
   selection.value=editingCloudflare||chosen?.provider==='cloudflare'?'cloudflare':chosen?screenshotTargetKey(chosen):'';
   selection.disabled=!config||savingDefault||Boolean(multiple);
   selectionStatus.textContent=multiple?screenshotMessages.SCREENSHOT_DEFAULT_MULTIPLE_TARGETS:
    rule&&!rule.active?'The default card is inactive.':rule&&(rule.shortcut||!unrestrictedScreenshotScope(rule.websites))?
     'The default card is limited to its saved website and shortcut scope.':implicit?
      'Screenshots save to Local until you set a default or a cloud destination is verified.':
      config?.revision===0?'No saved screenshot settings are available. Choose a default or import a Screenshot Manifest.':'';
   selectionStatus.hidden=editingCloudflare||!selectionStatus.textContent;
   folders.field.hidden=selection.value!=='cloudflare';
   selection.onchange=()=>{
    editingCloudflare=selection.value==='cloudflare';
    if(editingCloudflare){
     folderRepresentative=screenshotRepresentative(config);
     selectedFolder=chosen?.provider==='cloudflare'?chosen:undefined;
     paintSelection();
     defaultStatus.textContent='Choose a directory and save to set it as the default.';
    }else if(choices.has(selection.value))void saveDefault(choices.get(selection.value),screenshotRepresentative(config));
   };
   if(!editingCloudflare){
    selectedFolder=chosen?.provider==='cloudflare'?chosen:undefined;
    folderRepresentative=config?screenshotRepresentative(config):null;
   }
   applyFolder.disabled=!selectedFolder||savingDefault;
   folderStatus.textContent=selectedFolder?describeTarget(selectedFolder):'No directory selected';
   folders.sync();
  }
  async function saveDefault(target,expectedRepresentative){
   savingDefault=true;selection.disabled=true;applyFolder.disabled=true;saveInitialLocal.disabled=true;
   try{
    const saved=await selectDefaultScreenshot(target,expectedRepresentative);
    editingCloudflare=false;
    render(saved);
    defaultStatus.textContent='Default destination saved.';
   }catch(error){
    editingCloudflare=false;
    if(error.code==='SCREENSHOT_RULE_CHANGED'){
     try{await refreshSettings();}catch{}
    }
    defaultStatus.textContent=error.details?screenshotBudgetMessage(error.details,bindings):screenshotMessage(error.code,'Could not save this destination.');
   }finally{savingDefault=false;paintSelection();}
  }
  let refreshTicket=0,settingsTicket=0;
  async function refreshSettings(){
   const ticket=++settingsTicket;
   const next=await screenshotRequest('read');
   if(ticket===settingsTicket)render(next,undefined,true);
  }
  async function refreshConnections(){
   const ticket=++refreshTicket;
   try{
    const choices=await screenshotRequest('destinations');
    if(!page.isConnected||ticket!==refreshTicket)return;
    connected=choices;
    draft.refresh(connected);
    if(config)render(config);
   }catch{
    if(page.isConnected&&ticket===refreshTicket)defaultStatus.textContent='Provider connection status is unavailable. Check Remotes.';
   }
  }
  void refreshConnections();
  const shortcut=shortcutField(form,screenshotCommands[0],bindings);
  function render(next,focusId,refreshed=false){
   if(!page.isConnected||!refreshed&&config&&next.revision<config.revision)return;
   if(next!==config)settingsTicket++;
   config=next;
   paintSelection();
   const budget=screenshotCardBudget(next),commands=screenshotCommands.filter(id=>budget.usage[id]>budget.limit);
   budgetStatus.hidden=!commands.length;
   budgetStatus.textContent=commands.length?screenshotBudgetMessage({...budget,commands},bindings):'';
   const all=visibleScreenshotRules(next),last=Math.max(0,Math.ceil(all.length/screenshotRulePageSize)-1);
   pageIndex=Math.min(pageIndex,last);
   const start=pageIndex*screenshotRulePageSize;
   cards.replaceChildren(...all.slice(start,start+screenshotRulePageSize).map(rule=>{
    const card=element('article');card.className='screenshot-card';
    const representative=rule.ruleId===next.defaultRuleId;
    const edit=button('',()=>void editor(rule,render,representative));
    edit.dataset.ruleEdit=rule.ruleId;
    edit.className='screenshot-card-body';
    edit.append(element('strong',rule.name),
     element('span',unrestrictedScreenshotScope(rule.websites)?'All websites':rule.websites.map(describeSite).join(' or ')),
     element('span',rule.destinations.map(describeTarget).join(' · ')));
    if(rule.shortcut){
     const label=element('span',shortcutLabel(rule.shortcut,bindings));label.dataset.ruleShortcut=rule.shortcut;edit.append(label);
    }
    if(representative){
     const readiness=rule.destinations.map(target=>{
      if(target.provider==='local')return 'Local';
      const choice=connected.find(entry=>entry.connected!==false&&entry.target.provider===target.provider&&
       entry.target.accountId===target.accountId&&(!target.rootId||target.rootId===entry.target.rootId)&&
       (!target.location||target.location===entry.target.location));
      if(!choice)return screenshotProviderLabel(target.provider)+' unavailable';
      if(target.location===redownFolder&&choice.readiness!=='ready')return 'ReDown Folder '+choice.readiness;
      return target.provider==='cloudflare'?(next.defaultOrigin?'Bucket verified at setup · Account connected':'Cloudflare account connected'):
       target.location===redownFolder?'Folder verified':'Account connected';
     });
     edit.append(element('span',`${next.defaultOrigin?'From first cloud connection · ':''}${[...new Set(readiness)].join(' · ')}`));
    }
    const active=button(rule.active?'Active':'Inactive',()=>void mutate('toggle',{ruleId:rule.ruleId,expectedRevision:rule.revision,active:!rule.active},rule.ruleId));
    active.setAttribute('aria-pressed',String(rule.active));
    active.setAttribute('aria-label',(rule.active?'Active':'Inactive')+' · '+rule.name);
    const remove=button('×',()=>void mutate('delete',{ruleId:rule.ruleId,expectedRevision:rule.revision}));
    remove.setAttribute('aria-label','Delete '+rule.name);
    card.append(edit,active,remove);
    return card;
   }));
   const prev=button('Previous',()=>{pageIndex--;render(config);pager.querySelector('button:not([disabled])')?.focus();});
   const nextPage=button('Next',()=>{pageIndex++;render(config);pager.querySelector('button:not([disabled])')?.focus();});
   prev.disabled=!pageIndex;nextPage.disabled=pageIndex>=last;
   pager.replaceChildren(prev,element('span',all.length?`${start+1}–${Math.min(start+screenshotRulePageSize,all.length)} of ${all.length}`:''),nextPage);
   pager.hidden=!last;
   if(focusId)cards.querySelector('[data-rule-edit="'+focusId+'"]')?.focus({preventScroll:true});
  }
  async function mutate(method,params,focusId){
   try{render(await screenshotRequest(method,params),focusId);feedback.textContent=method==='delete'?'Rule deleted.':'';}
   catch(error){feedback.textContent=error.details?screenshotBudgetMessage(error.details,bindings):screenshotMessage(error.code,'Could not update this screenshot rule.');}
  }
  wireSave(form,()=>{const websites=readSites();return {shortcut:shortcut.value,name:websites[0]?.value??'All websites',websites,destinations:draft.read()};},saved=>{
   pageIndex=0;render(saved);form.querySelector('[role=status]').textContent='Rule saved.';
  });
  const shortcuts=shortcutStatus(page.querySelector('[data-keys]'),next=>{
   bindings=next;
   for(const option of shortcut.options)if(option.value)option.textContent=shortcutLabel(option.value,bindings);
   for(const label of cards.querySelectorAll('[data-rule-shortcut]'))label.textContent=shortcutLabel(label.dataset.ruleShortcut,bindings);
  });
  void shortcuts.refresh();
  void chrome.storage.local.get(screenshotShortcutSetupKey).then(value=>shortcuts.setOffer(value[screenshotShortcutSetupKey]),()=>{});
  const updated=(changes,area)=>{
   if(!page.isConnected||area!=='local')return;
   if(changes[screenshotShortcutSetupKey])shortcuts.setOffer(changes[screenshotShortcutSetupKey].newValue);
   if([...screenshotConnectionKeys,...basicDestinationKeys].some(key=>changes[key]))void refreshConnections();
   if(changes[screenshotPreference])void refreshSettings().catch(()=>{});
  };
  chrome.storage?.onChanged?.addListener(updated);
  const refreshDefault=message=>{
   if(!page.isConnected)return;
   if(['connection-changed','redown-basic-status'].includes(message?.channel)||
      message?.channel==='screenshot-result'&&!message.local&&!message.transient&&message.state!=='uploading')
    void refreshConnections();
  };
  chrome.runtime.onMessage.addListener(refreshDefault);
  mounted={refresh:shortcuts.refresh,stop(){
   chrome.storage?.onChanged?.removeListener?.(updated);
   chrome.runtime.onMessage.removeListener?.(refreshDefault);
  }};
  try{await refreshSettings();}
  catch(error){feedback.textContent=screenshotMessage(error.code,'Could not read saved screenshot rules.');}
 }
 async function configureHere(target){
  const [config,connections]=await Promise.all([screenshotRequest('read'),screenshotRequest('destinations')]);
  const rules=visibleScreenshotRules(config);
  dialog('Screenshot2Here',`<form id="screenshot-here"><label>Rule <select name="card"><option value="">New rule</option>${rules.map(rule=>`<option value="${rule.ruleId}">${esc(rule.name)} · ${esc(describeTarget(rule.destinations[0]))}</option>`).join('')}</select></label>
   <p class="wrap-text">${esc(describeTarget(target))}</p><div data-fields></div><button class="primary">Save</button><p role="status"></p></form>`);
  const form=document.querySelector('#screenshot-here'),fields=form.querySelector('[data-fields]');
  function redraw(){
   const rule=rules.find(item=>item.ruleId===form.elements.card.value);
   fields.innerHTML='<fieldset><legend>Websites · Any Match</legend><div data-websites></div></fieldset>';
   const readSites=sites(fields.querySelector('[data-websites]'),rule?rule.websites:[{kind:'all'}],!!rule);
   if(rule){
    const label=element('label','Directory action ');
    const choices=element('select');choices.name='destination-action';
    choices.append(new Option('Add selected directory','add'),new Option('Replace a directory','replace'));
    label.append(choices);fields.append(label);
    const old=element('label','Directory to replace '),select=element('select');select.name='replace';
    select.append(new Option('Choose directory',''),...rule.destinations.map((item,index)=>new Option(describeTarget(item),String(index))));
    old.hidden=true;choices.onchange=()=>{old.hidden=choices.value!=='replace';select.required=!old.hidden;};
    old.append(select);fields.append(old);
   }
   const holder=element('div');fields.append(holder);
   const assignment=destinations(holder,[target],connections);
   wireSave(form,()=>{
    const selected=assignment.read();
    if(!selected.length)throw Object.assign(Error(),{code:'SCREENSHOT_FOLDER_REQUIRED'});
    const websites=readSites(),destinations=[...rule?.destinations??[]];
    if(rule&&form.elements['destination-action'].value==='replace')destinations.splice(Number(form.elements.replace.value),1,...selected);
    else destinations.push(...selected);
    return {ruleId:rule?.ruleId,expectedRevision:rule?.revision,name:rule?.name??websites[0]?.value??'All websites',websites,destinations};
   },closeDialog);
  }
  form.elements.card.onchange=redraw;redraw();
 }
 async function settings(container){
  const control=element('section');control.className='card';
  control.innerHTML='<h2>Screenshots</h2><label><input type="checkbox" disabled> Single file per screenshot per destination</label><label><input type="checkbox" data-screenshot-diagnostics disabled> Record screenshot diagnostics</label><label class="settings-row"><span>Active cards per shortcut</span><input type="number" data-card-limit disabled step="1" aria-describedby="screenshot-card-limit-help"></label><p id="screenshot-card-limit-help" class="muted">Cards without a specific shortcut count toward both shortcuts.</p><p role="status"></p>';
  container.append(control);
  const input=control.querySelector('input'),feedback=control.querySelector('[role=status]');
  const diagnostics=control.querySelector('[data-screenshot-diagnostics]');
  const limit=control.querySelector('[data-card-limit]');
  limit.min=screenshotCardLimit.min;limit.max=screenshotCardLimit.max;
  let committedLimit;
  try{
   const config=await screenshotRequest('read');
   input.checked=config.dedup;input.disabled=false;
   diagnostics.checked=config.diagnosticsEnabled!==false;diagnostics.disabled=false;
   committedLimit=screenshotCardBudget(config).limit;
   limit.value=committedLimit;limit.disabled=false;
  }
  catch{feedback.textContent='Screenshot settings are unavailable.';return;}
  limit.onchange=async()=>{
   const value=limit.valueAsNumber;
   limit.disabled=true;
   try{
    const config=await screenshotRequest('set-card-limit',{limit:value});
    committedLimit=screenshotCardBudget(config).limit;
    feedback.textContent='';
   }catch(error){
    feedback.textContent=error.details?screenshotBudgetMessage(error.details,await chromeCommandBindings(chrome).catch(()=>null)):
     screenshotMessage(error.code,'Could not save the active card limit.');
   }finally{limit.value=committedLimit;limit.disabled=false;}
  };
  diagnostics.onchange=async()=>{
   const enabled=diagnostics.checked;diagnostics.disabled=true;
   try{await screenshotRequest('diagnostics',{enabled});feedback.textContent='';}
   catch{diagnostics.checked=!enabled;feedback.textContent='Could not save the screenshot diagnostic setting.';}
   finally{diagnostics.disabled=false;}
  };
  input.onchange=async()=>{
   const enabled=input.checked;input.disabled=true;
   try{await screenshotRequest('dedup',{enabled});feedback.textContent='';}
   catch{input.checked=!enabled;feedback.textContent='Could not save the screenshot setting.';}
   finally{input.disabled=false;}
  };
 }
 return {mount,stop,refreshShortcuts:()=>mounted?.refresh(),settings,configureHere};
}
