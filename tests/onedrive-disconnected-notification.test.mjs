import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createOhCloudPresentation} from '../extension/oh-cloud-notification.mjs';
import {createTransientNotice} from '../extension/shelf-notifications.mjs';
import {screenshotFeedback} from '../extension/screenshot-page.mjs';
import {normalizeVisualFeedback,notificationAllowed} from '../src/aesthetic/visual-feedback.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('OneDrive unavailable screenshot is the only new reconnect trigger',()=>{
 const message={state:'blocked',confirmed:0,total:1,code:'SCREENSHOT_DESTINATION_UNAVAILABLE',destinations:['OneDrive']};
 assert.equal(screenshotFeedback(message),'OneDrive is unavailable. Check Remotes.');
 for(const other of [{...message,destinations:['Dropbox']},{...message,destinations:['OneDrive','Dropbox']},{...message,code:'STORAGE_FULL'},{...message,state:'confirmed',confirmed:1}])assert.notEqual(screenshotFeedback(other),'OneDrive is unavailable. Check Remotes.');
 const app=read('extension/app.mjs');
 assert.ok(app.includes("text==='OneDrive is unavailable. Check Remotes.'&&message.code==='SCREENSHOT_DESTINATION_UNAVAILABLE'"));
 assert.ok(app.includes("basicCards.connect('onedrive')"));
 assert.ok(app.includes("notifications.clearReconnect('onedrive')"));
 assert.ok(read('extension/basic-provider-cards.mjs').includes('connect(provider){return cards.get(provider)?.connect.onclick?.();}'));
});
test('reconnect uses existing category and provider-scoped identity',()=>{
 const allowed=options=>notificationAllowed({confirmed:true,value:normalizeVisualFeedback(options)},'connectionLost');
 assert.equal(allowed({debugPopups:false}),true);
 assert.equal(allowed({notificationMaster:false}),false);
 assert.equal(allowed({connectionLost:false}),false);
 let n;const controller=createTransientNotice({paint:value=>{n=value;}});
 controller.show('OneDrive unavailable',{reconnect:true,reconnectProvider:'onedrive',kind:'connection-lost'});
 assert.equal(n.reconnectProvider,'onedrive');assert.equal(n.expiresAt,Infinity);controller.clear();
 const shelf=read('extension/shelf-notifications.mjs');
 assert.ok(shelf.includes("if(!notice.preview)onOneDriveReconnect?.()"));
 assert.ok(shelf.includes("kind:'connection-lost',reconnect:true,reconnectProvider:'onedrive'"));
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
