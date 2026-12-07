import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {normalizeVisualFeedback,notificationAllowed} from '../src/aesthetic/visual-feedback.mjs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
test('Oh Cloud is independently eligible and respects master OFF',()=>{
 const allowed=options=>notificationAllowed({confirmed:true,value:normalizeVisualFeedback(options)},'connectionLost');
 assert.equal(allowed({debugPopups:false}),true);
 assert.equal(allowed({connectionLost:false}),false);
 assert.equal(allowed({notificationMaster:false}),false);
});
test('Oh Cloud replaces the exact footer presentation and reuses login',()=>{
 const app=read('extension/app.mjs');
 assert.match(app,/onReconnect:\(\)=>login\(\)/);
 assert.match(app,/explorerReconnectNotified=true;notifications\.showReconnect\(value\)/);
 assert.match(app,/listen\('#login','click',\(\)=>login\(\)\)/);
 assert.match(app,/notifications\.clearReconnect\(\)/);
 const css=read('extension/oh-cloud-notification.css');
 for(const token of ['#ff6900','#ffff00','#6a267e','3.2s ease-in-out infinite','2.8s infinite','scale(1.55,1.9)','prefers-reduced-motion:reduce'])assert(css.includes(token),token);
 const image=readFileSync(new URL('../extension/icons/cloud-mascot-connection-lost.png',import.meta.url));
 assert.equal(image.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
});

test('Connection lost headline uses the selected cloud pun',()=>{
 const source=read('extension/oh-cloud-notification.mjs');
 assert.ok(source.includes("title.setAttribute('aria-label','What in Cloudnation?!')"));
 assert.ok(source.includes("['What','in','Cloudnation?!']"));
});
