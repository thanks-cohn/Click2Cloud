/* Cloudy V4 — borderless black/white pixel art. No network or operation logic. */
const W=160,H=80,BLACK='#000000',WHITE='#ffffff';
const glyphs={
 A:[14,17,17,31,17,17,17],B:[30,17,17,30,17,17,30],C:[14,17,16,16,16,17,14],D:[30,17,17,17,17,17,30],E:[31,16,16,30,16,16,31],F:[31,16,16,30,16,16,16],G:[14,17,16,23,17,17,15],H:[17,17,17,31,17,17,17],I:[14,4,4,4,4,4,14],J:[7,2,2,2,18,18,12],K:[17,18,20,24,20,18,17],L:[16,16,16,16,16,16,31],M:[17,27,21,21,17,17,17],N:[17,25,21,19,17,17,17],O:[14,17,17,17,17,17,14],P:[30,17,17,30,16,16,16],Q:[14,17,17,17,21,18,13],R:[30,17,17,30,20,18,17],S:[15,16,16,14,1,1,30],T:[31,4,4,4,4,4,4],U:[17,17,17,17,17,17,14],V:[17,17,17,17,17,10,4],W:[17,17,17,21,21,27,17],X:[17,17,10,4,10,17,17],Y:[17,17,10,4,4,4,4],Z:[31,1,2,4,8,16,31],'.':[0,0,0,0,0,6,6],' ':[0,0,0,0,0,0,0]
};

// The existing visual host controls scheduling, visibility and reduced motion.
export function mountCloudyLoader(parent,{palette='green'}={}){
 const canvas=parent.ownerDocument.createElement('canvas');
 canvas.width=W;canvas.height=H;
 canvas.setAttribute('aria-hidden','true');
 const ctx=canvas.getContext('2d',{alpha:false});
 if(!ctx)throw new Error('Canvas unavailable');
 
 parent.append(canvas);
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
 function draw({stage,f,animating,label,fraction}){
  r(0,0,W,H,BLACK);
  // Sparse pixel horizon, no shading, blending or filters.
  if(stage>=2){
  for(let i=-1;i<5;i++){const x=i*48-Math.floor(f/2)%48;r(x,50,12,1);r(x+12,48,8,1);r(x+20,46,9,1);r(x+29,48,8,1);r(x+37,50,11,1);}
  r(4,53,152,1);for(let i=-1;i<8;i++)r(i*24-(f*2%24),59,9,1);
  }
  if(stage>=1)sprite(61,13+[0,-1,-2,-3,-2,-1,0,1][Math.floor(f/2)%8],f);
  if(stage===3){const z=Math.floor(f/4)%4;text('Z',104,19-z);if(z>=1)text('Z',112,10-z);if(z>=2)text('Z',120,5);}
  if(stage>=2&&fraction===null)r(4,64,152,1);
  const s=label.toUpperCase().slice(0,21),x=Math.max(5,Math.floor((W-(s.length+3)*6)/2));text(s,x,68);text(animating?'.'.repeat(1+Math.floor(f/3)%3):'...',x+s.length*6,68);
  // No perimeter animation. Actual supplied progress uses one simple horizontal fill.
  if(fraction!==null)r(4,64,Math.round(152*fraction),1);
 }
 return {update:draw,dispose(){canvas.remove();}};
}
