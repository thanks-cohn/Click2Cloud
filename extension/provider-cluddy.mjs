// Graft 4: presentation only. No auth, storage, network, or operational dependency.
export const CLUDDY_LIMIT=3, CLUDDY_WINDOW=10000, CLUDDY_TIMEOUT=3000;
export const CLUDDY_ASSETS=Object.freeze([{"id":"08c02edb-f1b7-4f23-b020-9d6b7ffe2074","name":"08c02edb-f1b7-4f23-b020-9d6b7ffe2074.png"},{"id":"09692cdf-3990-4dd8-902b-d0fb4dd0af20","name":"09692cdf-3990-4dd8-902b-d0fb4dd0af20.png"},{"id":"0a3a5f16-42f6-4b46-90eb-be5dc979c0b7","name":"0a3a5f16-42f6-4b46-90eb-be5dc979c0b7.png"},{"id":"30c7ff4d-12ef-4306-9f5e-7b876a83f08c","name":"30c7ff4d-12ef-4306-9f5e-7b876a83f08c.png"},{"id":"47631d46-2b5f-481b-94fe-27b6dce855ed","name":"47631d46-2b5f-481b-94fe-27b6dce855ed.png"},{"id":"57a9642e-72af-4ca9-a010-618feb8d4000","name":"57a9642e-72af-4ca9-a010-618feb8d4000.png"},{"id":"64262719-5116-443f-b529-c309855cc9e0","name":"64262719-5116-443f-b529-c309855cc9e0.png"},{"id":"70b10886-240a-49dc-a2be-1970b0d09936","name":"70b10886-240a-49dc-a2be-1970b0d09936.png"},{"id":"8cce9728-548a-4541-b57f-d3c34457e3e1","name":"8cce9728-548a-4541-b57f-d3c34457e3e1.png"},{"id":"994c9229-de35-493c-8382-d9e86b7020ac","name":"994c9229-de35-493c-8382-d9e86b7020ac.png"},{"id":"a72bfbf1-0cd1-41e8-acd8-7093d135a142","name":"a72bfbf1-0cd1-41e8-acd8-7093d135a142.png"},{"id":"ac6b1290-2c83-4633-ba3f-4b462eb63f50","name":"ac6b1290-2c83-4633-ba3f-4b462eb63f50.png"},{"id":"bacd7b22-8b1d-4fbd-8857-8b05b5ab5512","name":"bacd7b22-8b1d-4fbd-8857-8b05b5ab5512.png"},{"id":"cee81197-334d-4c7e-b3cb-323d7a67bb72","name":"cee81197-334d-4c7e-b3cb-323d7a67bb72.png"},{"id":"cloudy-chibi","name":"cloudy-chibi.png"},{"id":"cloudy-really (1)","name":"cloudy-really (1).png"},{"id":"cute","name":"cute.png"},{"id":"d77ce24d-d003-41d1-9817-69733c75414d","name":"d77ce24d-d003-41d1-9817-69733c75414d.png"},{"id":"dropbox","name":"dropbox.png"},{"id":"dumbface","name":"dumbface.png"},{"id":"e449f267-932f-4d7f-b54d-ec28b7637ec4","name":"e449f267-932f-4d7f-b54d-ec28b7637ec4.png"},{"id":"e572bf76-1d49-4b25-89ac-36d88805d8c5","name":"e572bf76-1d49-4b25-89ac-36d88805d8c5.png"},{"id":"ef0af1cc-6b8c-4dae-a48a-845864382451","name":"ef0af1cc-6b8c-4dae-a48a-845864382451.png"},{"id":"efe1f713-48fb-411d-b5d6-f0bbdeea3fc5","name":"efe1f713-48fb-411d-b5d6-f0bbdeea3fc5.png"},{"id":"fc100c41-aa9d-44ae-bbb7-e68d04efe55b","name":"fc100c41-aa9d-44ae-bbb7-e68d04efe55b.png"},{"id":"fc84912d-defa-4672-b7dd-95e5e5cd81a5","name":"fc84912d-defa-4672-b7dd-95e5e5cd81a5.png"},{"id":"new-welcome","name":"new-welcome.png"},{"id":"welcome-mascot","name":"welcome-mascot.png"},{"id":"wow","name":"wow.png"}]);
export const CLUDDY_ELIGIBLE=Object.freeze(["09692cdf-3990-4dd8-902b-d0fb4dd0af20","30c7ff4d-12ef-4306-9f5e-7b876a83f08c","64262719-5116-443f-b529-c309855cc9e0","994c9229-de35-493c-8382-d9e86b7020ac","ac6b1290-2c83-4633-ba3f-4b462eb63f50","cloudy-chibi","cloudy-really (1)","cute","d77ce24d-d003-41d1-9817-69733c75414d","dropbox","dumbface","e449f267-932f-4d7f-b54d-ec28b7637ec4","fc84912d-defa-4672-b7dd-95e5e5cd81a5","new-welcome","welcome-mascot","wow"]);
const randomItem=(items,random)=>items[Math.min(items.length-1,Math.floor(random()*items.length))];
export function createCluddySequence({paint,clock=()=>Date.now(),schedule=setTimeout,unschedule=clearTimeout,random=Math.random,reduced=()=>false,eligible=CLUDDY_ELIGIBLE,ids=CLUDDY_ASSETS.map(a=>a.id),onFailure=()=>{}}){
 let active=false,pending=false,timer=null,deadline=null,starts=[],last=null,serial=0,failed=false;
 function clearTimers(){const handles=[timer,deadline];timer=deadline=null;let failure;for(const handle of handles)if(handle!==null)try{unschedule(handle);}catch(e){failure??=e;}if(failure)throw failure;}
 function fail(){if(failed)return;failed=true;++serial;active=pending=false;try{clearTimers();}catch{}try{onFailure();}catch{}}
 function guard(fn){if(failed)return false;try{return fn();}catch{fail();return false;}}
 function cancel(){return guard(()=>{++serial;active=pending=false;clearTimers();paint({phase:'idle',ids:[]});});}
 function request(){return guard(start);}
 function start(){
  if(active){pending=true;return false;}
  const now=clock();starts=starts.filter(t=>now-t<CLUDDY_WINDOW);if(starts.length>=CLUDDY_LIMIT)return false;
  const availableIds=typeof ids==='function'?ids():ids;
  const candidates=typeof eligible==='function'?eligible():eligible;
  if(!candidates.length)return false;
  starts.push(now);active=true;const token=++serial;let index=0;
  const pool=candidates.filter(id=>id!==last),winner=randomItem(pool.length?pool:candidates,random),decoy=availableIds.length?randomItem(availableIds,random):null;
  function finish(){if(token!==serial)return;clearTimers();active=false;last=winner;paint({phase:'success',ids:[],winner});const again=pending;pending=false;if(again)request();}
  function step(fn,ms){timer=schedule(()=>{timer=null;if(token===serial)guard(fn);},ms);}
  deadline=schedule(()=>{if(token===serial)cancel();},CLUDDY_TIMEOUT);
  if(reduced()||!availableIds.length){finish();return true;}
  const shuffle=()=>{if(index===14){paint({phase:'white',ids:[decoy]});step(()=>{paint({phase:'idle',ids:[]});step(()=>{paint({phase:'white',ids:[decoy]});step(()=>{paint({phase:'idle',ids:[]});step(()=>{paint({phase:'success',ids:[],winner});step(()=>{paint({phase:'idle',ids:[]});step(finish,120);},180);},300);},150);},130);},150);return;}
   const count=index<7?5:2,available=[...availableIds],lit=[];for(let j=0;j<count&&available.length;j++){const item=randomItem(available,random);lit.push(item);available.splice(available.indexOf(item),1);}paint({phase:'blue',ids:lit});step(shuffle,40+index++*5);
  };
  shuffle();return true;
 }
 return {request,cancel,get active(){return active;}};
}
const rect=(r,origin)=>({x:r.left-origin.left,y:r.top-origin.top,w:r.width,h:r.height});
// Disjoint free rectangles: subtraction uses union of blocked bands, not overlapping even-odd holes.
export function freeRects(width,height,blocked){
 const bounded=blocked.map(r=>({x:Math.max(0,r.x),y:Math.max(0,r.y),right:Math.min(width,r.x+r.w),bottom:Math.min(height,r.y+r.h)})).filter(r=>r.right>r.x&&r.bottom>r.y);
 const ys=[...new Set([0,height,...bounded.flatMap(r=>[r.y,r.bottom])])].sort((a,b)=>a-b),free=[];
 for(let i=0;i<ys.length-1;i++){const y=ys[i],bottom=ys[i+1];let x=0;for(const b of bounded.filter(b=>b.y<bottom&&b.bottom>y).sort((a,b)=>a.x-b.x)){if(b.x>x)free.push({x,y,w:b.x-x,h:bottom-y});x=Math.max(x,b.right);}if(x<width)free.push({x,y,w:width-x,h:bottom-y});}
 return free;
}

// Area and opacity coverage are separate: the PNG's transparent margins cannot qualify a placement.
const overlapArea=(a,b)=>Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));
const coveredArea=(box,free)=>free.reduce((sum,r)=>sum+overlapArea(box,r),0);
export function outlineVisibility(box,profile,free){
 if(!profile?.total||!profile.width||!profile.height)return 0;
 const scale=Math.min(box.w/profile.width,box.h/profile.height),w=profile.width*scale,h=profile.height*scale,x=box.x+(box.w-w)/2,y=box.y+(box.h-h)/2;
 let visible=0;
 for(const [u,v,uw,vh,alpha] of profile.cells){const cell={x:x+u*w,y:y+v*h,w:uw*w,h:vh*h};if(coveredArea(cell,free)>=cell.w*cell.h-1e-7)visible+=alpha;}
 return visible/profile.total;
}
// Place full image footprints only in the exposed page background. Decorative
// slogans may overlay the outlines; no portion may extend behind a provider card.
export function placeCluddyOutlines({width,height,free,assets,profiles,soft=[]}){
 let best=[];
 const gap=4;
 for(const base of [42,36,30,26,22,18]){
  if(base>width||base>height)continue;
  const placed=[];
  for(let i=0;i<assets.length;i++){
   const asset=assets[i],profile=profiles[asset.id];if(!profile)continue;
   const size=Math.max(16,base+[0,-4,2,-2,4][i%5]);
   if(size>width||size>height)continue;
   const candidates=[],seen=new Set();
   function add(cx,cy){
    const x=Math.round(Math.max(0,Math.min(width-size,cx-size/2))),y=Math.round(Math.max(0,Math.min(height-size,cy-size/2))),key=x+':'+y;
    if(seen.has(key))return;seen.add(key);
    const box={x,y,w:size,h:size};
    if(coveredArea(box,free)<size*size-1e-6)return;
    if(placed.some(q=>!(box.x+box.w+gap<=q.x||q.x+q.w+gap<=box.x||box.y+box.h+gap<=q.y||q.y+q.h+gap<=box.y)))return;
    const distance=placed.length?Math.min(...placed.map(q=>Math.hypot(box.x+size/2-q.x-q.w/2,box.y+size/2-q.y-q.h/2))):0;
    const underText=soft.some(r=>overlapArea(box,r)>0);
    // Stable jitter breaks uniform rows without moving during a flash.
    const jitter=((Math.imul(x+13,73856093)^Math.imul(y+17,19349663)^Math.imul(i+1,83492791))>>>0)%1000/1000;
    const score=Math.min(distance,base*3.5)+base*jitter*.75+(underText?0:base*.12);
    candidates.push({...box,underText,score});
   }
   const step=Math.max(5,Math.floor(size/3));
   for(let y=size/2;y<=height-size/2;y+=step){const stagger=(Math.floor(y/step)%2)*step/2;for(let x=size/2;x<=width-size/2;x+=step)add(Math.min(width-size/2,x+stagger),y);}
   // Include narrow exact-fit strips that the staggered lattice might miss.
   for(const r of free){if(r.w<size||r.h<size)continue;for(let y=r.y+size/2;y<=r.y+r.h-size/2;y+=step)for(let x=r.x+size/2;x<=r.x+r.w-size/2;x+=step)add(x,y);}
   candidates.sort((a,b)=>b.score-a.score||a.y-b.y||a.x-b.x);
   for(const p of candidates){const visible=outlineVisibility(p,profile,free);if(visible>=.22){placed.push({...p,id:asset.id,visible});break;}}
  }
  if(placed.length>best.length)best=placed;
  if(best.length===assets.length)break;
 }
 return best;
}

const maskURL=name=>`url("${new URL('./cluddy-outlines/'+encodeURIComponent(name),import.meta.url).href}")`;
export function createProviderCluddy({document,enabled=()=>true,onFailure=()=>{}}){
 let page=null,field=null,winner=null,observer=null,frame=0,shown=null,profiles=null,profileLoad=null,visibleIds=[],visual={phase:'idle',ids:[]},failed=false,lifecycle=null;
 const nodes=new Map(),names=new Map(CLUDDY_ASSETS.map(a=>[a.id,a.name]));
 const win=document.defaultView;
 const paint=value=>{visual=value;for(const [id,node] of nodes){node.classList.toggle('cluddy-blue',value.phase==='blue'&&value.ids.includes(id));node.classList.toggle('cluddy-white',value.phase==='white'&&value.ids.includes(id));}if(winner){winner.classList.toggle('cluddy-green',value.phase==='success'&&!!value.winner);if(value.winner){shown=value.winner;winner.style.setProperty('--cluddy-mask',maskURL(names.get(shown)));}}};
 const motion=win.matchMedia('(prefers-reduced-motion: reduce)');
 const seq=createCluddySequence({paint,ids:()=>visibleIds,eligible:()=>CLUDDY_ELIGIBLE.filter(id=>!!profiles?.[id]),reduced:()=>motion.matches,onFailure:disable});
 function layout(){return guard(paintLayout);}
 function paintLayout(){
  frame=0;if(!page?.isConnected||!field?.isConnected)return;
  const origin=page.getBoundingClientRect(),intro=page.querySelector('.remotes-intro'),last=page.querySelector('.remote-cloudflare'),heading=page.querySelector('.remotes-headline > span:first-child');
  if(!intro||!last||!heading||!origin.width){field.style.visibility='hidden';winner.hidden=true;visibleIds=[];return;}
  const top=Math.max(0,Math.ceil(intro.getBoundingClientRect().top-origin.top)),bottom=Math.floor(last.getBoundingClientRect().bottom-origin.top),w=Math.floor(origin.width),h=Math.max(0,bottom-top);
  field.style.top=top+'px';field.style.height=h+'px';
  const obstacles=[...page.children].flatMap(el=>el===field||el===winner||el===intro||el.matches('.remote-interlude')?[]:el.matches('.remote-providers')?[...el.children]:[el]).filter(el=>el.getClientRects().length).map(el=>{const r=rect(el.getBoundingClientRect(),origin);return {x:r.x-3,y:r.y-top-3,w:r.w+6,h:r.h+6};});
  // Allow the decorative heading and interlude, but reserve the final green icon.
  // Text remains foreground and masks underneath it are deliberately subdued.
  const range=document.createRange();range.selectNodeContents(heading);const r=range.getBoundingClientRect(),left=r.right-origin.left+5,space=w-left-3,icon=Math.min(34,Math.floor(space),Math.ceil(r.height));
  const iconTop=r.top-origin.top+(r.height-icon)/2;
  winner.hidden=icon<12;if(icon>=12){winner.style.left=left+'px';winner.style.top=iconTop+'px';winner.style.width=winner.style.height=icon+'px';obstacles.push({x:left-4,y:iconTop-top-4,w:icon+8,h:icon+8});}
  const soft=[...page.querySelectorAll('.remotes-headline > span,.remote-interlude span')].flatMap(el=>{const range=document.createRange();range.selectNodeContents(el);return [...range.getClientRects()].map(r=>({x:r.left-origin.left-2,y:r.top-origin.top-top-2,w:r.width+4,h:r.height+4}));});
  const free=freeRects(w,h,obstacles);
  field.style.clipPath=free.length?'path("'+free.map(r=>`M${r.x} ${r.y}H${r.x+r.w}V${r.y+r.h}H${r.x}Z`).join(' ')+'")':'inset(50%)';
  // Wait for the packaged opacity profiles. No browser pixel processing.
  const placed=profiles?placeCluddyOutlines({width:w,height:h,free,assets:CLUDDY_ASSETS,profiles,soft}):[];
  const byId=new Map(placed.map(p=>[p.id,p]));visibleIds=placed.map(p=>p.id);
  for(const [id,node] of nodes){const p=byId.get(id);node.hidden=!p;node.classList.toggle('cluddy-under-text',!!p?.underText);if(p){node.style.width=p.w+'px';node.style.height=p.h+'px';node.style.left=p.x+'px';node.style.top=p.y+'px';node.dataset.visibleFraction=p.visible.toFixed(3);}}
  field.style.visibility='';

 }
 function guard(fn){if(failed)return false;try{return fn();}catch{disable();return false;}}
 function queueLayout(){return guard(()=>{if(!frame)frame=win.requestAnimationFrame(layout);});}
 function cleanup(){
  const oldObserver=observer,oldFrame=frame,oldField=field,oldWinner=winner,oldLifecycle=lifecycle;
  page=null;observer=null;frame=0;field=null;winner=null;lifecycle=null;shown=null;visibleIds=[];nodes.clear();visual={phase:'idle',ids:[]};
  let fault=false;
  for(const action of [()=>seq.cancel(),()=>oldObserver?.disconnect(),()=>{if(oldFrame)win.cancelAnimationFrame(oldFrame);},()=>oldLifecycle?.abort(),()=>{if(oldField)oldField.style.visibility='hidden';},()=>{if(oldWinner)oldWinner.hidden=true;},()=>oldField?.remove(),()=>oldWinner?.remove()])try{action();}catch{fault=true;}
  return fault;
 }
 function disable(){if(failed)return;failed=true;cleanup();try{onFailure();}catch{}}
 function detach(){if(cleanup())disable();}
 function attach(next){return guard(()=>mount(next));}
 function mount(next){
  if(!next||!enabled()){detach();return;}
  if(page&&page!==next)detach();if(failed)return;
  if(!field){field=document.createElement('div');field.className='cluddy-ambient';field.setAttribute('aria-hidden','true');for(const asset of CLUDDY_ASSETS){const node=document.createElement('i');node.className='cluddy-outline';node.hidden=true;node.style.setProperty('--cluddy-mask',maskURL(asset.name));field.append(node);nodes.set(asset.id,node);}winner=document.createElement('i');winner.className='cluddy-winner';winner.hidden=true;winner.setAttribute('aria-hidden','true');}
  page=next;if(field.parentElement!==page){field.style.visibility='hidden';visibleIds=[];page.prepend(field);}if(winner.parentElement!==page){winner.hidden=true;page.append(winner);}
  if(!lifecycle){
   lifecycle=new AbortController();
   const stop=()=>guard(()=>{if(document.hidden||motion.matches)seq.cancel();if(!document.hidden)queueLayout();});
   document.addEventListener('visibilitychange',stop,{signal:lifecycle.signal});
   motion.addEventListener('change',stop,{signal:lifecycle.signal});
  }
  observer?.disconnect();if(win.ResizeObserver){observer=new win.ResizeObserver(queueLayout);observer.observe(page);for(const el of page.querySelectorAll('.remotes-intro,.remote-provider,.remote-cloudflare,.remote-interlude'))observer.observe(el);}
  if(!profiles&&!profileLoad)profileLoad=fetch(new URL('./cluddy-outlines/opacity-profiles.json',import.meta.url)).then(r=>{if(!r.ok)throw Error('Missing opacity profiles');return r.json();}).then(data=>{
   if(!data||typeof data!=='object'||Array.isArray(data))throw Error('CLUDDY_PROFILE_INVALID');
   const valid={};for(const {id} of CLUDDY_ASSETS){const p=data[id];if(p&&Number.isFinite(p.total)&&p.total>0&&Number.isFinite(p.width)&&p.width>0&&Number.isFinite(p.height)&&p.height>0&&Array.isArray(p.cells)&&p.cells.every(cell=>Array.isArray(cell)&&cell.length===5&&cell.every(Number.isFinite)))valid[id]=p;}
   if(!Object.keys(valid).length)throw Error('CLUDDY_PROFILE_EMPTY');profiles=valid;queueLayout();
  }).catch(disable);
  paint(visual);queueLayout();
 }
 function confirm(){return guard(()=>{if(!enabled()||document.hidden||!page?.isConnected||!profiles)return false;return seq.request();});}
 return {attach,detach,confirm};
}
