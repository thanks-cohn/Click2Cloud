// Refresh the surrounding Remotes UI without disconnecting the live Basic
// provider controls. Removing them between pointerdown and click can discard
// the first deliberate Connect action (e.g. when Shelf focus triggers refresh).
export function replaceRemotesMarkup(main, markup) {
  const page = main.querySelector(':scope > .remotes-page');
  const stack = page?.querySelector(':scope > .remote-providers');
  if (!stack) {
    main.innerHTML = markup;
    return true;
  }
  const template = main.ownerDocument.createElement('template');
  template.innerHTML = markup;
  const next = template.content.firstElementChild;
  const slot = next?.querySelector(':scope > #basic-provider-slot');
  if (!slot) throw Error('Remotes markup is missing its Basic provider slot.');
  // The introduction precedes the stack. Refresh that and the Cloudflare/
  // recovery tail independently; never move the stack or any of its controls.
  const before = main.ownerDocument.createDocumentFragment();
  const after = main.ownerDocument.createDocumentFragment();
  while (next.firstChild !== slot) before.append(next.firstChild);
  while (slot.nextSibling) after.append(slot.nextSibling);
  while (stack.previousSibling) stack.previousSibling.remove();
  while (stack.nextSibling) stack.nextSibling.remove();
  page.insertBefore(before, stack);
  page.append(after);
  return false;
}

// Lazy presentation boundary. Never await decoration from a core action.
export function createOptionalRemotesPresentation({load,enabled=()=>true,onFailure=()=>{}}){
 let page=null,controller=null,loading=false,failed=false;
 function fail(){if(failed)return;failed=true;page=null;try{controller?.detach();}catch{}controller=null;try{onFailure();}catch{}}
 function guard(fn){if(failed)return false;try{return fn();}catch{fail();return false;}}
 function detach(){page=null;return guard(()=>controller?.detach());}
 function attach(next){return guard(()=>{
  if(!next?.isConnected||!enabled())return detach();page=next;
  if(controller)return controller.attach(page);
  if(loading)return;loading=true;
  void Promise.resolve().then(()=>load(fail)).then(instance=>{
   if(failed){try{instance?.detach();}catch{}return;}
   if(!instance||typeof instance.attach!=='function'||typeof instance.detach!=='function'||typeof instance.confirm!=='function')return fail();
   controller=instance;
   guard(()=>{if(page?.isConnected&&enabled())controller.attach(page);else controller.detach();});
  }).catch(fail);
 });}
 function confirm(){return guard(()=>page?.isConnected&&enabled()&&controller?controller.confirm():false);}
 return Object.freeze({attach,detach,confirm});
}
