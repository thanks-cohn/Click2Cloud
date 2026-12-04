/* Cloudy V2 Borderless — four-tone LCD pixel scene. No network or operation logic. */
export const LCD_PALETTES=Object.freeze({
 green:Object.freeze(['#9bbc0f','#8bac0f','#306230','#0f380f']),
 gray:Object.freeze(['#c9cec5','#a0aa9e','#626f65','#242e29'])
});
const W=160,H=80;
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
 const colors=LCD_PALETTES[palette]??LCD_PALETTES.green;
 parent.append(canvas);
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
 function draw({stage,f,animating,label,fraction}){
  rect(0,0,W,H,0);
  // Distant hills scroll slowly; the closer ground dashes pass faster.
  if(stage>=2){
  for(let i=-1;i<5;i++){
   const x=i*48-(Math.floor(f/2)%48);
   rect(x,50,8,2,1);rect(x+8,48,8,4,1);rect(x+16,45,12,7,1);rect(x+28,48,8,4,1);rect(x+36,50,12,2,1);
  }
  rect(0,52,160,1,2);rect(0,53,160,10,1);
  for(let i=-1;i<8;i++){const x=i*24-(f*2%24);rect(x,55,13,1,2);rect(x+8,59,7,1,2);}
  }
  // Pixel stars and stepped cloud bob.
  if(stage===3){
  for(const [x,y] of [[15,13],[36,7],[121,10],[143,22]]){rect(x,y,1,3,2);rect(x-1,y+1,3,1,2);}
  }
  const bob=[0,-1,-2,-3,-2,-1,0,1][Math.floor(f/2)%8];
  if(stage>=1)sprite(61,13+bob,f);
  const sleep=Math.floor(f/4)%4;
  if(stage===3){text('Z',102,19-sleep,2);if(sleep>=1)text('Z',110,10-sleep,3);if(sleep>=2)text('Z',118,5,3);}
  // Separate LCD status strip; label remains fixed while the three dots cycle.
  if(stage>=2){rect(0,63,W,17,0);rect(4,63,152,1,2);}
  const dots='.'.repeat(1+Math.floor(f/3)%3);
  const s=label.toUpperCase().slice(0,21),x=Math.max(5,Math.floor((W-(s.length+3)*6)/2));
  text(s,x,67,3);text(animating?dots:'...',x+s.length*6,67,3);
  // Actual supplied progress is one horizontal fill, never a perimeter.
  if(fraction!==null)rect(4,63,Math.round(152*fraction),1,3);
 }
 return {update:draw,dispose(){canvas.remove();}};
}
