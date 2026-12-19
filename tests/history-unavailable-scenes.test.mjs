import test from 'node:test';
import assert from 'node:assert/strict';
import {selectUnavailableSceneWindow,retainUnavailableSceneWindow,createScrollSettleGate,createUnavailableSceneBudget,unavailableImageArtwork} from '../extension/history-preview-unavailable.mjs';
test('unavailable scene budget chooses center and neighboring visible cards',()=>{
 const entries=Array.from({length:25},(_,i)=>({art:i,center:100+i*100}));
 assert.deepEqual(selectUnavailableSceneWindow(entries,1300),[11,12,13]);
 assert.deepEqual(selectUnavailableSceneWindow(entries,100),[0,1]);
 assert.deepEqual(selectUnavailableSceneWindow(entries,2500),[23,24]);
 assert.deepEqual(selectUnavailableSceneWindow([],500),[]);
 for(let y=0;y<3000;y+=17)assert.ok(selectUnavailableSceneWindow(entries,y).length<=3);
});

test('scroll gate defers new allocations until the latest 250 ms quiet window',()=>{
 let now=0,id=0;const jobs=new Map(),states=[];
 const schedule=(fn,delay)=>{jobs.set(++id,{fn,at:now+delay});return id;};
 const cancel=id=>jobs.delete(id);
 const advance=ms=>{now+=ms;for(const [id,j] of [...jobs])if(j.at<=now){jobs.delete(id);j.fn();}};
 const gate=createScrollSettleGate({onChange:()=>states.push(gate.scrolling),schedule,cancel});
 gate.move();assert.equal(gate.scrolling,true);assert.deepEqual(states,[true]);assert.equal(jobs.size,1);
 advance(249);assert.equal(gate.scrolling,true);
 gate.move();assert.equal(jobs.size,1);advance(249);assert.equal(gate.scrolling,true);
 advance(1);assert.equal(gate.scrolling,false);assert.deepEqual(states,[true,true,false]);
 gate.move();gate.dispose();advance(500);assert.equal(jobs.size,0);assert.equal(gate.scrolling,false);
 assert.deepEqual(states,[true,true,false,true]);
});

test('visible animations retain identity during scroll and after settle; departed slots release before refill',()=>{
 const entries=(...ids)=>ids.map((art,i)=>({art,center:100+i*100}));
 const choose=(e,c,a,s)=>[...retainUnavailableSceneWindow(e,c,new Set(a),s)];
 assert.deepEqual(choose(entries("a","b","c","d"),200,[],false),["a","b","c"]);
 assert.deepEqual(choose(entries("a","b","c","d"),400,["a","b","c"],true),["a","b","c"]);
 assert.deepEqual(choose(entries("a","b","c","d"),400,["a","b","c"],false),["a","b","c"]);
 assert.deepEqual(choose(entries("b","c","d","e"),300,["a","b","c"],true),["b","c"]);
 assert.deepEqual(choose(entries("b","c","d","e"),300,["b","c"],false),["b","c","d"]);
 assert.deepEqual(choose(entries("d","e"),200,["a","b","c"],true),[]);
 assert.deepEqual(choose(entries("d","e"),200,[],false),["d","e"]);
 assert.deepEqual(choose(entries(),200,["a","b","c"],false),[]);
});
test('repeated scroll and settle preserve visible animation identities and the three-slot cap',()=>{
 let active=new Set();
 for(let pos=0;pos<1000;pos++){
  const start=Math.floor(pos/10)%22;
  const entries=Array.from({length:4},(_,i)=>({art:start+i,center:(i+1)*100}));
  const scrolling=pos%10!==0;
  const next=retainUnavailableSceneWindow(entries,200,active,scrolling);
  assert.ok(next.size<=3);
  for(const art of next){assert.ok(entries.some(e=>e.art===art));if(scrolling)assert.ok(active.has(art));}
  for(const art of active)if(entries.some(e=>e.art===art))assert.ok(next.has(art));
  active=next;
 }
});

test('the black frame survives scroll, gallery, failure, reduced motion and teardown',async t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const prior={window:globalThis.window,document:globalThis.document};
 const listeners=new Map();
 class Element {
  constructor(){this.children=[];this.dataset={};this.isConnected=true;this.parentElement=null;this.rect={top:10,bottom:100,left:10,right:110};}
  setAttribute(){}
  removeAttribute(name){delete this[name];}
  querySelector(){return this.children.find(child=>Object.hasOwn(child.dataset,'placesBetween'));}
  closest(){return this.parentElement?.parentElement;}
  append(child){this.children.push(child);child.parentElement=this;}
  remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(child=>child!==this);this.parentElement=null;}
  getBoundingClientRect(){return this.rect;}
 }
 const reduced={matches:false,addEventListener:(_type,fn)=>listeners.set('reduce',fn)};
 globalThis.document={hidden:false,createElement:()=>new Element(),addEventListener:(type,fn)=>listeners.set(type,fn)};
 globalThis.window={innerHeight:500,innerWidth:500,matchMedia:()=>reduced,addEventListener:(type,fn)=>listeners.set(type,fn)};
 const scrollArea=new Element();
 Object.assign(scrollArea,{clientTop:0,clientLeft:0,clientHeight:140,clientWidth:200,rect:{top:0,left:0},
  addEventListener:(type,fn)=>listeners.set(type,fn)});
 const ctrl=new AbortController();
 try{
  const add=provider=>{
   const art=unavailableImageArtwork(provider),slot=new Element();
   slot.parentElement={open:true};slot.append(art);return {art,slot};
  };
  const {art,slot}=add('google'), unknown=add('unknown').art;
  const visible=new Set([art,unknown]);let gallery=false;
  const budget=createUnavailableSceneBudget({signal:ctrl.signal,visible,scrollArea,blocked:()=>gallery});
  const mounted=()=>art.children[0];
  const assertBlack=wrapper=>assert.equal(wrapper.children.length,0);
  assertBlack(art);assertBlack(unknown);
  budget.sync();const first=mounted();assert.ok(first.hidden);assert.match(first.src,/places-between-google-motion\.svg$/);
  first.onload();assert.equal(first.hidden,false);
  listeners.get('scroll')();budget.sync();assert.equal(mounted(),first);
  const other=add('dropbox').art;visible.add(other);budget.sync();assertBlack(other);
  t.mock.timers.tick(249);assertBlack(other);
  t.mock.timers.tick(1);assert.equal(other.children.length,1);
  assertBlack(unknown);
  const staleLoad=first.onload,staleError=first.onerror;
  gallery=true;budget.sync();assertBlack(art);assertBlack(other);
  staleLoad();staleError();assertBlack(art);
  gallery=false;budget.pause();budget.sync();assertBlack(art);
  t.mock.timers.tick(250);assert.ok(mounted());
  const failed=mounted();failed.onerror();assertBlack(art);
  budget.sync();listeners.get('scroll')();t.mock.timers.tick(250);assertBlack(art);
  budget.releaseSlot(slot);slot.parentElement.open=false;budget.sync();assertBlack(art);
  slot.parentElement.open=true;budget.pause();budget.sync();assertBlack(art);
  t.mock.timers.tick(250);assert.ok(mounted());
  art.rect={top:140,bottom:180,left:0,right:100};budget.sync();assertBlack(art);
  reduced.matches=true;listeners.get('reduce')();assertBlack(other);
  reduced.matches=false;listeners.get('reduce')();assert.ok(other.children.length);
  document.hidden=true;listeners.get('visibilitychange')();assertBlack(other);
  document.hidden=false;listeners.get('visibilitychange')();assert.ok(other.children.length);
  ctrl.abort();t.mock.timers.tick(1000);assertBlack(art);assertBlack(other);assertBlack(unknown);
 }finally{ctrl.abort();globalThis.window=prior.window;globalThis.document=prior.document;}
});

import {historyPreviewReconnectLabel} from '../extension/history-v2-cards.mjs';
test('expanded unavailable History preview identifies only a provider that requires reconnect',()=>{
 for(const [provider,name] of [['google','Google Drive'],['onedrive','OneDrive'],['dropbox','Dropbox'],['cloudflare','Cloudflare R2']]){
  for(const code of ['AUTH_REQUIRED','AUTH_SIGNED_OUT','AUTH_REVOKED','PROVIDER_AUTH_REVOKED','RECONNECT_REQUIRED','REAUTH_REQUIRED'])assert.equal(historyPreviewReconnectLabel(provider,code),'Log Back Into '+name);
  for(const code of ['IMAGE_DECODE_FAILED','PREVIEW_SIZE_LIMIT','PROVIDER_PERMISSION','WRONG_ACCOUNT','PREVIEW_TIMEOUT','PREVIEW_READ_SCOPE_MISSING'])assert.equal(historyPreviewReconnectLabel(provider,code),'');
 }
 assert.equal(historyPreviewReconnectLabel('local','AUTH_REQUIRED'),'');assert.equal(historyPreviewReconnectLabel('unknown','AUTH_REQUIRED'),'');
});
