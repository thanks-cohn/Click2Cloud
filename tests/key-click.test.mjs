import assert from 'node:assert/strict';
import test from 'node:test';
import {createShortcutStore,shortcutStorageKey,uiCommands} from '../src/api/shortcuts.mjs';
import {effectivePointer,pointerChannel,pointerSite,pointerStorageKey} from '../src/key-click/bindings.mjs';
import {createKeyClickHost} from '../src/key-click/host.mjs';

const target={provider:'google',accountId:'fixture',connectionId:'google:fixture'};
const draft=(host,overrides={})=>({trigger:'Alt+Click',host,subdomains:false,enabled:true,target,...overrides});
const event=()=>({addListener(){}});
const context=()=>{
  let rejectWrite=false;
  const data={};
  const storage={get:async key=>({[key]:structuredClone(data[key])}),set:async patch=>{
    if(rejectWrite)throw Error('Storage write failed');
    Object.assign(data,structuredClone(patch));
  }};
  const store=createShortcutStore(storage,uiCommands);
  const save=(expectedRevision,binding,id)=>store.setPointer({expectedRevision,binding,id},async()=>{});
  return {data,store,save,rejectWrite:value=>{rejectWrite=value;}};
};

test('pointer settings preserve keyboard overrides and reject concurrent or failed writes',async()=>{
  const {store,save,data,rejectWrite}=context();
  assert.deepEqual(await store.readPointer(),{version:1,revision:0,bindings:[]});
  await store.set('explorer.focusSearch','Ctrl+Shift+F8');
  const changes=await Promise.allSettled([save(0,draft('https://EXAMPLE.com/path')),
    save(0,draft('other.example'))]);
  assert.equal(changes[0].status,'fulfilled');
  assert.equal(changes[1].reason.code,'POINTER_BINDINGS_CHANGED');
  assert.equal(changes[0].value.bindings[0].host,'example.com');
  await store.reset();
  assert.deepEqual(data[shortcutStorageKey],{version:1,overrides:{}});
  assert.equal((await store.readPointer()).revision,1);
  await assert.rejects(save(1,draft('example.com')),{code:'POINTER_BINDING_CONFLICT'});
  rejectWrite(true);
  await assert.rejects(save(1,draft('other.example')),/Storage write failed/);
  rejectWrite(false);
  assert.equal((await save(1,draft('other.example'))).revision,2);
  data[pointerStorageKey].version=2;
  await assert.rejects(store.readPointer(),{code:'POINTER_STORAGE_INCOMPATIBLE'});
  await store.set('explorer.focusSearch','Ctrl+Shift+F10');
  assert.equal(data[pointerStorageKey].version,2);
  assert.equal((await store.read())['explorer.focusSearch'],'Ctrl+Shift+F10');
});

test('pointer precedence agrees with independent pairwise host membership and rank',()=>{
  const hosts=['example.com','img.example.com','test.img.example.com','sites.example','notexample.com'];
  const triggers=['Alt+Click','Ctrl+Shift+Click'];
  let seed=0x8345e51;
  const random=length=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%length;};
  for(let index=0;index<8192;index++){
    const host=hosts[(random(1009)+index)%hosts.length],trigger=triggers[(random(1009)+index)%triggers.length];
    const rows=Array.from({length:2},(_,id)=>({id,host:hosts[random(1009)%hosts.length],
      trigger:triggers[random(1009)%triggers.length],subdomains:random(1009)%2===0,enabled:random(1009)%4!==0}));
    const labels=host.split('.');
    const eligible=rows.filter(row=>row.enabled&&row.trigger===trigger&&
      (row.host===host||row.subdomains&&labels.slice(-row.host.split('.').length).join('.')===row.host));
    eligible.sort((a,b)=>Number(a.subdomains)-Number(b.subdomains)||b.host.split('.').length-a.host.split('.').length);
    const [first,second]=eligible;
    const expected=first&&second&&first.host===second.host&&first.subdomains===second.subdomains?undefined:first;
    assert.equal(effectivePointer(rows,host,trigger),expected,JSON.stringify({index,rows,host,trigger}));
  }
  for(const bad of ['*','*.example.org','http://user:password@example.org/','chrome://version','a/b'])
    assert.throws(()=>pointerSite(bad,false),{code:'POINTER_SITE_INVALID'});
});

test('worker admission rejects stale document, revision, scope, duplicate and spoofed privilege',async()=>{
  const {store,save}=context();
  const saved=await save(0,draft('example.com'));
  const row=saved.bindings[0];
  const url='https://example.com/view',sender={id:'extension',frameId:0,documentId:'page-id',
    documentLifecycle:'active',url,tab:{id:1,windowId:2}};
  let frame={url,documentId:'page-id',documentLifecycle:'active'},allow=true,active=true,signedIn=true,loginId='one',time=1000;
  let pending,entered;
  const dispatches=[];
  const chrome={runtime:{id:'extension'},storage:{onChanged:event()},
    permissions:{contains:async()=>allow,onAdded:event(),onRemoved:event()},
    tabs:{get:async()=>({url,windowId:2,active}),query:async()=>[],sendMessage:async()=>{}},
    windows:{get:async()=>({focused:true})},webNavigation:{getFrame:async()=>frame}};
  const host=createKeyClickHost({chrome,store,clock:()=>time,trustedStorage:async()=>{},
    connections:async()=>signedIn?[{target,connected:true,pointerLoginId:loginId}]:[],
    authorizeTarget:async()=>{},
    dispatch(input){dispatches.push(input);entered?.();return pending??{state:'completed',code:'VERIFIED_FIXTURE'};}});
  const snapshot=()=>host.request({channel:pointerChannel,action:'snapshot'},sender);
  const effective=(await snapshot()).triggers[0];
  const message={channel:pointerChannel,action:'save',revision:1,bindingId:row.id,trigger:row.trigger,
    sequence:1,occurredAt:time,stamp:effective.stamp,page:url,source:'https://example.com/picture.png'};
  const request=(patch={},origin=sender)=>host.request({...message,...patch},origin);
  assert.equal((await request({target})).code,'POINTER_GESTURE_INVALID');
  assert.equal((await request({}, {...sender,frameId:2})).code,'POINTER_SENDER_DENIED');
  assert.equal((await request({}, {...sender,id:'other'})).code,'POINTER_SENDER_DENIED');
  assert.equal((await request({occurredAt:time-5000})).code,'POINTER_GESTURE_EXPIRED');
  assert.equal((await request({source:'http://127.0.0.1/p.png'})).code,'SOURCE_PRIVATE_ADDRESS');
  active=false;
  assert.equal((await request()).code,'POINTER_DOCUMENT_CHANGED');
  active=true;
  frame={...frame,documentId:'different'};
  assert.equal((await request()).code,'POINTER_DOCUMENT_CHANGED');
  frame={...frame,documentId:sender.documentId};
  allow=false;
  assert.equal((await request()).code,'POINTER_SITE_ACCESS_REQUIRED');
  allow=true;
  signedIn=false;
  assert.equal((await request()).code,'POINTER_BINDINGS_CHANGED');
  signedIn=true;
  loginId='after-logout';
  assert.equal((await request()).code,'POINTER_BINDINGS_CHANGED');
  loginId='one';
  let settle;
  pending=new Promise(resolve=>{settle=resolve;});
  const began=new Promise(resolve=>{entered=resolve;});
  const accepted=request();
  await began;
  assert.equal((await request()).code,'POINTER_DUPLICATE');
  await save(1,draft('example.com',{target:{provider:'onedrive',accountId:'new',rootId:'drive'}}),row.id);
  assert.equal((await request({sequence:2})).code,'POINTER_BINDINGS_CHANGED');
  settle({state:'completed',code:'VERIFIED_FIXTURE'});
  assert.equal((await accepted).admitted,true);
  assert.equal(dispatches.length,1);
  assert.deepEqual(dispatches[0].row.target,target);
  assert.equal(dispatches[0].revision,1);
});

test('content recognizer accepts only exact trusted primary image gestures and preserves site defaults',async()=>{
  const {readFile}=await import('node:fs/promises');
  const {runInNewContext}=await import('node:vm');
  const program=await readFile(new URL('../extension/key-click-content.js',import.meta.url),'utf8');
  class Element {
    matches(){return this.excluded===true;}
  }
  class HTMLImageElement extends Element {
    complete=true;
    naturalWidth=2;
    isConnected=true;
    currentSrc='https://images.example/a.png';
  }
  let click;
  const messages=[],tasks=[];
  runInNewContext(program,{
    URL,Element,HTMLImageElement,document:{designMode:'off'},location:{href:'https://site.example/'},
    window:{addEventListener:(event,fn)=>{if(event==='click')click=fn;}},
    chrome:{runtime:{onMessage:event(),sendMessage:async message=>{
      if(message.action==='snapshot')return {revision:1,triggers:['Alt+Click','Ctrl+Shift+Click'].map(trigger=>({trigger}))};
      messages.push(message);
    }}},
    setTimeout:fn=>tasks.push(fn)
  });
  await Promise.resolve();
  const image=new HTMLImageElement();
  for(let modifiers=0;modifiers<16;modifiers++)
    for(const isTrusted of [false,true])
      for(const button of [0,1,2])
        for(const altGraph of [false,true]){
          const prior=messages.length;
          click({button,isTrusted,detail:1,altKey:!!(modifiers&1),ctrlKey:!!(modifiers&2),
            shiftKey:!!(modifiers&4),metaKey:!!(modifiers&8),getModifierState:()=>altGraph,
            composedPath:()=>[image]});
          tasks.splice(0).forEach(fn=>fn());
          const expected=button===0&&isTrusted&&!altGraph&&[1,6].includes(modifiers);
          assert.equal(messages.length-prior,Number(expected),JSON.stringify({modifiers,button,isTrusted,altGraph}));
        }
  const trusted=()=>({button:0,isTrusted:true,detail:1,altKey:true,getModifierState:()=>false,composedPath:()=>[image]});
  const before=messages.length,linked=new Element();
  linked.excluded=true;
  click({...trusted(),composedPath:()=>[image,linked]});
  const late=trusted();
  click(late);
  late.defaultPrevented=true;
  click({...trusted(),detail:0});
  click({...trusted(),defaultPrevented:true});
  tasks.splice(0).forEach(fn=>fn());
  assert.equal(messages.length,before);
  click(trusted());
  click(trusted());
  tasks.splice(0).forEach(fn=>fn());
  assert.equal(messages.length,before+2);
  assert.notEqual(messages.at(-2).sequence,messages.at(-1).sequence);
});

test('scoped API clients cannot read or replace another account’s pointer binding',async()=>{
  const {createEngineApi}=await import('../src/api/service.mjs');
  const {createPermissions}=await import('../src/api/permissions.mjs');
  const {store,save}=context();
  const old=await save(0,draft('site.example'));
  const privateId=old.bindings[0].id;
  const permissions=createPermissions();
  permissions.issue({actor:'agent',methods:['getPointerBindings','setPointerBinding'],accounts:['agent-account'],
    expiresAt:Date.now()+10000});
  const api=createEngineApi({engine:{},current:{},shortcutStore:store,authorizePointerTarget:async()=>{},
    authorize:permissions.authorize});
  const invoke=(method,params={})=>api.invoke({version:'3+1.1',method,params},'agent');
  assert.deepEqual((await invoke('getPointerBindings')).data,{revision:1,bindings:[]});
  assert.equal((await invoke('setPointerBinding',{expectedRevision:1,id:privateId,remove:true})).code,'PERMISSION_DENIED');
  const own=draft('owned.example',{target:{provider:'google',accountId:'agent-account'}});
  assert.equal((await invoke('setPointerBinding',{expectedRevision:1,id:privateId,binding:own})).code,'PERMISSION_DENIED');
  const added=await invoke('setPointerBinding',{expectedRevision:1,binding:own});
  assert.equal(added.state,'completed');
  assert.equal(added.data.bindings.length,1);
  assert.equal((await store.readPointer()).bindings.length,2);
});
