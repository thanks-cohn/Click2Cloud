import quoteLibrary from '../extension/screenshot-quotes.json' with {type:'json'};
import {selectScreenshotQuote} from '../extension/screenshot-quotes.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {authorizationDetails,screenshotCaptureNotice,screenshotAuthorization,cloudflareAuthorization,cloudflareMessageAuthorization,createAttentionPresentation} from '../extension/attention-notification.mjs';

test('one authorization template covers all providers and preserves actionable details',()=>{
 for(const [provider,label] of Object.entries({google:'Google Drive',onedrive:'OneDrive',dropbox:'Dropbox',cloudflare:'Cloudflare R2'})){
  assert.deepEqual(authorizationDetails({provider,code:'AUTH_CANCELLED'},label+' · Authorization was cancelled or declined. Reconnect/Approve this provider, then retry the save.'),{title:'Authorize to Save!',body:label+' authorization was cancelled or declined. Approve this provider, then retry the save.'});
  assert.equal(authorizationDetails({provider,code:'STORAGE_FULL'},'Storage full'),null);
  assert.equal(authorizationDetails({provider,code:'AUTH_NETWORK'},'Network unavailable'),null);
 }
 assert.equal(authorizationDetails({provider:'local',code:'AUTH_REQUIRED'},'Connect'),null);
 assert.equal(authorizationDetails({provider:'toString',code:'AUTH_REQUIRED'},'Connect'),null);
 assert.equal(authorizationDetails({provider:'google',code:'AUTH_REQUIRED'},''),null);
});
test('mixed and uncertain screenshots do not become authorization retry notices',()=>{
 const base={state:'failed',code:'AUTH_REQUIRED',recorded:true,confirmed:0,destinations:['Google Drive']};
 assert.deepEqual(screenshotAuthorization(base),{provider:'Google Drive',code:'AUTH_REQUIRED'});
 for(const patch of [{state:'unknown'},{confirmed:1},{hasLocal:true},{recorded:false},{storageFullDestinations:['Google Drive']},{destinations:['Google Drive','Dropbox']},{destinations:[]},{code:'STORAGE_FULL'}])assert.equal(screenshotAuthorization({...base,...patch}),undefined);
 assert.deepEqual(cloudflareAuthorization('REAUTH_REQUIRED','failed'),{provider:'cloudflare',code:'REAUTH_REQUIRED'});
 assert.equal(cloudflareAuthorization('REAUTH_REQUIRED','uncertain'),undefined);
 assert.equal(cloudflareMessageAuthorization('Unknown provider authorization failed'),undefined);
});
function fixture({loaded=true,style=true}={}){
 const create=tag=>({tag,children:[],classes:new Set(),hidden:false,complete:loaded,naturalWidth:loaded?1536:0,append(...els){for(const e of els){this.children.push(e);e.parent=this;}},prepend(el){this.children.unshift(el);el.parent=this;},remove(){if(this.parent){this.parent.children=this.parent.children.filter(e=>e!==this);this.parent=null;}},setAttribute(){},addEventListener(event,fn){this[event]=fn;},classList:null});
 const el=tag=>{const n=create(tag);n.classList={add:c=>n.classes.add(c),remove:c=>n.classes.delete(c)};return n;};
 const document={createElement:el,defaultView:{getComputedStyle:()=>({getPropertyValue:()=>style?'1':''})}};
 const surface=el('div');surface.id='action-feedback';const text=el('span');surface.append(text);return {document,surface,text};
}
test('same existing surface, fallback, failure and dismissal without parallel notice',()=>{
 const n={text:'Authorization was cancelled or declined.',authorization:{provider:'google',code:'AUTH_CANCELLED'},key:'one'};
 for(const opts of [{loaded:false},{style:false}]){
  const {document,surface,text}=fixture(opts),p=createAttentionPresentation(document);
  assert.equal(p.paint(surface,text,n,()=>{}),false);assert.equal(text.hidden,false);assert.equal(surface.children.length,1);
 }
 const {document,surface,text}=fixture(),p=createAttentionPresentation(document);let closed=false;
 assert.equal(p.paint(surface,text,n,()=>closed=true),true);assert.equal(text.hidden,true);assert.equal(surface.children.length,3);
 const content=surface.children[0];assert.equal(p.paint(surface,text,n,()=>closed=true),true);assert.equal(surface.children[0],content);
 content.children[0].children[0].children[0].error();
 assert.equal(text.hidden,false);assert.equal(surface.children.length,1);
 assert.equal(p.paint(surface,text,{...n,key:'two'},()=>closed=true),true);surface.children.at(-1).onclick();assert.equal(closed,true);
 p.paint(surface,text,null,()=>{});assert.equal(surface.children.length,1);assert.equal(text.hidden,false);
 const off=createAttentionPresentation(document,{enabled:false});assert.equal(off.paint(surface,text,n,()=>{}),false);assert.equal(text.hidden,false);
});

test('Still Open requires exact previous-window outcome, not other AUTH_CONNECTING states or mixed messages',()=>{
 const text='Chrome still owns the previous sign-in window. Close the previous sign-in window, then press Connect again.';
 for(const [provider,label] of Object.entries({google:'Google Drive',onedrive:'OneDrive',dropbox:'Dropbox'})){
  assert.deepEqual(authorizationDetails({provider,code:'AUTH_CONNECTING'},label+' · '+text),{title:'Still Open!',body:'Close the previous sign-in window, then press Connect again.',provider:label,kind:'still-open'});
  for(const other of ['Authorization is in progress. Finish or close the sign-in window before retrying.','This sign-in attempt was retired. Use Connect to start or finish the new attempt.',text+' · Another problem'])assert.equal(authorizationDetails({provider,code:'AUTH_CONNECTING'},other),null);
  assert.equal(authorizationDetails({provider,code:'BASIC_MESSAGE_TIMEOUT'},text),null);
 }
 assert.equal(authorizationDetails({provider:'cloudflare',code:'AUTH_CONNECTING'},text),null);
});
test('Still Open replaces same surface, keeps provider identity and restores ordinary text on asset failure',()=>{
 const n={text:'Dropbox · Chrome still owns the previous sign-in window. Close the previous sign-in window, then press Connect again.',authorization:{provider:'dropbox',code:'AUTH_CONNECTING'},key:'window'};
 for(const opts of [{loaded:false},{style:false}]){
  const {document,surface,text}=fixture(opts),p=createAttentionPresentation(document);
  assert.equal(p.paint(surface,text,n,()=>{}),false);assert.equal(text.hidden,false);
 }
 const {document,surface,text}=fixture(),p=createAttentionPresentation(document);
 assert.equal(p.paint(surface,text,n,()=>{}),true);assert.equal(text.hidden,true);assert.equal(surface.classes.has('still-open-notice'),true);
 const content=surface.children[0];assert.equal(content.children[1].children[0].textContent,'Still Open!');
 assert.match(content.children[1].children[2].innerHTML,/#ffe097/);
 assert.equal(p.paint(surface,text,n,()=>{}),true);assert.equal(surface.children[0],content);
 content.children[0].children[0].children[1].error();
 assert.equal(text.hidden,false);assert.equal(surface.classes.has('still-open-notice'),false);assert.equal(surface.children.length,1);
});

test('Capture requires existing screenshot progress identity and exact supported progress copy',()=>{
 const key='screenshot:capture-1:uploading:undefined',msg='Screenshot captured. Uploading to 1 folder…';
 assert.equal(screenshotCaptureNotice(key,msg),true);
 assert.equal(screenshotCaptureNotice(key,'Screenshot captured. Uploading to 3 folders…'),true);
 assert.equal(screenshotCaptureNotice(key,'Saving screenshot to Local…'),true);
 for(const bad of [null,'unrelated','screenshot:capture-1:confirmed:1','screenshot:capture-1:failed:0','screenshot::uploading:undefined'])assert.equal(screenshotCaptureNotice(bad,msg),false);
 for(const bad of ['Screenshot saved to Downloads.','Storage Full: Dropbox.','Screenshot captured. Upload delayed. Retry in History.','Screenshot captured. Uploading to 0 folders…'])assert.equal(screenshotCaptureNotice(key,bad),false);
 assert.equal(screenshotCaptureNotice(key,msg,{error:true}),false);
 assert.equal(screenshotCaptureNotice(key,msg,{authorization:{provider:'dropbox',code:'AUTH_REQUIRED'}}),false);
});
test('Capture replaces existing progress notice and restores original fallback',()=>{
 const n={text:'Screenshot captured. Uploading to 1 folder…',capture:true,key:'capture-1'};
 for(const opts of [{loaded:false},{style:false}]){
  const {document,surface,text}=fixture(opts),p=createAttentionPresentation(document);
  assert.equal(p.paint(surface,text,n,()=>{}),false);assert.equal(text.hidden,false);
 }
 const {document,surface,text}=fixture(),p=createAttentionPresentation(document);let closed=false;
 assert.equal(p.paint(surface,text,n,()=>closed=true),true);assert.equal(text.hidden,true);assert.equal(surface.classes.has('capture-notice'),true);
 const content=surface.children[0];assert.equal(content.children[1].children[0].textContent,'Screenshot Captured.');assert.ok(quoteLibrary.quotes.includes(content.children[1].children[1].children[0].textContent));assert.equal(content.children[1].children[1].children[1].textContent,'Uploading…');
 assert.match(content.children[0].children[0].children[1].src,/cluddy-screenshot\.png$/);
 assert.equal(p.paint(surface,text,n,()=>closed=true),true);assert.equal(surface.children[0],content);
 content.children[0].children[0].children[1].error();
 assert.equal(text.hidden,false);assert.equal(surface.classes.has('capture-notice'),false);assert.equal(surface.children.length,1);
 for(const patch of [{capture:false},{error:true},{text:'Screenshot saved to Downloads.'},{text:'Storage Full: Dropbox.'}])assert.equal(p.paint(surface,text,{...n,...patch},()=>{}),false);
 assert.equal(p.paint(surface,text,{...n,text:'Saving screenshot to Local…'},()=>closed=true),true);assert.equal(surface.children[0].children[1].children[1].children[1].textContent,'Saving…');surface.children.at(-1).onclick();assert.equal(closed,true);
 p.paint(surface,text,null,()=>{});assert.equal(text.hidden,false);
});

test('Screenshot quotes have equal intervals, exclude the previous quote, and tolerate empty pools',()=>{
 assert.equal(quoteLibrary.quotes.length,40);
 for(let i=0;i<40;i++)assert.equal(selectScreenshotQuote(()=>(i+0.5)/40),quoteLibrary.quotes[i]);
 const previous=quoteLibrary.quotes[10],eligible=quoteLibrary.quotes.filter(q=>q!==previous);
 for(let i=0;i<39;i++)assert.equal(selectScreenshotQuote(()=>(i+0.5)/39,undefined,previous),eligible[i]);
 assert.equal(selectScreenshotQuote(()=>0,{quotes:['A','A','B']},'A'),'B');
 assert.equal(selectScreenshotQuote(()=>0,{quotes:['A']},'A'),'A');
 assert.equal(selectScreenshotQuote(()=>0,{}),"This one's going in the cringe collection.");
});
test('Consecutive new capture notifications never repeat a quote',()=>{
 const {document,surface,text}=fixture(),p=createAttentionPresentation(document);
 let previous;
 for(let i=0;i<100;i++){
  const n={text:'Saving screenshot to Local…',capture:true,key:'capture-'+i};
  assert.equal(p.paint(surface,text,n,()=>{}),true);
  const selected=surface.children[0].children[1].children[1].children[0].textContent;
  assert.notEqual(selected,previous);previous=selected;
 }
});
test('A capture quote survives repaint after restoration',()=>{
 const {document,surface,text}=fixture(),p=createAttentionPresentation(document);
 const n={text:'Saving screenshot to Local…',capture:true,key:'quote-stable'};
 assert.equal(p.paint(surface,text,n,()=>{}),true);
 const quote=surface.children[0].children[1].children[1].children[0].textContent;
 p.restore(surface,text);
 assert.equal(p.paint(surface,text,n,()=>{}),true);
 assert.equal(surface.children[0].children[1].children[1].children[0].textContent,quote);
});
