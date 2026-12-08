import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {screenshotFeedback} from '../extension/screenshot-page.mjs';
import {normalizeVisualFeedback,notificationEligible} from '../src/aesthetic/visual-feedback.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('Google Drive unavailable screenshot is the only new reconnect trigger',()=>{
 const message={state:'blocked',confirmed:0,total:1,code:'SCREENSHOT_DESTINATION_UNAVAILABLE',destinations:['Google Drive']};
 assert.equal(screenshotFeedback(message),'Google Drive is unavailable. Check Remotes.');
 for(const other of [{...message,destinations:['Dropbox']},{...message,destinations:['Google Drive','Dropbox']},{...message,code:'STORAGE_FULL'},{...message,state:'confirmed',confirmed:1}])assert.notEqual(screenshotFeedback(other),'Google Drive is unavailable. Check Remotes.');
 const source=read('extension/screenshot-background.mjs');
 assert.ok(source.includes("code==='SCREENSHOT_DESTINATION_UNAVAILABLE'&&!job.captured&&destinations.length===1"));
 assert.ok(source.includes('onReconnect(target,job.plan.operationId,job.plan.context)'));
 assert.ok(read('extension/background.mjs').includes('basic.connectForScreenshot(provider,'));
});
test('reconnect honors its committed Login switch independently',()=>{
 const allowed=value=>notificationEligible({confirmed:true,value:normalizeVisualFeedback(value)},'connection-lost');
 assert.equal(allowed({notificationMaster:false,connectionLost:false,debugPopups:false}),true);
 assert.equal(allowed({loginNotifications:false}),false);
});
test('Google Drive mascot is local, hidden until load, and has no placeholder',()=>{
 const source=read('extension/oh-cloud-notification.mjs'),css=read('extension/oh-cloud-notification.css');
 assert.ok(source.includes("provider==='google'"));
 assert.ok(source.includes("'google-drive-disconnected-reconnect','Reconnect'"));
 assert.ok(source.includes("surface.classList.add('attention-notice','google-drive-disconnected-notice')"));
 assert.ok(source.includes("image.classList.add('is-loaded')"));
 assert.ok(css.includes('.google-drive-disconnected-mascot.is-loaded{visibility:visible}'));
 assert.ok(css.includes('visibility:hidden;background:transparent'));
 const b=readFileSync(new URL('../extension/icons/google-drive-disconnected.png',import.meta.url));
 assert.equal(b.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
});
