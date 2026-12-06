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

test('gallery and disclosure release use black without mounting a PNG; scrolling alone requests static art',async()=>{
 const prior={window:globalThis.window,document:globalThis.document};
 const listeners=new Map();
 class Element {
  constructor(){this.children=[];this.dataset={};this.isConnected=true;this.parentElement=null;this.events=new Map();}
  setAttribute(){}
  addEventListener(name,fn){this.events.set(name,fn);}
  querySelector(selector){const key=selector.slice(6,-1).replace(/-([a-z])/g,(_,c)=>c.toUpperCase());return this.children.find(c=>Object.hasOwn(c.dataset,key));}
  append(child){this.children.push(child);child.parentElement=this;}
  prepend(child){this.children.unshift(child);child.parentElement=this;}
  remove(){if(this.parentElement?.children)this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null;}
  replaceChildren(){for(const c of this.children)c.parentElement=null;this.children=[];}
  getBoundingClientRect(){return {top:10,bottom:100,height:90};}
 }
 const reduced={matches:false,addEventListener(){}};
 globalThis.document={hidden:false,createElement:()=>new Element(),addEventListener(){}};
 globalThis.window={innerHeight:500,matchMedia:()=>reduced,addEventListener:(name,fn)=>listeners.set(name,fn)};
 const ctrl=new AbortController();
 try{
  const art=unavailableImageArtwork('google');
  const slot=new Element();slot.parentElement={open:true};slot.append(art);
  const visible=new Set([slot]);let gallery=false;
  const budget=createUnavailableSceneBudget({signal:ctrl.signal,visible,blocked:()=>gallery});
  const still=()=>art.querySelector('[data-static-scene]');
  const motion=()=>art.querySelector('[data-motion-scene]');
  assert.equal(art.children.length,0);
  budget.sync();const first=motion();assert.ok(first);assert.equal(still(),undefined);
  first.events.get('load')();listeners.get('scroll')();assert.equal(motion(),first);
  gallery=true;budget.sync();assert.equal(art.children.length,0);
  listeners.get('scroll')();assert.equal(art.children.length,0);
  gallery=false;budget.sync();assert.ok(motion());assert.equal(still(),undefined);
  budget.releaseSlot(slot);slot.parentElement.open=false;budget.sync();assert.equal(art.children.length,0);
  slot.parentElement.open=true;budget.sync();assert.ok(motion());assert.equal(still(),undefined);
  budget.releaseSlot(slot);listeners.get('scroll')();assert.ok(still());assert.equal(motion(),undefined);
  gallery=true;budget.sync();assert.equal(art.children.length,0);
  gallery=false;budget.sync();assert.ok(motion());assert.equal(still(),undefined);
 }finally{ctrl.abort();globalThis.window=prior.window;globalThis.document=prior.document;}
});
