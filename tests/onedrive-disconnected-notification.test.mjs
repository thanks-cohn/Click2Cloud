import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {screenshotFeedback} from '../extension/screenshot-page.mjs';
import {normalizeVisualFeedback,notificationEligible} from '../src/aesthetic/visual-feedback.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('OneDrive unavailable screenshot is the only new reconnect trigger',()=>{
 const message={state:'blocked',confirmed:0,total:1,code:'SCREENSHOT_DESTINATION_UNAVAILABLE',destinations:['OneDrive']};
 assert.equal(screenshotFeedback(message),'OneDrive is unavailable. Check Remotes.');
 for(const other of [{...message,destinations:['Dropbox']},{...message,destinations:['OneDrive','Dropbox']},{...message,code:'STORAGE_FULL'},{...message,state:'confirmed',confirmed:1}])assert.notEqual(screenshotFeedback(other),'OneDrive is unavailable. Check Remotes.');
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
test('OneDrive variant 1 assets and three animations are local',()=>{
 const source=read('extension/oh-cloud-notification.mjs'),css=read('extension/oh-cloud-notification.css');
 assert.ok(source.includes("provider==='onedrive'"));
 assert.ok(source.includes("'onedrive-disconnected-reconnect','Reconnect'"));
 assert.ok(source.includes("surface.classList.add('attention-notice','onedrive-disconnected-notice')"));
 for(const name of ['skid-path','skid-torque','edge-impact'])assert.ok(css.includes('@keyframes redown-onedrive-'+name));
 const b=readFileSync(new URL('../extension/icons/onedrive-drift-mascot.webp',import.meta.url));
 assert.equal(b.toString('ascii',0,4),'RIFF');assert.equal(b.toString('ascii',8,12),'WEBP');
});
