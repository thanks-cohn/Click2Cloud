import test from 'node:test';
import assert from 'node:assert/strict';
import {service} from './service.mjs';
import {pair} from '../redown-mini/src/premium-crypto.mjs';
import {profile, seal, now} from '../redown-mini/src/premium-contract.mjs';
import {rpc} from '../redown-mini/src/premium.mjs';
for (const mode of ['sandbox','live']) test(mode+' admission, pause, replay and abuse limits',async()=>{
 const root=await pair(),signer=await pair(),client=await pair();
 const p=profile(mode,'abcdefghijklmnopqrst',root.jwk);
 const certificate=await seal({kind:'leaf',iss:p.issuer,env:mode,aud:'redown-unlimited',kid:mode+'-es256-v1',seq:1,start:now()-60,end:now()+400000,jwk:signer.jwk},root.privateKey);
 const conf={p,account:'acct_Test',product:'prod_Test',price:'price_Test',amount:150,enabled:false,certificate,key:signer.privateKey};
 const counts=new Map(),nonces=new Set();
 let admissions=false;
 const query=async(s,a)=>{
   if(s.includes('licensing.origin'))return [{}];
   if(s.includes('licensing.admission'))return admissions?[{deadline:now()+1000}]:[];
   if(s.includes('licensing.public_budget')){const n=(counts.get(a[0])||0)+1;if(n>(a[0].startsWith('global:')?120:12))return [];counts.set(a[0],n);return [{hits:n}];}
   if(s.includes('licensing.nonces')){if(nonces.has(a[0]))return [];nonces.add(a[0]);return [{id:a[0]}];}
   if(s.includes('licensing.orders'))return [];
   throw Error('Unexpected SQL '+s);
 };
 const make=(publicAdmission)=>service({...conf,publicAdmission},query,()=>{throw Error('Must not call provider');});
 const use=(app,action,code)=>rpc(p,client,action,code,null,async(_,params)=>Response.json(await app.call(JSON.parse(params.body))));
 await assert.rejects(use(make(false),'enroll'),/DENIED/);
 if(mode==='sandbox'){await assert.rejects(use(make(true),'enroll'),/DENIED/);admissions=true;await use(make(true),'enroll');assert.equal(counts.size,0);return;}
 const app=make(true);
 await use(app,'enroll');
 await assert.rejects(use(app,'quote'),/CLOSED/);
 await assert.rejects(use(app,'claim','RDN-'+'A'.repeat(43)),/PENDING/);
 const body={kind:'installation',iss:p.issuer,env:mode,jwk:client.jwk,time:now(),request:crypto.randomUUID(),action:'enroll'};
 const packet=await seal(body,client.privateKey);
 await app.call(packet);await assert.rejects(app.call(packet));
 await assert.rejects(app.call({...packet,body:{...body,action:'claim'}}));
 await assert.rejects(app.call(await seal({...body,request:crypto.randomUUID(),time:now()-300},client.privateKey)));
 for(let i=0;i<8;i++) {try{await use(app,'enroll');}catch(e){assert.match(e.message,/DENIED/);}}
 await assert.rejects(use(app,'enroll'),/DENIED/);
});
