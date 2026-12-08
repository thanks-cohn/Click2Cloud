import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('sad reconnect uses the exact unavailable screenshot event and existing R2 login',()=>{
 const source=read('extension/screenshot-background.mjs'),background=read('extension/background.mjs');
 assert.ok(source.includes("code==='SCREENSHOT_DESTINATION_UNAVAILABLE'&&!job.captured&&destinations.length===1"));
 assert.ok(background.includes("saveNotice.login(target.provider,operationId,origin,{target,operationId,sad:true})"));
 assert.ok(background.includes("return engineLogin('loginBegin',origin?.windowId)"));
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
