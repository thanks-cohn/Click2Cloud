// Graft 4: presentation only. No auth, storage, network, or operational dependency.
export const CLUDDY_LIMIT=3, CLUDDY_WINDOW=10000, CLUDDY_TIMEOUT=3000;
export const CLUDDY_ASSETS=Object.freeze([{"id":"08c02edb-f1b7-4f23-b020-9d6b7ffe2074","name":"08c02edb-f1b7-4f23-b020-9d6b7ffe2074.png"},{"id":"09692cdf-3990-4dd8-902b-d0fb4dd0af20","name":"09692cdf-3990-4dd8-902b-d0fb4dd0af20.png"},{"id":"0a3a5f16-42f6-4b46-90eb-be5dc979c0b7","name":"0a3a5f16-42f6-4b46-90eb-be5dc979c0b7.png"},{"id":"30c7ff4d-12ef-4306-9f5e-7b876a83f08c","name":"30c7ff4d-12ef-4306-9f5e-7b876a83f08c.png"},{"id":"47631d46-2b5f-481b-94fe-27b6dce855ed","name":"47631d46-2b5f-481b-94fe-27b6dce855ed.png"},{"id":"57a9642e-72af-4ca9-a010-618feb8d4000","name":"57a9642e-72af-4ca9-a010-618feb8d4000.png"},{"id":"64262719-5116-443f-b529-c309855cc9e0","name":"64262719-5116-443f-b529-c309855cc9e0.png"},{"id":"70b10886-240a-49dc-a2be-1970b0d09936","name":"70b10886-240a-49dc-a2be-1970b0d09936.png"},{"id":"8cce9728-548a-4541-b57f-d3c34457e3e1","name":"8cce9728-548a-4541-b57f-d3c34457e3e1.png"},{"id":"994c9229-de35-493c-8382-d9e86b7020ac","name":"994c9229-de35-493c-8382-d9e86b7020ac.png"},{"id":"a72bfbf1-0cd1-41e8-acd8-7093d135a142","name":"a72bfbf1-0cd1-41e8-acd8-7093d135a142.png"},{"id":"ac6b1290-2c83-4633-ba3f-4b462eb63f50","name":"ac6b1290-2c83-4633-ba3f-4b462eb63f50.png"},{"id":"bacd7b22-8b1d-4fbd-8857-8b05b5ab5512","name":"bacd7b22-8b1d-4fbd-8857-8b05b5ab5512.png"},{"id":"cee81197-334d-4c7e-b3cb-323d7a67bb72","name":"cee81197-334d-4c7e-b3cb-323d7a67bb72.png"},{"id":"cloudy-chibi","name":"cloudy-chibi.png"},{"id":"cloudy-really (1)","name":"cloudy-really (1).png"},{"id":"cute","name":"cute.png"},{"id":"d77ce24d-d003-41d1-9817-69733c75414d","name":"d77ce24d-d003-41d1-9817-69733c75414d.png"},{"id":"dropbox","name":"dropbox.png"},{"id":"dumbface","name":"dumbface.png"},{"id":"e449f267-932f-4d7f-b54d-ec28b7637ec4","name":"e449f267-932f-4d7f-b54d-ec28b7637ec4.png"},{"id":"e572bf76-1d49-4b25-89ac-36d88805d8c5","name":"e572bf76-1d49-4b25-89ac-36d88805d8c5.png"},{"id":"ef0af1cc-6b8c-4dae-a48a-845864382451","name":"ef0af1cc-6b8c-4dae-a48a-845864382451.png"},{"id":"efe1f713-48fb-411d-b5d6-f0bbdeea3fc5","name":"efe1f713-48fb-411d-b5d6-f0bbdeea3fc5.png"},{"id":"fc100c41-aa9d-44ae-bbb7-e68d04efe55b","name":"fc100c41-aa9d-44ae-bbb7-e68d04efe55b.png"},{"id":"fc84912d-defa-4672-b7dd-95e5e5cd81a5","name":"fc84912d-defa-4672-b7dd-95e5e5cd81a5.png"},{"id":"new-welcome","name":"new-welcome.png"},{"id":"welcome-mascot","name":"welcome-mascot.png"},{"id":"wow","name":"wow.png"}]);
export const CLUDDY_ELIGIBLE=Object.freeze(["09692cdf-3990-4dd8-902b-d0fb4dd0af20","30c7ff4d-12ef-4306-9f5e-7b876a83f08c","64262719-5116-443f-b529-c309855cc9e0","994c9229-de35-493c-8382-d9e86b7020ac","ac6b1290-2c83-4633-ba3f-4b462eb63f50","cloudy-chibi","cloudy-really (1)","cute","d77ce24d-d003-41d1-9817-69733c75414d","dropbox","dumbface","e449f267-932f-4d7f-b54d-ec28b7637ec4","fc84912d-defa-4672-b7dd-95e5e5cd81a5","new-welcome","welcome-mascot","wow"]);
const randomItem=(items,random)=>items[Math.min(items.length-1,Math.floor(random()*items.length))];
export function createCluddySequence({paint,clock=()=>Date.now(),schedule=setTimeout,unschedule=clearTimeout,random=Math.random,reduced=()=>false,eligible=CLUDDY_ELIGIBLE,ids=CLUDDY_ASSETS.map(a=>a.id)}){
 let active=false,pending=false,timer=null,deadline=null,starts=[],last=null,serial=0;
 const clearTimers=()=>{if(timer!==null)unschedule(timer);if(deadline!==null)unschedule(deadline);timer=deadline=null;};
 function cancel(){++serial;clearTimers();active=pending=false;paint({phase:'idle',ids:[]});}
 function request(){
  if(active){pending=true;return false;}
  const now=clock();starts=starts.filter(t=>now-t<CLUDDY_WINDOW);if(starts.length>=CLUDDY_LIMIT)return false;
  if(!eligible.length||!ids.length)return false;
  starts.push(now);active=true;const token=++serial;let index=0;
  const pool=eligible.filter(id=>id!==last),winner=randomItem(pool.length?pool:eligible,random),decoy=randomItem(ids,random);
  function finish(){if(token!==serial)return;clearTimers();active=false;last=winner;paint({phase:'success',ids:[],winner});const again=pending;pending=false;if(again)request();}
  function step(fn,ms){timer=schedule(()=>{timer=null;if(token===serial)fn();},ms);}
  deadline=schedule(()=>{if(token===serial)cancel();},CLUDDY_TIMEOUT);
  if(reduced()){finish();return true;}
  const shuffle=()=>{if(index===14){paint({phase:'white',ids:[decoy]});step(()=>{paint({phase:'idle',ids:[]});step(()=>{paint({phase:'white',ids:[decoy]});step(()=>{paint({phase:'idle',ids:[]});step(()=>{paint({phase:'success',ids:[],winner});step(()=>{paint({phase:'idle',ids:[]});step(finish,120);},180);},300);},150);},130);},150);return;}
   const count=index<7?5:2,available=[...ids],lit=[];for(let j=0;j<count&&available.length;j++){const item=randomItem(available,random);lit.push(item);available.splice(available.indexOf(item),1);}paint({phase:'blue',ids:lit});step(shuffle,40+index++*5);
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
const maskURL=name=>`url("${new URL('./cluddy-outlines/'+encodeURIComponent(name),import.meta.url).href}")`;
export function createProviderCluddy({document,enabled=()=>true}){
 let page=null,field=null,winner=null,observer=null,frame=0,shown=null,visual={phase:'idle',ids:[]};
 const nodes=new Map(),names=new Map(CLUDDY_ASSETS.map(a=>[a.id,a.name]));
 const win=document.defaultView;
 const paint=value=>{visual=value;for(const [id,node] of nodes){node.classList.toggle('cluddy-blue',value.phase==='blue'&&value.ids.includes(id));node.classList.toggle('cluddy-white',value.phase==='white'&&value.ids.includes(id));}if(winner){winner.classList.toggle('cluddy-green',value.phase==='success'&&!!value.winner);if(value.winner){shown=value.winner;winner.style.setProperty('--cluddy-mask',maskURL(names.get(shown)));}}};
 const seq=createCluddySequence({paint,reduced:()=>win.matchMedia('(prefers-reduced-motion: reduce)').matches});
 function layout(){
  frame=0;if(!page?.isConnected||!field?.isConnected)return;
  const origin=page.getBoundingClientRect(),intro=page.querySelector('.remotes-intro'),last=page.querySelector('.remote-cloudflare'),heading=page.querySelector('.remotes-headline > span:first-child');
  if(!intro||!last||!heading||!origin.width)return;
  const top=Math.ceil(intro.getBoundingClientRect().bottom-origin.top),bottom=Math.floor(last.getBoundingClientRect().bottom-origin.top),w=Math.floor(origin.width),h=Math.max(0,bottom-top);
  field.style.top=top+'px';field.style.height=h+'px';
  const obstacles=[...page.children].flatMap(el=>el===field||el===winner||el===intro?[]:el.matches('.remote-providers')?[...el.children]:[el]).filter(el=>el.getClientRects().length).map(el=>{const r=rect(el.getBoundingClientRect(),origin);return {x:r.x-3,y:r.y-top-3,w:r.w+6,h:r.h+6};});
  const free=freeRects(w,h,obstacles);
  field.style.clipPath=free.length?'path("'+free.map(r=>`M${r.x} ${r.y}H${r.x+r.w}V${r.y+r.h}H${r.x}Z`).join(' ')+'")':'inset(50%)';
  // Position unique masks over open gaps. They may extend under cards, but clipping prevents text overlap.
  const size=Math.max(20,Math.min(42,Math.floor(w/9))),positions=[];
  for(const r of free){if(r.w<3||r.h<3)continue;const horizontal=r.w>=r.h,step=size+3,length=horizontal?r.w:r.h,n=Math.max(1,Math.floor(length/step));for(let i=0;i<n;i++){const t=(i+.5)/n;positions.push({x:horizontal?r.x+t*r.w:r.x+r.w/2,y:horizontal?r.y+r.h/2:r.y+t*r.h,score:Math.min(r.w,size)*Math.min(r.h,size)});}}
  positions.sort((a,b)=>b.score-a.score);
  const chosen=[];for(const p of positions){if(chosen.every(q=>Math.hypot(q.x-p.x,q.y-p.y)>=size*.72))chosen.push(p);}
  let i=0;for(const node of nodes.values()){const p=chosen[i++];node.hidden=!p;if(p){node.style.width=node.style.height=size+'px';node.style.left=(p.x-size/2)+'px';node.style.top=(p.y-size/2)+'px';}}
  // Fixed final position: directly right of the actual first heading's text, with no layout shift.
  const range=document.createRange();range.selectNodeContents(heading);const r=range.getBoundingClientRect(),left=r.right-origin.left+5,space=w-left-3,icon=Math.min(34,Math.floor(space),Math.ceil(r.height));
  winner.hidden=icon<12;if(icon>=12){winner.style.left=left+'px';winner.style.top=(r.top-origin.top+(r.height-icon)/2)+'px';winner.style.width=winner.style.height=icon+'px';}
 }
 function queueLayout(){if(!frame)frame=win.requestAnimationFrame(layout);}
 function detach(){seq.cancel();observer?.disconnect();observer=null;if(frame)win.cancelAnimationFrame(frame);frame=0;field?.remove();winner?.remove();page=null;shown=null;}
 function attach(next){
  if(!next||!enabled()){detach();return;}
  if(page&&page!==next)detach();
  if(!field){field=document.createElement('div');field.className='cluddy-ambient';field.setAttribute('aria-hidden','true');for(const asset of CLUDDY_ASSETS){const node=document.createElement('i');node.className='cluddy-outline';node.style.setProperty('--cluddy-mask',maskURL(asset.name));field.append(node);nodes.set(asset.id,node);}winner=document.createElement('i');winner.className='cluddy-winner';winner.setAttribute('aria-hidden','true');}
  page=next;if(field.parentElement!==page)page.prepend(field);if(winner.parentElement!==page)page.append(winner);
  observer?.disconnect();if(win.ResizeObserver){observer=new win.ResizeObserver(queueLayout);observer.observe(page);for(const el of page.querySelectorAll('.remotes-intro,.remote-provider,.remote-cloudflare,.remote-interlude'))observer.observe(el);}
  paint(visual);queueLayout();
 }
 function confirm(){if(!enabled()||document.hidden||!page?.isConnected)return false;return seq.request();}
 return {attach,detach,confirm};
}
