
/* Cloudy Loader V1 — independent visual module, no provider or network APIs. */
const scene='<svg class="scene" viewBox="0 0 160 80" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges" aria-hidden="true"><defs><g id="horizon"><path fill="#24333d" d="M0 58h12v-2h10v-3h14v3h15v2h21v-3h17v-2h13v3h23v2h19v-3h16v6H0z"/><path fill="#667f8d" d="M0 61h160v1H0z"/></g><g id="land"><path fill="#14202a" d="M0 64h160v16H0z"/><path fill="#334d5f" d="M3 65h24v1H3zm44 4h35v1H47zm53-4h42v1h-42zm-83 10h29v1H17zm59-2h47v1H76z"/></g></defs><rect width="160" height="80" fill="#080808"/><g fill="#6a8293"><path d="M13 11h1v1h-1zm22 5h1v1h-1zm89-7h1v1h-1zm20 10h1v1h-1z"/></g><g class="far"><use href="#horizon"/><use href="#horizon" x="160"/></g><g class="near"><use href="#land"/><use href="#land" x="160"/></g><g transform="translate(58 9)"><g class="bob"><path fill="#25394f" d="M5 18h4v-5h5V9h10v4h5v4h5v5h5v4h3v9h-3v5h-6v3H10v-3H5v-5H1V24h4z"/><path fill="#eaf5ff" d="M6 20h5v-5h5v-4h7v4h5v4h5v5h5v3h2v7h-3v4h-6v3H12v-3H7v-4H3v-8h3z"/><path fill="#b3d5e9" d="M3 31h5v4h6v3h19v-4h7v-5h-4v5h-8v2H15v-3H8v-2z"/><path fill="#fff" d="M12 17h5v-4h6v2h-5v4h-6zM5 25h4v-3h3v4H9v3H5z"/><path fill="#24374e" d="M11 25h2v2h5v-2h2v3h-2v1h-5v-1h-2zm13 0h2v2h5v-2h2v3h-2v1h-5v-1h-2zM21 32h3v2h-3z"/><path fill="#ef6875" d="M7 29h5v3H7zm27 0h5v3h-5z"/><path fill="#25394f" d="M12 10V6h4V3h12v3h4v4h4v3H9v-3z"/><path fill="#ffd64d" d="M14 9V6h4V5h8v1h4v3z"/><path fill="#ee5555" d="M14 6h5v3h-5z"/><path fill="#55c66b" d="M26 6h4v3h-4z"/><path fill="#4284dd" d="M10 10h25v2H10z"/><path fill="#a9d8ef" d="M21 0h2v5h-2z"/><g class="hat"><path fill="#ffe291" d="M10-1h24v2H10z"/><path fill="#d6a34f" d="M10 1h24v1H10z"/></g><g class="zzz" fill="#b4d5f1"><path d="M39 10h5v1l-3 3h3v1h-5v-1l3-3h-3z"/><path class="z2" d="M46 3h7v1l-4 4h4v2h-7V8l4-4h-4z"/><path class="z3" d="M56-2h8v2l-5 5h5v2h-8V5l5-5h-5z"/></g></g></g></svg>';
const styles=`
:host{display:block;min-width:0;box-sizing:border-box;color:#f3f5f8;font:600 12px/1.3 "Segoe UI",system-ui,sans-serif;pointer-events:none;--progress:0}
*{box-sizing:border-box}
.loader{position:relative;isolation:isolate;background:#080808;border:1px solid #426680;border-radius:10px;overflow:hidden;min-width:0}
.viewport{position:relative;aspect-ratio:var(--cloudy-aspect,2/1);overflow:hidden;background:#080808}
.scene{position:absolute;inset:0;display:block;width:100%;height:100%;image-rendering:pixelated}
.caption{position:absolute;left:0;right:0;bottom:6px;text-align:center;font:700 11px/1.2 ui-monospace,Consolas,monospace;letter-spacing:1.4px;text-transform:uppercase;color:#deebf5;text-shadow:2px 2px #080808}
.dots{display:inline-flex;width:17px;margin-left:2px;justify-content:space-between}
.dots i{font-style:normal;animation:blink 1.2s steps(1,end) infinite}.dots i:nth-child(2){animation-delay:.2s}.dots i:nth-child(3){animation-delay:.4s}
.far{animation:travel 18s steps(160,end) infinite}.near{animation:travel 5s steps(160,end) infinite}
.bob{animation:float 2.4s steps(4,end) infinite}.hat{transform-box:fill-box;transform-origin:center;animation:spin .24s steps(4,end) infinite}
.zzz{animation:sleep 2.4s steps(4,end) infinite}.z2{animation:blink 2.4s steps(1,end) infinite}.z3{animation:blink 2.4s steps(1,end) infinite;animation-delay:.6s}
.outline{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.outline path{fill:none;vector-effect:non-scaling-stroke;stroke-linecap:butt;stroke-width:2}
.track{stroke:#29434f}.runner{stroke:#39ccff;stroke-dasharray:17 83;animation:trace 2.1s linear infinite;filter:drop-shadow(0 0 3px #1dc6ff)}
.spark{stroke:#e8faff;stroke-dasharray:4 96;animation:trace 2.1s linear infinite;animation-delay:-.25s;filter:drop-shadow(0 0 3px #9eefff)}
.progress{display:none;stroke:#59d9ff;stroke-dasharray:var(--progress) 100;transition:stroke-dasharray .25s linear}
.loader[data-known] .runner,.loader[data-known] .spark{display:none}.loader[data-known] .progress{display:block}
:host([data-variant=notification]){position:fixed;right:18px;bottom:18px;width:min(344px,calc(100vw - 36px));z-index:2147483000;filter:drop-shadow(0 6px 18px #000a)}
:host([data-variant=notification]) .loader{box-shadow:0 0 12px #16bcff33;border-color:#4088af}
:host([data-variant=embedded]) .outline{opacity:.65}
:host([data-inline-demo]){position:relative;right:auto;bottom:auto;width:100%;filter:none}
@keyframes travel{to{transform:translateX(-160px)}}@keyframes float{0%,100%{transform:translateY(0)}50%{transform:translateY(-2px)}}@keyframes spin{0%,100%{transform:scaleX(1)}50%{transform:scaleX(.12)}}@keyframes sleep{0%,100%{opacity:.3;transform:translate(0,1px)}50%{opacity:1;transform:translate(2px,-2px)}}@keyframes blink{0%,100%{opacity:.23}35%,85%{opacity:1}}@keyframes trace{to{stroke-dashoffset:-100}}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}.dots i{opacity:1}}
`;
const path='M5 1H155L159 5V75L155 79H5L1 75V5Z';
const outline='<svg class="outline" viewBox="0 0 160 80" preserveAspectRatio="none" aria-hidden="true">'+['track','runner','spark','progress'].map(c=>'<path class="'+c+'" d="'+path+'" pathLength="100"/>').join('')+'</svg>';
/** progress: null means unknown; number 0..1 means externally supplied real progress.
 * Caller owns operation lifecycle and removes the visual on any terminal result.
 */
export function mountCloudyLoader(parent,{variant='embedded',label='Loading',progress=null,signal,inlineDemo=false}={}){
 if(!parent?.append)throw new TypeError('Mount parent required');
 if(!['embedded','notification'].includes(variant))throw new TypeError('Unknown loader variant');
 const host=parent.ownerDocument.createElement('div');host.dataset.variant=variant;
 if(inlineDemo)host.dataset.inlineDemo='';
 const shadow=host.attachShadow({mode:'open'});
 shadow.innerHTML='<style>'+styles+'</style><div class="loader"><div class="viewport">'+scene+'<div class="caption" role="status"><span class="message"></span><span class="dots" aria-hidden="true"><i>.</i><i>.</i><i>.</i></span></div></div>'+outline+'</div>';
 const loader=shadow.querySelector('.loader'),message=shadow.querySelector('.message');
 let disposed=false;
 function update(next={}){
  if(disposed)return;
  if(Object.hasOwn(next,'label')){const label=String(next.label??'Loading').replace(/[.…]+$/,'');if(message.textContent!==label)message.textContent=label;}
  if(Object.hasOwn(next,'progress')){
   const p=next.progress,known=typeof p==='number'&&Number.isFinite(p),value=known?Math.max(0,Math.min(1,p))*100:0;
   loader.toggleAttribute('data-known',known);host.style.setProperty('--progress',String(value));
   if(known){loader.setAttribute('role','progressbar');loader.setAttribute('aria-label','Loading progress');loader.setAttribute('aria-valuemin','0');loader.setAttribute('aria-valuemax','100');loader.setAttribute('aria-valuenow',String(Math.round(value)));}
   else for(const a of ['role','aria-label','aria-valuemin','aria-valuemax','aria-valuenow'])loader.removeAttribute(a);
  }
 }
 function dispose(){if(disposed)return;disposed=true;signal?.removeEventListener('abort',dispose);host.remove();}
 update({label,progress});if(signal?.aborted)dispose();else{parent.append(host);signal?.addEventListener('abort',dispose,{once:true});}
 return {element:host,update,dispose};
}
