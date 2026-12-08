import {uploadBatchJournal} from '../src/chrome/local-upload-files.mjs';
import {withUploadReceipt} from './explorer-upload.mjs';
import {VISIBILITY_MS} from '../src/queue/store.mjs';
import {historyOrnamentPattern,createHistoryOrnament} from './history-card-ornament.mjs';
import {historyCalendar,historyInterval} from '../src/queue/calendar.mjs';
import {createHistoryCards,historyLocation,providerName,queueStatus} from './history-v2-cards.mjs';

const jobBatch=10;
const element=(tag,text)=>Object.assign(document.createElement(tag),text==null?{}:{textContent:text});


const svg=parts=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${parts}</svg>`;
const icons={image:svg('<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m4 18 6-6 4 4 3-3 4 5"/>'),video:svg('<rect x="3" y="4" width="18" height="16" rx="3"/><path d="m10 8 6 4-6 4z"/>'),archive:svg('<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M10 3h4v9h-4zM10 16h4"/>'),folder:svg('<path d="M3 5h6l3 3h9v12H3z"/>'),check:svg('<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>'),alert:svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v6m0 4h.01"/>'),clock:svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>'),file:svg('<path d="M5 3h9l5 5v13H5zM14 3v5h5M8 13h8m-8 4h6"/>'),close:svg('<path d="m6 6 12 12M18 6 6 18"/>')};

function queueFileIcon(filename=''){
 if(/\.(avif|gif|jpe?g|png|webp|svg)$/i.test(filename))return icons.image;
 if(/\.(mp4|m4v|webm)$/i.test(filename))return icons.video;
 if(/\.(zip|gz|tar|rar|7z)$/i.test(filename))return icons.archive;
 return icons.file;
}
function queueIcon(name,markup){
 const icon=element('span');
 icon.className='onyx-queue-icon '+name;
 icon.setAttribute('aria-hidden','true');
 icon.innerHTML=markup;
 return icon;
}

export function mountLiveJobs(parent,{service,openRemotes,inspectReceipt,screenshotRequest,signal}) {
  const root=element('section');
  root.className='card queue-jobs';
  root.innerHTML='<div class="queue-actions"><button type="button" data-clear-all>Clear All</button><button type="button" data-cancel-all>Cancel All</button></div><p data-job-counts role="status"></p><div class="onyx-queue-metrics" aria-hidden="true" hidden></div><div data-job-empty hidden>'+icons.check+'<strong>Queue Clear</strong>No pending transfers.'+ '</div><p data-job-warning role="status"></p><button data-job-resync type="button" hidden>Retry receipt sync</button>'+
    '<div class="queue-job-window" tabindex="0" aria-label="Live jobs"><div data-job-padding-top></div><div data-job-items></div><div data-job-padding-bottom></div></div>';
  parent.append(root);
  const counts=root.querySelector('[data-job-counts]'),warning=root.querySelector('[data-job-warning]');
  const scroll=root.querySelector('.queue-job-window'),list=root.querySelector('[data-job-items]');
  const outer=parent.closest('#main');
  const usesShelfScroll=()=>!!outer&&document.documentElement.dataset.aesthetic==='onyx'&&outer.closest('#shell')?.dataset.view==='queue';
  function scrollPosition(){
    if(!usesShelfScroll())return scroll.scrollTop;
    return Math.max(0,outer.getBoundingClientRect().top+outer.clientTop-scroll.getBoundingClientRect().top);
  }
  function resetScroll(){
    if(usesShelfScroll())outer.scrollTop=0;
    else scroll.scrollTop=0;
  }
  const metrics=root.querySelector('.onyx-queue-metrics');
  const metricNodes=['Working','Waiting','Attention','Finished'].map(label=>{
    const item=element('div');item.dataset.metric=label.toLowerCase();
    const number=element('strong','—');item.append(number,element('span',label));metrics.append(item);return number;
  });
  const top=root.querySelector('[data-job-padding-top]'), bottom=root.querySelector('[data-job-padding-bottom]');
  const resync=root.querySelector('[data-job-resync]');
  resync.onclick=async()=>{
    resync.disabled=true;
    try{await service.refresh({force:true});await refresh();}
    finally{resync.disabled=false;}
  };
  const cancelAll=root.querySelector('[data-cancel-all]'),clearAll=root.querySelector('[data-clear-all]');
  async function control(button,action,job){
    if(button.disabled)return;
    button.disabled=true;
    try{
      const data=await service.control(action,job);
      warning.textContent=action==='cancel-all'?(data?.results?.length?'Stop requested for cancellable saves. Final writes and captures may still complete.':
        'No cancellable saves found. Final writes and captures may still complete.'):
        data?.state==='unsupported'?'This save is past its cancellation point. Wait for verification.':
        action==='cancel'?'Cancellation requested.':
        action==='reconcile-upload'?(data?.state==='verified'?'Uploaded file verified.':
          'Upload still unconfirmed. Check its destination before selecting the file again.') : '';
    }catch{
      warning.textContent=action==='retry'?'Retry unavailable. Check the original source and account in Remotes.':
        'Could not complete this Queue action. Check the job before trying again.';
    }finally{
      button.disabled=false;
      await refresh();
    }
  }
  cancelAll.onclick=()=>void control(cancelAll,'cancel-all');
  clearAll.onclick=()=>void control(clearAll,'clear');
  let revision=0;
  const rendered=new Map();
  async function refresh(){
    const rowHeight=usesShelfScroll()?115:82;
    const ticket=++revision, position=scrollPosition(), offset=Math.max(0,(Math.floor(position/(rowHeight*jobBatch))-1)*jobBatch);
    const limit=usesShelfScroll()?Math.max(jobBatch*3,(Math.ceil(outer.clientHeight/(rowHeight*jobBatch))+2)*jobBatch):
      offset===0&&position<rowHeight*3?jobBatch:jobBatch*3;
    try{
      const result=await service.store.jobs({offset,limit});
      if(signal.aborted||ticket!==revision)return;
      if(offset>=result.total&&position>0){
        resetScroll();
        return void refresh();
      }
      resync.hidden=!service.accountingPending;

      counts.textContent=result.total?`Working ${result.working} · Waiting ${result.waiting} · Needs attention ${result.attention} · Finished ${result.finished}`:'No jobs';
      [result.working,result.waiting,result.attention,result.finished].forEach((count,index)=>{metricNodes[index].textContent=String(count);});
      metrics.hidden=false;
      root.querySelector('[data-job-empty]').hidden=!!result.total;
      scroll.hidden=!result.total;
      top.style.height=(offset*rowHeight)+'px';
      bottom.style.height=(Math.max(0,result.total-offset-result.items.length)*rowHeight)+'px';
      const current=new Set(result.items.map(job=>job.recordId));
      for(const [id,node] of rendered)if(!current.has(id)){node.remove();rendered.delete(id);}
      for(const [index,job] of result.items.entries()){
        let row=rendered.get(job.recordId);
        const version=JSON.stringify([job.updatedAt,job.status,job.filename,job.code,job.progress,job.bytes,job.cancellable,job.retryable,job.retryExpiresAt>Date.now()]);
        if(!row||row.dataset.version!==version){
          const focus=row?.contains(document.activeElement)?document.activeElement.className:null;
          const next=renderJob(job);
          next.dataset.version=version;
          row?.replaceWith(next);
          if(focus==='queue-dismiss')next.querySelector('.queue-dismiss:not(:disabled)')?.focus({preventScroll:true});
          row=next;
          rendered.set(job.recordId,row);
        }
        if(list.children[index]!==row)list.insertBefore(row,list.children[index]??null);
      }
    }catch{
      if(!signal.aborted){warning.textContent='Live Jobs storage is unavailable. Saving can continue independently.';}
    }
  }
  function renderJob(job){
    const row=element('article');row.className='queue-job';row.dataset.queueState=job.status;
    const heading=element('div'), title=element('strong',job.filename??'N/A');
    heading.className='queue-job-heading';
    title.title=job.filename??'';
    heading.append(title);
    const location=element('small',providerName(job.provider)+' · '+historyLocation(job.destination));
    location.className='queue-legacy-location';
    const provider=element('small',providerName(job.provider));
    provider.className='onyx-queue-provider';
    const path=element('div');
    path.className='onyx-queue-path';
    const destination=element('small',historyLocation(job.destination));
    destination.title=destination.textContent;
    path.append(queueIcon('onyx-queue-folder',icons.folder),destination);
    location.title=location.textContent;
    const state=element('div'), status=element('span',job.status==='verified'?'Completed':queueStatus(job.status));
    state.className='queue-job-state';
    status.className='queue-badge';status.dataset.outcome=job.status;
    const time=job.requestedAt?new Date(job.requestedAt).toLocaleTimeString():'N/A';
    status.title=job.code??'';
    const statusIcon=job.status==='verified'?icons.check:
      ['waiting','needs-login'].includes(job.status)?icons.clock:
      ['failed','blocked','uncertain'].includes(job.status)?icons.alert:null;
    if(statusIcon)status.prepend(queueIcon('onyx-queue-status',statusIcon));
    const stamp=element('small',time);
    stamp.className='queue-job-time';
    state.append(status,stamp);
    row.append(queueIcon('onyx-queue-file',queueFileIcon(job.filename)),heading,provider,location,path,state);
    const actions=element('div');actions.className='queue-actions';
    if(job.rank===0&&job.status!=='cancelling'){
      const progress=element('progress');progress.max=100;
      if(Number.isFinite(job.progress)&&job.progress>=0&&job.progress<=100)progress.value=job.progress;
      progress.setAttribute('aria-label',job.filename??'Save progress');
      actions.append(progress);
      if(job.bytes>0)actions.append(element('small',job.bytes.toLocaleString()+' bytes'));
    }
    const button=(label,click,parent=actions)=>{
      const b=element('button',label);
      b.type='button';
      b.onclick=()=>void Promise.resolve().then(()=>click(b)).catch(()=>{
        warning.textContent='This action is unavailable. Review the save in Remotes or History.';
      });
      parent.append(b);
      return b;
    };
    if(job.status==='uncertain'&&job.saveMode==='local-upload')button('Check receipt',b=>control(b,'reconcile-upload',job));
    else if(job.status==='uncertain'&&job.sourceApi==='r2'&&job.destination?.bucket)button('Check receipt',async()=>{
      const result=await inspectReceipt(job.sourceRecordId);
      warning.textContent=result.reconciliation?.state==='verified'?'Saved file verified.':'Save still unconfirmed. Check Remotes before starting another save.';
      if(result.reconciliation?.state==='verified')await service.refresh({force:true});
    });
    if(job.kind==='screenshot'&&job.deliveryId&&job.status==='uncertain')button('Check receipt',async b=>{
      b.disabled=true;
      try{
        const result=await screenshotRequest('reconcile',{operationId:job.sourceRecordId});
        warning.textContent=result.state==='confirmed'?'Screenshot files verified.':
         result.code==='SCREENSHOT_EVIDENCE_UNAVAILABLE'?'The original publication could not be proven.':'Some screenshot files remain unconfirmed.';
      }finally{b.disabled=false;}
    });
    if(['needs-login','waiting'].includes(job.status))button('Remotes',openRemotes);
    if(job.terminal&&job.retryExpiresAt>Date.now()&&(
        ['cancelled','failed'].includes(job.status)&&job.retryable||
        job.kind==='screenshot'&&job.recoverable&&['failed','blocked','uncertain'].includes(job.status)))
      button('Retry',b=>control(b,'retry',job));
    const close=button('×',b=>control(b,job.terminal?'dismiss':'cancel',job),heading);
    close.className='queue-dismiss';
    close.firstChild.replaceWith(Object.assign(element('span','×'),{className:'queue-legacy-close'}));
    close.append(queueIcon('onyx-queue-close',icons.close));
    close.disabled=!job.terminal&&!job.cancellable;
    close.title=job.terminal?'Dismiss job':job.status==='cancelling'?'Cancelling…':
      job.cancellable?'Cancel job':'Cancellation unavailable at this stage';
    close.setAttribute('aria-label',close.title+' '+(job.filename??'save'));
    if(actions.childElementCount)row.append(actions);
    return row;
  }
  let frame;
  const schedule=()=>{
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(()=>void refresh());
  };
  scroll.addEventListener('scroll',()=>{if(!usesShelfScroll())schedule();},{signal});
  outer?.addEventListener('scroll',()=>{if(usesShelfScroll())schedule();},{signal});
  const appearance=new MutationObserver(schedule);
  appearance.observe(document.documentElement,{attributeFilter:['data-aesthetic']});
  const viewport=new ResizeObserver(()=>{if(usesShelfScroll())schedule();});
  if(outer)viewport.observe(outer);
  signal.addEventListener('abort',()=>{cancelAnimationFrame(frame);appearance.disconnect();viewport.disconnect();},{once:true});
  void refresh();
  return {refresh};
}

export function mountHistoryV2(parent,{service,api,screenshotRequest,goTo,canRead,playMedia,loadingVisual,revealPreference,signal,metadataPreference,rename,renameError,state={page:1}}) {
  const root=element('section');
  root.className='card queue-archive';
  root.innerHTML='<label class="queue-search"><span class="queue-search-label">Find saved files</span><input data-history-find type="search" placeholder="Filename or site:example.com"></label>'+
    '<p role="status" data-history-notice></p><div data-history-records></div>'+
    '<p class="queue-single-page" hidden>Page 1 of 1</p>'+
    '<form class="queue-pager" aria-label="History pages" hidden><button type="button" data-first aria-label="First page" title="First page">«</button>'+
    '<button type="button" data-prev aria-label="Previous page" title="Previous page">‹</button><label><span>Page</span><input type="number" min="1" step="1" required inputmode="numeric"></label>'+
    '<span data-pages></span><button type="button" data-next aria-label="Next page" title="Next page">›</button>'+
    '<button type="button" data-last aria-label="Last page" title="Last page">»</button><button type="submit" class="sr-only">Go to page</button></form>';
  parent.append(root);
  const list=root.querySelector('[data-history-records]'),notice=root.querySelector('[data-history-notice]');
  const form=root.querySelector('form'),input=form.querySelector('input'),find=root.querySelector('[data-history-find]');
  const singlePage=root.querySelector('.queue-single-page');
  const pageCount=form.querySelector('[data-pages]');
  let page=state.page??1, pages=1, total=0, generation=0, cardScope, cards, lastSignature, debounce, reading, editingPage=false;
  const unsubscribe=metadataPreference?.subscribe(value=>cards?.setVisibility(value));
  const groupState=new Map(), cardDisclosures=new Map(), receiptFeedback=new Map();
  const main=parent.closest('#main');
  const footer=main?.parentElement.querySelector(':scope > #manage-slot');
  const onyx=()=>document.documentElement.dataset.aesthetic==='onyx';
  function paintPager(){
    if(!editingPage)input.value=onyx()?String(page).padStart(2,'0'):String(page);
    form.hidden=pages<=1&&(!onyx()||!total);
    singlePage.hidden=onyx()||pages>1||!total;
  }
  footer?.prepend(singlePage,form);
  const theme=new MutationObserver(paintPager);
  theme.observe(document.documentElement,{attributeFilter:['data-aesthetic']});
  signal.addEventListener('abort',()=>{theme.disconnect();form.remove();singlePage.remove();},{once:true});
  const urlDisclosures=state.urlDisclosures??=new Map();
  list.addEventListener('click',event=>{
    const summary=event.target.closest('summary');
    const detail=summary?.parentElement, field=detail?.dataset.historyUrl;
    if(!field||event.defaultPrevented)return;
    const id=detail.closest('[data-record-id]').dataset.recordId;
    const remembered=urlDisclosures.get(id)??{};
    urlDisclosures.delete(id);
    urlDisclosures.set(id,{...remembered,[field]:!detail.open});
    if(urlDisclosures.size>200)urlDisclosures.delete(urlDisclosures.keys().next().value);
  });
  find.value=state.query??'';
  function render(items,prefs){
    for(const group of list.querySelectorAll('[data-calendar-group]')){
      groupState.set(group.dataset.calendarGroup,group.open);
      if(groupState.size>200)groupState.delete(groupState.keys().next().value);
    }
    for(const row of list.querySelectorAll('[data-record-id]')){
      cardDisclosures.set(row.dataset.recordId,new Map([...row.querySelectorAll('details:not([data-history-url])')].map(detail=>[detail.querySelector('summary')?.textContent,detail.open])));
      if(cardDisclosures.size>200)cardDisclosures.delete(cardDisclosures.keys().next().value);
    }
    cardScope?.abort();
    cardScope=new AbortController();
    cards=createHistoryCards({api,screenshotRequest,goTo,canRead,playMedia,loadingVisual,revealPreference,signal:cardScope.signal,
      selectFolderRepresentative:(id,operation)=>service.store.selectFolderRepresentative(id,operation),
      preferences:prefs,isFirstPage:page===1,scrollArea:main,anchorContent:list,visibility:metadataPreference?.value,rename,renameError,receiptFeedback,onGalleryClosed:()=>void refresh({force:true})});
    const groups=new Map(), contents=document.createDocumentFragment();
    let previousOrnament;
    for(const row of items){
      let parent=contents;
      for(const [key,label] of historyCalendar(row.terminalAt??row.requestedAt,prefs.timezone)){
        let group=groups.get(key);
        if(!group){
          group=element('details');
          group.className='queue-calendar';
          group.dataset.calendarGroup=key;
          group.open=groupState.get(key)??true;
          group.append(element('summary',label));
          groups.set(key,group);
          parent.append(group);
        }
        parent=group;
      }
      const card=cards.render(row), previous=cardDisclosures.get(row.recordId);
      const ornament=historyOrnamentPattern(row.recordId,previousOrnament);
      previousOrnament=ornament;
      card.insertBefore(createHistoryOrnament(document,ornament),card.querySelector(':scope > .history-urls'));
      if(previous)[...card.querySelectorAll('details')].forEach(detail=>{
        const title=detail.querySelector('summary')?.textContent;
        if(previous.has(title))detail.open=previous.get(title);
      });
      const urls=urlDisclosures.get(row.recordId);
      if(urls)for(const detail of card.querySelectorAll('[data-history-url]')){
        const open=urls[detail.dataset.historyUrl];
        if(open!==undefined)detail.open=open;
      }
      parent.append(card);
    }
    list.replaceChildren(contents);
  }
  async function refresh({force=false}={}){
    if(cards?.previewOpen||list.querySelector('input:not([type=range]):focus'))return;
    if(!force&&(debounce||input===document.activeElement))return;
    const ticket=++generation;
    reading?.abort();
    reading=new AbortController();
    const requestSignal=reading.signal;
    try{
      await service.ready;
      await metadataPreference?.ready;
      if(signal.aborted||ticket!==generation)return;
      const prefs=service.preferences, query=find.value.trim().toLowerCase();
      const range=historyInterval(prefs);
      const rangeKey=JSON.stringify([range,prefs.timer]);
      if(state.rangeKey!==undefined&&state.rangeKey!==rangeKey)page=1;
      state.rangeKey=rangeKey;
      if(prefs.timer!=='off')range.from=Math.max(range.from??0,Date.now()-VISIBILITY_MS);
      const result=await service.store.page({page,...range,query,signal:requestSignal});
      if(signal.aborted||ticket!==generation||cards?.previewOpen||list.querySelector('input:not([type=range]):focus'))return;
      find.removeAttribute('aria-invalid');
      list.hidden=false;
      page=state.page=result.page;pages=result.pages;total=result.total;state.query=find.value;
      const text=result.total?result.total.toLocaleString()+(result.total===1?' result':' results'):
        query&&!result.rangeEmpty?'No saved files match your search.':'No saves in this display range.';
      const timer=prefs.timer==='off'?'':' · 15-minute '+(prefs.timer==='delete'?'Delete':'Hide');
      notice.textContent=text+timer+(service.accountingPending?' · Some receipts are awaiting reconciliation.':'');
      paintPager();
      input.max=String(pages);
      const formattedPages=pages.toLocaleString();
      pageCount.textContent='/ '+formattedPages;
      pageCount.dataset.total=formattedPages;
      form.querySelector('[data-first]').disabled=form.querySelector('[data-prev]').disabled=page<=1;
      form.querySelector('[data-last]').disabled=form.querySelector('[data-next]').disabled=page>=pages;
      const signature=JSON.stringify([prefs,page,result.items.map(row=>[row.recordId,row.updatedAt,row.status,canRead(row)])]);
      if(lastSignature!==signature){
        render(result.items,prefs);
        lastSignature=signature;
      }
    }catch(error){
      if(signal.aborted||requestSignal.aborted||ticket!==generation)return;
      if(error.code==='HISTORY_INVALID_SITE_QUERY'){
        find.setAttribute('aria-invalid','true');
        cardScope?.abort();cards=undefined;lastSignature=undefined;list.replaceChildren();
        page=state.page=pages=1;total=0;paintPager();
        notice.textContent=error.message;
      }else notice.textContent='History is unavailable. Live Jobs and saving can continue.';
    }
  }
  const select=newPage=>{editingPage=false;page=newPage;void refresh({force:true});};
  form.onsubmit=event=>{event.preventDefault();if(input.reportValidity())select(input.valueAsNumber);};
  input.oninput=()=>{editingPage=true;};
  input.onchange=()=>{if(input.checkValidity())select(input.valueAsNumber);};
  input.onblur=()=>{if(!input.checkValidity()){editingPage=false;input.value=onyx()?String(page).padStart(2,'0'):String(page);}};
  form.querySelector('[data-first]').onclick=()=>select(1);
  form.querySelector('[data-prev]').onclick=()=>select(page-1);
  form.querySelector('[data-next]').onclick=()=>select(page+1);
  form.querySelector('[data-last]').onclick=()=>select(pages);
  find.oninput=()=>{
    state.query=find.value;page=state.page=pages=1;total=0;
    reading?.abort();generation++;
    list.hidden=form.hidden=singlePage.hidden=true;
    find.removeAttribute('aria-invalid');
    notice.textContent='Searching…';
    clearTimeout(debounce);debounce=setTimeout(()=>{debounce=undefined;select(1);},300);
  };
  signal.addEventListener('abort',()=>{unsubscribe?.();reading?.abort();cardScope?.abort();clearTimeout(debounce);},{once:true});
  void refresh({force:true});
  return {refresh,invalidatePreviewAccess:(...args)=>cards?.invalidatePreviewAccess(...args)};
}

function mountUploadReceipts(parent,{signal,resumeUpload}){
  if(!resumeUpload)return;
  const section=element('details');section.className='card';
  const summary=element('summary','Upload receipts');
  const feedback=element('p');feedback.setAttribute('role','status');
  const list=element('div');
  const more=element('button','Load older upload receipts');
  more.type='button';more.hidden=true;
  section.append(summary,feedback,list,more);parent.append(section);
  let before,reading=false;
  async function load(append=false){
    if(reading)return;
    reading=true;more.disabled=true;
    try{
      const page=await uploadBatchJournal.receiptPage(append?before:undefined);
      if(signal.aborted)return;
      if(!append)list.replaceChildren();
      for(const batch of page.items)list.append(render(batch));
      before=page.before;more.hidden=!before;
      feedback.textContent=list.childElementCount?'':'No upload receipts recorded.';
    }catch{if(!signal.aborted)feedback.textContent='Upload receipts are unavailable. Reopen this section to retry.';}
    finally{reading=false;more.disabled=false;}
  }
  function render(batch){
    const row=element('article');
    const title=element('strong',batch.target.bucketName+'/'+batch.target.prefix);
    const state=element('p',batch.counts.verified+' of '+batch.total+' files verified · '+batch.phase);
    row.append(title,state);
    function action(label,run){
      const button=element('button',label);button.type='button';
      button.onclick=async()=>{
        if(button.disabled)return;
        button.disabled=true;
        try{await run();}
        catch(error){if(!signal.aborted)feedback.textContent=error.message;}
        finally{button.disabled=false;}
      };
      row.append(button);
    }
    action('Inspect upload receipt',async()=>{
      const receipt=await withUploadReceipt(chrome.runtime,batch,'inspect');
      if(!signal.aborted)state.textContent=receipt.counts.verified+' of '+receipt.expectedCount+' files verified · '+receipt.status+
        (receipt.code?' · '+receipt.code:'');
    });
    action('Download upload receipt',async()=>{
      await withUploadReceipt(chrome.runtime,batch,'download');
      if(!signal.aborted)feedback.textContent='Upload receipt download requested.';
    });
    if(batch.phase==='paused'){
      if(batch.activeIndex!==null)action('Check upload receipt',async()=>{
        await withUploadReceipt(chrome.runtime,batch,'check');
        if(!signal.aborted)await load();
      });
      else action('Resume upload in Explorer',()=>resumeUpload(batch));
    }
    return row;
  }
  section.ontoggle=()=>{if(section.open)void load();};
  more.onclick=()=>void load(true);
}

export function createQueuePage(options) {
  let scope;
  function stop(){scope?.abort();}
  function mount(main){
    stop();
    scope=new AbortController();
    const {signal}=scope;
    const page=element('section');page.className='page queue-page';page.append(element('h1','Queue'));
    main.replaceChildren(page);
    mountUploadReceipts(page,{...options,signal});
    const jobs=mountLiveJobs(page,{...options,signal});

    let update;
    const refresh=()=>{
      if(signal.aborted)return;
      clearTimeout(update);
      update=setTimeout(()=>{void jobs.refresh();},120);
    };
    const onMessage=(message,sender)=>{
      if(sender?.id===chrome.runtime.id&&['queue-history-changed','queue-history-accounting-pending','connection-changed'].includes(message?.channel))refresh();
    };
    chrome.runtime.onMessage.addListener(onMessage);
    const tick=setInterval(refresh,15000);
    signal.addEventListener('abort',()=>{
      chrome.runtime.onMessage.removeListener(onMessage);
      clearTimeout(update);clearInterval(tick);
    },{once:true});
    void options.service.store.maintainJobs().then(refresh).catch(()=>{});
    void options.service.refresh().then(refresh);
  }
  return {mount,stop};
}

export function createHistoryArchive(options) {
  let scope,history;
  const state={page:1};
  function stop(){scope?.abort();history=null;}
  function mount(main){
    stop();
    scope=new AbortController();
    const {signal}=scope;
    const page=element('section');
    page.className='page queue-page';
    page.append(element('h1','History'));
    main.replaceChildren(page);
    history=mountHistoryV2(page,{...options,signal,state});
    let pending;
    const schedule=()=>{
      clearTimeout(pending);
      pending=setTimeout(()=>void history.refresh(),120);
    };
    const onMessage=(message,sender)=>{
      if(sender?.id===chrome.runtime.id&&['queue-history-changed','queue-history-accounting-pending','connection-changed'].includes(message?.channel))schedule();
    };
    chrome.runtime.onMessage.addListener(onMessage);
    const tick=setInterval(()=>{if(options.service.preferences.timer!=='off')schedule();},15000);
    signal.addEventListener('abort',()=>{
      chrome.runtime.onMessage.removeListener(onMessage);
      clearInterval(tick);
      clearTimeout(pending);
    },{once:true});
    void options.service.refresh().then(schedule);
  }
  return {mount,stop,invalidatePreviewAccess:(...args)=>history?.invalidatePreviewAccess(...args)};
}
