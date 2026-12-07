import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('sad reconnect is scoped to the exact screenshot failure and reuses the footer login action',()=>{
 const app=read('extension/app.mjs'),shelf=read('extension/shelf-notifications.mjs');
 assert.ok(app.includes("text==='Cloudflare R2 is unavailable. Check Remotes.'&&message.code==='SCREENSHOT_DESTINATION_UNAVAILABLE'"));
 assert.ok(app.includes('notifications.showUnavailableReconnect(text,'));
 assert.ok(shelf.includes("category:'connectionLost',reconnect:true,sadReconnect:true"));
 assert.ok(shelf.includes('onReconnect?.();},{sad:notice.sadReconnect===true}'));
 assert.ok(app.includes('onReconnect:()=>login()'));
});
test('approved artwork and distinct CSS-only animations are packaged',()=>{
 const source=read('extension/oh-cloud-notification.mjs'),css=read('extension/oh-cloud-notification.css');
 assert.ok(source.includes("['Where','did','you','go?']"));
 assert.ok(source.includes("['What','in','Cloudnation?!']"));
 assert.ok(source.includes('if(!sad)copy.append(sub)'));
 assert.ok(css.includes('redown-lonely-drift'));
 assert.ok(css.includes('redown-sad-cluddy'));
 assert.equal(readFileSync(new URL('../extension/icons/cluddy-where-did-you-go.png',import.meta.url)).subarray(0,8).toString('hex'),'89504e470d0a1a0a');
});
