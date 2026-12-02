import {pointerGestures,pointerSite} from '../src/key-click/bindings.mjs';
import {screenshotRequest} from './screenshot-page.mjs';

const messages={
  POINTER_SITE_INVALID:'Enter a website hostname or a full HTTP or HTTPS URL.',
  POINTER_BINDINGS_CHANGED:'Bindings changed in another Shelf. Cancel or reload to open the latest version.',
  POINTER_BINDING_NOT_FOUND:'This binding was removed. Reload the list.',
  POINTER_BINDING_CONFLICT:'An enabled binding already uses that gesture and scope.',
  POINTER_SITE_ACCESS_REQUIRED:'Allow ReDown access to this site in Chrome before enabling the binding.',
  POINTER_TARGET_UNAVAILABLE:'Connect the destination account in Remotes and choose it again.',
  POINTER_STORAGE_INCOMPATIBLE:'The saved bindings use an unsupported format.',
  POINTER_BINDING_LIMIT:'This profile has reached the Key + Click binding limit.',
  AUTH_ACCOUNT_CHANGED:'The selected account changed. Choose a connected account.',
  AUTH_REQUIRED:'Connect the selected provider in Remotes.'
};
const element=(tag,text)=>{
  const node=document.createElement(tag);
  if(text!==undefined)node.textContent=text;
  return node;
};
function button(text,action){
  const node=element('button',text);
  node.type='button';
  node.onclick=action;
  return node;
}
const name=trigger=>pointerGestures.find(item=>item.id===trigger)?.label??trigger;
export function createKeyClickPage({api,screenshots}){
  let generation=0;
  const read=()=>api('getPointerBindings',{}, {quiet:true,reconnect:false});
  function stop(){generation++;}
  async function mount(container){
    const epoch=++generation;
    const page=element('section');
    page.className='page screenshot-page';
    page.innerHTML='<h1>Key + Click</h1><p>Hold your chosen keys and click an unlinked image on an enabled website.</p><div data-key-click-controls></div><p role="status"></p>';
    const controls=page.querySelector('[data-key-click-controls]'), status=page.querySelector('[role=status]');
    const displayError=error=>{status.textContent=messages[error?.code]??'Could not update Key + Click. Check the website and destination, then try again.';};
    container.replaceChildren(page);
    let record, busy=false, draft=0;
    async function load(){
      status.textContent='Reading saved bindings…';
      try{
        const next=await read();
        if(epoch!==generation)return;
        status.textContent='';
        render(next);
      }catch(error){
        if(epoch!==generation)return;
        displayError(error);
        controls.replaceChildren(button('Reload bindings',()=>void load()));
      }
    }
    async function save(change,focusId){
      if(busy)return;
      busy=true;
      const disabled=[...controls.querySelectorAll('button:not(:disabled)')];
      for(const node of disabled)node.disabled=true;
      try{
        const next=await api('setPointerBinding',{expectedRevision:record.revision,...change},{quiet:true,reconnect:false});
        if(epoch!==generation)return;
        status.textContent=change.remove?'Binding removed.':'Binding saved.';
        render(next,focusId);
      }catch(error){if(epoch===generation)displayError(error);}
      finally{busy=false;for(const node of disabled)node.disabled=false;}
    }
    function render(next,focusId){
      record=next;
      draft++;
      controls.replaceChildren();
      const add=button('Add binding',()=>void edit());
      const reload=button('Reload bindings',()=>void load());
      controls.append(add,' ',reload);
      let focus=add;
      for(const {id,...binding} of record.bindings){
        const card=element('article');card.className='card';
        const scope=binding.host+(binding.subdomains?' and subdomains':'');
        const description=element('p',scope+' · '+screenshots.describeTarget(binding.target));
        const editButton=button('Edit',()=>void edit({id,...binding}));
        const toggle=button(binding.enabled?'Disable':'Enable',()=>void save({id,binding:{...binding,enabled:!binding.enabled}},id));
        const remove=button('Remove',()=>void save({id,remove:true}));
        for(const control of [editButton,toggle,remove])
          control.setAttribute('aria-label',control.textContent+' '+name(binding.trigger)+' on '+binding.host);
        card.append(element('h2',name(binding.trigger)+(binding.enabled?'':' · Disabled')),description,
          editButton,' ',toggle,' ',remove);
        controls.append(card);
        if(id===focusId)focus=editButton;
      }
      if(!record.bindings.length)controls.append(element('p','No bindings saved.'));
      if(focusId!==undefined)focus.focus();
    }
    async function edit(initial){
      const ticket=++draft;
      status.textContent='Reading connected destinations…';
      let connections;
      try{connections=await screenshotRequest('destinations');}
      catch(error){if(epoch===generation&&ticket===draft)displayError(error);return;}
      if(epoch!==generation||ticket!==draft)return;
      status.textContent='';
      const form=element('form');form.className='card';
      form.innerHTML='<h2></h2><label>Gesture <select name="trigger"></select></label><label>Website <input name="host" required autocomplete="off" spellcheck="false" placeholder="example.com"></label><label><input type="checkbox" name="subdomains"> Include subdomains</label><fieldset><legend>Destination</legend></fieldset><label><input type="checkbox" name="enabled"> Enabled</label><button type="submit" class="primary">Save</button> <button type="button" data-cancel>Cancel</button>';
      form.querySelector('h2').textContent=initial?'Edit binding':'Add binding';
      const {trigger,host,subdomains,enabled}=form.elements;
      trigger.replaceChildren(...pointerGestures.map(item=>new Option(item.label,item.id)));
      trigger.value=initial?.trigger??pointerGestures[0].id;
      host.value=initial?.host??'';
      subdomains.checked=initial?.subdomains??false;
      enabled.checked=initial?.enabled??true;
      const readTarget=screenshots.singleDestination(form.querySelector('fieldset'),initial?.target,connections);
      function updateGestures(){
        let normalized;
        try{normalized=pointerSite(host.value,subdomains.checked);}catch{}
        for(const option of trigger.options)
          option.disabled=enabled.checked&&option.value!==initial?.trigger&&record.bindings.some(row=>row.enabled&&
            row.id!==initial?.id&&row.trigger===option.value&&row.host===normalized&&row.subdomains===subdomains.checked);
      }
      form.addEventListener('input',updateGestures);
      form.querySelector('[data-cancel]').onclick=()=>{
        status.textContent='';
        render(record,initial?.id??'');
      };
      form.onsubmit=event=>{
        event.preventDefault();
        const target=readTarget();
        if(!target){status.textContent='Choose a connected destination.';return;}
        void save({id:initial?.id,binding:{trigger:trigger.value,host:host.value,subdomains:subdomains.checked,
          enabled:enabled.checked,target}},initial?.id??'');
      };
      controls.replaceChildren(form);
      updateGestures();
      trigger.focus();
    }
    await load();
  }
  return {mount,stop};
}
