import test from 'node:test';
import assert from 'node:assert/strict';
import { choose, definitions, createGraft } from '../../../redown-mini/src/notification-graft.mjs';

test('exact donor count, fixed capture image, separate success definitions',()=>{
 assert.equal(definitions.capture.phrases.length,22);
 assert.equal(definitions.capture.art.length,1);
 assert.notDeepEqual(definitions.native.art,definitions.screenshot.art);
 assert.equal(choose(['a','a','b'],'a',()=>0),'b');
 assert.equal(choose(['a'],'a',()=>0),'a');
 assert.equal(choose([],'a',()=>0),undefined);
});
test('mock delivery: captured then complete, no operational wait, closed shelf',async()=>{
 let now=1000;const messages=[];
 const api={storage:{local:{get:async()=>({})}},runtime:{getContexts:async()=>[],getURL:x=>x},
 tabs:{get:async()=>({active:true,windowId:1,url:'https://example.test/'})},windows:{get:async()=>({focused:true})},
 scripting:{executeScript:async x=>{messages.push(x.args[0]);return [{result:true}];}}};
 const g=createGraft(api,{clock:()=>now,random:()=>0,sleep:async ms=>{now+=ms;}});
 const r=g.begin('screenshot',{tabId:1,windowId:1,documentId:'doc',url:'https://example.test/'},true);
 g.bind(r,'one');g.release(r);g.captured(r,'Saving…');
 g.outcome({type:'save',kind:'screenshot',operationId:'one',state:'complete'});
 await r.chain;
 assert.deepEqual(messages.map(x=>x.type),['capture','screenshot']);
 assert.equal(messages[1].issued-messages[0].issued,3000);
});
test('noncomplete result does not generate success; master mute prevents paint',async()=>{
 const messages=[];const api={storage:{local:{get:async()=>({'redown-mini.presentation.v1':{closed:{master:false}}})}},
 runtime:{getContexts:async()=>[],getURL:x=>x},tabs:{get:async()=>({active:true,windowId:1,url:'https://example.test/'})},
 windows:{get:async()=>({focused:true})},scripting:{executeScript:async x=>{messages.push(x.args[0]);return [{result:true}];}}};
 const g=createGraft(api);
 const r=g.begin('native',{tabId:1,windowId:1,documentId:'doc',url:'https://example.test/'});
 g.bind(r,'one');g.outcome({type:'save',kind:'native',operationId:'one',state:'complete'});await r.chain;
 assert.equal(messages.length,0);
 const f=g.begin('native',null);g.bind(f,'two');g.outcome({type:'save',kind:'native',operationId:'two',state:'failed'});await f.chain;
 assert.equal(messages.length,0);
});

// Runtime uses a plain JS module, but the donor remains the source of truth.
import { readFile } from 'node:fs/promises';
test('runtime quote pool exactly matches retained V4 JSON', async()=>{
 const donor=JSON.parse(await readFile(new URL('../../../redown-mini/src/graft-art/screenshot-quotes.json',import.meta.url),'utf8'));
 assert.deepEqual(definitions.capture.phrases,donor.quotes);
});
