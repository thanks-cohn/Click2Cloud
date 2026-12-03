// Approved Storage Full scene shared by Settings and live notices.
export function renderStorageFull({preview=true,onDismiss}={}){
 const asset=new URL('./icons/storage-full-mascot.png',import.meta.url).href;
 const host=document.createElement('div');
 host.style.cssText='all:initial;position:fixed;inset:auto 8px 12px auto;width:min(422px,calc(100vw - 16px));z-index:2147483646;pointer-events:none';
 const shadow=host.attachShadow({mode:'closed'});
 const styles=`
 *{box-sizing:border-box}.notice{position:relative;isolation:isolate;overflow:hidden;display:flex;align-items:center;gap:8px;padding:18px 24px 15px 12px;min-height:140px;border:3px solid #14dfff;border-radius:16px;background:linear-gradient(180deg,#10131d 0%,#171b28 72%,#101017 73%,#090b11 100%);box-shadow:0 0 0 1px #005bff,0 0 9px #00bfff,0 0 18px #0066ff99;color:#fffbe4;pointer-events:auto;font:900 13px/1.48 "Arial Rounded MT Bold","Trebuchet MS",Verdana,sans-serif;animation:room-enter .55s ease-out both}
 .beam{position:absolute;inset:0;z-index:-1;pointer-events:none;background:radial-gradient(ellipse at 17% 88%,#ffd68b65,transparent 32%),conic-gradient(from 153deg at 18% 0%,#ffdb9945 0deg,#ffdb9910 52deg,transparent 54deg);animation:lamp-on 1.25s ease-out both}
 .lamp{position:absolute;top:0;left:13%;width:10%;height:5px;border-radius:0 0 50% 50%;background:#ffe2ab;box-shadow:0 0 16px #ffdc97;pointer-events:none}
 .mascot{width:28%;height:auto;flex:none;filter:brightness(.84) sepia(.13);animation:mascot-enter .75s .55s both}
 .copy{min-width:0;flex:1;animation:copy-enter .65s .8s both}svg{display:block;width:100%;overflow:visible}p{margin:3px 0 0;text-shadow:0 2px 2px #000}button{position:absolute;top:2px;right:3px;width:28px;height:28px;background:#181d2b;color:white;border:0;border-radius:50%;font:22px Arial;cursor:pointer}button:focus-visible{outline:2px solid #14dfff}
 @keyframes room-enter{from{opacity:0;transform:scale(.96)}to{opacity:1;transform:none}}@keyframes lamp-on{from{opacity:0}to{opacity:1}}@keyframes mascot-enter{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:none}}@keyframes copy-enter{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
 @media(prefers-reduced-motion:reduce){*{animation:none!important}}
 `;
 const sheet=new CSSStyleSheet();
 sheet.replaceSync(styles);
 shadow.adoptedStyleSheets=[sheet];
 shadow.innerHTML=`<section class="notice" role="status" aria-label="${preview?'Storage full notification preview':'Storage full notification'}"><div class="beam" aria-hidden="true"></div><div class="lamp" aria-hidden="true"></div><img class="mascot" src="${asset}" alt=""><div class="copy"><svg viewBox="0 0 340 76" role="img" aria-label="Storage Full!"><g font-family="Arial Black, Impact, Arial, sans-serif" font-weight="1000" font-size="42" text-anchor="middle" paint-order="stroke" stroke-linejoin="round"><g fill="#ffda00" stroke="#ffda00" stroke-width="4"><text x="173" y="59" textLength="314" lengthAdjust="spacingAndGlyphs">Storage Full!</text><text x="171" y="57" textLength="314" lengthAdjust="spacingAndGlyphs">Storage Full!</text><text x="169" y="55" textLength="314" lengthAdjust="spacingAndGlyphs">Storage Full!</text></g><text x="166" y="52" textLength="314" lengthAdjust="spacingAndGlyphs" fill="#006cff" stroke="#ff3030" stroke-width="5">Storage Full!</text></g></svg><p>Uh oh! There's no more room here. Free up some space or choose another destination.</p></div><button type="button" aria-label="${preview?'Dismiss storage full preview':'Dismiss storage full notification'}">×</button></section>`;
 shadow.querySelector('button').onclick=()=>{host.remove();onDismiss?.();};
 (document.querySelector('dialog:modal')??document.body??document.documentElement).append(host);
 return host;
}
