// Isolated visual simulation. No production controller, Chrome APIs, storage or provider I/O.
const $=id=>document.getElementById(id);
const providers=[['drive','connect','prepare-folder','Google Drive'],['dropbox','dropbox-connect','dropbox-prepare','Dropbox'],['onedrive','onedrive-connect','onedrive-prepare','OneDrive']];
let states={},minimal=false;
function tab(name){for(const t of document.querySelectorAll('[role=tab]')){let on=t.getAttribute('aria-controls')===name;t.setAttribute('aria-selected',on);t.tabIndex=on?0:-1;$(t.getAttribute('aria-controls')).hidden=!on;}}
function render(){for(const [id,button,retry,name] of providers){const s=states[id]||'off',on=s==='on'||s==='folder';$(id+'-card').classList.toggle('disconnected',!on);$(id+'-state').classList.toggle('ready',on);$(id+'-state').textContent=on?'Connected':s==='loading'?'Connecting':'Not connected';$(button).textContent=on?'Log out':'Connect';$(button).disabled=s==='loading';$(retry).hidden=s!=='folder';if($(id+'-forget'))$(id+'-forget').hidden=s!=='expired';$(id+'-note').textContent=s==='folder'?'Cloud folder unavailable. Retry folder preparation.':s==='expired'?'Reconnect '+name+' to continue.':s==='loading'?'Connecting…':on?(id==='drive'?'My Drive is ready.':id==='dropbox'?'My Box is Ready!':'OneDrive is Ready!'):(id==='drive'?'Connect to save files to Google Drive.':'Connect with your '+name+' account.');$(id+'-note').hidden=minimal&&s!=='folder'&&s!=='expired';}document.querySelector('.provider-tagline').hidden=minimal;document.querySelector('#local-card .subtle').hidden=minimal;$('loading').hidden=!Object.values(states).includes('loading');}
function preset(s){states={drive:'off',dropbox:'off',onedrive:'off'};if(s==='connected')Object.keys(states).forEach(k=>states[k]='on');if(s==='mixed')Object.assign(states,{drive:'on',dropbox:'expired',onedrive:'folder'});if(s==='loading')states.drive='loading';render();tab('providers');}
for(const [id,button,retry] of providers){$(button).onclick=()=>{states[id]=['on','folder'].includes(states[id])?'off':'on';render()};$(retry).onclick=()=>{states[id]='on';render()};if($(id+'-forget'))$(id+'-forget').onclick=()=>{states[id]='off';render()};}
for(const t of document.querySelectorAll('[role=tab]'))t.onclick=()=>tab(t.getAttribute('aria-controls'));
$('debug-mode').onchange=()=>{$('advanced-tools').hidden=$('recordings').hidden=!$('debug-mode').checked;};
$('version').textContent='0.1.15';$('assignments').textContent='Binding 1 · Alt+Q | Binding 2 · Unassigned';$('capture-keys').textContent=$('assignments').textContent;
for(const k of ['menu','screenshot']){$(k+'-redown').checked=true;$(k+'-status').textContent=k==='menu'?'Ready · Chrome acknowledged · Native redown · revision 8':'Ready · Alt+Q · Choices 6 · revision 0';const box=$(k+'-choices');const update=()=>box.querySelector('.selection-status').textContent=box.querySelectorAll('input:checked').length+' destinations selected';box.onchange=update;update();}
function history(){const a=$('activity');a.replaceChildren();$('empty').hidden=true;for(const d of ['Downloads/ReDown','My Drive/redown','Dropbox/redown','OneDrive root']){const li=document.createElement('li');li.textContent='Right-click save · complete';const t=document.createElement('time');t.textContent='Simulated example';const x=document.createElement('div');x.textContent=d+' · example.webp · complete';li.append(t,x);a.append(li);}tab('history');}
$('refresh').onclick=history;$('dismiss').onclick=()=>$('notice').hidden=true;
window.lab={preset,tab,history,minimal:v=>{minimal=v;render()},notify:(message,severity)=>{$('notice-text').textContent=message;$('notice').dataset.severity=severity;$('notice').hidden=false},dismiss:()=>$('notice').hidden=true};preset('disconnected');
// Modular fixture adapter. Each iframe owns its own state and override stylesheet.
const moduleId=null; // Single assembled mockup; all four tabs remain available.
const fixed=['providers','history','settings','screenshots'].includes(moduleId)?moduleId:null;
if(fixed){tab(fixed);for(const t of document.querySelectorAll('[role=tab]')){t.onclick=()=>tab(fixed);t.setAttribute('aria-disabled',String(t.getAttribute('aria-controls')!==fixed));} }
const oldTab=window.lab.tab;window.lab.tab=name=>oldTab(fixed||name);
const sampleOutputs=[['Downloads/ReDown','Browser complete · full source metadata'],['Drive folder','Drive complete · provider checksum'],['Dropbox/redown','Dropbox complete · provider checksum'],['OneDrive root','OneDrive complete · SHA-256 readback']];
function richHistory(state='complete'){const a=$('activity');a.replaceChildren();$('empty').hidden=state!=='empty';$('history-pages').hidden=state==='empty';$('history-prev').disabled=true;$('history-next').disabled=false;$('history-page').textContent='Page 1 of 2';if(state==='empty')return;for(let j=0;j<sampleOutputs.length;j++){let [dest,evidence]=sampleOutputs[j];const li=document.createElement('li');li.dataset.operationId='fixture-'+j;li.setAttribute('role','group');li.setAttribute('aria-label','Example operation '+j);const title=document.createElement('strong');title.textContent=(j%2?'Screenshot':'Right-click save')+' · '+state;const time=document.createElement('time');time.textContent='12/15/2026, 3:00:00 AM';const line=document.createElement('div');line.dataset.outputId='fixture-output-'+j;line.textContent=dest+' · example-'+(j+1)+'.webp · '+(state==='complete'?evidence:state);li.append(title,time,line);if(state==='complete'){const proof=document.createElement('details');const sum=document.createElement('summary');sum.textContent='Save evidence';const code=document.createElement('code');code.textContent='7518 bytes · Source SHA-256 '+('0123456789abcdef'.repeat(4));const identity=document.createElement('p');identity.setAttribute('role','group');identity.textContent='Output ID fixture-output-'+j;proof.append(sum,code,identity);li.append(proof);}a.append(li);}}
window.lab.history=richHistory;$('refresh').onclick=()=>richHistory('complete');
function configState(kind,state){const panel=document.querySelector('.manifest[data-kind='+kind+']');panel.querySelector('.draft').hidden=state!=='preview';panel.querySelector('.undo').hidden=state!=='undo';panel.querySelector('.preview-status').textContent='Ready to apply to revision 8.';$(kind+'-selected').textContent=state==='preview'?'example-manifest.json':'';if(kind==='screenshot'){$('toggle-rules').hidden=state!=='rules';$('routing-note').textContent=state==='rules'?'Screenshot Manifest in use · 2 active rules. Your choices are saved separately.':'';}}
const rateRoot=$('concurrency');for(const kind of ['screenshot','native']){const field=document.createElement('fieldset');field.id='rate-'+kind;field.className='rate';field.innerHTML='<legend>'+(kind==='native'?'Right Click +':'Screenshot')+'</legend><label>Policy <select><option>Default</option><option>Custom</option></select></label><label>Actions <input type="number" step="1" min="1"></label><label>In <input type="number" step="any" min="0"></label><label>Time unit <select><option>seconds</option><option>ms</option></select></label><p aria-live="polite"></p><button>Apply</button> <button>Reset</button><output></output>';rateRoot.append(field);const [mode,unit]=field.querySelectorAll('select'),inputs=field.querySelectorAll('input'),buttons=field.querySelectorAll('button'),note=field.querySelector('p'),out=field.querySelector('output');const update=()=>{const custom=mode.value==='Custom';[...inputs,unit].forEach(el=>el.disabled=!custom);note.textContent=(custom?'Custom. ':'Default. ')+(kind==='screenshot'?'One capture at a time. 550 ms pacing. Chrome ceiling 2/s.':'Menu selections share one budget. Local 24, Drive 12, Dropbox 12 and OneDrive 12 pending. Provider limits can reduce throughput.');};mode.onchange=update;buttons[0].onclick=()=>out.textContent=' Simulated saved';buttons[1].onclick=()=>{mode.value='Default';update();out.textContent=' Simulated reset'};update();}
window.lab.fixture=(name)=>{if(fixed==='providers'){preset(name);return;}if(fixed==='history'){richHistory(name);return;}if(fixed==='settings'){$('debug-mode').checked=name==='debug';$('debug-mode').onchange();configState('menu',name);return;}if(fixed==='screenshots')configState('screenshot',name);};
richHistory('complete');
// Ani-Lab only: optional header appearance proposal. The original header and
// baseline shelf.css remain unchanged when the proposal is not selected.
const headerArt=document.querySelector('.brand-art'),headerRail=document.querySelector('.rail');
const originalHeaderSrc=headerArt.dataset.baselineSrc,originalHeaderAlt=headerArt.getAttribute('alt');
// No baseline image source is assigned until the parent explicitly selects it.
// Keep the slot occupied, but reveal only the currently selected decoded asset.
let artRevision=0,requestedArt=null;
function waitForHeaderArt(){if(requestedArt===null)return;artRevision++;requestedArt=null;headerArt.style.visibility='hidden';headerArt.removeAttribute('src');}
async function showHeaderArt(src){if(!src||requestedArt===src)return;const revision=++artRevision;requestedArt=src;headerArt.style.visibility='hidden';headerArt.src=src;try{await headerArt.decode();if(revision===artRevision&&requestedArt===src)headerArt.style.visibility='';}catch(error){if(revision===artRevision){requestedArt=null;headerArt.removeAttribute('src');console.warn('Selected header artwork could not decode',error);}}}
const originalSubtitle=headerRail.querySelector('small');
const comingSoon=document.querySelector('#providers .coming');
const providerMarks=[['drive-card','google-drive'],['dropbox-card','dropbox'],['onedrive-card','onedrive']].map(([id,name])=>{const box=$(id).querySelector('.logo'),original=box.querySelector('svg'),logo=document.createElement('img');logo.src='provider-logos/'+name+'.svg';logo.alt='';logo.className='lab-provider-mark';logo.hidden=true;box.append(logo);return {box,original,logo};});
const localIconBox=$('local-card').querySelector('.local-art'),localIconFallback=localIconBox.querySelector('svg'),localIcon=new Image();
localIcon.alt='';localIcon.className='lab-local-mark';localIcon.hidden=true;
let localIconReady=false,localIconEnabled=false;
function paintLocalIcon(){localIconFallback.toggleAttribute('hidden',localIconEnabled&&localIconReady);localIcon.hidden=!(localIconEnabled&&localIconReady);}
localIcon.onload=()=>{localIconReady=localIcon.naturalWidth>0;paintLocalIcon();};
localIcon.onerror=()=>{localIconReady=false;paintLocalIcon();};
localIconBox.append(localIcon);
localIcon.src=new URL('theme-icons/local.png',location.href).href;
function paintProviderMarks(enabled){for(const {box,original,logo} of providerMarks){original.toggleAttribute('hidden',enabled);logo.hidden=!enabled;box.classList.toggle('lab-brand-logo',enabled);}localIconEnabled=enabled;paintLocalIcon();if(comingSoon)comingSoon.hidden=enabled;}
const splitSubtitle=document.createElement('small');splitSubtitle.id='lab-provider-subtitle';splitSubtitle.hidden=true;
const cloudSubtitle=document.createElement('span');cloudSubtitle.id='lab-cloud-subtitle';
const localSubtitle=document.createElement('span');localSubtitle.id='lab-local-subtitle';
splitSubtitle.append(cloudSubtitle,localSubtitle);originalSubtitle.after(splitSubtitle);
const headerThemeStyle=document.createElement('style');headerThemeStyle.id='lab-header-theme-style';document.head.append(headerThemeStyle);
headerThemeStyle.textContent=`
@font-face { font-family:"Schoolbell"; src:url("fonts/Schoolbell-Regular.ttf") format("truetype"); font-weight:400; font-style:normal; font-display:swap; }
@font-face { font-family:"Finger Paint"; src:url("fonts/FingerPaint-Regular.ttf") format("truetype"); font-weight:400; font-style:normal; font-display:swap; }
@font-face { font-family:"Just Me Again Down Here"; src:url("fonts/JustMeAgainDownHere.ttf") format("truetype"); font-weight:400; font-style:normal; font-display:swap; }
@font-face { font-family:"Mansalva"; src:url("fonts/Mansalva-Regular.ttf") format("truetype"); font-weight:400; font-style:normal; font-display:swap; }
@font-face { font-family:"Reenie Beanie"; src:url("fonts/ReenieBeanie.ttf") format("truetype"); font-weight:400; font-style:normal; font-display:swap; }
html[data-cluddy-header] .rail { position:relative; gap:8px; padding-right:10px; }
html[data-cluddy-header] .rail h1 { font-family:"Finger Paint",cursive; font-weight:400; font-size:1.8rem; letter-spacing:0; line-height:1.1; }
html[data-cluddy-header][data-provider-description-font=handwritten] #providers .provider .subtle { font-family:"Reenie Beanie",cursive; font-size:1.25rem; font-weight:400; line-height:1.1; letter-spacing:0; }
html[data-cluddy-header][data-provider-description-font=just-me-again] #providers .provider .subtle { font-family:"Just Me Again Down Here",cursive; font-size:1.25rem; font-weight:400; line-height:1.15; letter-spacing:0; }
html[data-cluddy-header][data-provider-description-font=schoolbell] #providers .provider .subtle { font-family:"Schoolbell",cursive; font-size:1.05rem; font-weight:400; line-height:1.3; letter-spacing:0; }
html[data-cluddy-header][data-provider-description-font=finger-paint] #providers .provider .subtle { font-family:"Finger Paint",cursive; font-size:0.9rem; font-weight:400; line-height:1.4; letter-spacing:0; }
#lab-provider-font-card { margin-bottom:12px; }
#lab-provider-font-card select { width:100%; min-width:0; font:inherit; color:var(--ink); background:var(--paper); border:1.5px solid; border-radius:6px; padding:7px; }
#lab-provider-font-card label { display:grid; gap:6px; margin-top:8px; cursor:pointer; }
#lab-provider-font-card input { accent-color:var(--ink); width:18px; height:18px; flex:none; }
html[data-cluddy-header] .rail > div { flex:1; min-width:0; }
html[data-cluddy-header] .rail small { font-size:.56rem; overflow-wrap:anywhere; }
#lab-provider-subtitle span { display:block; line-height:1.45; letter-spacing:.07em; }
#lab-cloud-subtitle { color:#315188; }
#lab-local-subtitle { color:#916014; margin-top:2px; }
html[data-cluddy-theme=night] #lab-cloud-subtitle { color:#aec8ff; }
html[data-cluddy-theme=night] #lab-local-subtitle { color:#f6cf72; }
html[data-cluddy-header] .brand-art { width:64px; height:64px; object-fit:contain; object-position:center; flex:0 0 64px; }
.lab-brand-logo { background:#fff; color:#202329; }
.lab-provider-mark { width:78%; height:78%; object-fit:contain; }
.lab-local-mark { width:100%; height:100%; object-fit:contain; display:block; }
.lab-local-mark[hidden],.local-art svg[hidden] { display:none!important; }
html[data-cluddy-header] #local-card { margin-bottom:0; }
#lab-theme-toggle { margin-left:auto; flex:none; align-self:flex-start; display:grid; place-items:center; width:34px; height:34px; padding:5px; border-radius:9px; }
#lab-theme-toggle svg { width:20px; height:20px; fill:none; stroke:currentColor; stroke-width:1.8; stroke-linecap:round; stroke-linejoin:round; }
#lab-theme-toggle img { display:block; width:28px; height:28px; object-fit:contain; pointer-events:none; }
#lab-theme-toggle { padding:0; border:0; box-shadow:none; border-radius:0; background:transparent; width:44px; height:44px; }
#lab-theme-toggle:hover,#lab-theme-toggle:active { background:transparent; box-shadow:none; transform:none; }
#lab-theme-toggle img { width:40px; height:40px; }
html[data-cluddy-theme=night] #lab-theme-toggle { box-shadow:none; background:transparent; }
#lab-theme-toggle:focus-visible { outline:2px solid currentColor; outline-offset:2px; }
html[data-cluddy-header] .provider .subtle { overflow-wrap:anywhere; }
html[data-cluddy-header] .loading { top:87px; z-index:3; }
html[data-cluddy-theme=night] { color-scheme:dark; --ink:#e6eafa; --paper:#202632; --blue:#384b75; --quiet:#b6c0d5; }
html[data-cluddy-theme=night] body { background:#141821 radial-gradient(#8795c622 .65px,transparent .65px) 0 0/12px 12px; }
html[data-cluddy-theme=night] .shell { border-color:#9caad2; box-shadow:6px 6px 0 #090c14; }
html[data-cluddy-theme=night] button { box-shadow:2px 2px 0 #0e1420; }
html[data-cluddy-theme=night] .provider { box-shadow:3px 3px 0 #0c1019; }
html[data-cluddy-theme=night] .drive { background:#243e37; }
html[data-cluddy-theme=night] .drive.disconnected { background:#28354d; }
html[data-cluddy-theme=night] .drive.disconnected .action { background:#35476a; }
html[data-cluddy-theme=night] .local { background:#473b2a; }
html[data-cluddy-theme=night] .state.ready { color:#a3e7be; }
html[data-cluddy-theme=night] .tabs [aria-selected=true] { background:#495c88; box-shadow:2px 2px #0e1420; }
html[data-cluddy-theme=night] .coming,html[data-cluddy-theme=night] .foot { background:#282e3b; color:#c6d0e2; border-color:#8794b3; }
html[data-cluddy-theme=night] .loading { background:#473b2a; }
html[data-cluddy-theme=night] .drive-icon svg { stroke:#aec8ff; }
/* Readable night-mode surfaces in the other three independent modules. */
html[data-cluddy-theme=night] #t-history[aria-selected=true] { background:#654f2d; }
html[data-cluddy-theme=night] #t-settings[aria-selected=true] { background:#2c5648; }
html[data-cluddy-theme=night] #t-screenshots[aria-selected=true] { background:#67443b; }
html[data-cluddy-theme=night] .destinations,
html[data-cluddy-theme=night] .manifest[data-kind=screenshot] { background:#28354d; }
html[data-cluddy-theme=night] .manifest[data-kind=menu] { background:#243e37; }
html[data-cluddy-theme=night] #screenshot-choices { background:#493630; }
html[data-cluddy-theme=night] .shortcuts { background:#473b2a; }
html[data-cluddy-theme=night] .debug-card,html[data-cluddy-theme=night] .advanced { background:#282e3b; }
html[data-cluddy-theme=night] .choice { background:#202632; border-color:#62728e; }
html[data-cluddy-theme=night] .choice:has(input:checked) { background:#344153; border-color:var(--ink); }
html[data-cluddy-theme=night] .setting-button small { background:#374357; }
html[data-cluddy-theme=night] .notice { background:#243e37; }
html[data-cluddy-theme=night] .notice[data-severity=error] { background:#603a38; }
html[data-cluddy-theme=night] .notice[data-severity=warning] { background:#584627; }
html[data-cluddy-theme=night] .notice[data-severity=info] { background:#34466b; }
html[data-cluddy-theme=night] .rate input,html[data-cluddy-theme=night] .rate select,
html[data-cluddy-theme=night] #recordings input:not([type=radio]),html[data-cluddy-theme=night] #recordings select { color:#e6eafa; background:#202632; }
html[data-cluddy-theme=night] #recordings input::placeholder,html[data-cluddy-theme=night] .rate input::placeholder { color:#aec8ff; }
`;
const themeButton=document.createElement('button');themeButton.type='button';themeButton.id='lab-theme-toggle';themeButton.hidden=true;
headerRail.append(themeButton);
// The user-approved custom PNGs are the only theme icon artwork.
let headerConfig=null;
let themeIconGeneration=0;
const iconFiles={day:'moon.png',night:'sun.png'};
const themeImages=new Map();
function themeImage(filename){
 if(!themeImages.has(filename)){
  const img=new Image();img.alt='';img.setAttribute('aria-hidden','true');
  img.src=new URL('theme-icons/'+filename,location.href).href;
  themeImages.set(filename,img.decode().then(()=>img).catch(()=>{themeImages.delete(filename);return null;}));
 }
 return themeImages.get(filename);
}
for(const file of Object.values(iconFiles))void themeImage(file);
let activeThemeIcon=null;
async function paintThemeIcon(night){
 const file=night?iconFiles.night:iconFiles.day;
 if(activeThemeIcon===file&&themeButton.firstChild)return;
 const generation=++themeIconGeneration;
 themeButton.replaceChildren(); activeThemeIcon=null;
 const img=await themeImage(file);
 if(generation!==themeIconGeneration)return;
 if(img){themeButton.replaceChildren(img);activeThemeIcon=file;}
 else {const text=document.createElement('span');text.textContent=night?'Day':'Night';themeButton.replaceChildren(text);}
}

// The outline generator crops to the foreground matte; recreate that matte for
// the color original, then frame both in a common square without editing assets.
const headerPairPaths=['../redown-cluddy-outline-lab/originals/success-cloud-mascot.png','../redown-cluddy-outline-lab/outlines/success-cloud-mascot.png'];
let normalizedPair=null,normalizing=null,normalizationFailed=false;
const loadHeaderImage=async src=>{const image=new Image();image.src=src;await image.decode();return image;};
function colorForeground(image){const scale=Math.min(1,384/Math.max(image.naturalWidth,image.naturalHeight)),w=Math.max(1,Math.round(image.naturalWidth*scale)),h=Math.max(1,Math.round(image.naturalHeight*scale));const c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0,w,h);const im=ctx.getImageData(0,0,w,h),d=im.data,fg=new Uint8Array(w*h);let clear=0;for(let i=0;i<fg.length;i++){fg[i]=d[i*4+3]>28?1:0;if(!fg[i])clear++;}if(clear<fg.length*.01){const corners=[0,w-1,(h-1)*w,w*h-1],bg=[0,1,2].map(k=>corners.reduce((sum,i)=>sum+d[i*4+k],0)/4),seen=new Uint8Array(fg.length),q=[];function add(i){if(seen[i])return;seen[i]=1;if(bg.reduce((sum,v,k)=>sum+(d[i*4+k]-v)**2,0)<52**2){fg[i]=0;q.push(i);}}for(let x=0;x<w;x++){add(x);add((h-1)*w+x);}for(let y=0;y<h;y++){add(y*w);add(y*w+w-1);}for(let j=0;j<q.length;j++){const i=q[j],x=i%w,y=Math.floor(i/w);if(x)add(i-1);if(x<w-1)add(i+1);if(y)add(i-w);if(y<h-1)add(i+w);}}let left=w,top=h,right=-1,bottom=-1;for(let i=0;i<fg.length;i++){if(!fg[i]){d[i*4+3]=0;continue;}const x=i%w,y=Math.floor(i/w);left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y);}if(right<left||bottom<top)throw Error('Empty mascot foreground');ctx.putImageData(im,0,0);return {image:c,x:left,y:top,w:right-left+1,h:bottom-top+1};}
function outlineForeground(image){const c=document.createElement('canvas');c.width=image.naturalWidth;c.height=image.naturalHeight;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0);const d=ctx.getImageData(0,0,c.width,c.height).data;let left=c.width,top=c.height,right=-1,bottom=-1;for(let i=0;i<c.width*c.height;i++){if(d[i*4+3]<=28)continue;const x=i%c.width,y=Math.floor(i/c.width);left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y);}if(right<left||bottom<top)throw Error('Empty outline foreground');return {image:c,x:left,y:top,w:right-left+1,h:bottom-top+1};}
function normalizeHeaderPair(){if(normalizing)return normalizing;normalizing=Promise.all(headerPairPaths.map(loadHeaderImage)).then(([day,night])=>{const color=colorForeground(day),outline=outlineForeground(night),scale=224/Math.max(color.w,color.h),w=Math.round(color.w*scale),h=Math.round(color.h*scale),x=Math.round((256-w)/2),y=Math.round((256-h)/2);function frame(src){const c=document.createElement('canvas');c.width=c.height=256;c.getContext('2d').drawImage(src.image,src.x,src.y,src.w,src.h,x,y,w,h);return c.toDataURL('image/png');}normalizedPair=[frame(color),frame(outline)];if(headerConfig)paintHeader();}).catch(error=>{normalizationFailed=true;console.warn('Cluddy header normalization failed',error);if(headerConfig)paintHeader();});return normalizing;}
function paintHeader(){const enabled=headerConfig?.artwork==='originals/success-cloud-mascot.png'&&headerConfig?.outline==='outlines/success-cloud-mascot.png';const night=enabled&&headerConfig.theme==='night';paintProviderMarks(enabled);if(enabled)document.documentElement.dataset.providerDescriptionFont=['standard','handwritten','just-me-again','schoolbell','finger-paint'].includes(headerConfig.providerDescriptionFont)?headerConfig.providerDescriptionFont:'schoolbell';else delete document.documentElement.dataset.providerDescriptionFont;if(!enabled){delete document.documentElement.dataset.cluddyHeader;delete document.documentElement.dataset.cluddyTheme;void showHeaderArt(originalHeaderSrc);headerArt.setAttribute('alt',originalHeaderAlt||'');themeButton.hidden=true;originalSubtitle.hidden=false;splitSubtitle.hidden=true;return;}originalSubtitle.hidden=true;splitSubtitle.hidden=false;cloudSubtitle.textContent=headerConfig.cloudSubtitle||'GOOGLE + DROPBOX + ONEDRIVE';localSubtitle.textContent=headerConfig.localSubtitle||'+ LOCAL';document.documentElement.dataset.cluddyHeader='';document.documentElement.dataset.cluddyTheme=night?'night':'day';if(normalizedPair)void showHeaderArt(normalizedPair[night?1:0]);else if(normalizationFailed)void showHeaderArt(headerPairPaths[night?1:0]);else{waitForHeaderArt();void normalizeHeaderPair();}headerArt.alt='Cluddy';themeButton.hidden=false;paintThemeIcon(night);themeButton.setAttribute('aria-label',night?'Switch to day theme':'Switch to night theme');themeButton.title=night?'Day theme':'Night theme';themeButton.setAttribute('aria-pressed',String(night));}
window.lab.headerAppearance=value=>{headerConfig=value?{...value}:null;paintHeader();};
// Standalone owner-selected published design. Local workshop drafts are not read.
window.lab.headerAppearance({artwork:'originals/success-cloud-mascot.png',outline:'outlines/success-cloud-mascot.png',theme:'day',cloudSubtitle:'GOOGLE + DROPBOX + ONEDRIVE',localSubtitle:'+ LOCAL',providerDescriptionFont:'schoolbell'});
themeButton.onclick=()=>{headerConfig.theme=headerConfig.theme==='night'?'day':'night';paintHeader();};
document.querySelectorAll('form').forEach(form=>form.addEventListener('submit',event=>event.preventDefault()));
const tabs=[...document.querySelectorAll('[role=tab]')];
for(const t of tabs)t.addEventListener('keydown',e=>{let i=tabs.indexOf(t);if(e.key==='ArrowRight')i=(i+1)%tabs.length;else if(e.key==='ArrowLeft')i=(i+tabs.length-1)%tabs.length;else if(e.key==='Home')i=0;else if(e.key==='End')i=tabs.length-1;else return;e.preventDefault();tabs[i].click();tabs[i].focus();});
