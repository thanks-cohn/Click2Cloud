import {previewRange} from '../src/explorer/image-preview.mjs';
import {objectETag} from '../src/explorer/file-api.mjs';
import {getDocument,PDFDataRangeTransport,PDFWorker} from '../src/explorer/vendor/pdfjs/pdf.min.mjs';

const chunkLength=64*1024;
const byteLimit=2*1024*1024;
const pageLimit=64;
const canvasLimit=2*1024*1024;
const zooms=[75,100,125,150,200];
const workerURL=new URL('../src/explorer/vendor/pdfjs/pdf.worker.min.mjs',import.meta.url);
const failure=code=>Object.assign(Error(code),{code});

function bounded(operation,signal,ms){
 return new Promise((resolve,reject)=>{
  const complete=callback=>value=>{
   clearTimeout(timer);
   signal.removeEventListener('abort',abort);
   callback(value);
  };
  const rejected=complete(reject),abort=()=>rejected(signal.reason);
  const timer=setTimeout(()=>rejected(failure('PDF_PREVIEW_TIMEOUT')),ms);
  signal.addEventListener('abort',abort,{once:true});
  if(signal.aborted)abort();
  operation.then(complete(resolve),rejected);
 });
}

export async function mountPdfPreview({root,state,read,source,entry,signal,onReady,onError}){
 const controller=new AbortController(),active=controller.signal;
 const scroll=root.querySelector('.pdf-scroll'),zoomButtons=[...root.querySelectorAll('button')];
 const readout=root.querySelector('output');
 const pages=[];
 let worker,port,task,resize,render,frame=0,rendering=false,revision=0,zoomIndex=1,fitWidth=0;
 const stop=()=>{
  if(active.aborted)return;
  controller.abort();
  signal.removeEventListener('abort',stop);
  resize?.disconnect();
  cancelAnimationFrame(frame);
  render?.cancel();
  if(task)void task.destroy().catch(()=>{});
  worker?.destroy();
  port?.terminate();
  scroll.querySelectorAll('canvas').forEach(canvas=>{canvas.width=0;canvas.height=0;});
  scroll.replaceChildren();
  root.hidden=true;
 };
 const fail=error=>{
  if(active.aborted)return;
  stop();
  onError(error);
 };
 signal.addEventListener('abort',stop,{once:true});
 if(signal.aborted){stop();return;}
 try{
  if(entry.size>byteLimit)throw failure('PDF_SIZE_LIMIT');
  const readRange=async(offset,length,etag,total)=>{
   active.throwIfAborted();
   const result=await read({source,key:entry.key,offset,length,...(etag?{etag}:{})},active);
   active.throwIfAborted();
   return previewRange(result,offset,{length,etag,total,knownSize:entry.size});
  };
  const open=async()=>{
   const initial=await readRange(0,chunkLength,entry.etag?objectETag(entry.etag):undefined);
   if(initial.total>byteLimit)throw failure('PDF_SIZE_LIMIT');
   if(!initial.total)throw failure('PDF_INVALID');
   let queue=Promise.resolve(),readBudget=2*byteLimit,readsRemaining=64;
   class Ranges extends PDFDataRangeTransport {
    constructor(){super(initial.total,initial.bytes,true);}
    requestDataRange(begin,end){
     queue=queue.then(async()=>{
      active.throwIfAborted();
      if(!Number.isSafeInteger(begin)||!Number.isSafeInteger(end)||begin<0||end>initial.total||
         end<=begin||end-begin>readBudget)throw failure('PDF_RANGE_LIMIT');
      readBudget-=end-begin;
      const data=new Uint8Array(end-begin);
      for(let offset=begin;offset<end;offset+=chunkLength){
       if(readsRemaining--<=0)throw failure('PDF_RANGE_LIMIT');
       const next=await readRange(offset,Math.min(chunkLength,end-offset),initial.etag,initial.total);
       data.set(next.bytes,offset-begin);
      }
      this.onDataRange(begin,data);
     }).catch(fail);
    }
   }
   // The display module lives in the Shelf. Use an explicit local worker and
   // fail closed if Chromium blocks it, with no PDF.js main-thread fallback.
   port=new Worker(workerURL,{type:'module'});
   port.addEventListener('error',()=>fail(failure('PDF_WORKER_UNAVAILABLE')),{once:true,signal:active});
   worker=PDFWorker.create({port,verbosity:0});
   task=getDocument({worker,range:new Ranges(),rangeChunkSize:chunkLength,disableAutoFetch:true,disableStream:true,
    enableXfa:false,useWorkerFetch:false,useWasm:false,disableFontFace:true,useSystemFonts:false,
    maxImageSize:8*1024*1024,canvasMaxAreaInBytes:32*1024*1024,stopAtErrors:true,verbosity:0});
   const pdf=await task.promise;
   if(pdf.numPages<1||pdf.numPages>pageLimit)throw failure('PDF_PAGE_LIMIT');
   const {info}=await pdf.getMetadata();
   if(pdf.isPureXfa||info.IsXFAPresent||info.IsAcroFormPresent)throw failure('PDF_UNSUPPORTED_FORM');
   for(let number=1;number<=pdf.numPages;number++){
    active.throwIfAborted();
    const page=await pdf.getPage(number);
    const {width,height}=page.getViewport({scale:1});
    if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0||
       width>4096||height>4096||Math.max(width/height,height/width)>20)
     throw failure('PDF_PAGE_SIZE');
    const row=document.createElement('div');
    row.className='pdf-page';
    row.dataset.page=String(number);
    row.setAttribute('role','img');
    row.setAttribute('aria-label',`Page ${number} of ${pdf.numPages}`);
    pages.push({page,row,width,height});
   }
  };
  await bounded(open(),active,60_000);
  active.throwIfAborted();
  scroll.append(...pages.map(({row})=>row));
  root.hidden=false;

  const clearPage=({page,row})=>{
   const canvas=row.firstElementChild;
   if(canvas){canvas.width=0;canvas.height=0;canvas.remove();page.cleanup();}
  };
  const visiblePages=()=>{
   const frame=scroll.getBoundingClientRect();
   const center=(frame.top+frame.bottom)/2;
   return pages.map(item=>({item,rect:item.row.getBoundingClientRect()}))
    .filter(({rect})=>rect.bottom>frame.top&&rect.top<frame.bottom)
    .sort((a,b)=>Math.abs((a.rect.top+a.rect.bottom)/2-center)-Math.abs((b.rect.top+b.rect.bottom)/2-center))
    .slice(0,4).map(({item})=>item);
  };
  const paint=async()=>{
   frame=0;
   if(rendering||active.aborted)return;
   rendering=true;
   const currentRevision=revision;
   try{
    const visible=visiblePages();
    for(const item of pages)if(!visible.includes(item))clearPage(item);
    for(const item of visible){
     if(active.aborted||currentRevision!==revision||!visiblePages().includes(item))break;
     if(item.row.firstElementChild)continue;
     const displayed=item.scale,ratio=Math.min(devicePixelRatio||1,Math.sqrt(canvasLimit/(item.width*item.height*displayed**2)));
     const viewport=item.page.getViewport({scale:displayed*ratio});
     const canvas=document.createElement('canvas');
     canvas.width=Math.max(1,Math.floor(viewport.width));
     canvas.height=Math.max(1,Math.floor(viewport.height));
     canvas.style.inlineSize=`${item.width*displayed}px`;
     canvas.style.blockSize=`${item.height*displayed}px`;
     render=item.page.render({canvas,viewport,annotationMode:0});
     try{await bounded(render.promise,active,20_000);}
     catch(error){canvas.width=0;canvas.height=0;if(currentRevision!==revision)break;throw error;}
     finally{render=null;}
     if(active.aborted||currentRevision!==revision){canvas.width=0;canvas.height=0;break;}
     item.row.append(canvas);
     if(!state.hidden){state.hidden=true;onReady();}
    }
   }catch(error){fail(error);}
   finally{
    rendering=false;
    if(!active.aborted&&(currentRevision!==revision||visiblePages().some(item=>!item.row.firstElementChild)))schedule();
   }
  };
  const schedule=()=>{if(!frame&&!rendering&&!active.aborted)frame=requestAnimationFrame(paint);};
  const layout=()=>{
   const previous=pages.map(({row})=>row.offsetHeight+12),top=scroll.scrollTop;
   let index=0,above=0;
   while(index<pages.length-1&&top>=above+previous[index])above+=previous[index++];
   const within=previous[index]?(top-above)/previous[index]:0;
   revision++;
   render?.cancel();
   fitWidth=Math.max(1,scroll.clientWidth-16);
   const zoom=zooms[zoomIndex];
   for(const item of pages){
    clearPage(item);
    item.scale=Math.min(1,fitWidth/item.width)*zoom/100;
    item.row.style.inlineSize=`${item.width*item.scale}px`;
    item.row.style.blockSize=`${Math.max(192,item.height*item.scale)}px`;
   }
   scroll.scrollTop=pages.slice(0,index).reduce((sum,{row})=>sum+row.offsetHeight+12,0)+within*(pages[index].row.offsetHeight+12);
   readout.value=`${zoom}%`;
   zoomButtons[0].disabled=zoomIndex===0;
   zoomButtons[1].disabled=zoomIndex===zooms.length-1;
   schedule();
  };
  zoomButtons[0].addEventListener('click',()=>{zoomIndex--;layout();},{signal:active});
  zoomButtons[1].addEventListener('click',()=>{zoomIndex++;layout();},{signal:active});
  scroll.addEventListener('scroll',schedule,{passive:true,signal:active});
  resize=new ResizeObserver(()=>{if(Math.max(1,scroll.clientWidth-16)!==fitWidth)layout();});
  resize.observe(scroll);
  layout();
 }catch(error){fail(error);}
}
