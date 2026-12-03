import {mountCloudyLoader as monochrome} from './cloudy-monochrome.mjs';
import {mountCloudyLoader as lcd,LCD_PALETTES} from './cloudy-lcd.mjs';
import {mountCloudyLoader as consoleScene,consoleMotion} from './cloudy-console.mjs';

const appearances={
 mono:{mount:monochrome,paper:'#000',ink:'#fff'},
 gray:{mount:lcd,paper:LCD_PALETTES.gray[0],ink:LCD_PALETTES.gray[3]},
 green:{mount:lcd,paper:LCD_PALETTES.green[0],ink:LCD_PALETTES.green[3]},
 console:{mount:consoleScene,paper:'#080808',ink:'#deebf5'}
};
const styles=`
:host([data-paused]) *{animation-play-state:paused!important}
:host{display:block;position:relative;width:min(100%,344px);max-height:100%;aspect-ratio:2/1;pointer-events:none;container-type:inline-size}
:host([data-floating]){position:fixed;right:18px;bottom:18px;width:min(344px,calc(100vw - 36px));z-index:2147482999}
:host([data-preparing]){width:min(253px,calc(100vw - 36px))}
.screen{position:absolute;inset:0;overflow:hidden;background:var(--cloudy-paper);color:var(--cloudy-ink)}
canvas{position:absolute;inset:0;width:100%;height:100%;image-rendering:pixelated}
.caption{position:absolute;inset-inline:0;top:84%;text-align:center;white-space:nowrap;text-transform:uppercase;
 font:700 min(4.8cqw,15px)/1 ui-monospace,Consolas,monospace;letter-spacing:.05em}
.console .caption{top:auto;bottom:6px;font-size:min(5cqw,11px);letter-spacing:1.4px}
.dots{display:inline-flex;inline-size:1.8em;justify-content:space-between}
.dots i{font-style:normal}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.progress{position:absolute;inset-inline:2.5%;top:80%;height:1px;transform-origin:left;background:currentColor}
.console .progress{top:auto;bottom:2px;color:#59d9ff}
`;
const sheets=new WeakMap();
function sheetFor(win){
 if(!sheets.has(win)){
  const sheet=new win.CSSStyleSheet();
  sheet.replaceSync(styles+consoleMotion);
  sheets.set(win,sheet);
 }
 return sheets.get(win);
}

// Shared by pre-sized preview surfaces, the local Settings demo and Worker feedback.
export function mountCloudy(parent,{appearance='mono',full=false,floating=false,immediate=false,label='Loading',progress=null,announce=false}={}){
 const doc=parent.ownerDocument,win=doc.defaultView;
 const selected=Object.hasOwn(appearances,appearance)?appearances[appearance]:appearances.mono;
 const pixelCaption=selected.mount===monochrome;
 const usingConsole=selected.mount===consoleScene;
 const host=doc.createElement('div'),screen=doc.createElement('div'),caption=doc.createElement('div');
 host.className='cloudy-loader';host.dataset.appearance=appearance;
 host.toggleAttribute('data-floating',floating);
 const shadow=host.attachShadow({mode:'open'});
 shadow.adoptedStyleSheets=[sheetFor(win)];
 screen.className=usingConsole?'screen console':'screen';
 screen.style.setProperty('--cloudy-paper',selected.paper);
 screen.style.setProperty('--cloudy-ink',selected.ink);
 caption.className='caption';caption.setAttribute('aria-hidden','true');
 const context=doc.createElement('span');
 context.className='sr';
 if(announce)context.setAttribute('role','status');
 else context.setAttribute('aria-hidden','true');
 const bar=doc.createElement('div');
 bar.className='progress';
 shadow.append(screen,context);screen.append(caption,bar);
 parent.append(host);
 let scene,timer,disposed=false,failed=false,paused=true,reduced=false,offset=0,started=0;
 let fraction,labelText;
 const stop=()=>{win.clearTimeout(timer);timer=undefined;};
 function plain(text=labelText??'Loading'){
  caption.hidden=false;
  caption.textContent=text+'...';
  screen.removeAttribute('data-moving');
  host.dataset.stage='0';
 }
 function discardScene(){
  try{scene?.dispose();}catch{}
  scene=undefined;
  for(const child of [...screen.children])if(child!==caption&&child!==bar)child.remove();
 }
 function fail(){
  failed=true;stop();discardScene();plain('Loading');host.dataset.failed='';
 }
 function update({label:nextLabel=label,progress:nextProgress=progress}={}){
  labelText=String(nextLabel).replace(/[.…]+$/,'');
  fraction=typeof nextProgress==='number'&&Number.isFinite(nextProgress)?Math.max(0,Math.min(1,nextProgress)):null;
  context.textContent=labelText+(fraction===null?'…':` ${Math.round(fraction*100)}%`);
  bar.hidden=fraction===null||!usingConsole;
  bar.style.transform=`scaleX(${fraction??0})`;
  if(!paused)paint();
 }
 function paint(){
  stop();
  if(disposed||failed||paused)return;
  try{
   const elapsed=offset+win.performance.now()-started;
   const stage=reduced?0:immediate||full&&elapsed>=600?3:full&&elapsed>=350?2:elapsed>=150?1:0;
   const moving=stage===3||stage===1&&!full;
   host.dataset.stage=String(stage);
   host.dataset.detail=full||immediate?'full':'simple';
   if(!stage&&!pixelCaption){discardScene();plain();}
   else{
    scene??=selected.mount(screen,{palette:appearance});
    screen.toggleAttribute('data-moving',moving);
    if(usingConsole){
     caption.hidden=false;
     if(!caption.querySelector('.dots')){
      caption.textContent=labelText;
      const dots=doc.createElement('span');dots.className='dots';dots.innerHTML='<i>.</i><i>.</i><i>.</i>';caption.append(dots);
     }
    }else caption.hidden=true;
    const animationStart=immediate?0:full?600:150;
    scene.update({stage,f:moving?Math.floor(Math.max(0,elapsed-animationStart)/125)%115200:0,animating:moving,label:labelText,fraction});
   }
   const delay=reduced?null:stage===0?150-elapsed:!moving?((stage===1?350:600)-elapsed):usingConsole?null:125;
   if(delay!==null)timer=win.setTimeout(paint,Math.max(1,delay));
  }catch{fail();}
 }
 update();
 if(pixelCaption){
  try{
   scene=selected.mount(screen,{palette:appearance});
   caption.hidden=true;host.dataset.stage='0';
   scene.update({stage:0,f:0,animating:false,label:labelText,fraction});
  }catch{fail();}
 }else plain();
 return {
  element:host,
  update(values){try{if(!disposed&&!failed)update(values);}catch{fail();}},
  setPaused(value){
   if(disposed||paused===value)return;
   paused=value;host.toggleAttribute('data-paused',paused);
   try{
    if(paused){offset+=win.performance.now()-started;stop();}
    else {started=win.performance.now();paint();}
   }catch{fail();}
  },
  setReducedMotion(value){if(reduced!==value){reduced=value;paint();}},
  destroy(){if(disposed)return;disposed=true;stop();discardScene();host.remove();}
 };
}
