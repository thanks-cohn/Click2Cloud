// Experimental graft: presentation only. No provider or journal writes.
import quotes from './graft-art/screenshot-quotes.json' with { type: 'json' };

export const definitions = Object.freeze({
  capture: Object.freeze({title:'Screenshot Captured.', art:['graft-art/cluddy-screenshot.png'], phrases:Object.freeze([...quotes.quotes]), hold:3000}),
  screenshot: Object.freeze({title:'Screenshot saved.', art:['redown-cluddy-outline-lab/originals/success-cloud-mascot.png'], phrases:['Good to Go!', 'Screenshot safely saved.']}),
  native: Object.freeze({title:'File saved.', art:['graft-art/wow.png'], phrases:['Your file is ready.', 'Good to Go!']}),
});

export function choose(values, previous, random = Math.random) {
  const pool = [...new Set(values.filter(v => typeof v === 'string' && v.trim()))];
  const alternatives = pool.filter(v => v !== previous);
  const available = alternatives.length ? alternatives : pool;
  return available[Math.min(available.length-1,Math.max(0,Math.floor(random()*available.length)))];
}

// Serialized by Chrome into the authorized originating document's isolated world.
// No external scripts, innerHTML, page-owned selectors, or operational API access.
export function renderGraft(message) {
  const slot = globalThis.__redownMiniGraftV1 ??= {blockBefore:0};
  if (message.clear) {
    if (!message.id || slot.id === message.id) slot.remove?.();
    return true;
  }
  if (document.visibilityState !== 'visible' || !document.documentElement ||
      message.issued <= slot.blockBefore || Date.now() - message.issued > 2000) return false;
  slot.remove?.();
  const host=document.createElement('div');
  const style=(el,values)=>{for(const [key,value] of Object.entries(values))el.style.setProperty(key,value,'important');};
  style(host,{all:'initial',position:'fixed',inset:'auto 12px 12px auto',margin:'0',padding:'0',border:'0',
    width:'min(310px, calc(100vw - 24px))','max-width':'calc(100vw - 24px)','z-index':'2147483647',
    overflow:'visible',background:'transparent','pointer-events':'none','box-sizing':'border-box'});
  const shadow=host.attachShadow({mode:'closed'});
  const night=message.palette==='night', ink=night?'#f2eadf':'#26352f';
  const card=document.createElement('section');
  card.setAttribute('role','status');card.setAttribute('aria-live','polite');
  style(card,{display:'flex',gap:'10px','align-items':'center',position:'relative',padding:'12px 26px 12px 10px',
    background:night?'#253b39':'#e5f2df',color:ink,border:'2px solid '+ink,'border-radius':'12px',
    'box-shadow':'3px 3px 0 '+(night?'#101b20':'#26352f'),'font-family':'Schoolbell, system-ui, sans-serif',
    'font-size':'17px','line-height':'1.25','pointer-events':'auto','box-sizing':'border-box','text-align':'left'});
  try {
    const font=new FontFace('Schoolbell','url('+JSON.stringify(message.font)+')');
    document.fonts.add(font);void font.load().catch(()=>{});
  } catch {}
  const art=document.createElement('div');
  style(art,{position:'relative',width:'72px',height:'80px',flex:'0 0 72px'});
  const img=document.createElement('img');img.alt='';img.src=message.art;
  style(img,{width:'100%',height:'100%','object-fit':'contain',display:'block'});
  img.addEventListener('error',()=>art.remove(),{once:true});art.append(img);
  if(message.type==='capture'&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    const spark=document.createElement('span');spark.textContent='✦';spark.setAttribute('aria-hidden','true');
    style(spark,{position:'absolute',top:'0',right:'0',color:'#e8a83a','font-size':'24px','text-shadow':'0 0 4px #fff8d3'});
    art.append(spark);
    try{spark.animate([{opacity:0,transform:'scale(.4)'},{opacity:1,transform:'scale(1.3)'},{opacity:.4,transform:'scale(1)'}],{duration:650,iterations:1,fill:'forwards'});}catch{}
  }
  const copy=document.createElement('div');style(copy,{flex:'1','min-width':'0','overflow-wrap':'anywhere'});
  const heading=document.createElement('strong');heading.textContent=message.title;style(heading,{display:'block','font-size':'19px','font-weight':'600'});
  const phrase=document.createElement('div');phrase.textContent=message.phrase;copy.append(heading,phrase);
  if(message.progress){const p=document.createElement('div');p.textContent=message.progress;style(p,{'font-size':'14px','margin-top':'3px'});copy.append(p);}
  const close=document.createElement('button');close.type='button';close.textContent='×';close.setAttribute('aria-label','Dismiss ReDown notification');
  style(close,{position:'absolute',right:'5px',top:'3px',background:'transparent',border:'0',color:ink,
    'font-size':'21px',cursor:'pointer','pointer-events':'auto','line-height':'1',padding:'2px'});
  card.append(art,copy,close);shadow.append(card);
  let timer;
  function remove(){clearTimeout(timer);host.remove();if(slot.remove===remove){slot.remove=undefined;slot.id=undefined;}}
  slot.id=message.id;slot.remove=remove;close.addEventListener('click',remove);
  document.documentElement.append(host);
  try{host.setAttribute('popover','manual');host.showPopover();}catch{host.removeAttribute('popover');}
  timer=setTimeout(remove,message.duration);
  return true;
}

const PREF='redown-mini.presentation.v1';
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
export function createGraft(api, {clock=Date.now, random=Math.random, sleep=wait}={}) {
  let serial=0, latest, busy;
  const records=new Map(), previous={};
  const safe=p=>void Promise.resolve(p).catch(()=>{});
  function begin(kind, origin, captureTicket=false){
    const r={kind, serial:++serial, origin:Promise.resolve(origin).catch(()=>null), at:clock(), chain:Promise.resolve()};
    latest=r;if(captureTicket)busy=r;return r;
  }
  function bind(r,id,origin){
    if(!r||!id)return;
    if(origin)r.origin=Promise.resolve(origin).catch(()=>null);
    r.id=id;records.set(id,r);
    for(const [key,value] of records)if(clock()-value.at>120000||records.size>64)records.delete(key);
  }
  function release(r){if(busy===r)busy=undefined;}
  function current(r){return r===latest&&!r.cancelled&&!busy&&clock()-r.at<120000;}
  async function preference(origin){
    const raw=(await api.storage.local.get(PREF))[PREF];
    const contexts=await api.runtime.getContexts({});
    const shelf=contexts.some(c=>c.documentUrl===api.runtime.getURL('shelf.html')&&(c.windowId===origin.windowId||c.windowId===-1||c.windowId==null));
    const column=raw?.[shelf?'open':'closed'];
    return {enabled:column?.master!==false&&column?.consumer!==false&&column?.['severity.success']!==false,palette:raw?.visual?.palette==='night'?'night':'day'};
  }
  async function target(r){
    const o=await r.origin;if(!o?.documentId||!Number.isSafeInteger(o.tabId)||!current(r))return null;
    const tab=await api.tabs.get(o.tabId);
    const win=await api.windows.get(o.windowId);
    if(!tab.active||!win.focused||tab.windowId!==o.windowId||tab.pendingUrl||tab.url!==o.url)return null;
    return o;
  }
  async function paint(r,type,progress){
    if(!current(r))return false;
    const o=await target(r);if(!o)return false;
    const pref=await preference(o);if(!pref.enabled||!current(r))return false;
    const d=definitions[type],phrase=choose(d.phrases,previous[type],random)??(type==='capture'?'Yoink':d.title);
    const asset=choose(d.art,undefined,random);
    const [result]=await api.scripting.executeScript({target:{tabId:o.tabId,documentIds:[o.documentId]},func:renderGraft,
      args:[{id:r.id,type,title:d.title,phrase,progress,palette:pref.palette,art:api.runtime.getURL(asset),
        font:api.runtime.getURL('fonts/Schoolbell-Regular.ttf'),duration:type==='capture'?10000:3000,issued:clock()}]});
    if(result?.result===true){previous[type]=phrase;return true;}
    return false;
  }
  function enqueue(r,fn){if(!r)return;r.chain=r.chain.then(fn).catch(()=>{});}
  function captured(r,progress){
    enqueue(r,async()=>{if(await paint(r,'capture',progress))r.painted=clock();});
  }
  function outcome(event){
    const r=records.get(event?.operationId);
    if(!r||event.type!=='save'||event.kind!==r.kind)return;
    if(event.state==='complete'){
      if(r.completed)return;r.completed=true;
      enqueue(r,async()=>{if(r.painted){const remain=3000-(clock()-r.painted);if(remain>0&&current(r))await sleep(remain);}
        if(current(r))await paint(r,r.kind);records.delete(r.id);});
    } else if(['failed','rejected','partial','uncertain'].includes(event.state)){
      r.cancelled=true;records.delete(r.id);
      enqueue(r,async()=>{const o=await r.origin;if(o?.documentId)await api.scripting.executeScript({
        target:{tabId:o.tabId,documentIds:[o.documentId]},func:renderGraft,args:[{clear:true,id:r.id}]});});
    }
  }
  return {begin,bind,release,captured,outcome};
}
