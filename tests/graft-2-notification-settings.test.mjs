import test from 'node:test';
import assert from 'node:assert/strict';
import {setImmediate as tick} from 'node:timers/promises';
import {createInitializationNotice} from '../src/chrome/save-notice.mjs';
import {createVisualFeedbackPreference,notificationAllowed,notificationEligible,notificationTypes,visualFeedbackKey} from '../src/aesthetic/visual-feedback.mjs';

test('automatic admission requires confirmation, master and category before applying the debug fallback switch',()=>{
 for(const category of ['notifications','welcome','firstCloud','screenshotCaptured','storageFull','authorizeToSave','stillOpen',undefined]){
  for(const confirmed of [false,true])for(const master of [false,true])for(const individual of [false,true])for(const debug of [false,true]){
   const preference={confirmed,value:{notificationMaster:master,debugPopups:debug,[category]:individual}};
   assert.equal(notificationAllowed(preference,category),confirmed&&master&&(category?individual:debug));
   assert.equal(notificationAllowed(preference,category,true),confirmed&&master&&(!category||individual)&&debug);
  }
 }
});

test('a late startup read cannot undo a confirmed storage change, and read failure preserves known OFF',async()=>{
 let finish,change,fail=false;
 const startup=new Promise(resolve=>{finish=resolve;});
 const preference=createVisualFeedbackPreference({
  local:{get:()=>fail?Promise.reject(Error('unavailable')):startup},
  onChanged:{addListener:callback=>{change=callback;}}
 });
 assert.equal(notificationAllowed(preference,'welcome'),false);
 await Promise.resolve();
 change({[visualFeedbackKey]:{newValue:{notificationMaster:false}}},'local');
 finish({});await preference.ready;
 assert.equal(preference.confirmed,true);
 assert.equal(notificationAllowed(preference,'storageFull'),false);
 fail=true;
 await assert.rejects(preference.read(),/unavailable/);
 assert.equal(notificationAllowed(preference,'firstCloud'),false);
});

test('failed cold read is unknown; unrelated writes retain inherited debug and explicit choices survive a reload',async()=>{
 let record={notifications:false},failing=true;
 const storage={local:{async get(){if(failing)throw Error('unavailable');return {[visualFeedbackKey]:record};},
  async set(value){record=value[visualFeedbackKey];}}};
 const preference=createVisualFeedbackPreference(storage);
 await preference.ready;
 assert.equal(preference.confirmed,false);
 assert.equal(notificationAllowed(preference,'welcome'),false);
 failing=false;await preference.read();
 assert.equal(notificationAllowed(preference,'notifications'),false);
 assert.equal(notificationAllowed(preference,'welcome'),true);
 assert.equal(notificationAllowed(preference),true);
 await preference.update(value=>({...value,notificationSize:'small'}));
 assert.equal(Object.hasOwn(record,'debugPopups'),false);
 for(const debugPopupChoice of [true,false,'default']){
  await preference.update(value=>({...value,debugPopupChoice}));
  const reloaded=createVisualFeedbackPreference(storage);await reloaded.ready;
  assert.equal(record.debugPopups,debugPopupChoice==='default'?undefined:debugPopupChoice);
  assert.equal(reloaded.value.debugPopupChoice,debugPopupChoice);
  assert.equal(notificationAllowed(reloaded),debugPopupChoice!==false);
 }
});

test('every unified notice type uses the real preference owner for master, category, debug and rehydration',async()=>{
 let data={};
 const listeners=new Set();
 const storage={local:{async get(key){return {[key]:structuredClone(data[key])};},async set(changes){
  Object.assign(data,structuredClone(changes));
  const event=Object.fromEntries(Object.entries(changes).map(([key,newValue])=>[key,{newValue}]));
  for(const listener of listeners)listener(event,'local');
 }},onChanged:{addListener:listener=>listeners.add(listener)}};
 const preference=createVisualFeedbackPreference(storage);
 for(const kind of Object.keys(notificationTypes))assert.equal(notificationEligible(preference,kind),false);
 await preference.ready;
 for(const [kind,category] of Object.entries(notificationTypes)){
  assert.equal(notificationEligible(preference,kind),true);
  await preference.update(value=>({...value,notificationMaster:false}));
  const independent=['loginNotifications','authSuccessNotifications'].includes(category);
  assert.equal(notificationEligible(preference,kind),independent,kind);
  await preference.update(value=>({...value,notificationMaster:true,debugPopupChoice:false}));
  assert.equal(notificationEligible(preference,kind),Boolean(category),kind);
  if(category){
   await preference.update(value=>({...value,[category]:false,debugPopupChoice:true}));
   assert.equal(notificationEligible(preference,kind),false,kind);
   await preference.update(value=>({...value,[category]:true}));
  }
  await preference.update(value=>({...value,debugPopupChoice:'default'}));
 }
 await preference.update(value=>({...value,notificationMaster:false,debugPopupChoice:false,notifications:false}));
 const rehydrated=createVisualFeedbackPreference(storage);
 await rehydrated.ready;
 assert.deepEqual([rehydrated.value.notificationMaster,rehydrated.value.debugPopups,rehydrated.value.notifications],[false,false,false]);
 assert.equal(notificationEligible(rehydrated,'unknown-type'),false);
});

test('native initialization admits once and clears a late create across saved Debug OFF and ON',async()=>{
 let saved={};
 const storage={local:{async get(key){return {[key]:saved[key]};},async set(values){Object.assign(saved,values);}}};
 const preference=createVisualFeedbackPreference(storage),events=[];
 let release;
 const held=new Promise(resolve=>{release=resolve;});
 const native=createInitializationNotice({preferences:preference,chrome:{runtime:{getURL:path=>path},notifications:{
  async create(id){events.push(['create',id]);await held;events.push(['resolved',id]);},
  async clear(id){events.push(['clear',id]);}
 }}});
 assert.equal(native.show('Paused','Inspect Remotes').state,'suppressed');
 await preference.ready;
 assert.equal(native.show('Paused','Inspect Remotes').state,'admitted');
 await tick();
 assert.equal(native.show('Another','Inspect Remotes').state,'suppressed-overload');
 await preference.update(value=>({...value,debugPopupChoice:false}));
 assert.equal(native.show('Muted','Inspect Remotes').state,'suppressed');
 await preference.update(value=>({...value,debugPopupChoice:true}));
 release();
 await tick();
 assert.deepEqual(events.map(([event])=>event),['clear','create','clear','resolved','clear']);
 assert.equal(native.show('New occurrence','Inspect Remotes').state,'admitted');
 await tick();
 assert.deepEqual(events.map(([event])=>event),['clear','create','clear','resolved','clear','create','resolved']);
});

test('malformed optional notice input fails closed without a submission or a greeting error',async()=>{
 const {createClosedShelfSaveNotice}=await import('../src/chrome/save-notice.mjs');
 const {createWelcomeHomePresentation}=await import('../extension/welcome-home-notification.mjs');
 const preferences=createVisualFeedbackPreference({local:{async get(){return {};}}});
 await preferences.ready;
 const presenter=createClosedShelfSaveNotice({chrome:{runtime:{},tabs:{query:()=>assert.fail('Malformed payload must not reach Chrome')}},
  preferences,isClosed:async()=>true});
 assert.equal(presenter.offer(null).state,'invalid');
 assert.equal(presenter.offer({type:'verified-save',provider:'google'}).state,'invalid');
 assert.equal(notificationEligible(null,'verified-save'),false);
 for(const quotes of [null,[],['',null,1]])assert.equal(createWelcomeHomePresentation({}, {quotes}).nextQuote(),undefined);
 assert.equal(createWelcomeHomePresentation({}, {quotes:['Welcome back!']}).nextQuote(),'Welcome back!');
});


test('a committed opt-out wins the render confirmation even when its change event is delayed',async()=>{
 const {createClosedShelfSaveNotice}=await import('../src/chrome/save-notice.mjs');
 let saved={},listener,painted=0;
 const preference=createVisualFeedbackPreference({local:{async get(key){return {[key]:saved};}}});
 await preference.ready;
 const chrome={runtime:{id:'fixture',getURL:path=>path,sendMessage:async()=>false,onMessage:{addListener:fn=>listener=fn}},
  tabs:{query:async()=>[{id:7,windowId:2}],async sendMessage(id,message){
   if(message.stop)return;
   const sender={id:'fixture',frameId:0,tab:{id,windowId:2}};
   const claim=confirm=>new Promise(resolve=>listener({...message,claim:true,confirm},sender,resolve));
   assert.equal(await claim(false),true);
   saved={notificationMaster:false};
   if(await claim(true))painted++;
   return !!painted;
  }}};
 const producer=createClosedShelfSaveNotice({chrome,preferences:preference,isClosed:async()=>true});
 const notice=producer.offer({type:'verified-save',provider:'local',id:'delayed-change',distinct:true});
 assert.equal((await notice.completion).state,'suppressed');
 assert.equal(painted,0);
 saved={notificationMaster:true};
 await preference.read();
 assert.equal(producer.offer({type:'verified-save',provider:'local',id:'delayed-change'}).state,'duplicate');
});

test('invalid confirmed notification settings and false write acknowledgements fail closed',async()=>{
 let raw={notificationMaster:false},changed;
 const preference=createVisualFeedbackPreference({
  local:{async get(key){return {[key]:raw};},async set(){}},
  onChanged:{addListener:listener=>changed=listener}
 });
 await preference.ready;
 await assert.rejects(preference.update(value=>({...value,notificationMaster:true})),/UNCONFIRMED/);
 assert(!notificationEligible(preference,'verified-save'));
 raw={notificationMaster:'false'};
 changed({[visualFeedbackKey]:{newValue:raw}},'local');
 assert(!preference.confirmed);
 assert(!notificationEligible(preference,'shelf-diagnostic'));
 await assert.rejects(preference.read(),/UNCONFIRMED/);
});


test('Login and authentication Success switches keep the four independent rows across upgrade and ordinary master state',async()=>{
 for(const master of [true,false])for(const loginNotifications of [true,false])for(const authSuccessNotifications of [true,false]){
  const value={notificationMaster:master,notifications:false,debugPopups:false,connectionLost:false,welcomeHome:false,
   notificationsWhileOpen:false,notificationSize:'small',notificationPosition:'center',loginNotifications,authSuccessNotifications};
  const preference=createVisualFeedbackPreference({local:{async get(key){return {[key]:value};}}});
  await preference.ready;
  assert.equal(notificationEligible(preference,'connection-lost'),loginNotifications);
  assert.equal(notificationEligible(preference,'provider-hello'),authSuccessNotifications);
  assert.equal(notificationEligible(preference,'welcome-home'),authSuccessNotifications);
  assert.equal(notificationEligible(preference,'verified-save'),false);
 }
 const upgraded=createVisualFeedbackPreference({local:{async get(key){return {[key]:{notificationMaster:false,connectionLost:false,welcomeHome:false}};}}});
 await upgraded.ready;
 assert.equal(notificationEligible(upgraded,'connection-lost'),true);
 assert.equal(notificationEligible(upgraded,'provider-hello'),true);
});
