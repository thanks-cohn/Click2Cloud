/* Cloudy V2 — four-tone LCD pixel scene. No network or operation logic. */
export const LCD_PALETTES=Object.freeze({
 green:Object.freeze(['#9bbc0f','#8bac0f','#306230','#0f380f']),
 gray:Object.freeze(['#c9cec5','#a0aa9e','#626f65','#242e29'])
});
const W=160,H=80;
const glyphs={
 A:[14,17,17,31,17,17,17],B:[30,17,17,30,17,17,30],C:[14,17,16,16,16,17,14],D:[30,17,17,17,17,17,30],E:[31,16,16,30,16,16,31],F:[31,16,16,30,16,16,16],G:[14,17,16,23,17,17,15],H:[17,17,17,31,17,17,17],I:[14,4,4,4,4,4,14],J:[7,2,2,2,18,18,12],K:[17,18,20,24,20,18,17],L:[16,16,16,16,16,16,31],M:[17,27,21,21,17,17,17],N:[17,25,21,19,17,17,17],O:[14,17,17,17,17,17,14],P:[30,17,17,30,16,16,16],Q:[14,17,17,17,21,18,13],R:[30,17,17,30,20,18,17],S:[15,16,16,14,1,1,30],T:[31,4,4,4,4,4,4],U:[17,17,17,17,17,17,14],V:[17,17,17,17,17,10,4],W:[17,17,17,21,21,27,17],X:[17,17,10,4,10,17,17],Y:[17,17,10,4,4,4,4],Z:[31,1,2,4,8,16,31],'.':[0,0,0,0,0,6,6],' ':[0,0,0,0,0,0,0]
};
const outline=[];
for(let x=3;x<W-3;x++)outline.push([x,2]);
for(let y=3;y<H-3;y++)outline.push([W-3,y]);
for(let x=W-3;x>2;x--)outline.push([x,H-3]);
for(let y=H-3;y>2;y--)outline.push([2,y]);
const css=`:host{display:block;min-width:0;pointer-events:none;--lcd-aspect:2/1}.screen{position:relative;aspect-ratio:var(--lcd-aspect);background:var(--lcd-paper,#9bbc0f);overflow:hidden;border:4px solid #080808;border-radius:7px;box-sizing:border-box}canvas{display:block;width:100%;height:100%;object-fit:contain;image-rendering:pixelated;image-rendering:crisp-edges;image-rendering:pixelated}.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}:host([data-variant=notification]){position:fixed;right:18px;bottom:18px;width:min(344px,calc(100vw - 36px));z-index:2147483000;filter:drop-shadow(0 7px 12px #0009)}:host([data-inline-demo]){position:relative;right:auto;bottom:auto;width:100%;filter:none}`;
export function mountCloudyLoader(parent,{variant='embedded',palette='green',label='Loading',progress=null,signal,inlineDemo=false}={}){
 if(!parent?.append)throw new TypeError('Mount parent required');
 if(!['embedded','notification'].includes(variant))throw new TypeError('Unknown loader variant');
 const doc=parent.ownerDocument,win=doc.defaultView,host=doc.createElement('div');
 host.dataset.variant=variant;if(inlineDemo)host.dataset.inlineDemo='';
 const shadow=host.attachShadow({mode:'open'});shadow.innerHTML='<style>'+css+'</style><div class="screen"><canvas width="160" height="80" aria-hidden="true"></canvas><span class="sr" role="status"></span></div>';
 const canvas=shadow.querySelector('canvas'),ctx=canvas.getContext('2d'),status=shadow.querySelector('.sr'),screen=shadow.querySelector('.screen');
 const motion=win.matchMedia('(prefers-reduced-motion: reduce)');
 let colors=LCD_PALETTES.green,caption='LOADING',fraction=null,raf=0,disposed=false,lastFrame=-1,origin=null;
 function rect(x,y,w,h,c){ctx.fillStyle=colors[c];ctx.fillRect(Math.round(x),Math.round(y),w,h);}
 function text(s,x,y,c){for(const char of s){const g=glyphs[char]??glyphs[' '];for(let j=0;j<7;j++)for(let i=0;i<5;i++)if(g[j]&(16>>i))rect(x+i,y+j,1,1,c);x+=6;}}
 function sprite(x,y,frame){
  // Every block is placed on the native 160x80 integer grid. No antialiasing.
  const r=(a,b,w,h,c)=>rect(x+a,y+b,w,h,c);
  // 2-pixel stepped shadow and puffy silhouette.
  r(10,8,14,2,3);r(6,10,22,4,3);r(2,14,30,4,3);r(0,18,36,10,3);r(2,28,32,4,3);r(6,32,24,2,3);
  r(12,10,10,2,0);r(8,12,18,4,0);r(4,16,26,4,0);r(2,20,32,6,0);r(4,26,28,4,1);r(8,30,20,2,1);r(6,18,24,8,0);
  r(6,26,6,2,2);r(12,28,16,2,2);r(28,26,4,2,2);
  // Sleepy closed eyes, pixel cheeks, little open mouth.
  r(7,20,2,2,3);r(9,22,6,2,3);r(15,20,2,2,3);
  r(21,20,2,2,3);r(23,22,6,2,3);r(29,20,2,2,3);
  r(5,24,4,2,1);r(27,24,4,2,1);r(17,26,4,3,3);
  // Tiny propeller cap, four-tone panels and spinning blades.
  r(10,6,16,4,3);r(12,2,12,4,3);r(14,3,8,3,1);r(12,6,5,2,2);r(17,6,7,2,0);r(8,9,20,2,3);r(17,0,2,3,3);
  const widths=[24,16,4,16],w=widths[frame%4];r(18-Math.floor(w/2),-2,w,2,3);r(17,-3,2,2,2);
 }
 function draw(ms){
  if(!ctx)return;
  const f=motion.matches?0:Math.floor(ms/125);
  rect(0,0,W,H,0);
  // Distant hills scroll slowly; the closer ground dashes pass faster.
  for(let i=-1;i<5;i++){
   const x=i*48-(Math.floor(f/2)%48);
   rect(x,50,8,2,1);rect(x+8,48,8,4,1);rect(x+16,45,12,7,1);rect(x+28,48,8,4,1);rect(x+36,50,12,2,1);
  }
  rect(0,52,160,1,2);rect(0,53,160,10,1);
  for(let i=-1;i<8;i++){const x=i*24-(f*2%24);rect(x,55,13,1,2);rect(x+8,59,7,1,2);}
  // Pixel stars and stepped cloud bob.
  for(const [x,y] of [[15,13],[36,7],[121,10],[143,22]]){rect(x,y,1,3,2);rect(x-1,y+1,3,1,2);}
  const bob=[0,-1,-2,-3,-2,-1,0,1][Math.floor(f/2)%8];
  sprite(61,13+bob,f);
  const sleep=Math.floor(f/4)%4;
  text('Z',102,19-sleep,2);if(sleep>=1)text('Z',110,10-sleep,3);if(sleep>=2)text('Z',118,5,3);
  // Separate LCD status strip; label remains fixed while the three dots cycle.
  rect(0,63,W,17,0);rect(4,63,152,1,2);
  const dots='.'.repeat(1+Math.floor(f/3)%3);
  const s=caption.slice(0,21),x=Math.max(5,Math.floor((W-(s.length+3)*6)/2));
  text(s,x,67,3);text(motion.matches?'...':dots,x+s.length*6,67,3);
  // 1-pixel LCD outline. Actual progress only when provided by the host.
  const length=outline.length,start=(f*9)%length;
  for(let i=0;i<length;i++){
   const [x,y]=outline[i];const delta=(i-start+length)%length;
   const c=fraction===null?(delta<18?3:delta<35?2:1):(i<Math.round(fraction*length)?3:1);
   rect(x,y,1,1,c);
  }
 }
 function tick(now){
  raf=0;if(disposed||motion.matches)return;
  origin??=now;const ms=now-origin,frame=Math.floor(ms/125);
  if(frame!==lastFrame){lastFrame=frame;draw(ms);}
  raf=win.requestAnimationFrame(tick);
 }
 function restart(){if(raf)win.cancelAnimationFrame(raf);raf=0;origin=null;lastFrame=-1;draw(0);if(!disposed&&!motion.matches)raf=win.requestAnimationFrame(tick);}
 function update(next={}){
  if(disposed)return;
  if(Object.hasOwn(next,'palette')){colors=LCD_PALETTES[next.palette]??LCD_PALETTES.green;host.style.setProperty('--lcd-paper',colors[0]);}
  if(Object.hasOwn(next,'label')){const raw=String(next.label??'Loading').replace(/[.…]+$/,'');caption=raw.toUpperCase();status.textContent=raw;}
  if(Object.hasOwn(next,'progress')){const p=next.progress;fraction=typeof p==='number'&&Number.isFinite(p)?Math.max(0,Math.min(1,p)):null;
   if(fraction!==null){screen.setAttribute('role','progressbar');screen.setAttribute('aria-label','Loading progress');screen.setAttribute('aria-valuemin','0');screen.setAttribute('aria-valuemax','100');screen.setAttribute('aria-valuenow',String(Math.round(fraction*100)));}
   else for(const a of ['role','aria-label','aria-valuemin','aria-valuemax','aria-valuenow'])screen.removeAttribute(a);
  }
  draw(Math.max(0,lastFrame)*125);
 }
 function dispose(){if(disposed)return;disposed=true;if(raf)win.cancelAnimationFrame(raf);motion.removeEventListener('change',restart);signal?.removeEventListener('abort',dispose);host.remove();}
 update({palette,label,progress});if(signal?.aborted){dispose();}else{parent.append(host);motion.addEventListener('change',restart);signal?.addEventListener('abort',dispose,{once:true});restart();}
 return {element:host,update,dispose};
}
