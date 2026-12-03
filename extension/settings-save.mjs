// Settings views own their drafts. Each section still supplies its existing writer.
export function settingsSave(section,{status,write,valid=()=>true,label='Save'}){
 const button=document.createElement('button');
 button.type='button';button.className='primary';button.textContent=label;
 button.dataset.settingsSave='';
 if(!status){status=document.createElement('p');status.setAttribute('role','status');section.append(status);}
 status.before(button);
 let dirty=false,saving=false;
 function paint(){
  button.disabled=saving||!dirty||!valid();
  button.toggleAttribute('data-unsaved',dirty);
  button.setAttribute('aria-busy',String(saving));
 }
 const mark=(changed=true)=>{
  dirty=changed;
  status.textContent=dirty?'Unsaved changes.':'';
  paint();
 };
 async function save(){
  if(button.disabled)return false;
  saving=true;paint();status.textContent='Saving…';
  try{
   const result=await write();
   if(result===false){status.textContent='Unsaved changes.';return false;}
   dirty=false;status.textContent=typeof result==='string'?result:'Saved.';return true;
  }catch(error){
   status.textContent=error?.message||'Could not save. Check the setting and try again.';
   return false;
  }finally{saving=false;paint();}
 }
 button.onclick=save;
 button.addEventListener('redown-save-settings',event=>{event.detail.push(save());});
 paint();
 return {mark,save,button};
}

export function stageSettingsFields(section,fields,{status,read,write,valid,label,preview}){
 const value=input=>input.type==='checkbox'?input.checked:input.value;
 const current=()=>fields.map(value);
 let baseline=current();
 const action=settingsSave(section,{status,valid,label,async write(){
  const draft=current(),changes=fields.flatMap((field,index)=>draft[index]===baseline[index]?[]:[{field,index,value:draft[index]}]);
  if(read){
   const committed=await read();
   if(changes.some(({index,value})=>committed[index]!==baseline[index]&&committed[index]!==value)){
    baseline=baseline.map((item,index)=>changes.some(change=>change.index===index)?committed[index]:item);
    throw Error('A saved preference changed. Review your edits and press Save again to apply them.');
   }
  }
  const enabled=fields.filter(field=>!field.disabled);
  for(const field of enabled)field.disabled=true;
  try{
   const result=await write(changes,draft,baseline);
   if(result!==false)baseline=current();
   return result;
  }finally{for(const field of enabled)field.disabled=false;}
 }});
 for(const field of fields)field.addEventListener('change',()=>{
  preview?.(field);action.mark(current().some((item,index)=>item!==baseline[index]));
 });
 return action;
}
