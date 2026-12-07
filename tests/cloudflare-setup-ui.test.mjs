import test from 'node:test';
import assert from 'node:assert/strict';
import {selectedSetupReady,selectedSetupLabel,selectedSetupCode,setupRetryFeedback} from '../extension/cloudflare-setup-view.mjs';

const target={provider:'cloudflare',connectionId:'cloudflare:owner',accountId:'owner',bucketName:'depth-b',prefix:'selected/leaf/'};
function evidence(){return {readiness:{state:'READY',target,fromCache:false,worker:{state:'READY',proof:'same-bucket-write-and-current-scoped-capability',destination:target,checkedAt:Date.now()}},native:{pending:false,acknowledgedGeneration:34,desired:{generation:34,rows:[{role:'save',actionKind:'save',enabled:true,visible:true,target}]}}};}

test('selected setup readiness needs fresh exact capability/write proof and current actionable native ACK',()=>{
 const {readiness,native}=evidence();assert.equal(selectedSetupReady(target,readiness,native),true);
 for(const mutate of [r=>{r.readiness.state='REPAIR_REQUIRED';},r=>{r.readiness.fromCache=true;},r=>{delete r.readiness.worker.proof;},r=>{delete r.readiness.worker.checkedAt;},r=>{r.readiness.worker.state='PREPARED';},r=>{r.native.pending=true;},r=>{r.native.acknowledgedGeneration=33;},r=>{r.native.desired.rows[0].actionKind='attention';},r=>{r.native.desired.rows[0].enabled=false;},r=>{r.native.desired.rows=[];}]){const r=structuredClone(evidence());mutate(r);assert.equal(selectedSetupReady(target,r.readiness,r.native),false);}
});
test('working Narrow bucket or another Depth prefix cannot paint the clicked target ready',()=>{
 for(const field of ['bucketName','accountId','connectionId','prefix']){
  for(const owner of ['target','destination','row']){const r=structuredClone(evidence()),other={...target,[field]:'different'};if(owner==='target')r.readiness.target=other;if(owner==='destination')r.readiness.worker.destination=other;if(owner==='row')r.native.desired.rows[0].target=other;assert.equal(selectedSetupReady(target,r.readiness,r.native),false);}
 }
 assert.equal(selectedSetupReady(target,{state:'completed',code:'CLOUDFLARE_READY'},evidence().native),false);
 assert.equal(selectedSetupLabel(target,[{id:'owner',name:'Authorized account'}]),'Authorized account · depth-b/selected/leaf/');
});
test('exact attention preserves actionable approval and uncertainty over a generic missing-plan read',()=>{
 const missing={state:'REPAIR_REQUIRED',worker:{code:'WORKER_SETUP_REQUIRED'}};
 for(const code of ['SETUP_APPROVAL_REQUIRED','WORKER_UPGRADE_APPROVAL_REQUIRED','WORKER_BUILD_MISMATCH','CAPABILITY_DENIED','WORKER_SIGNING_RENEWAL_APPROVAL_REQUIRED','SETUP_PROBE_REQUIRES_INSPECTION'])assert.equal(selectedSetupCode(missing,code),code);
 assert.equal(selectedSetupCode(missing,'FRESH_CLICK_REQUIRED'),'WORKER_SETUP_REQUIRED');
 assert.equal(selectedSetupCode({state:'READY'},'SETUP_APPROVAL_REQUIRED'),'NATIVE_APPLY_INCOMPLETE');
});

test('True Remote welcome visual graft preserves artwork, avoids an input-blocking modal and keeps explicit setup action',async()=>{
 const {readFile}=await import('node:fs/promises');
 const app=await readFile(new URL('../extension/app.mjs',import.meta.url),'utf8');
 const css=await readFile(new URL('../extension/app.css',import.meta.url),'utf8');
 const asset=await readFile(new URL('../extension/icons/true-remote-mascot.png',import.meta.url));
 assert.equal(asset.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
 const notice=app.slice(app.indexOf('function showTrueRemoteWelcome('),app.indexOf('let cloudflareLoginIntent='));
 for(const part of ["document.createElement('dialog')","trueRemoteWelcome:'+accountId","icons/true-remote-mascot.png","true-remote-title","Start Saving","Skip","channel:'shelf-preparation',accountId,sessionId","localStorage.setItem(key,'seen')","welcome.close()","welcome.remove()","querySelectorAll('button')","event.preventDefault();dismiss()","welcome.setAttribute('open','')","dismiss(button.classList.contains('primary'))"])assert.ok(notice.includes(part),part);
 assert.ok(!notice.includes('showModal'));
 assert.ok(css.includes("url('icons/welcome-paper.svg')"));
 assert.ok(css.includes('#true-remote-welcome .true-remote-mascot{'));
 assert.ok(css.includes('@media(prefers-reduced-motion:reduce){#true-remote-welcome .true-remote-mascot{animation:none!important}}'));
});

test('background setup retry progress is silent; actionable inactive R2 and terminal outcomes remain',()=>{
 for(const code of ['CLOUDFLARE_PREPARING','SETUP_IN_PROGRESS','TRANSIENT_API_FAILURE','TRANSPORT_UNAVAILABLE'])assert.equal(setupRetryFeedback({retrying:true,code}),false);
 assert.equal(setupRetryFeedback({retrying:true,code:'R2_CONFIRMED_INACTIVE'}),true);
 for(const code of ['CLOUDFLARE_READY','SETUP_APPROVAL_REQUIRED','SETUP_RESUME_REQUIRED','R2_CONFIRMED_INACTIVE','TRANSPORT_UNAVAILABLE'])assert.equal(setupRetryFeedback({retrying:false,code}),true);
 assert.equal(setupRetryFeedback(null),true);
});
