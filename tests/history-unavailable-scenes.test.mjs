import test from 'node:test';
import assert from 'node:assert/strict';
import {selectUnavailableSceneWindow,createScrollSettleGate} from '../extension/history-preview-unavailable.mjs';
test('unavailable scene budget chooses center and neighboring visible cards',()=>{
 const entries=Array.from({length:25},(_,i)=>({art:i,center:100+i*100}));
 assert.deepEqual(selectUnavailableSceneWindow(entries,1300),[11,12,13]);
 assert.deepEqual(selectUnavailableSceneWindow(entries,100),[0,1]);
 assert.deepEqual(selectUnavailableSceneWindow(entries,2500),[23,24]);
 assert.deepEqual(selectUnavailableSceneWindow([],500),[]);
 for(let y=0;y<3000;y+=17)assert.ok(selectUnavailableSceneWindow(entries,y).length<=3);
});

test('scroll releases immediately and resumes only after the latest 250 ms quiet window',()=>{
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
