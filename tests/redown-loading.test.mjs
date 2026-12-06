import assert from 'node:assert/strict';
import test from 'node:test';
import {createPreparationNotice} from '../src/chrome/preparation-notice.mjs';
import {normalizeLoadingPreferences,visualSelection} from '../extension/loading-preferences.mjs';
import {revealDuration} from '../src/explorer/image-reveal.mjs';

test('Cloudy defaults, explicit legacy modes and reveal speeds are independent',()=>{
 const fresh=normalizeLoadingPreferences();
 assert.deepEqual(fresh,{appearance:'mono',full:false,style:'retro',speeds:{retro:.25,fade:1}});
 for(const legacy of ['math','harmonic','plain','media','cloudy']){
  assert.equal(visualSelection({revision:1,mode:legacy},'onyx','math',fresh).mode,legacy);
 }
 assert.equal(visualSelection({revision:0,mode:'math'},'onyx','math',fresh).mode,'cloudy');
 assert.equal(visualSelection({revision:0,mode:'harmonic'},'minimal','harmonic',fresh).mode,'harmonic');
 const saved=normalizeLoadingPreferences({appearance:'green',full:true,style:'instant',speeds:{retro:.25,fade:1.95}});
 assert.deepEqual(saved,{appearance:'green',full:true,style:'instant',speeds:{retro:.25,fade:1.95}});
 for(const multiplier of [.25,1,2]){
  assert.equal(normalizeLoadingPreferences({speeds:{retro:multiplier}}).speeds.retro,multiplier);
  assert.equal(revealDuration('retro',multiplier),400/multiplier);
  assert.equal(revealDuration('fade',multiplier),320/multiplier);
 }
 assert.equal(normalizeLoadingPreferences({speeds:{retro:0,fade:1}}).speeds.retro,.25);
 assert.equal(revealDuration('retro',saved.speeds.retro),1600);
 assert.equal(revealDuration('fade',2),160);
 assert.equal(revealDuration('instant',2),0);
});

test('Preparation projects only live work to one eligible visible surface',async()=>{
 const listeners={addListener(){}};
 let tab={id:8,windowId:1},closed=true;
 const sends=[];
 const chrome={
  runtime:{id:'ext',getURL:path=>'chrome-extension://ext/'+path,onConnect:listeners,
   sendMessage:async message=>{sends.push(['app',message]);}},
  tabs:{query:async()=>[tab],onActivated:listeners,onUpdated:listeners,
   sendMessage:async(id,message)=>{sends.push([id,message]);}},
  windows:{onFocusChanged:listeners},
  notifications:{create(){assert.fail('Preparation must not use a native popup');}}
 };
 let enabled=true;
 const notice=createPreparationNotice({chrome,isClosed:async()=>closed,allowed:()=>enabled});
 const page={id:'ext',frameId:0,tab,url:'https://example.test/example'};
 const shelf={id:'ext',url:chrome.runtime.getURL('extension/app.html')};
 assert.equal(await notice.snapshot(page),null);
 enabled=false;
 const suppressed=notice.begin({sessionId:'s1',accountId:'a',setupId:'suppressed'});
 enabled=true;
 assert.equal(await notice.snapshot(page),null);
 suppressed();
 const finishOld=notice.begin({sessionId:'s1',accountId:'a',setupId:'older'});
 const old=await notice.snapshot(page);
 assert(old);
 assert.equal(await notice.snapshot({...page,frameId:1}),null);
 assert.equal(await notice.snapshot({...page,url:'chrome://settings'}),null);
 assert.equal(await notice.snapshot(shelf,1),null);
 const finishNew=notice.begin({sessionId:'s1',accountId:'a',setupId:'newer'});
 assert.equal(await notice.snapshot(page),old);
 finishOld();
 const next=await notice.snapshot(page);
 assert(next&&next!==old);
 closed=false;
 assert.equal(await notice.snapshot(page),null);
 assert.equal(await notice.snapshot(shelf,1),next);
 assert.equal(await notice.snapshot(shelf,2),null);
 tab={id:9,windowId:2};closed=true;
 notice.repaint();
 assert.equal(await notice.snapshot(page),null);
 finishNew();
 assert.equal(await notice.snapshot({...page,tab}),null);
 await new Promise(resolve=>setImmediate(resolve));
 assert(sends.some(([target])=>target==='app'));
});
