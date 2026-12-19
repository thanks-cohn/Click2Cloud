import assert from 'node:assert/strict';
import test from 'node:test';
import {createTransientNotice,shelfNoticeText} from '../extension/shelf-notifications.mjs';
import {returningTrueRemoteGreeting} from '../extension/welcome-home-notification.mjs';

test('the redundant review sentence is removed while the outcome is retained',()=>{
  assert.equal(shelfNoticeText('Review the current panel or History for details.'),'');
  assert.equal(shelfNoticeText('Save failed. · Review the current panel or History for details.'),'Save failed.');
});

test('Shelf notices expire, suppress polling repeats, and ignore a dismissal from a prior notice', t => {
  t.mock.timers.enable({apis: ['setTimeout']});
  const seen = new Set();
  let displayed;
  const create = () => createTransientNotice({seen, paint: notice => { displayed = notice?.text; }});
  let notices = create();
  const summary = 'Save not confirmed. Check History before retrying.';
  const dismiss = notices.show(summary, {error: true, key:'operation:1:uncertain'});
  assert.equal(displayed, summary);
  t.mock.timers.tick(8000);
  assert.equal(notices.show(summary, {error: true, key:'operation:1:uncertain'}), undefined);
  t.mock.timers.tick(1000);
  assert.equal(displayed, undefined);
  t.mock.timers.tick(2 * 60 * 60 * 1000);
  assert.equal(notices.show(summary, {error: true, key:'operation:1:uncertain'}), undefined);

  notices.show('Save verified.', {key: 'verified:1'});
  dismiss();
  assert.equal(displayed, 'Save verified.');
  t.mock.timers.tick(4999);
  assert.equal(displayed, 'Save verified.');
  t.mock.timers.tick(1);
  assert.equal(displayed, undefined);

  notices = create();
  assert.equal(notices.show(summary, {error: true, key:'operation:1:uncertain'}), undefined);
  notices.show(summary, {key: 'operation:2', error: true});
  t.mock.timers.tick(7000);
  notices.show('Another action started.');
  t.mock.timers.tick(2000);
  assert.equal(displayed, 'Another action started.');
  notices.clear();
  assert.equal(displayed, undefined);
});

test('footer notices use an absolute ten-second lifetime and dedupe after dismissal', t => {
  t.mock.timers.enable({apis:['setTimeout']});
  let now=0, displayed;
  const seen=new Set();
  const options={seen,clock:()=>now,paint:notice=>{displayed=notice??undefined;}};
  let notices=createTransientNotice(options);
  const show=key=>notices.show('Saved · Chrome menu acknowledged',{key,duration:10000});
  const dismiss=show('first');
  assert.equal(displayed.expiresAt,10000);
  now=6000;
  assert.equal(show('first'),undefined);
  show('second');
  dismiss();
  assert.equal(displayed.expiresAt,16000);
  now=15999;notices.expire();
  assert(displayed);
  now=16000;notices.expire();
  assert.equal(displayed,undefined);
  notices=createTransientNotice(options);
  assert.equal(show('second'),undefined);
  show('third')();
  assert.equal(show('third'),undefined);
  assert.equal(displayed,undefined);
  show('automatic');
  t.mock.timers.tick(9999);
  assert(displayed);
  t.mock.timers.tick(1);
  assert.equal(displayed,undefined);
});

test('a newly presented Success retires capture only; newer captures and unrelated errors stay eligible',()=>{
 const seen=new Set();let displayed;
 const notices=createTransientNotice({seen,paint:notice=>{displayed=notice;}});
 try{
  const first=notices.show('Screenshot captured. Uploading to 1 folder…',{capture:true,key:'first'});
  assert.equal(displayed.key,'first');
  notices.clearCapture();
  assert.equal(displayed,null);
  assert.equal(notices.show('Replay',{capture:true,key:'first'}),undefined);
  notices.show('Screenshot captured. Uploading to 1 folder…',{capture:true,key:'second'});
  first();assert.equal(displayed.key,'second');
  notices.show('Storage Full',{error:true,key:'error'});
  notices.clearCapture();assert.equal(displayed.key,'error');
  notices.show('Saving screenshot to Local…',{capture:true,key:'third'});
  assert.equal(displayed.key,'third');notices.clearCapture();assert.equal(displayed,null);
 }finally{notices.clear();}
});

test('capture holds for three seconds on early confirmation or Success, but not on errors or explicit dismissal',t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 let now=0,displayed,completed=0;
 const notices=createTransientNotice({clock:()=>now,captureHoldMs:3000,paint:n=>{displayed=n;},onCaptureComplete:()=>{completed++;}});
 const tick=ms=>{now+=ms;t.mock.timers.tick(ms);};
 const capture=key=>notices.show('Screenshot captured.',{capture:true,key});
 capture('one');tick(100);notices.clearMatching('one');notices.clearCapture();notices.hoverDismiss();
 assert.equal(completed,1);assert.equal(displayed.key,'one');
 tick(2899);assert.equal(displayed.key,'one');tick(1);assert.equal(displayed,null);
 capture('two');tick(100);notices.clearCapture();capture('three');tick(2900);assert.equal(displayed.key,'three');
 notices.show('AUTH_REQUIRED',{error:true,key:'error'});assert.equal(displayed.key,'error');
 const close=capture('four');close();assert.equal(displayed,null);
 capture('five');notices.interruptCapture();assert.equal(displayed,null);
 capture('six');tick(3000);notices.clearCapture();assert.equal(displayed,null);
});


test('reconnect notice persists without a timer and clears without affecting later notices',t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 let now=0,displayed;
 const notices=createTransientNotice({clock:()=>now,paint:n=>{displayed=n;}});
 const dismiss=notices.show('Reconnect to browse. Saved locations are preserved.',{reconnect:true,category:'connectionLost'});
 assert.equal(displayed.expiresAt,Infinity);assert.equal(displayed.reconnect,true);
 now=60000;t.mock.timers.tick(60000);notices.expire();assert(displayed);
 notices.show('Saved.',{duration:10000});dismiss();assert.equal(displayed.text,'Saved.');
 t.mock.timers.tick(10000);assert.equal(displayed,null);
});


test('first True Remote onboarding suppresses only the returning greeting, even if dismissed before the login reply',()=>{
 const seen=new Set(),readSeen=id=>seen.has(id);
 const connected={state:'CONNECTED',accounts:[{id:'account-a'}]};
 assert.equal(returningTrueRemoteGreeting(connected,readSeen),false,'connected reply before first welcome');
 seen.add('account-a');
 assert.equal(returningTrueRemoteGreeting(connected,readSeen,true),false,'first welcome dismissed before connected reply');
 assert.equal(returningTrueRemoteGreeting(connected,readSeen),true,'subsequent login after onboarding');
 assert.equal(returningTrueRemoteGreeting({...connected,state:'VERIFYING'},readSeen),false);
 assert.equal(returningTrueRemoteGreeting({...connected,accounts:[]},readSeen),false);
 assert.equal(returningTrueRemoteGreeting({...connected,accounts:[{id:'account-a'},{id:'new-account'}]},readSeen),false,'unknown account onboarding wins');
 assert.equal(returningTrueRemoteGreeting(connected,()=>{throw Error('storage unavailable');}),false);
});
