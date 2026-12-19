import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { createConfig } from '../../../redown-mini/src/config.mjs';
import { localDownloads } from '../../../redown-mini/src/destinations.mjs';
import { inspectManifest, convertManifest, recombineManifest } from '../../../redown-mini/src/portable.mjs';

const sample = JSON.parse(await readFile(new URL('../campaign12/fixtures/screenshot-local.json',import.meta.url)));
const extra = { id:'gallery', label:'Small studies', enabled:true, path:'Studies/Photos' };
sample.localDownloads.positions.push(extra);

test('XIV §16 custom positions survive projection without becoming an enabled route', async () => {
  const text = JSON.stringify(sample);
  const { projection, extraction } = await convertManifest('screenshot', text);
  assert.equal(JSON.parse(projection).schemaVersion,1);
  assert.deepEqual(JSON.parse((await recombineManifest('screenshot',projection,extraction)).text), sample);
  assert.ok(inspectManifest('screenshot',text).inactive.some(key=>key.endsWith('gallery')));
  const targeted = structuredClone(sample);
  targeted.rules[0].destinations[0].positionId = 'gallery';
  assert.ok(inspectManifest('screenshot', JSON.stringify(targeted)).unavailable.length);
  for (const path of ['ReDown','redown','../file','nul','C:/test','aux.png','a/..','a\\b']) {
    const invalid=structuredClone(sample.localDownloads);
    invalid.positions.at(-1).path=path;
    assert.throws(()=>localDownloads(invalid));
  }
});

test('XIV §17 paused effective export omits intent, resume and no-op retain the right single Undo', async ()=>{
  let data={};
  const store={get:async()=>structuredClone(data),set:async patch=>Object.assign(data,structuredClone(patch))};
  const cfg=createConfig(store,{version:'0.1.10'});
  const send=(action,opts={})=>cfg.applyAction({action,kind:'screenshot',...opts});
  async function apply(text) {
    const {id,revision}=await send('preview',{portable:true,text});
    const result=await send('commit',{portable:true,target:id,revision});
    return {id,result};
  }
  const first=JSON.stringify(sample);
  const one=await apply(first);
  await send('mode',{revision:1,enabled:false});
  const paused=await send('export');
  assert.equal(paused.usesProviderDefaults,true);
  assert.notEqual(paused.text,first);
  await send('choose',{revision:1,provider:'local',id:'general',enabled:true});
  assert.equal((await cfg.read()).screenshot.intent,first);
  await send('mode',{revision:1,enabled:true});
  assert.equal((await send('export')).text,first);
  const alt=structuredClone(sample);
  alt.rules[0].name='Second';
  const two=await apply(JSON.stringify(alt));
  assert.equal((await apply(JSON.stringify(alt))).result.unchanged,true);
  assert.equal((await cfg.read()).screenshot.undo.id,two.id);
  await assert.rejects(send('undo',{target:one.id,revision:2}),{code:'UNDO_UNAVAILABLE'});
  await send('undo',{target:two.id,revision:2});
  assert.equal((await send('export')).text,first);
  assert.equal((await cfg.read()).screenshot.undo,null);
});
