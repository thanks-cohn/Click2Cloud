import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {setImmediate as tick, setTimeout as delay} from 'node:timers/promises';
import {normalizeNavigation,navigationDefaults} from '../extension/navigation.mjs';
import {normalizeHistoryV2View,historyV2FieldVisible,hasHistoryV2Value,createHistoryV2Preference,historyV2ViewKey} from '../extension/history-v2-preferences.mjs';
import {authorizeDropboxHistoryPreview,loadBasicHistoryImage} from '../extension/basic-history-preview.mjs';
import {createApi} from '../src/basic/lib/api.js';
import {decodePreview,encodePreview,livePreviewLimit} from '../src/basic/lib/preview.mjs';
import {createAdapters,sha256} from '../src/basic/providers/index.js';
import {basicReceipt,currentReceipt} from '../src/queue/receipts.mjs';
import {retainedScreenshotOutput} from '../src/history/screenshot-output.mjs';
import {createVisualFeedbackPreference,normalizeVisualFeedback,feedbackAccentKey,visualFeedbackKey} from '../src/aesthetic/visual-feedback.mjs';
import {createProjectileFeedback,projectileStyle} from '../src/aesthetic/projectile.mjs';
import {createClosedShelfSaveNotice} from '../src/chrome/save-notice.mjs';

const image = readFileSync(new URL('./fixtures/images/picture.png',import.meta.url));
const preview = encodePreview(image,'image/png');
const attempt = provider => ({id:`save-${provider}`,provider,state:'SAVED',confirmed:true,objectId:`obj-${provider}`,filename:'photo.png',
  mime:'image/png',bytes:image.length,destination:{accountId:'fixture-account',...({onedrive:{rootId:'root'},dropbox:{namespace:'root'}}[provider])}});

function memoryStorage(data={}) {
  const listeners = new Set();
  return {onChanged:{addListener:listener=>listeners.add(listener)}, local:{get:async key=>({[key]:structuredClone(data[key])}),
    async set(values) {
      Object.assign(data,structuredClone(values));
      for (const listener of listeners) listener(Object.fromEntries(Object.entries(values).map(([key,newValue])=>[key,{newValue}])),'local');
    }
  }};
}

test('Old placement objects keep their order and all registered Main placements',()=>{
  assert.deepEqual(normalizeNavigation(),navigationDefaults);
  const alpha={explorer:'main',remotes:'main',queue:'main',screenshot:'main',history:'main',downloads:'main',settings:'more'};
  assert.deepEqual(normalizeNavigation(alpha),navigationDefaults);
  assert.deepEqual(normalizeNavigation({...alpha,order:Object.keys(alpha)}),navigationDefaults);
  assert.equal(normalizeNavigation({...alpha,order:['history',...Object.keys(alpha)]}).screenshot,'main');
  assert.equal(normalizeNavigation({...alpha,downloads:'gone'}).screenshot,'main');
  const value = normalizeNavigation({history:'main',settings:'main',queue:'main',explorer:'main',remotes:'main',screenshot:'main'});
  const order = Object.keys(value);
  assert.deepEqual(order,['history','settings','queue','explorer','remotes','screenshot','downloads']);
  assert.deepEqual(Object.values(value),[...Array(6).fill('main'),'more']);
  const serialized = Object.fromEntries(Object.entries({...value,order}).sort());
  assert.deepEqual(Object.keys(normalizeNavigation(serialized)),order);
  const prior={explorer:'main',remotes:'main',queue:'main',history:'more',screenshot:'more',settings:'more'};
  assert.deepEqual(normalizeNavigation({...prior,order:Object.keys(prior)}),navigationDefaults);
  const custom=normalizeNavigation({...prior,history:'gone'});
  assert.equal(custom.history,'gone');
  assert.equal(custom.screenshot,'more');
  assert.equal(normalizeNavigation({settings:'gone',screenshot:'gone'}).settings,'more');
  assert.equal(normalizeNavigation({settings:'gone',screenshot:'gone'}).screenshot,'gone');
});

test('History V2 defaults to hiding unavailable rows, composes independent provider choices and leaves legacy untouched',async()=>{
  const legacy = {range:'weekly',previews:'all'};
  const storage = memoryStorage({historyPreferences:legacy});
  const view = createHistoryV2Preference(storage);
  await view.ready;
  assert.deepEqual(view.value,{hideNA:true,providers:{}});
  assert(historyV2FieldVisible(view.value,'google','bytes',hasHistoryV2Value(0)),'zero is available');
  assert(historyV2FieldVisible(view.value,'onedrive','proof',hasHistoryV2Value(false)),'false is available');
  const observed=[];
  view.subscribe(value=>observed.push(value));
  await view.update(value=>({...value,providers:{google:{bytes:false,fictional:false}}}));
  await view.update(value=>({...value,hideNA:false}));
  const reloaded = createHistoryV2Preference(storage);
  await reloaded.ready;
  assert.equal(observed.length,2);
  assert.deepEqual(reloaded.value,{hideNA:false,providers:{google:{bytes:false}}});
  assert(historyV2FieldVisible(reloaded.value,'google','mime',false));
  assert(!historyV2FieldVisible(reloaded.value,'google','bytes',true));
  assert(historyV2FieldVisible(reloaded.value,'dropbox','bytes',true));
  assert.deepEqual((await storage.local.get('historyPreferences')).historyPreferences,legacy);
  await storage.local.set({[historyV2ViewKey]:null});
  assert.deepEqual(reloaded.value,normalizeHistoryV2View());
});

test('All three Basic providers resolve retained previews through history.get without a provider read or indexed base64',async()=>{
  for (const provider of ['google','dropbox','onedrive']) {
    const row = {...attempt(provider),preview};
    const [record] = basicReceipt(row);
    assert(!JSON.stringify(record).includes('base64'));
    const calls = [];
    const runtime = {async sendMessage(message){calls.push(message);return {ok:true,value:row};}};
    const result = await loadBasicHistoryImage(record,new AbortController().signal,runtime);
    assert.deepEqual(Buffer.from(await result.blob.arrayBuffer()),image);
    assert(result.retained);
    assert.deepEqual(calls.map(({op,input})=>[op,input]),[['history.get',{id:row.id}]]);
    await assert.rejects(loadBasicHistoryImage({...record,destination:{account:'someone-else'}},new AbortController().signal,runtime),{code:'PREVIEW_RECORD_UNAVAILABLE'});
  }
  const old = {...attempt('google'),destination:undefined,preview};
  const result = await loadBasicHistoryImage(basicReceipt(old)[0],new AbortController().signal,{sendMessage:async()=>({ok:true,value:old})});
  assert(result.retained);
  assert.throws(()=>decodePreview('data:image/png;base64,PHN2Zy8+', 'image/png', 1024),{code:'IMAGE_BYTES_INVALID'});
});

function previewApi(row, {scopes=[], identity = Object.values(row.destination), fetch, authorization, reconnect, afterAuth,readScreenshotOutput}={}) {
  const calls = [];
  const runtime = {id:'fixture',getURL:path=>`chrome-extension://fixture/${path}`};
  const sender = {id:runtime.id,url:runtime.getURL('extension/app.html'),documentId:'shelf-one'};
  const api = createApi({chrome:{runtime},durable:async()=>({store:{getAttempt:async id=>id===row.id?row:null}}),
    afterAuth,readScreenshotOutput,auth:{reconnect,authorization:authorization ?? (async()=>({identity,scopes,accessToken:'fixture-read',isCurrent:()=>true}))},
    previewAdapters:createAdapters({fetch:async (url,options)=>{
      calls.push({url,options});
      return fetch ? fetch(url,options) : new Response(image,{headers:row.provider==='dropbox'?
        {'Dropbox-API-Result':JSON.stringify({id:row.objectId,size:row.bytes})}:undefined});
    }})});
  const message = (op,input,from=sender)=>api.message({api:1,op,input},from);
  const input = {id:row.id,objectId:row.objectId,accountId:row.destination.accountId,provider:row.provider,requestId:'fixture-request'};
  return {calls,read:(changes,from)=>message('history.readImagePreview',{...input,...changes},from),
    cancel:from=>message('history.cancelImagePreview',{requestId:input.requestId},from),message,sender};
}

test('Basic screenshot preview validates the complete receipt binding and original digest before display',async()=>{
  const operationId=crypto.randomUUID(),outputId=operationId+'-1';
  const provider='onedrive',objectId='fixture-object',accountId='fixture-account',rootId='root';
  const target={provider,accountId,rootId},filename='Screenshot-'+outputId+'.png';
  const checksum=await sha256(image);
  const row={kind:'screenshot-to-cloud',state:'confirmed',operationId,at:Date.now(),screenshot:{
    state:'confirmed',attempts:[],captured:{bytes:image.length,sha256:checksum},finishedAt:new Date().toISOString(),
    plan:{operationId,startedAt:new Date().toISOString(),outputs:[{outputId,target,key:filename,ruleIds:[]}]},
    outputs:[{outputId,state:'confirmed',provider,method:'basic-provider-upload',comparison:'match',verification:'provider-checksum',
      destination:target,objectId,filename,bytes:image.length,checksum}]
  }};
  const record=currentReceipt(row).find(item=>item.deliveryId===outputId);
  assert.equal(record.status,'verified');
  const readScreenshotOutput=(id,delivery)=>retainedScreenshotOutput(row,{operationId:id,outputId:delivery});
  const load=(fixture,signal=new AbortController().signal)=>loadBasicHistoryImage(record,signal,{
    sendMessage:({op,input})=>{
      assert.notEqual(op,'history.get');
      return fixture.message(op,input);
    }
  });
  const original=attempt(provider);
  const valid=previewApi(original,{readScreenshotOutput});
  assert.deepEqual(Buffer.from(await (await load(valid)).blob.arrayBuffer()),image);
  assert(valid.calls[0].url.includes(objectId));
  const replacement=Buffer.from(image);replacement[replacement.length-1]^=1;
  await assert.rejects(load(previewApi(original,{readScreenshotOutput,fetch:async()=>new Response(replacement)})),{code:'RESULT_CHANGED'});
  const wrongRoot=previewApi(original,{readScreenshotOutput,identity:[accountId,'wrong-root']});
  await assert.rejects(load(wrongRoot),{code:'AUTH_ACCOUNT_CHANGED'});
  assert.equal(wrongRoot.calls.length,0);
  const oversized=previewApi(original,{readScreenshotOutput:async(...args)=>({...readScreenshotOutput(...args),bytes:livePreviewLimit+1})});
  await assert.rejects(load(oversized),{code:'PREVIEW_SIZE_LIMIT'});
  assert.equal(oversized.calls.length,0);
  const delayed=previewApi(original,{readScreenshotOutput,fetch:(_url,{signal})=>new Promise((_,reject)=>{
    signal.addEventListener('abort',()=>reject(signal.reason),{once:true});
  })});
  const controller=new AbortController(),pending=load(delayed,controller.signal);
  while(!delayed.calls.length)await tick();
  controller.abort();
  await assert.rejects(pending,{name:'AbortError'});
});

test('Live provider previews use exact saved IDs and bound grants with no source URL or provider writes',async()=>{
  for (const provider of ['google','dropbox','onedrive']) {
    const row = attempt(provider), f = previewApi(row,{scopes:['files.content.read']});
    const result = await loadBasicHistoryImage(basicReceipt(row)[0],new AbortController().signal,{
      sendMessage:({op,input})=>f.message(op,input)
    });
    assert.match(result.label,/Live image/);
    assert.deepEqual(Buffer.from(await result.blob.arrayBuffer()),image);
    assert.equal(f.calls.length,1);
    const [{url,options}] = f.calls;
    assert.equal(options.credentials,'omit');
    if (provider==='dropbox') {
      assert.equal(url,'https://content.dropboxapi.com/2/files/download');
      assert.deepEqual(JSON.parse(options.headers['Dropbox-API-Arg']),{path:row.objectId});
    } else assert(url.includes(row.objectId));
    assert.equal((await f.read({objectId:'wrong'})).error.code,'PREVIEW_ACCOUNT_UNAVAILABLE');
    assert.equal((await f.read({}, {...f.sender,url:'https://fixture.invalid/'})).error.code,'CALLER_DENIED');
    assert.equal(f.calls.length,1);
  }
  const dropbox = previewApi(attempt('dropbox'));
  assert.equal((await dropbox.read()).error.code,'PREVIEW_READ_SCOPE_MISSING');
  assert.equal(dropbox.calls.length,0);
  const changed = previewApi(attempt('onedrive'),{identity:['fixture-account','different-root']});
  assert.equal((await changed.read()).error.code,'AUTH_ACCOUNT_CHANGED');
  assert.equal(changed.calls.length,0);
});

test('Preview reads cap size and concurrent requests and can be cancelled only by the initiating Shelf',async()=>{
  const large = previewApi({...attempt('google'),bytes:livePreviewLimit+1});
  assert.equal((await large.read()).error.code,'PREVIEW_SIZE_LIMIT');
  assert.equal(large.calls.length,0);
  for (const [status,code] of [[401,'PROVIDER_AUTH_REVOKED'],[403,'PROVIDER_PERMISSION'],[404,'RESULT_NOT_FOUND']]) {
    const f = previewApi(attempt('google'),{fetch:async()=>new Response(null,{status})});
    assert.equal((await f.read()).error.code,code);
  }
  let releaseSecond;
  const other = new Promise(resolve=>{releaseSecond=resolve;});
  const f = previewApi(attempt('google'),{fetch:(_url,{signal})=>new Promise((resolve,reject)=>{
    signal.addEventListener('abort',()=>reject(signal.reason),{once:true});
    void other.then(()=>resolve(new Response(image)));
  })});
  const first = f.read(), second = f.read({requestId:'second-request'});
  await tick();
  assert.equal((await f.read({requestId:'third-request'})).error.code,'PREVIEW_BUSY');
  assert.equal((await f.cancel({...f.sender,documentId:'different-shelf'})).value.cancelled,false);
  assert.equal((await f.cancel()).value.cancelled,true);
  assert.equal((await first).error.code,'PREVIEW_ABORTED');
  releaseSecond();
  assert((await second).ok);
  const controller = new AbortController();
  const row = attempt('google'), calls = [];
  const loading = loadBasicHistoryImage(basicReceipt(row)[0],controller.signal,{sendMessage:async({op,input})=>{
    calls.push({op,input});
    return op==='history.get' ? {ok:true,value:row} : op==='history.readImagePreview' ? new Promise(()=>{}) : {ok:true};
  }});
  await tick();
  controller.abort();
  await assert.rejects(loading,{name:'AbortError'});
  assert.deepEqual(calls.map(({op})=>op),['history.get','history.readImagePreview','history.cancelImagePreview']);
  assert.equal(calls[1].input.requestId,calls[2].input.requestId);
});

test('Dropbox missing-scope History can recover a confirmed image without resuming a save',async()=>{
  const row={...attempt('dropbox'),preview:'unusable retained bytes'}, scopes=[], granted=[];
  const fixture=previewApi(row,{scopes,reconnect:async(provider,identity)=>{
    granted.push([provider,identity]);scopes.push('files.content.read');return {provider,ready:true};
  },afterAuth:()=>assert.fail('History consent must not resume a save')});
  const runtime={sendMessage:({op,input})=>fixture.message(op,input)};
  const record=basicReceipt(row)[0],signal=new AbortController().signal;
  await assert.rejects(loadBasicHistoryImage(record,signal,runtime),{code:'PREVIEW_READ_SCOPE_MISSING'});
  assert.equal(fixture.calls.length,0);
  await authorizeDropboxHistoryPreview(record,runtime);
  assert.deepEqual(granted,[['dropbox',['fixture-account','root']]]);
  assert.deepEqual(Buffer.from(await (await loadBasicHistoryImage(record,signal,runtime)).blob.arrayBuffer()),image);
  const oversized=previewApi({...row,bytes:livePreviewLimit+1});
  assert.equal((await oversized.message('auth.reconnect',{provider:'dropbox',previewId:row.id})).error.code,'PREVIEW_RECORD_UNAVAILABLE');
  assert.equal((await fixture.message('auth.reconnect',{provider:'dropbox',previewId:'missing'})).error.code,'PREVIEW_RECORD_UNAVAILABLE');
});

test('Projectile speeds have distinct bounded distributions and burst intensity decays on accepted clicks only',async()=>{
  const random = () => .5;
  for (const [speed,duration] of [['slow',850],['normal',475],['fast',250]]) {
    const value = normalizeVisualFeedback({speed});
    assert.equal(projectileStyle(value,null,0,random).duration,duration);
    assert(projectileStyle(value,null,0,()=>.1).duration<duration);
    assert(projectileStyle(value,null,0,()=>.9).duration>duration);
  }
  let now = 10000;
  const storage = memoryStorage({[feedbackAccentKey]:'#789abc',[visualFeedbackKey]:{colors:'theme'}});
  const preferences = createVisualFeedbackPreference(storage), calls=[];
  const chrome = {storage,sidePanel:{getLayout:async()=>({side:'left'})},tabs:{sendMessage:async (...args)=>calls.push(args)}};
  const projectile = createProjectileFeedback({chrome,preferences,clock:()=>now,random});
  const accept = () => {
    const info = {frameId:2};
    projectile.arm(info,{id:17});
    return projectile.forClick(info);
  };
  accept();
  await tick();
  assert.equal(calls.length,0);
  const first = accept();first();first();
  await tick();
  assert.deepEqual(calls.map(([tab,m,options])=>[tab,m.side,m.style.color,options.frameId]),[[17,'left','#789abc',2]]);
  now+=100;accept()();await tick();
  const initial=calls[0][1].style, burst=calls[1][1].style;
  assert(burst.duration<initial.duration && burst.white>initial.white && burst.brightness>initial.brightness);
  for (let i=0;i<18;i++) accept()();
  await tick();
  assert.equal(calls.length,4);
  now+=15000;
  await storage.local.set({[feedbackAccentKey]:'#fedcba'});
  accept()();await tick();
  const cooled=calls.at(-1)[1].style;
  assert.equal(cooled.duration,initial.duration);
  assert.equal(cooled.color,'#fedcba');
  await preferences.update(value=>({...value,rapidClicks:false}));
  now+=1100;accept()();await tick();
  assert.equal(calls.at(-1)[1].style.duration,initial.duration);
  await preferences.update(value=>({...value,projectile:false}));
  assert.equal(calls.at(-1)[1].stop,true);
  const sent=calls.length;accept()();await tick();assert.equal(calls.length,sent);
});

test('Closed-Shelf notices coalesce verified outcomes and clear only the stale REDOWN success ID',async()=>{
  const preferences = createVisualFeedbackPreference(memoryStorage());
  const delivered = [], cleared = [];
  const chrome = {runtime:{getURL:path=>path,sendMessage:async()=>false},
    tabs:{query:async()=>[{id:9,windowId:1}],sendMessage:async(_,message)=>{delivered.push(message);return true;}},
    notifications:{create:async()=>assert.fail('native success notice'),clear:async id=>cleared.push(id)}};
  await preferences.ready;
  const notice = createClosedShelfSaveNotice({chrome,preferences,isClosed:async()=>true});
  notice.saved('google');
  notice.saved('google','first');notice.saved('onedrive','last');
  await delay(175);
  assert.deepEqual(delivered.map(event=>event.provider),['onedrive']);
  await preferences.update(value=>({...value,notifications:false}));
  await tick();
  assert(delivered.at(-1).stop);
  assert.deepEqual(cleared,['redown-verified-save','redown-verified-save']);
  notice.saved('dropbox','muted');
  await delay(165);
  assert.equal(delivered.length,2);
});

test('Verified save notices select one surface and report an unavailable custom renderer',async()=>{
  const preferences=createVisualFeedbackPreference(memoryStorage());
  const deliveries=[],native=[],observations=[];
  let closed=false,pageAvailable=true;
  const chrome={runtime:{getURL:path=>path,sendMessage:async message=>{deliveries.push(message);return !closed;}},
    tabs:{query:async()=>[{id:17,windowId:18}],sendMessage:async (tab,message)=>{
      assert.equal(tab,17);deliveries.push(message);return pageAvailable;
    }},notifications:{create:async (_,notification)=>native.push(notification.message),clear:async()=>{}}};
  await preferences.ready;
  const notice=createClosedShelfSaveNotice({chrome,preferences,isClosed:async()=>closed,observe:code=>observations.push(code)});
  notice.saved('cloudflare','r2:1');
  await delay(165);
  assert.deepEqual(deliveries.map(message=>message.surface),['shelf']);
  assert.deepEqual(native,[]);
  closed=true;
  notice.saved('cloudflare','r2:1');
  notice.saved('dropbox','basic:2');
  await delay(165);
  assert.deepEqual(deliveries.filter(message=>!message.stop).map(message=>[message.id,message.surface]),[
    ['r2:1','shelf'],['basic:2','app'],['basic:2','page']
  ]);
  assert.deepEqual(native,[]);
  pageAvailable=false;
  notice.saved('google','basic:3');
  await delay(165);
  assert.deepEqual(native,[]);
  assert.equal(observations.at(-1),'CUSTOM_NOTICE_SURFACE_UNAVAILABLE');
  await preferences.update(value=>({...value,notifications:false}));
});

test('Success preferences gate every surface and preserve saved subordinate values',async()=>{
  assert.deepEqual(
    ['notifications','notificationsWhileOpen','notificationHover','notificationPosition','notificationSize'].map(key=>normalizeVisualFeedback({})[key]),
    [true,true,true,'bottom-right','large']
  );
  for(const notifications of [false,true])for(const notificationsWhileOpen of [false,true]){
    const saved={notifications,notificationsWhileOpen,notificationHover:false,notificationPosition:'center',notificationSize:'small'};
    const preferences=createVisualFeedbackPreference(memoryStorage({[visualFeedbackKey]:saved}));
    await preferences.ready;
    let closed=false;
    const sent=[],fallback=[];
    const chrome={runtime:{getURL:path=>path,sendMessage:async message=>{if(!message.stop)sent.push(message);return false;}},
      tabs:{query:async()=>[{id:3,windowId:4}],sendMessage:async(_,message)=>{sent.push(message);return false;}},
      notifications:{create:async()=>fallback.push(true),clear:async()=>{}}};
    const notice=createClosedShelfSaveNotice({chrome,preferences,isClosed:async()=>closed});
    notice.saved('google','open');
    await delay(180);
    assert.deepEqual(sent.map(x=>x.surface),notifications&&notificationsWhileOpen?['shelf']:[]);
    assert.equal(fallback.length,0);
    closed=true;
    notice.saved('dropbox','closed');
    await delay(180);
    assert.deepEqual(sent.filter(x=>x.id==='closed').map(x=>x.surface),notifications?['app','page']:[]);
    assert(sent.every(x=>x.position==='center'&&x.size==='small'&&x.hover===false));
    await preferences.update(value=>({...value,notifications:false}));
    assert.deepEqual(Object.fromEntries(Object.keys(saved).map(key=>[key,preferences.value[key]])),{...saved,notifications:false});
  }
});

test('A claimed renderer with a lost acknowledgement never duplicates delivery and suppression is window scoped',async()=>{
  const preferences=createVisualFeedbackPreference(memoryStorage());
  let listener,closed=true,windowId=7,late;
  const shown=[],fallback=[];
  const chrome={runtime:{id:'fixture',getURL:path=>path,onMessage:{addListener:fn=>listener=fn},sendMessage:async()=>false},
    tabs:{query:async()=>[{id:windowId+10,windowId}],sendMessage:async(tab,message)=>{
      if(message.stop){shown.push({stop:message.windowId});return false;}
      const granted=await new Promise(resolve=>listener({channel:message.channel,token:message.token,claim:true},
        {id:'fixture',tab:{id:tab,windowId:message.windowId},frameId:0},resolve));
      if(!granted)return false;
      shown.push({id:message.id,window:message.windowId});
      return new Promise(resolve=>{late=resolve;});
    }},notifications:{create:async()=>fallback.push(true)}};
  await preferences.ready;
  const notice=createClosedShelfSaveNotice({chrome,preferences,isClosed:async id=>id===7?closed:true});
  notice.saved('dropbox','late');
  await delay(850);
  late(true);
  assert.deepEqual(shown,[{id:'late',window:7}]);
  assert.equal(fallback.length,0);
  await preferences.update(value=>({...value,notificationsWhileOpen:false}));
  notice.shelfOpened(8);
  await tick();
  assert.equal(shown.length,1);
  closed=false;
  notice.shelfOpened(7);
  await tick();
  assert.deepEqual(shown.at(-1),{stop:7});
  windowId=8;
  notice.saved('google','invalidated');
  await preferences.update(value=>({...value,notifications:false}));
  await preferences.update(value=>({...value,notifications:true}));
  await delay(180);
  assert.equal(shown.length,2);
  assert.equal(fallback.length,0);
});

test('The delivery engine follows a Shelf opening to the custom Shelf surface',async()=>{
  const preferences=createVisualFeedbackPreference(memoryStorage());
  let closed=true;
  const surfaces=[];
  const chrome={runtime:{getURL:path=>path,sendMessage:async message=>{
    if(message.stop)return false;
    surfaces.push(message.surface);
    if(message.surface==='app'){closed=false;return false;}
    return message.surface==='shelf';
  }},tabs:{query:async()=>[{id:1,windowId:2}]},
  notifications:{create:async()=>surfaces.push('native')}};
  await preferences.ready;
  const notice=createClosedShelfSaveNotice({chrome,preferences,isClosed:async()=>closed});
  notice.saved('dropbox','surface-change');
  await delay(185);
  assert.deepEqual(surfaces,['app','shelf']);
  await preferences.update(value=>({...value,notifications:false}));
});

test('each window claims its own custom notice, and an unrelated window cannot claim it',async()=>{
  const preferences=createVisualFeedbackPreference(memoryStorage()), rendered=[];
  let listener,focusedWindow=1;
  const chrome={runtime:{id:'fixture',getURL:path=>path,onMessage:{addListener:value=>listener=value},
    sendMessage:async()=>false},tabs:{query:async()=>[{id:focusedWindow+10,windowId:focusedWindow}],
    sendMessage:async(tab,message)=>{
      if(message.stop)return true;
      const claim={channel:message.channel,token:message.token,windowId:message.windowId,claim:true};
      const ask=(windowId,frameId)=>new Promise(resolve=>listener(claim,{id:'fixture',tab:{id:tab,windowId},frameId},resolve));
      assert.equal(await ask(message.windowId+1,0),false);
      assert.equal(await ask(message.windowId,1),false);
      assert.equal(await ask(message.windowId,0),true);
      rendered.push([message.windowId,message.id]);
      return true;
    }},notifications:{create:async()=>assert.fail('native success notice')}};
  await preferences.ready;
  const notice=createClosedShelfSaveNotice({chrome,preferences,isClosed:async()=>true});
  notice.saved('google','window-one');
  focusedWindow=2;
  notice.saved('dropbox','window-two');
  await delay(200);
  assert.deepEqual(rendered.sort(),[[1,'window-one'],[2,'window-two']]);
  await preferences.update(value=>({...value,notifications:false}));
});

test('REDOWN-NOTICE-ISOLATION: saved preferences fail closed without waiting or replaying a cold offer',async()=>{
  const storage=memoryStorage();
  const get=storage.local.get;
  let allowRead;
  storage.local.get=async (...args)=>{await new Promise(resolve=>{allowRead=resolve;});return get(...args);};
  const preferences=createVisualFeedbackPreference(storage);
  const delivered=[];
  const presenter=createClosedShelfSaveNotice({chrome:{runtime:{sendMessage:async m=>{delivered.push(m);return true;}},
    tabs:{query:async()=>[{id:8,windowId:4}]}},preferences,isClosed:async()=>false});
  assert.deepEqual(presenter.offer({type:'verified-save',provider:'local',id:'cold'}),{state:'suppressed'});
  await tick();
  assert.deepEqual(delivered,[]);
  allowRead();
  await preferences.ready;
  assert.deepEqual(presenter.offer({type:'verified-save',provider:'local',id:'cold'}),{state:'duplicate'});
  const ready=presenter.offer({type:'verified-save',provider:'local',id:'ready',distinct:true});
  assert.equal(ready.state,'admitted');
  assert.equal((await ready.completion).state,'rendered');
  await storage.local.set({[visualFeedbackKey]:{notificationMaster:false}});
  assert.deepEqual(delivered.map(message=>[message.id,Boolean(message.stop)]),[['ready',false],['ready',true]]);
});

test('REDOWN-NOTICE-ISOLATION: stalled renderer offers are bounded, never replayed and recover when browser work settles',{timeout:4000},async()=>{
  const preferences=createVisualFeedbackPreference(memoryStorage());
  await preferences.ready;
  const renderer=[],query=[],observed=[];
  let stalled=true;
  const presenter=createClosedShelfSaveNotice({chrome:{runtime:{sendMessage(message){
    if(message.stop)return Promise.resolve();
    if(!stalled){renderer.push({message});return Promise.resolve(true);}
    return new Promise(resolve=>renderer.push({message,resolve}));
  }},tabs:{async query({windowId}){query.push(windowId);return [{id:windowId+100,windowId}];}}},
  preferences,isClosed:async()=>false,observe:code=>observed.push(code)});
  const offer=i=>presenter.offer({type:'verified-save',provider:'google',id:'burst-'+i,distinct:true,origin:{windowId:i+1}});
  const admitted=Array.from({length:8},(_,index)=>offer(index));
  assert(admitted.every(event=>event.state==='admitted'));
  for(let i=8;i<40;i++)assert.deepEqual(offer(i),{state:'suppressed-overload'});
  assert.deepEqual((await Promise.all(admitted.map(event=>event.completion))).map(event=>event.state),Array(8).fill('failed'));
  assert.equal(renderer.length,8);
  const whileChromeIsStalled=offer(40);
  assert.equal((await whileChromeIsStalled.completion).state,'suppressed-overload');
  assert.equal(renderer.length,8);
  assert.equal(observed.filter(code=>code==='CUSTOM_NOTICE_OVERLOAD').length,1);
  stalled=false;
  renderer[0].resolve(true);
  await tick();
  assert.equal((await offer(41).completion).state,'rendered');
  assert.equal(renderer.length,9);
  assert.equal(renderer.at(-1).message.id,'burst-41');
  assert.deepEqual(offer(12),{state:'duplicate'});
  for(const item of renderer)item.resolve?.(true);
  await preferences.update(value=>({...value,notificationMaster:false}));
  assert.equal(query.length,10);
});
