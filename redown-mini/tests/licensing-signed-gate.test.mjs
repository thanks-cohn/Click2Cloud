// Real WebCrypto signature and time-boundary tests; no external service or customer records.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pair,thumb,issueLease} from '../src/lab-crypto.mjs';
import {createLabGate,stateKey,issuer,sku} from '../src/licensing-lab-gate.mjs';

test('signed authorization: exact 24h refresh, 72h expiry and tamper boundaries',async t=>{
 const signer=await pair(),installation=await pair(),other=await pair(),kid='fixture-signer';
 const iat=1700000000,refresh=iat+86400,exp=iat+259200;
 const licenseId=crypto.randomUUID(),activationId=crypto.randomUUID();
 const claims={v:1,iss:issuer,aud:sku,env:'sandbox',jti:crypto.randomUUID(),license:licenseId,activation:activationId,cnf:await thumb(installation.jwk),generation:1,policy_version:1,iat,refresh_after:refresh,exp,kid};
 const lease=await issueLease(claims,signer.privateKey,kid);
 const original={licenseId,activationId,lease};
 let state=original,now=iat,keys=installation;
 const storage={get:async()=>({[stateKey]:state})};
 const gate=createLabGate({storage,clock:()=>now,keyring:{[kid]:signer.jwk},openKeys:async()=>({read:async()=>keys,close(){}})});
 const check=async(time,allow,code)=>{now=time;assert.deepEqual(await gate({provider:'google'}),{allow,code})};
 await t.test('hard time boundaries',async()=>{
  await check(iat-1,false,'LAB_LEASE_INVALID');
  await check(iat,true,'LAB_PREMIUM_VERIFIED');
  await check(refresh-1,true,'LAB_PREMIUM_VERIFIED');
  await check(refresh,true,'LAB_REFRESH_DUE');
  await check(exp-1,true,'LAB_REFRESH_DUE');
  await check(exp,false,'LAB_LEASE_INVALID');
  await check(exp+1,false,'LAB_LEASE_INVALID');
 });
 await t.test('all cloud providers share one authorization',async()=>{
  now=iat;
  for(const provider of ['google','dropbox','onedrive'])assert.equal((await gate({provider})).allow,true);
 });
 await t.test('tampering and another installation fail closed',async()=>{
  now=iat;
  const parts=lease.split('.');
  const bad=(parts[2][0]==='A'?'B':'A')+parts[2].slice(1);
  state={...original,lease:[parts[0],parts[1],bad].join('.')};
  assert.equal((await gate({provider:'google'})).allow,false);
  state={...original,activationId:crypto.randomUUID()};
  assert.equal((await gate({provider:'google'})).allow,false);
  state=original;keys=other;
  assert.equal((await gate({provider:'google'})).allow,false);
  keys=installation;
  state={...original,lease:await issueLease(claims,other.privateKey,kid)};
  assert.equal((await gate({provider:'google'})).allow,false);
  state=original;
 });
 await t.test('denial and missing authorization block remote but not Local',async()=>{
  state={...original,denied:true};now=iat;
  assert.deepEqual(await gate({provider:'google'}),{allow:false,code:'LAB_LICENSE_DENIED'});
  state=undefined;
  assert.deepEqual(await gate({provider:'google'}),{allow:false,code:'LAB_PREMIUM_REQUIRED'});
  assert.deepEqual(await gate({provider:'local'}),{allow:true,code:'LAB_LOCAL_EXEMPT'});
  assert.equal((await gate({provider:'unknown'})).allow,false);
 });
});
