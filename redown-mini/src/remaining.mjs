import { observe } from './membership.mjs';
import { checkout } from './checkout.mjs';

const card = document.querySelector('#allowance');
const detached = !card;
if (detached && localStorage.getItem('redown.shelf.palette') === 'night')
  document.documentElement.dataset.edition = 'night';
const panel = document.createElement(detached ? 'main' : 'dialog');
panel.id = 'allowance-panel';
panel.className = 'freemium-card';
panel.setAttribute('aria-label','Remaining Saves');
const bar = `<div class="freemium-bar"><strong>Remaining Saves</strong>
  <span class="freemium-summary"></span>
  ${detached ? '' : '<button class="toggle" aria-controls="allowance-panel" aria-expanded="false" aria-label="Expand Remaining Saves">□</button><button class="pop" aria-label="Pop out Remaining Saves">↗</button>'}</div>`;
panel.innerHTML = bar + `<table class="freemium-pools">
          <thead><tr><th scope="col">Provider</th><th scope="col">Right-click</th><th scope="col">Screenshots</th></tr></thead>
          <tbody>
            <tr data-provider="google"><th scope="row">Google Drive</th><td data-pool="right-click"><span aria-label="Remaining unknown, monthly limit 10">—/10</span><span class="freemium-track" aria-hidden="true"></span></td><td data-pool="screenshot"><span aria-label="Remaining unknown, monthly limit 10">—/10</span><span class="freemium-track" aria-hidden="true"></span></td></tr>
            <tr data-provider="dropbox"><th scope="row">Dropbox</th><td data-pool="right-click"><span aria-label="Remaining unknown, monthly limit 10">—/10</span><span class="freemium-track" aria-hidden="true"></span></td><td data-pool="screenshot"><span aria-label="Remaining unknown, monthly limit 10">—/10</span><span class="freemium-track" aria-hidden="true"></span></td></tr>
            <tr data-provider="onedrive"><th scope="row">OneDrive</th><td data-pool="right-click"><span aria-label="Remaining unknown, monthly limit 10">—/10</span><span class="freemium-track" aria-hidden="true"></span></td><td data-pool="screenshot"><span aria-label="Remaining unknown, monthly limit 10">—/10</span><span class="freemium-track" aria-hidden="true"></span></td></tr>
          </tbody>
        </table>
        <p class="freemium-note">Local saves are unlimited.</p>
  <p class="balance" role="status"></p>
  <details><summary>About these limits</summary><p>Each cloud and action renews monthly. Free usage is stored here and in redown/rdata.json on connected Google Drive and OneDrive accounts. Dropbox-only usage cannot be recovered after local data loss.</p></details>
  <button class="unlimited">Unlock Unlimited</button>
  <p class="payment" role="status"></p>`;
document.body.append(panel);
let expanded = false;
if (card) {
  card.innerHTML = bar;
  const expand = card.querySelector('.toggle');
  const minimize = panel.querySelector('.toggle');
  minimize.textContent = '−';
  minimize.setAttribute('aria-label','Minimize Remaining Saves');
  minimize.setAttribute('aria-expanded','true');
  function place() {
    const rect = card.getBoundingClientRect();
    panel.style.width = rect.width+'px';
    panel.style.left = rect.left+'px';
    const top = Math.max(6,Math.min(innerHeight-panel.offsetHeight-6,rect.top-panel.offsetHeight*.73));
    panel.style.top = top+'px';
    panel.style.setProperty('--pivot',Math.max(0,Math.min(panel.offsetHeight,rect.top+rect.height/2-top))+'px');
  }
  function toggle(open) {
    expanded = open;
    expand.setAttribute('aria-expanded',String(open));
    if (open) {
      if (!panel.open) panel.showModal();
      place();
      getComputedStyle(panel).clipPath; // Commit the collapsed frame before starting the transition.
      minimize.focus({preventScroll:true});
    }
    panel.classList.toggle('expanded',open);
    if (!open) Promise.allSettled(panel.getAnimations().map(a=>a.finished)).then(()=>{
      if (!expanded && panel.open) panel.close();
    });
  }
  expand.onclick = () => toggle(true);
  minimize.onclick = () => toggle(!expanded);
  panel.oncancel = e => { e.preventDefault(); toggle(false); };
  panel.onclick = e => {
    const r = panel.getBoundingClientRect();
    if (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) toggle(false);
  };
  for (const button of document.querySelectorAll('.pop')) button.onclick = () => {
    toggle(false);
    chrome.windows.create({url:chrome.runtime.getURL('remaining.html'),type:'popup',width:400,height:420});
  };
  new ResizeObserver(()=>{ if(expanded) place(); }).observe(panel);
  window.addEventListener('resize',()=>{ if(expanded) place(); });
  document.addEventListener('visibilitychange',()=>{ if(document.hidden) toggle(false); });
}

let pending = false, paid = true, version = 0;
const buy = panel.querySelector('.unlimited');
buy.onclick = async () => {
  buy.disabled = true;
  try { await checkout(pending,panel.querySelector('.payment')); }
  finally { buy.disabled = false; }
};
async function update() {
  if (paid) return;
  const n = ++version;
  const result = await chrome.runtime.sendMessage({channel:'remaining'}).catch(()=>null);
  if (n !== version || paid) return;
  let total = 0, held = 0;
  for (const cell of panel.querySelectorAll('[data-pool]')) {
    const key = cell.closest('tr').dataset.provider+':'+cell.dataset.pool;
    const pool = result?.pools?.[key];
    const label = cell.firstElementChild;
    cell.classList.toggle('exhausted',pool?.available===0 && !pool.pending);
    label.removeAttribute('aria-label');
    label.textContent = (pool?.available ?? '—')+'/10'+(pool?.pending?' ('+pool.pending+' pending)':'');
    cell.lastElementChild.style.setProperty('--remaining',(pool?.available || 0)*10+'%');
    total += pool?.available || 0;
    held += pool?.pending || 0;
  }
  panel.querySelector('.balance').textContent = !result?.pools ? 'Allowance unavailable.' :
    [result.provisional?'Provisional allowance.':'',held?held+' pending.':'',total===0?'No saves available.':''].join(' ');
  for (const el of document.querySelectorAll('.freemium-summary')) el.textContent = result?.pools ? total+'/60' : '—/60';
}
new BroadcastChannel('redown-allowance').onmessage = update;
observe(state=>{
  paid = !!state.verified;
  pending = !!state.pending;
  if (card) card.hidden = paid;
  if (paid && panel.open) {
    expanded = false;
    panel.classList.remove('expanded');
    panel.close();
    card.querySelector('.toggle').setAttribute('aria-expanded','false');
  }
  panel.hidden = paid;
  if (paid && detached) window.close();
  void update();
});
