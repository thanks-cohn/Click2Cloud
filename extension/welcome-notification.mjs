// Independent, install-only welcome; never participates in save or authorization.
const key='redownWelcomePendingV1';
let host;
let dismissed=false;
function show(){
 if(host||dismissed)return;
 host=document.createElement('div');
 host.style.cssText='all:initial;position:fixed;inset:auto 8px 12px auto;width:min(422px,calc(100vw - 16px));z-index:2147483646;pointer-events:none';
 const shadow=host.attachShadow({mode:'closed'});
 shadow.innerHTML=`<style>*{box-sizing:border-box}.notice{position:relative;display:flex;align-items:center;gap:8px;padding:13px 24px 13px 10px;border:3px solid #14dfff;border-radius:16px;background-color:#1648b9;background-image:linear-gradient(115deg,#09236b22,#06318444),url('icons/welcome-marble.svg');background-size:cover;color:white;font:14px/1.35 Arial,sans-serif;box-shadow:0 0 0 1px #005bff,0 0 9px #00bfff,0 0 18px #0066ff99,inset 0 0 8px #83f5ff,0 6px 20px #0003;pointer-events:auto}.mascot{width:27%;object-fit:contain;flex:none}.copy{flex:1;min-width:0}svg{display:block;width:100%;overflow:visible}p{margin:0;font-weight:700;text-shadow:0 1px 3px #071c59,0 0 5px #071c59}button{position:absolute;top:2px;right:3px;border:0;background:#123b99;color:white;border-radius:50%;font:22px Arial;cursor:pointer;width:28px;height:28px}button:focus-visible{outline:2px solid #0066FF}</style><section class="notice" aria-label="Welcome to ReDown"><img class="mascot" src="icons/welcome-mascot.png" alt=""><div class="copy"><svg viewBox="0 0 340 90" role="img" aria-label="Welcome!"><g font-family="Arial Black, Arial, sans-serif" font-weight="1000" font-size="53" letter-spacing="-2" text-anchor="middle" paint-order="stroke" stroke-linejoin="round"><g fill="#0049E7" stroke="#0049E7" stroke-width="4"><text x="175" y="70">WELCOME!</text><text x="173" y="68">WELCOME!</text><text x="171" y="66">WELCOME!</text><text x="169" y="64">WELCOME!</text></g><text x="166" y="61" fill="#00C83C" stroke="#FFDD00" stroke-width="5">WELCOME!</text></g></svg><p>Thank you so much for trying ReDown! We hope you enjoy your new way to save the web.</p></div><button type="button" aria-label="Dismiss welcome notification">×</button></section>`;
 shadow.querySelector('button').addEventListener('click',async()=>{dismissed=true;host?.remove();host=undefined;try{await chrome.storage.local.set({[key]:false});}catch{}});
 document.body.append(host);
}
try{
 chrome.storage.onChanged.addListener((changes,area)=>{if(area!=='local'||!changes[key])return;if(changes[key].newValue===true)show();else{dismissed=true;host?.remove();host=undefined;}});
 void chrome.storage.local.get(key).then(value=>{if(value[key]===true)show();}).catch(()=>{});
}catch{}
