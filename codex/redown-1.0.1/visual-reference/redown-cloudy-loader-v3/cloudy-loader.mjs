/* Cloudy V3 — strictly black/white pixel art. No network or operation logic. */
const W=160,H=80,BLACK='#000000',WHITE='#ffffff',PERIOD=125;
const glyphs={
 A:[14,17,17,31,17,17,17],B:[30,17,17,30,17,17,30],C:[14,17,16,16,16,17,14],D:[30,17,17,17,17,17,30],E:[31,16,16,30,16,16,31],F:[31,16,16,30,16,16,16],G:[14,17,16,23,17,17,15],H:[17,17,17,31,17,17,17],I:[14,4,4,4,4,4,14],J:[7,2,2,2,18,18,12],K:[17,18,20,24,20,18,17],L:[16,16,16,16,16,16,31],M:[17,27,21,21,17,17,17],N:[17,25,21,19,17,17,17],O:[14,17,17,17,17,17,14],P:[30,17,17,30,16,16,16],Q:[14,17,17,17,21,18,13],R:[30,17,17,30,20,18,17],S:[15,16,16,14,1,1,30],T:[31,4,4,4,4,4,4],U:[17,17,17,17,17,17,14],V:[17,17,17,17,17,10,4],W:[17,17,17,21,21,27,17],X:[17,17,10,4,10,17,17],Y:[17,17,10,4,4,4,4],Z:[31,1,2,4,8,16,31],'.':[0,0,0,0,0,6,6],' ':[0,0,0,0,0,0,0]
};

const perimeter=[];
for(let x=2;x<W-2;x++)perimeter.push([x,2]);
for(let y=3;y<H-2;y++)perimeter.push([W-3,y]);
for(let x=W-4;x>=2;x--)perimeter.push([x,H-3]);
for(let y=H-4;y>2;y--)perimeter.push([2,y]);
const css=`:host{display:block;min-width:0;pointer-events:none;--cloudy-aspect:2/1}.screen{position:relative;aspect-ratio:var(--cloudy-aspect);background:#000;overflow:hidden;box-sizing:border-box}canvas{display:block;width:100%;height:100%;object-fit:contain;image-rendering:pixelated}.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}:host([data-variant=notification]){position:fixed;right:18px;bottom:18px;width:min(344px,calc(100vw - 36px));z-index:2147483000}:host([data-inline-demo]){position:relative;right:auto;bottom:auto;width:100%}`;
export function mountCloudyLoader(parent,{variant='embedded',label='Loading',progress=null,signal,inlineDemo=false}={}){
 if(!parent?.append)throw new TypeError('Mount parent required');
 if(!['embedded','notification'].includes(variant))throw new TypeError('Unknown loader variant');
 const doc=parent.ownerDocument,win=doc.defaultView,host=doc.createElement('div');
 host.dataset.variant=variant;if(inlineDemo)host.dataset.inlineDemo='';
 const shadow=host.attachShadow({mode:'open'});
 shadow.innerHTML='<style>'+css+'</style><div class="screen"><canvas width="160" height="80" aria-hidden="true"></canvas></div><span class="sr" role="status"></span>';
 const canvas=shadow.querySelector('canvas'),screen=shadow.querySelector('.screen'),status=shadow.querySelector('.sr');
 const ctx=canvas.getContext('2d',{alpha:false});if(!ctx)throw new Error('Canvas unavailable');
 const motion=win.matchMedia('(prefers-reduced-motion: reduce)');
 let caption='LOADING',fraction=null,frame=0,timer=0,disposed=false,paused=false,inView=false;
 function r(x,y,w,h,ink=WHITE){ctx.fillStyle=ink;ctx.fillRect(x,y,w,h);}
 function text(s,x,y){for(const ch of s){const g=glyphs[ch]??glyphs[' '];for(let j=0;j<7;j++)for(let i=0;i<5;i++)if(g[j]&(16>>i))r(x+i,y+j,1,1);x+=6;}}
 function sprite(x,y,f){
  const p=(a,b,w,h,ink)=>r(x+a,y+b,w,h,ink);
  // White stepped silhouette, black cut-out eyes and mouth.
  p(10,8,14,4);p(6,12,22,4);p(2,16,30,4);p(0,20,36,8);p(2,28,32,4);p(6,32,24,2);
  p(8,21,2,2,BLACK);p(10,23,5,2,BLACK);p(15,21,2,2,BLACK);
  p(21,21,2,2,BLACK);p(23,23,5,2,BLACK);p(28,21,2,2,BLACK);p(17,27,3,3,BLACK);
  p(10,6,16,3);p(12,2,12,4);p(17,0,2,3);p(16,3,2,3,BLACK);
  const w=[24,16,4,16][f%4];p(18-Math.floor(w/2),-2,w,2);
 }
 function draw(){
  if(disposed)return;const f=motion.matches?0:frame;
  r(0,0,W,H,BLACK);
  // Sparse pixel horizon, no shading, blending or filters.
  for(let i=-1;i<5;i++){const x=i*48-Math.floor(f/2)%48;r(x,50,12,1);r(x+12,48,8,1);r(x+20,46,9,1);r(x+29,48,8,1);r(x+37,50,11,1);}
  r(4,53,152,1);for(let i=-1;i<8;i++)r(i*24-(f*2%24),59,9,1);
  sprite(61,13+[0,-1,-2,-3,-2,-1,0,1][Math.floor(f/2)%8],f);
  const z=Math.floor(f/4)%4;text('Z',104,19-z);if(z>=1)text('Z',112,10-z);if(z>=2)text('Z',120,5);
  r(4,64,152,1);
  const s=caption.slice(0,21),x=Math.max(5,Math.floor((W-(s.length+3)*6)/2));text(s,x,68);text(motion.matches?'...':'.'.repeat(1+Math.floor(f/3)%3),x+s.length*6,68);
  // Only illuminate the moving segment or actual supplied progress.
  const n=perimeter.length,start=(f*9)%n,count=fraction===null?36:Math.round(fraction*n);
  for(let i=0;i<count;i++){const [x,y]=perimeter[(fraction===null?start+i:i)%n];r(x,y,1,1);}
 }
 function stop(){if(timer){win.clearTimeout(timer);timer=0;}}
 function active(){return !disposed&&!paused&&inView&&!doc.hidden&&!motion.matches&&host.isConnected;}
 function schedule(){if(!timer&&active())timer=win.setTimeout(()=>{timer=0;if(!active())return;frame=(frame+1)%115200;draw();schedule();},PERIOD);}
 function sync(){stop();if(!disposed&&inView&&!doc.hidden&&host.isConnected)draw();schedule();}
 function setPaused(value){paused=!!value;sync();}
 function update(next={}){
  if(disposed)return;
  if(Object.hasOwn(next,'label')){const raw=String(next.label??'Loading').replace(/[.…]+$/,'');caption=raw.toUpperCase();status.textContent=raw;}
  if(Object.hasOwn(next,'progress')){const p=next.progress;fraction=typeof p==='number'&&Number.isFinite(p)?Math.max(0,Math.min(1,p)):null;
   if(fraction!==null){screen.setAttribute('role','progressbar');screen.setAttribute('aria-label',status.textContent||'Loading');screen.setAttribute('aria-valuemin','0');screen.setAttribute('aria-valuemax','100');screen.setAttribute('aria-valuenow',String(Math.round(fraction*100)));}
   else for(const a of ['role','aria-label','aria-valuemin','aria-valuemax','aria-valuenow'])screen.removeAttribute(a);
  }
  if(inView&&!doc.hidden&&host.isConnected)draw();
 }
 const observer=typeof win.IntersectionObserver==='function'?new win.IntersectionObserver(entries=>{inView=!!entries.at(-1)?.isIntersecting;sync();}):null;
 function dispose(){if(disposed)return;disposed=true;stop();observer?.disconnect();doc.removeEventListener('visibilitychange',sync);motion.removeEventListener('change',sync);signal?.removeEventListener('abort',dispose);host.remove();}
 if(signal?.aborted){dispose();return {element:host,update,dispose,setPaused};}
 parent.append(host);inView=!observer;update({label,progress});draw();observer?.observe(host);doc.addEventListener('visibilitychange',sync);motion.addEventListener('change',sync);signal?.addEventListener('abort',dispose,{once:true});schedule();
 return {element:host,update,dispose,setPaused};
}
