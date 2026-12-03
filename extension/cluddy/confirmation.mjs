const headlineMarkup=`<svg class="headline" viewBox="0 0 250 100" role="img" aria-label="REALLY?">
          <defs><linearGradient id="cluddy-pink" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ffbce2"/><stop offset="48%" stop-color="#ff80c3"/><stop offset="100%" stop-color="#f34da7"/></linearGradient></defs>
          <g font-family="Arial Black, Impact, Arial, sans-serif" font-weight="1000" font-size="49" stroke-linejoin="round" transform="translate(11 63) rotate(-3)">
            <text x="0" y="6" textLength="228" lengthAdjust="spacingAndGlyphs" fill="#d68c00" stroke="#d68c00" stroke-width="10">REALLY?</text>
            <text x="0" y="3" textLength="228" lengthAdjust="spacingAndGlyphs" fill="#edaa12" stroke="#edaa12" stroke-width="10">REALLY?</text>
            <text x="0" y="0" textLength="228" lengthAdjust="spacingAndGlyphs" fill="#ffda24" stroke="#ffda24" stroke-width="10">REALLY?</text>
            <text x="0" y="0" textLength="228" lengthAdjust="spacingAndGlyphs" fill="#fff" stroke="#fff" stroke-width="5">REALLY?</text>
            <text x="0" y="0" textLength="228" lengthAdjust="spacingAndGlyphs" fill="url(#cluddy-pink)">REALLY?</text>
          </g>
        </svg>`;

export function showConfirmation(host,{provider,local,bindings,openShortcuts,onClose}){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const notice=document.createElement('section');
 notice.className='notice reward';notice.setAttribute('aria-label','Screenshot destination changed');
 notice.innerHTML=`<button type="button" class="close" aria-label="Dismiss confirmation">×</button>
 <div class="reward-body"><img class="mascot" alt="" width="120" height="116" hidden>
 <div class="message">${local&&!reduced?headlineMarkup:''}
 <div class="instructions"><strong role="status"></strong><div class="keys"></div><span data-instruction></span></div></div></div>
 <div class="track" aria-hidden="true"><div class="timer"></div></div>`;
 const mascot=notice.querySelector('.mascot'),headline=notice.querySelector('.headline'),instructions=notice.querySelector('.instructions');
 instructions.querySelector('strong').textContent='Screenshots now go to '+provider+'.';
 const keys=notice.querySelector('.keys');
 for(const [i,shortcut] of bindings.entries()){
  if(i)keys.append(' or ');
  const group=document.createElement('span');group.setAttribute('aria-label',shortcut);
  for(const [index,key] of shortcut.split('+').entries()){
   if(index)group.append(' + ');
   const cap=document.createElement('kbd');cap.textContent=key;group.append(cap);
  }
  keys.append(group);
 }
 if(bindings.length)notice.querySelector('[data-instruction]').textContent='Press a screenshot shortcut to save a screenshot.';
 else{
  const link=document.createElement('button');link.type='button';link.textContent='Set a screenshot shortcut in Chrome';
  link.onclick=openShortcuts;notice.querySelector('[data-instruction]').append(link);
 }
 const animations=[],timers=[];
 let closed=false;
 function close(){
  if(closed)return;
  closed=true;
  for(const animation of animations)animation.cancel();
  for(const timer of timers)clearTimeout(timer);
  notice.remove();onClose();
 }
 notice.querySelector('.close').onclick=close;
 host.append(notice);
 const animate=(node,frames,options)=>animations.push(node.animate(frames,options));
 try{
  if(local){
   mascot.src=new URL('./cloudy-really.png',import.meta.url).href;
   mascot.hidden=false;
  }
  if(headline){
   instructions.hidden=true;
   animate(mascot,[{opacity:0,transform:'perspective(500px) rotateY(-80deg) rotateZ(-18deg) scale(.45)'},{opacity:1,transform:'perspective(500px) rotateY(-40deg) rotateZ(-8deg) scale(.85)',offset:.35},{opacity:1,transform:'translateY(-3px) rotateZ(2deg) scale(1.08)',offset:.78},{opacity:1,transform:'translateY(0) rotateZ(0) scale(1)'}],{duration:900,fill:'both',easing:'cubic-bezier(.2,.65,.25,1)'});
   animate(headline,[{opacity:0,transform:'scale(.82)'},{opacity:.55,transform:'scale(.96)',offset:.35},{opacity:1,transform:'scale(1)'}],{delay:500,duration:600,fill:'both',easing:'ease-out'});
   timers.push(setTimeout(()=>{
    instructions.hidden=false;
    animate(headline,[{opacity:1},{opacity:0}],{duration:320,fill:'forwards'});
    animate(instructions,[{opacity:0},{opacity:1}],{duration:320,fill:'both'});
    timers.push(setTimeout(()=>{headline.hidden=true;},330));
   },2300));
  }
  if(!reduced){
   animate(notice.querySelector('.timer'),[{transform:'scaleX(1)'},{transform:'scaleX(0)'}],{duration:10000,fill:'forwards'});
   animate(notice,[{opacity:1},{opacity:0}],{delay:9300,duration:700,fill:'forwards'});
  }
  timers.push(setTimeout(close,10000));
 }catch{close();}
 return close;
}
