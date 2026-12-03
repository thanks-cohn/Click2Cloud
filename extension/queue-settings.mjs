import {settingsSave,stageSettingsFields} from './settings-save.mjs';
import {mountHistoryV2Settings} from './history-v2-preferences.mjs';
import {HISTORY_CLEANUP_ALARM,QUEUE_CLEANUP_ALARM,queueRetentionDefaults} from '../src/queue/store.mjs';
import {historyInterval} from '../src/queue/calendar.mjs';
import {downloadHistoryExport} from '../src/queue/export.mjs';
import {queueDefaults} from './queue-service.mjs';

export function mountHistorySettings(parent,service,metadataPreference){
  const section=document.createElement('section');
  section.className='card queue-settings';
  section.innerHTML=`<h2>History</h2>
    <label>Automatic History Cleanup
      <select data-timer><option value="hide">On · Hide after 15 minutes</option><option value="delete">On · Delete after 15 minutes</option><option value="off">Off</option></select>
    </label>
    <label>History storage limit
      <select data-limit><option value="unlimited">Unlimited</option><option value="capped">Capped</option></select>
    </label>
    <div data-cap-row hidden><label>Maximum History records <input type="number" data-cap min="1" step="1" value="200000"></label>
      <button type="button" data-apply-cap>Apply storage limit</button></div>
    <p class="muted">Unlimited uses available browser storage. A cap permanently removes the oldest History records.</p>
    <label>History card layout <select data-preset><option value="full">Full</option><option value="compact">Compact</option></select></label>
    <label>History display range <select data-range><option value="all">All Time</option><option value="daily">Today / Daily</option><option value="weekly">This Week / Weekly</option></select></label>
    <label>Cloudflare image preview auto-expansion <select data-previews><option value="all">Expand all images</option><option value="first">Only first page</option><option value="closed">Close all</option></select></label>
    <button type="button" data-restore-previews>Restore image preview default</button>
    <label>Basic image auto-expansion <select data-basicPreviews><option value="all">Expand all images</option><option value="first">Only first page</option><option value="closed">Close all</option></select></label>
    <label>Default Host URL <select data-host-url-default><option value="collapsed">Collapsed</option><option value="expanded">Expanded</option></select></label>
    <label>Default Source URL <select data-source-url-default><option value="collapsed">Collapsed</option><option value="expanded">Expanded</option></select></label>
    <label>Display / export timezone <input data-timezone></label>
    <div class="queue-actions"><button type="button" data-complete-export>Export Complete History ZIP</button>
      <button type="button" data-cancel-export hidden>Cancel export</button></div>
    <fieldset data-detailed hidden><legend>Export History</legend>
      <label>Export range <select data-export-range><option value="all">All Time</option><option value="daily">Today</option><option value="weekly">This Week</option><option value="monthly">This Month</option><option value="yearly">This Year</option><option value="custom">Custom Date Range</option></select></label>
      <div data-custom hidden><label>Start date <input data-start type="date"></label><label>End date <input data-end type="date"></label></div>
      <label>Format <select data-format><option value="zip">ZIP</option><option value="json">JSON</option><option value="csv">CSV</option><option value="jsonl">JSONL</option></select></label>
      <label><input data-privacy type="checkbox"> Omit browsing provenance</label>
      <label><input data-screenshots type="checkbox" checked> Include Screenshots</label>
      <button type="button" data-range-export>Export selected range</button>
    </fieldset>
    <p role="status" data-queue-settings-status></p>
    <button type="button" data-clear>Clear All History</button>
    <dialog data-confirm><form method="dialog" class="card"><h3></h3><p data-scope></p><div class="queue-actions">
      <button type="button" data-export-first>Export All History Before Clearing</button>
      <button value="cancel">Cancel</button><button value="confirm">Continue</button>
    </div></form></dialog>`;
  parent.append(section);
  mountHistoryV2Settings(section,metadataPreference);
  const $=selector=>section.querySelector(selector),feedback=$('[data-queue-settings-status]');
  const timer=$('[data-timer]'),limit=$('[data-limit]'),cap=$('[data-cap]'),dialog=$('[data-confirm]');
  const complete=$('[data-complete-export]'),rangeButton=$('[data-range-export]'),cancel=$('[data-cancel-export]');
  let policy={}, activeExport, writing=false;
  function paint(){
    const p=service.preferences;
    timer.value=policy.deleteSince?'delete':p.timer;
    limit.value=policy.cap?'capped':'unlimited';
    cap.value=String(policy.cap??200000);
    $('[data-cap-row]').hidden=!policy.cap;
    $('[data-detailed]').hidden=timer.value!=='off';
    for(const id of ['preset','range','previews','basicPreviews','timezone'])$('[data-'+id+']').value=p[id];
    $('[data-host-url-default]').value=p.hostUrlDefault??'collapsed';
    $('[data-source-url-default]').value=p.sourceUrlDefault??'collapsed';
  }
  async function busy(work){
    if(writing)return;
    writing=true;
    try{await work();}
    catch(error){feedback.textContent=error.message==='HISTORY_DATE_RANGE_INVALID'?'Choose a valid inclusive date range.':
      'History setting or operation could not be completed. Review the archive and try again.';}
    finally{writing=false;}
  }
  async function exportArchive(options={}){
    if(activeExport)return;
    activeExport=new AbortController();
    complete.disabled=rangeButton.disabled=true;cancel.hidden=false;
    const signal=activeExport.signal;
    try{
      feedback.textContent='Reconciling saved receipts…';
      await service.refresh({force:true});
      signal.throwIfAborted();
      feedback.textContent='Preparing History export…';
      const result=await downloadHistoryExport(service.store,{
        timezone:service.preferences.timezone, sourceCoverage:service.coverage, ...options,signal,
        onProgress:({total})=>{feedback.textContent=`Exporting ${total.toLocaleString()} records…`;}
      });
      feedback.textContent=`Export complete · ${result.total.toLocaleString()} records.`;
    }catch(error){
      feedback.textContent=signal.aborted?'Export cancelled.':
        error.name==='QuotaExceededError'?'Browser storage is full. Free space and retry the export.':
        error.code==='ZIP32_LIMIT'||error.message==='ZIP32_LIMIT'?'The selected archive exceeds the ZIP format size limit. Choose a smaller date range.':
        'Export interrupted or unavailable. No complete archive was reported.';
    }finally{activeExport=undefined;complete.disabled=rangeButton.disabled=false;cancel.hidden=true;}
  }
  complete.onclick=()=>void exportArchive();
  cancel.onclick=()=>activeExport?.abort();
  $('[data-export-range]').onchange=event=>{$('[data-custom]').hidden=event.target.value!=='custom';};
  rangeButton.onclick=()=>{
    try{
      const range=historyInterval({range:$('[data-export-range]').value,start:$('[data-start]').value,
        end:$('[data-end]').value,timezone:service.preferences.timezone});
      void exportArchive({...range,format:$('[data-format]').value,privacy:$('[data-privacy]').checked,
        includeScreenshots:$('[data-screenshots]').checked});
    }catch{feedback.textContent='Choose a valid inclusive date range.';}
  };
  const retentionStatus=document.createElement('p');retentionStatus.setAttribute('role','status');timer.closest('label').after(retentionStatus);
  let timerSaved;
  const retention=settingsSave(section,{status:retentionStatus,label:'Save History cleanup',async write(){
    const value=timer.value;
    if(value==='delete'&&!confirm('Permanently delete future History records 15 minutes after completion? Existing records, cloud files, original receipts and Live Jobs are kept.'))return false;
    const current=await service.store.policy();
    if(current.deleteSince!==policy.deleteSince){
      policy=current;throw Error('History cleanup changed elsewhere. Review the selection and press Save again.');
    }
    policy=await service.store.setPolicy({deleteSince:value==='delete'?Date.now():null},{confirmed:value==='delete'});
    try{
      await service.update({timer:value,timerExplicit:true});
      if(value==='delete')await chrome.alarms.create(HISTORY_CLEANUP_ALARM,{periodInMinutes:1});
      else await chrome.alarms.clear(HISTORY_CLEANUP_ALARM);
    }catch{throw Error('Retention policy updated. The display setting or cleanup schedule could not be verified. Press Save to retry.');}
    timerSaved=value;$('[data-detailed]').hidden=value!=='off';
  }});
  timer.onchange=()=>retention.mark(timer.value!==timerSaved);
  const capAction=settingsSave(section,{status:feedback,label:'Save History storage limit',valid:()=>limit.value==='unlimited'||cap.checkValidity(),async write(){
    const latest=await service.store.policy();
    if(latest.cap!==policy.cap){policy=latest;throw Error('The storage cap changed elsewhere. Review the selection and press Save again.');}
    const value=limit.value==='unlimited'?null:cap.valueAsNumber;
    if(value!==null){
      if(!Number.isSafeInteger(value))throw Error('Choose a positive whole-number storage limit.');
      const count=await service.store.count();
      if((!policy.cap||value<policy.cap)&&!await review('Apply capped storage?',
        `${count.toLocaleString()} records are retained. The new cap is ${value.toLocaleString()} and would remove up to ${Math.max(0,count-value).toLocaleString()} oldest records now. Cloud files, Live Jobs and original receipts are kept.`,
        'Export All History First'))return false;
    }
    policy=await service.store.setPolicy({cap:value},{confirmed:value!==null});
  }});
  $('[data-apply-cap]').remove();
  const stageLimit=()=>{
    $('[data-cap-row]').hidden=limit.value!=='capped';
    capAction.mark((limit.value==='capped'?cap.valueAsNumber:null)!==policy.cap);
  };
  limit.onchange=stageLimit;cap.oninput=stageLimit;
  function review(title,message,exportLabel){
    dialog.querySelector('h3').textContent=title;
    $('[data-scope]').textContent=message;
    $('[data-export-first]').textContent=exportLabel;
    dialog.returnValue='cancel';
    dialog.showModal();
    return new Promise(resolve=>{dialog.onclose=()=>resolve(dialog.returnValue==='confirm');});
  }
  $('[data-clear]').onclick=()=>void busy(async()=>{
    const coverage=await service.refresh({force:true});
    if(coverage.some(source=>source.state!=='retained-source-scanned')){
      feedback.textContent='Clear All requires access to the original receipt stores. Reopen History and retry the sync.';return;
    }
    const count=await service.store.count();
    if(!await review('Clear All History?',`Permanently clear ${count.toLocaleString()} local History records and their indexes. Cloud files, accounts, Live Jobs, original receipts and Diagnostics are kept.`,
      'Export All History Before Clearing'))return;
    if(!confirm('Permanently clear the History archive now?'))return;
    feedback.textContent='Clearing History…';
    const deleted=await service.store.clear({confirmed:true});
    feedback.textContent=`Cleared ${deleted.toLocaleString()} History records.`;
  });
  $('[data-export-first]').onclick=async()=>{
    const previous=$('[data-scope]').textContent;
    $('[data-scope]').textContent='Exporting the complete archive…';
    await exportArchive();
    $('[data-scope]').textContent=feedback.textContent+' '+previous;
  };
  for(const control of [timer,limit,cap])control.disabled=true;
  void Promise.all([service.ready,service.store.policy()]).then(([,value])=>{
    if(!section.isConnected)return;
    policy=value;paint();timerSaved=timer.value;
    for(const control of [timer,limit,cap])control.disabled=false;
    const options={preset:'preset',range:'range',previews:'previews',basicPreviews:'basicPreviews',timezone:'timezone',
      'host-url-default':'hostUrlDefault','source-url-default':'sourceUrlDefault'};
    const names=Object.keys(options),fields=names.map(id=>$('[data-'+id+']'));
    stageSettingsFields(section,fields,{label:'Save History display',read:async()=>names.map(id=>String(service.preferences[options[id]]??'collapsed')),
      async write(changes){
        const patch=Object.fromEntries(changes.map(({index,value})=>[options[names[index]],value]));
        if(Object.hasOwn(patch,'timezone'))try{new Intl.DateTimeFormat('en',{timeZone:patch.timezone});}
        catch{throw Error('Enter a valid IANA timezone.');}
        await service.update(patch);
      }
    });
    $('[data-restore-previews]').onclick=()=>{
      const field=$('[data-previews]');field.value=queueDefaults.previews;field.dispatchEvent(new Event('change'));
    };
  }).catch(()=>{feedback.textContent='History storage is unavailable.';});

}


export function mountQueueSettings(parent,service){
  const section=document.createElement('section');
  section.className='card queue-settings';
  section.innerHTML=`<h2>Queue</h2>
    <label>Automatic job cleanup <select data-normal>
      <option value="default">Delete jobs after ${queueRetentionDefaults.normalMinutes} minutes</option>
      <option value="never">Never delete</option>
      <option value="custom">Delete after custom minutes</option>
    </select></label>
    <label data-normal-field hidden>Minutes <input type="number" min="1" step="1" required></label>
    <label>Never automatically remove errors <select data-errors><option value="no">No</option><option value="yes">Yes</option></select></label>
    <label data-error-field>Error retention minutes <input type="number" min="1" step="1" required></label>
    <p role="status"></p>`;
  parent.append(section);
  const $=query=>section.querySelector(query);
  const normal=$('[data-normal]'),errors=$('[data-errors]'),normalField=$('[data-normal-field]'),
    errorField=$('[data-error-field]'),normalMinutes=normalField.querySelector('input'),errorMinutes=errorField.querySelector('input'),
    feedback=$('[role=status]');
  let policy;
  function paint(){
    normal.value=policy.normalMinutes===null?'never':policy.normalMinutes===queueRetentionDefaults.normalMinutes?'default':'custom';
    errors.value=policy.keepErrors?'yes':'no';
    normalField.hidden=normal.value!=='custom';
    errorField.hidden=policy.keepErrors;
    normalMinutes.value=policy.normalMinutes??queueRetentionDefaults.normalMinutes;
    errorMinutes.value=policy.errorMinutes;
  }
  const fields=[normal,errors,normalMinutes,errorMinutes];
  for(const field of fields)field.disabled=true;
  void service.store.queuePolicy().then(value=>{
    policy=value;paint();
    for(const field of fields)field.disabled=false;
    stageSettingsFields(section,fields,{status:feedback,label:'Save Queue retention',
      valid:()=> (normal.value!=='custom'||normalMinutes.checkValidity())&&(errors.value==='yes'||errorMinutes.checkValidity()),
      preview(){
        normalField.hidden=normal.value!=='custom';errorField.hidden=errors.value==='yes';
      },
      async read(){
        const latest=await service.store.queuePolicy();
        return [latest.normalMinutes===null?'never':latest.normalMinutes===queueRetentionDefaults.normalMinutes?'default':'custom',
          latest.keepErrors?'yes':'no',String(latest.normalMinutes??queueRetentionDefaults.normalMinutes),String(latest.errorMinutes)];
      },
      async write(changes){
        const next=await service.store.queuePolicy();
        if(changes.some(({index})=>index===0||index===2))next.normalMinutes=normal.value==='never'?null:
          normal.value==='custom'?normalMinutes.valueAsNumber:queueRetentionDefaults.normalMinutes;
        if(changes.some(({index})=>index===1))next.keepErrors=errors.value==='yes';
        if(changes.some(({index})=>index===3))next.errorMinutes=errorMinutes.valueAsNumber;
        policy=await service.store.setQueuePolicy(next);
        try{
          if(policy.normalMinutes===null&&policy.keepErrors)await chrome.alarms.clear(QUEUE_CLEANUP_ALARM);
          else await chrome.alarms.create(QUEUE_CLEANUP_ALARM,{periodInMinutes:1});
        }catch{throw Error('Queue policy saved. Chrome did not verify the cleanup schedule. Press Save to retry.');}
        paint();
      }
    });
  }).catch(()=>{feedback.textContent='Queue settings are unavailable.';});
}
