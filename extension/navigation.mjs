import {settingsSave} from './settings-save.mjs';
export const navigationDefaults = Object.freeze({
  explorer:'main', remotes:'main', queue:'main', history:'main', screenshot:'more', downloads:'more', settings:'more'
});
const legacyDefaults={explorer:'main',remotes:'main',queue:'main',history:'more',screenshot:'more',settings:'more'};
const alphaDefaults={explorer:'main',remotes:'main',queue:'main',screenshot:'main',history:'main',downloads:'main',settings:'more'};
const defaultEquivalent=(value,defaults)=>{
  const order=Object.keys(defaults);
  const savedOrder=Array.isArray(value.order)?value.order:Object.keys(value).filter(id=>Object.hasOwn(navigationDefaults,id));
  return Object.keys(value).filter(id=>Object.hasOwn(navigationDefaults,id)).length===order.length &&
    savedOrder.length===order.length && order.every((id,index)=>value[id]===defaults[id]&&savedOrder[index]===id);
};
const preference = 'shelfNavigationPlacementV1';
const knownTabs = Object.keys(navigationDefaults);
const mainTabs = value => value.order.filter(id => value[id] === 'main');
export function normalizeNavigation(value) {
  if(!value || defaultEquivalent(value,legacyDefaults) || defaultEquivalent(value,alphaDefaults))
    return {...navigationDefaults};
  const previous = Object.keys(value).filter(id => Object.hasOwn(navigationDefaults,id));
  const savedOrder = Array.isArray(value.order) ? value.order.filter(id => knownTabs.includes(id)) : previous;
  const order = [...new Set([...savedOrder,...knownTabs])];
  return Object.fromEntries(order.map(id => {
    const placement = value[id];
    return [id,['main','more'].includes(placement) || placement==='gone'&&id!=='settings'
      ? placement : navigationDefaults[id]];
  }));
}
function normalizePreference(value) {
  const placements = normalizeNavigation(value);
  return {...placements,order:Object.keys(placements)};
}

export function installNavigation({header, menu, more, open, storage = chrome.storage}) {
  const buttons = new Map([...header.querySelectorAll('[data-view]'),...menu.querySelectorAll('[data-view]')].filter(button =>
    Object.hasOwn(navigationDefaults,button.dataset.view)).map(button=>[button.dataset.view,button]));
  let placements = normalizePreference(), editor, writes = Promise.resolve();
  let measuredWidth=-1;
  function putInOrder(parent,items) {
    items.forEach((button,index)=>{
      const existing=parent.children[index];
      if(existing!==button)parent.insertBefore(button,existing??null);
    });
  }
  function fit() {
    const focused = header.contains(document.activeElement) || menu.contains(document.activeElement)
      ? document.activeElement : null;
    const main = mainTabs(placements).map(id => buttons.get(id));
    for (const [id,button] of buttons) button.hidden = placements[id] === 'gone';
    putInOrder(header,main);
    const edge=header.getBoundingClientRect().right-parseFloat(getComputedStyle(header).paddingRight);
    const outOfRoom=button=>button.getBoundingClientRect().right>edge+.5;
    let candidates=main;
    if (main.length===4 && main.every((button,index)=>button.dataset.view===knownTabs[index]) && outOfRoom(main[3])) {
      menu.append(main[2]);
      candidates=main.filter(button=>button!==main[2]);
    }
    const last=candidates.findIndex(outOfRoom);
    const visible=new Set(last<0?candidates:candidates.slice(0,last));
    const overflow=[];
    for(const id of placements.order){
      const button=buttons.get(id);
      if(visible.has(button))button.removeAttribute('role');
      else{
        button.setAttribute('role','menuitem');
        overflow.push(button);
      }
    }
    putInOrder(menu,overflow);
    measuredWidth=header.clientWidth;
    if(focused){
      const target=focused.hidden||menu.hidden&&menu.contains(focused)?more:focused;
      if(document.activeElement!==target)target.focus({preventScroll:true});
    }
  }
  function paint(value) {
    placements = normalizePreference(value);
    fit();
    editor?.(placements);
  }
  let frame;
  function queueFit() {
    if(frame===undefined)frame=requestAnimationFrame(()=>{frame=undefined;fit();});
  }
  fit();
  new ResizeObserver(()=>{if(header.clientWidth!==measuredWidth)queueFit();}).observe(header);
  window.addEventListener('resize',queueFit);
  // Theme and font changes can resize tabs while the grid track stays fixed.
  new MutationObserver(queueFit).observe(document.documentElement,{
    attributeFilter:['data-aesthetic','data-nostalgia-style','data-theme','style']
  });
  document.fonts?.addEventListener('loadingdone',queueFit);
  for (const [id,button] of buttons) button.onclick = () => open(id);
  const locked = work => globalThis.navigator?.locks ? navigator.locks.request(preference,work) : work();
  const needsRepair = saved => saved && (JSON.stringify(saved.order) !== JSON.stringify(placements.order) ||
    knownTabs.some(id => saved[id] !== placements[id]));
  function reconcile() {
    return locked(async () => {
      const saved = (await storage?.local?.get(preference))?.[preference];
      paint(saved);
      if (needsRepair(saved)) await storage.local.set({[preference]:placements});
    });
  }
  const ready = Promise.resolve().then(reconcile).catch(() => {});
  storage?.onChanged?.addListener((changes, area) => {
    if (area === 'local' && changes[preference]) {
      const next = changes[preference].newValue;
      paint(next);
      if (needsRepair(next)) void reconcile().catch(() => {});
    }
  });
  function update(fn) {
    writes = writes.catch(()=>{}).then(async () => {
      await ready;
      await locked(async () => {
        const saved = await storage.local.get(preference);
        const value = normalizePreference(fn(normalizePreference(saved[preference])));
        await storage.local.set({[preference]:value});
        paint(value);
      });
    });
    return writes;
  }
  return {
    ready, fit,
    mount(parent) {
      const section = document.createElement('section');
      section.className = 'card';
      section.innerHTML = '<h2>Customize Navigation</h2><div></div><button type="button" data-reset-navigation>Reset to Defaults</button><p role="status"></p>';
      const list = section.querySelector('div'), feedback = section.querySelector('[role=status]');
      const fields = new Map();
      let draft,base;
      const action=settingsSave(section,{status:feedback,label:'Save navigation',async write(){
        await update(current=>{
          if(JSON.stringify(current)!==JSON.stringify(base)){
            base=current;throw Error('Navigation changed elsewhere. Review your edits and press Save again.');
          }
          return draft;
        });
        draft=undefined;base=undefined;editor?.(placements);
      }});
      const save=change=>{
        base??=placements;
        draft=normalizePreference(change(draft??placements));
        action.mark(JSON.stringify(draft)!==JSON.stringify(base));
        editor?.(draft);
      };
      for (const [id,button] of buttons) {
        const row = document.createElement('div'), select = document.createElement('select');
        const label = document.createElement('label'), controls = document.createElement('div');
        row.className = 'settings-row';
        controls.className = 'navigation-placement-controls';
        const name = button.textContent.trim();
        select.id = 'placement-'+id;
        label.htmlFor = select.id;
        label.textContent = name;
        select.add(new Option('Main tab','main'));
        select.add(new Option('More menu','more'));
        if (id !== 'settings') select.add(new Option('Gone','gone'));
        select.onchange = () => {
          const place = select.value;
          save(value => {
            if (place !== 'main') return {...value,[id]:place};
            if (value[id] === 'main') return value;
            return {...value,[id]:place,order:[...value.order.filter(key=>key!==id),id]};
          });
        };
        const move = (direction, glyph, title) => {
          const control = document.createElement('button');
          control.type = 'button';control.textContent = glyph;
          control.title = title+' '+name;
          control.setAttribute('aria-label',control.title);
          control.onclick = () => save(value => {
            const group = mainTabs(value), next = group[group.indexOf(id)+direction];
            if (value[id] !== 'main' || !next) return value;
            return {...value,order:value.order.map(key=>key===id?next:key===next?id:key)};
          });
          return control;
        };
        const earlier=move(-1,'↑','Move earlier'),later=move(1,'↓','Move later');
        controls.append(select,earlier,later);
        row.append(label,controls);
        fields.set(id,{select,earlier,later});
        list.append(row);
      }
      editor = value => {
        if (!section.isConnected) return;
        value=draft??value;
        const group = mainTabs(value);
        for (const [id,{select,earlier,later}] of fields) {
          const index = group.indexOf(id);
          select.value = value[id];
          earlier.hidden = later.hidden = index < 0;
          earlier.disabled = index <= 0;
          later.disabled = index === group.length-1;
        }
      };
      section.querySelector('[data-reset-navigation]').onclick = () => save(()=>navigationDefaults);
      parent.append(section);
      editor(placements);
    }
  };
}
