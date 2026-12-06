import test from 'node:test';
import assert from 'node:assert/strict';
import {createVisualFeedbackPreference,notificationAllowed,visualFeedbackKey} from '../src/aesthetic/visual-feedback.mjs';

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
