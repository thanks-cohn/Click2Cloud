import {localDownloadsChannel} from '../src/chrome/local-save-downloads.mjs';

const statusNames = {preparing:'Preparing',dispatching:'Waiting for Chrome',pending:'Downloading',
 complete:'Completed',failed:'Failed',interrupted:'Interrupted',canceled:'Canceled',unconfirmed:'Unconfirmed'};
const sourceNames = {image:'Image',link:'Link',audio:'Audio',video:'Video',screenshot:'Screenshot'};

export function createDownloadsPage(runtime) {
 let mounted;
 function mount(parent) {
  const section=document.createElement('section');
  section.className='page';
  section.innerHTML='<h1>Downloads</h1><div data-local-downloads></div><p role="status" data-download-status></p><nav class="screenshot-pagination" aria-label="Downloads pages" hidden><button type="button" data-previous>Previous</button><span data-page></span><button type="button" data-next>Next</button></nav>';
  parent.replaceChildren(section);
  const listing=section.querySelector('[data-local-downloads]'), status=section.querySelector('[data-download-status]');
  const pages=section.querySelector('nav'), previous=section.querySelector('[data-previous]'), next=section.querySelector('[data-next]');
  let page=1, request=0, scheduled=false;
  const format=new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short'});
  function card(row) {
   const entry=document.createElement('article'), title=document.createElement('strong'), details=document.createElement('p');
   entry.className='card';
   entry.dataset.localDownload=row.id;
   title.className='wrap-text';
   title.textContent=row.filename;
   details.className='muted';
   details.textContent=[statusNames[row.state]??'Unconfirmed',sourceNames[row.sourceType]??'Download',format.format(row.createdAt)].join(' · ');
   entry.append(title,details);
   if(row.lastLocation){
    const location=document.createElement('small');
    location.className='wrap-text';
    location.textContent='Last known location · '+row.lastLocation;
    entry.append(location);
   }
   return entry;
  }
  async function load(wanted) {
   const revision=++request;
   try {
    const result=await runtime.sendMessage({channel:localDownloadsChannel,method:'list',page:wanted});
    if(!result?.ok)throw Error(result?.code);
    if(revision!==request||!section.isConnected)return;
    const data=result.data;
    page=data.page;
    listing.replaceChildren(...data.rows.map(card));
    status.textContent=data.total?'':'No ReDown downloads yet.';
    pages.hidden=data.pages===1;
    previous.disabled=page===1;
    next.disabled=page===data.pages;
    section.querySelector('[data-page]').textContent='Page '+page+' of '+data.pages;
   }catch{
    if(revision===request&&section.isConnected)status.textContent='Downloads are unavailable. Reopen this tab to try again.';
   }
  }
  previous.onclick=()=>void load(page-1);
  next.onclick=()=>void load(page+1);
  mounted=()=>{
   if(scheduled||!section.isConnected)return;
   scheduled=true;
   requestAnimationFrame(()=>{scheduled=false;if(section.isConnected)void load(page);});
  };
  status.textContent='Loading downloads…';
  void load(1);
 }
 return {mount,refresh:()=>mounted?.()};
}
