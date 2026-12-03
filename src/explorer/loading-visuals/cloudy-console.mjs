/* Cloudy V1 Borderless — approved console art, assembled by presentation stage. */
const svg='<svg class="scene" viewBox="0 0 160 80" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges" aria-hidden="true">';
const background='<rect width="160" height="80" fill="#080808"/>';
const landscape='<defs><g id="horizon"><path fill="#24333d" d="M0 58h12v-2h10v-3h14v3h15v2h21v-3h17v-2h13v3h23v2h19v-3h16v6H0z"/><path fill="#667f8d" d="M0 61h160v1H0z"/></g><g id="land"><path fill="#14202a" d="M0 64h160v16H0z"/><path fill="#334d5f" d="M3 65h24v1H3zm44 4h35v1H47zm53-4h42v1h-42zm-83 10h29v1H17zm59-2h47v1H76z"/></g></defs><g class="far"><use href="#horizon"/><use href="#horizon" x="160"/></g><g class="near"><use href="#land"/><use href="#land" x="160"/></g>';
const stars='<g fill="#6a8293"><path d="M13 11h1v1h-1zm22 5h1v1h-1zm89-7h1v1h-1zm20 10h1v1h-1z"/></g>';
const mascot='<g transform="translate(58 9)"><g class="bob"><path fill="#25394f" d="M5 18h4v-5h5V9h10v4h5v4h5v5h5v4h3v9h-3v5h-6v3H10v-3H5v-5H1V24h4z"/><path fill="#eaf5ff" d="M6 20h5v-5h5v-4h7v4h5v4h5v5h5v3h2v7h-3v4h-6v3H12v-3H7v-4H3v-8h3z"/><path fill="#b3d5e9" d="M3 31h5v4h6v3h19v-4h7v-5h-4v5h-8v2H15v-3H8v-2z"/><path fill="#fff" d="M12 17h5v-4h6v2h-5v4h-6zM5 25h4v-3h3v4H9v3H5z"/><path fill="#24374e" d="M11 25h2v2h5v-2h2v3h-2v1h-5v-1h-2zm13 0h2v2h5v-2h2v3h-2v1h-5v-1h-2zM21 32h3v2h-3z"/><path fill="#ef6875" d="M7 29h5v3H7zm27 0h5v3h-5z"/><path fill="#25394f" d="M12 10V6h4V3h12v3h4v4h4v3H9v-3z"/><path fill="#ffd64d" d="M14 9V6h4V5h8v1h4v3z"/><path fill="#ee5555" d="M14 6h5v3h-5z"/><path fill="#55c66b" d="M26 6h4v3h-4z"/><path fill="#4284dd" d="M10 10h25v2H10z"/><path fill="#a9d8ef" d="M21 0h2v5h-2z"/><g class="hat"><path fill="#ffe291" d="M10-1h24v2H10z"/><path fill="#d6a34f" d="M10 1h24v1H10z"/></g>';
const sleep='<g class="zzz" fill="#b4d5f1"><path d="M39 10h5v1l-3 3h3v1h-5v-1l3-3h-3z"/><path class="z2" d="M46 3h7v1l-4 4h4v2h-7V8l4-4h-4z"/><path class="z3" d="M56-2h8v2l-5 5h5v2h-8V5l5-5h-5z"/></g>';
export const consoleMotion=`
.scene{position:absolute;inset:0;width:100%;height:100%;image-rendering:pixelated}
[data-moving] :is(.dots i){font-style:normal;animation:blink 1.2s steps(1,end) infinite}[data-moving] .dots i:nth-child(2){animation-delay:.2s}[data-moving] .dots i:nth-child(3){animation-delay:.4s}
[data-moving] .far{animation:travel 18s steps(160,end) infinite}[data-moving] .near{animation:travel 5s steps(160,end) infinite}
[data-moving] .bob{animation:float 2.4s steps(4,end) infinite}[data-moving] .hat{transform-box:fill-box;transform-origin:center;animation:spin .24s steps(4,end) infinite}
[data-moving] .zzz{animation:sleep 2.4s steps(4,end) infinite}[data-moving] .z2{animation:blink 2.4s steps(1,end) infinite}[data-moving] .z3{animation:blink 2.4s steps(1,end) infinite;animation-delay:.6s}
@keyframes travel{to{transform:translateX(-160px)}}@keyframes float{0%,100%{transform:translateY(0)}50%{transform:translateY(-2px)}}@keyframes spin{0%,100%{transform:scaleX(1)}50%{transform:scaleX(.12)}}@keyframes sleep{0%,100%{opacity:.3;transform:translate(0,1px)}50%{opacity:1;transform:translate(2px,-2px)}}@keyframes blink{0%,100%{opacity:.23}35%,85%{opacity:1}}
`;
export function mountCloudyLoader(parent){
 const scene=parent.ownerDocument.createElement('div');
 parent.prepend(scene);
 let previous;
 return {
  update({stage}){
   if(stage===previous)return;
   previous=stage;
   scene.innerHTML=svg+background+(stage>=2?landscape:'')+(stage===3?stars:'')+
     mascot+(stage===3?sleep:'')+'</g></g></svg>';
  },
  dispose(){scene.remove();}
 };
}
