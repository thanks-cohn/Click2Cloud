import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
test('upload expression uses only the durable verified batch notice route',()=>{
 const batch=read('src/chrome/local-upload-batch.mjs'), background=read('extension/background.mjs'), notice=read('src/chrome/save-notice.mjs');
 assert.match(batch,/const offer=phase==='verified'&&pendingNotices<maxActiveBatches/);
 assert.match(batch,/if\(offer\)offerNotice\(batch\)/);
 assert.match(batch,/batch.counts.verified===batch.total\)await finish\(batch,'verified'/);
 assert.match(background,/notify:saveNotice.savedBatch/);
 assert.match(notice,/savedBatch\(id,origin\)\{return completion\(\{type:'verified-save',provider:'cloudflare',id:'cloudflare-upload:'\+id,distinct:true,uploadBatch:true,origin\}/);
 assert.match(notice,/event.uploadBatch\?\{uploadBatch:true\}/);
 assert.match(notice,/notificationEligible\(preferences,type\)/);
});
test('upload presentation is packaged and distinct from ordinary save styles',()=>{
 const render=read('extension/console-save-notice.js'), manifest=JSON.parse(read('extension/manifest.json'));
 assert.match(render,/message.uploadBatch===true\?'upload'/);
 assert.match(render,/Files uploaded!/);
 assert.ok(render.includes("ALOT!"));
 assert.ok(manifest.web_accessible_resources.some(r=>r.resources.includes('extension/icons/wow.png')));
 const png=readFileSync(new URL('../extension/icons/wow.png',import.meta.url));
 assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');assert.equal(png[25],6);
});
