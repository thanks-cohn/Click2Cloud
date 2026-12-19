import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {isVerifiedProviderHello,providerHelloExpressions} from '../extension/provider-hello-notification.mjs';
import {normalizeVisualFeedback,notificationEligible} from '../src/aesthetic/visual-feedback.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('explicit verified provider status only, never Cloudflare, missing flags, cancellation or mismatch',()=>{
 for(const provider of ['google','dropbox','onedrive']){
  const ready={provider,ready:true,connected:true,authorized:true,reason:'READY'};
  assert.equal(isVerifiedProviderHello(provider,ready),true);
  for(const change of [{ready:false},{connected:false},{authorized:false},{authorized:undefined},{reason:'AUTH_CANCELLED'},{reason:'AUTH_ACCOUNT_CHANGED'},{provider:'cloudflare'}])assert.equal(isVerifiedProviderHello(provider,{...ready,...change}),false);
 }
 assert.equal(isVerifiedProviderHello('cloudflare',{provider:'cloudflare',ready:true,connected:true,authorized:true,reason:'READY'}),false);
 assert.equal(isVerifiedProviderHello('google',null),false);
});
test('independent expression assignments and packaged artwork',()=>{
 assert.deepEqual(Object.values(providerHelloExpressions).map(e=>e.style),['sweet-meadow','blueberry','twilight']);
 assert.equal(new Set(Object.values(providerHelloExpressions).map(e=>e.art)).size,3);
 for(const e of Object.values(providerHelloExpressions)){
  assert.equal(e.message,'Good to Go!');
  const b=readFileSync(new URL('../extension/icons/'+e.art,import.meta.url));
  assert.equal(b.subarray(0,4).toString(),'RIFF');assert.equal(b.subarray(8,12).toString(),'WEBP');
 }
});
test('existing welcome preference and master OFF gate automatic welcome expressions',()=>{
 const allowed=value=>notificationEligible({confirmed:true,value:normalizeVisualFeedback(value)},'provider-hello');
 assert.equal(allowed({}),true);assert.equal(allowed({notificationMaster:false}),false);assert.equal(allowed({welcomeHome:false}),false);
 assert.equal(notificationEligible({confirmed:false,value:{}},'provider-hello'),false);
});
test('explicit auth action only; existing footer host and success reveal timing',()=>{
 const cards=read('extension/basic-provider-cards.mjs'),shelf=read('extension/shelf-notifications.mjs'),css=read('extension/provider-hello-notification.css');
 assert.equal((cards.match(/onConnected\?\.\(id\)/g)||[]).length,1);
 assert.ok(cards.includes('signingIn && completed && isVerifiedProviderHello(id,result)'));
 assert.ok(cards.includes('helloVerified && current() && card.helloReady === true'));
 assert.ok(shelf.includes("show(footerNotices,providerHelloExpressions[provider].name"));
 assert.ok(shelf.includes('if(notices.current||footerNotices.current)return'));
 assert.ok(css.includes('240ms 1250ms'));
 assert.ok(css.includes('prefers-reduced-motion'));
});
