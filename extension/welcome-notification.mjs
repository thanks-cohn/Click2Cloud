// Independent, install-only welcome; never participates in save or authorization.
import {notificationEligible} from '../src/aesthetic/visual-feedback.mjs';
export const welcomeKey='redownWelcomePendingV1';
export function renderWelcome({onDismiss=()=>{},onFailure=()=>{},preview=false}={}){
 const host=document.createElement('div');
 host.style.cssText='all:initial;position:fixed;inset:auto 8px 12px auto;width:min(422px,calc(100vw - 16px));z-index:2147483646;pointer-events:none';
 if(preview)host.dataset.notificationSample='';
 else host.dataset.welcomeLive='';
 const shadow=host.attachShadow({mode:'closed'});
 shadow.innerHTML=`<style>*{box-sizing:border-box}.notice{position:relative;display:flex;align-items:center;gap:8px;padding:13px 24px 13px 10px;border:3px solid #14dfff;border-radius:16px;background-color:#1648b9;background-image:url('icons/welcome-paper.svg');background-size:cover;color:white;font:14px/1.35 Arial,sans-serif;box-shadow:0 0 0 1px #005bff,0 0 9px #00bfff,0 0 18px #0066ff99,inset 0 0 8px #83f5ff,0 6px 20px #0003;pointer-events:auto}.mascot{width:27%;object-fit:contain;flex:none}.copy{flex:1;min-width:0;text-align:center}svg{display:block;width:100%;overflow:visible}.lines{display:grid;gap:5px;margin-top:3px}.lines p{margin:0;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;font-size:13px;font-weight:550;line-height:1.42;letter-spacing:0;color:#fffdf6;text-shadow:0 1px 2px #0b286e88}button{position:absolute;top:2px;right:3px;border:0;background:transparent;color:white;border-radius:0;box-shadow:none;font:22px Arial;cursor:pointer;width:28px;height:28px}button:focus-visible{outline:2px solid #0066FF}
.notice{isolation:isolate;perspective:650px;box-shadow:0 0 0 1px #005bff,0 0 9px #00bfff,0 0 18px #0066ff99,inset 0 0 8px #83f5ff,0 6px 20px #0003}
.sky,.intro-frame,.intro-flash,.title-shine{pointer-events:none;position:absolute}
.sky{inset:0;overflow:hidden;border-radius:13px;z-index:-1;background:#184dc1 url('icons/welcome-paper.svg') center/cover}
.sky::before{content:"";position:absolute;inset:-12%;background:url('icons/welcome-paper.svg') center/cover no-repeat;opacity:.22;animation:sky-drift 28s ease-in-out infinite alternate;will-change:transform}
.intro-frame,.intro-flash{inset:0;border-radius:13px;z-index:4}
.intro-frame svg{width:100%;height:100%;overflow:visible}
.intro-frame rect{fill:none;vector-effect:non-scaling-stroke}
.intro-frame .trace{stroke:#53eeff;stroke-width:2.5;stroke-dasharray:100;stroke-dashoffset:100;filter:drop-shadow(0 0 4px #00bfff);animation:trace-perimeter .72s cubic-bezier(.32,.05,.24,1) both}
.intro-frame .runner{stroke:#efffff;stroke-width:4;stroke-linecap:round;stroke-dasharray:5 95;stroke-dashoffset:100;filter:drop-shadow(0 0 5px #13cfff);animation:trace-perimeter .72s cubic-bezier(.32,.05,.24,1) both}
.intro-frame{animation:trace-fade 1.35s linear both}
.intro-flash{background:radial-gradient(ellipse,#fff 0%,#c3f7ff 40%,#9be7ff44 85%);opacity:0}
.notice.entering{animation:shell-reveal 1.22s .62s both}
.notice.entering .sky{animation:sky-reveal 1.05s .72s both}
.notice.entering .intro-flash{animation:soft-bloom .74s .64s ease-out both}
.copy{position:relative}
.title-stage{position:relative;transform-origin:50% 55%}
.notice.entering .title-stage{animation:title-cartridge .88s .92s cubic-bezier(.17,.78,.26,1) both}
.mascot-stage{width:27%;flex:none;transform-origin:50% 80%}
.mascot-stage .mascot{display:block;width:100%;height:auto}
.notice.entering .mascot-stage{animation:mascot-arrival .9s 1.27s cubic-bezier(.18,.74,.22,1) both}
.notice:not(.entering) .mascot-stage{animation:mascot-float 5.8s ease-in-out infinite}
.title-shine{inset:0;opacity:0;overflow:hidden;z-index:2}
.title-shine::before{content:"";position:absolute;inset:-10% 0;background:linear-gradient(105deg,transparent 37%,#ffffff66 48%,transparent 59%);transform:translateX(-110%);animation:title-glint .65s 1.8s ease-out both}
.notice.entering .title-shine{animation:shine-window .65s 1.8s both}
.notice.entering p{animation:copy-arrival .42s 1.96s ease-out both}
.notice.entering button{animation:copy-arrival .3s 2.12s ease-out both}
.notice.entering button:focus-visible{animation:none}
@keyframes trace-perimeter{from{stroke-dashoffset:100}to{stroke-dashoffset:0}}
@keyframes trace-fade{0%,62%{opacity:1}100%{opacity:0}}
@keyframes shell-reveal{0%{border-color:transparent;background:transparent;box-shadow:none}35%{border-color:#b5f8ff;background:#154bb0;box-shadow:0 0 16px #13cfff}100%{border-color:#14dfff;background:#1648b9;box-shadow:0 0 0 1px #005bff,0 0 9px #00bfff,0 0 18px #0066ff99,inset 0 0 8px #83f5ff,0 6px 20px #0003}}
@keyframes soft-bloom{0%{opacity:0}20%{opacity:.55}100%{opacity:0}}
@keyframes sky-reveal{from{opacity:0}to{opacity:1}}
@keyframes sky-drift{from{transform:none}to{transform:translate(7%,4%) scale(1.12)}}
@keyframes title-cartridge{0%{opacity:0;transform:translateZ(-180px) rotateX(-66deg) rotateY(-22deg) scale(.42)}30%{opacity:1}68%{transform:translateZ(12px) rotateX(8deg) rotateY(3deg) scale(1.10)}84%{transform:rotateX(-3deg) scale(.98)}100%{opacity:1;transform:none}}
@keyframes mascot-arrival{0%{opacity:0;transform:translate(-35px,10px) rotateY(-65deg) rotateZ(-18deg) scale(.35)}32%{opacity:1}68%{transform:translate(0,-8px) rotateY(8deg) rotateZ(5deg) scale(1.09)}84%{transform:translateY(2px) scale(.98)}100%{opacity:1;transform:none}}
@keyframes mascot-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}
@keyframes copy-arrival{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:none}}
@keyframes shine-window{0%,100%{opacity:0}20%,80%{opacity:1}}
@keyframes title-glint{from{transform:translateX(-110%)}to{transform:translateX(110%)}}
.notice.entering{background:transparent;border-color:transparent;box-shadow:none}
@media(prefers-reduced-motion:reduce){.notice,.notice *, .notice::before,.notice::after,.notice *::before,.notice *::after{animation:none!important;transition:none!important}.intro-frame,.intro-flash,.title-shine{display:none!important}.notice.entering{background:#1648b9;border-color:#14dfff}}
</style><section class="notice entering" aria-label="Welcome to ReDown"><div class="sky" aria-hidden="true"></div><div class="intro-frame" aria-hidden="true"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><rect class="trace" x="1" y="1" width="98" height="98" rx="4" ry="10" pathLength="100"/><rect class="runner" x="1" y="1" width="98" height="98" rx="4" ry="10" pathLength="100"/></svg></div><div class="intro-flash" aria-hidden="true"></div><div class="mascot-stage"><img class="mascot" src="icons/welcome-mascot.png" alt=""></div><div class="copy"><div class="title-stage"><svg viewBox="0 0 340 90" role="img" aria-label="Welcome!"><g font-family="Arial Black, Arial, sans-serif" font-weight="1000" font-size="53" letter-spacing="-2" text-anchor="middle" paint-order="stroke" stroke-linejoin="round"><g fill="#0049E7" stroke="#0049E7" stroke-width="4"><text x="175" y="70">WELCOME!</text><text x="173" y="68">WELCOME!</text><text x="171" y="66">WELCOME!</text><text x="169" y="64">WELCOME!</text></g><text x="166" y="61" fill="#00C83C" stroke="#FFDD00" stroke-width="5">WELCOME!</text></g></svg><span class="title-shine" aria-hidden="true"></span></div><div class="lines"><p>Thank you for trying ReDown!</p><p>Enjoy your new way to save the web.</p></div></div><button type="button" aria-label="Dismiss welcome notification">×</button></section>`;
 if(preview)shadow.querySelector('.notice').setAttribute('aria-label','Sample · Welcome to ReDown');
 let timer;
 const dispose=()=>{clearTimeout(timer);host.remove();};
 shadow.querySelector('button').addEventListener('click',()=>{dispose();onDismiss();});
 shadow.querySelector('.mascot').addEventListener('error',()=>{
  if(host.isConnected){dispose();onFailure();}
 },{once:true});
 document.body.append(host);
 const notice=shadow.querySelector('.notice');
 const finish=()=>{notice.classList.remove('entering');shadow.querySelector('.intro-frame')?.remove();shadow.querySelector('.intro-flash')?.remove();};
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)finish();else timer=setTimeout(finish,2500);
 return {dispose};
}
export function mountWelcome({storage,preferences}){
 let host,pending=false,revision=0;
 function dismiss(){
  pending=false;
  host?.dispose();host=undefined;
  void storage.local.set({[welcomeKey]:false}).catch(()=>{});
 }
 function sync(){
  if(!pending){host?.dispose();host=undefined;return;}
  if(!preferences.confirmed)return;
  if(!notificationEligible(preferences,'welcome')){dismiss();return;}
  if(!host)host=renderWelcome({onDismiss:dismiss,onFailure:dismiss});
 }
 const changed=(changes,area)=>{
  if(area!=='local'||!Object.hasOwn(changes,welcomeKey))return;
  revision++;pending=changes[welcomeKey].newValue===true;sync();
 };
 storage.onChanged?.addListener(changed);
 preferences.subscribe(sync);
 window.addEventListener('pagehide',()=>{host?.dispose();host=undefined;});
 window.addEventListener('pageshow',sync);
 void storage.local.get(welcomeKey).then(saved=>{if(!revision){pending=saved[welcomeKey]===true;sync();}}).catch(()=>{});
}
