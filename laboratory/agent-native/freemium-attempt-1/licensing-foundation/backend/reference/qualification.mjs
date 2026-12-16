// Owner-only rollback qualification, never a customer endpoint.
// Supplied connection must target development project; no caller-controlled queries.
import {utf8,b64,sha,hex,thumb,pair,proofBytes,signBytes,verifyProof,issueLease,verifyLease,verifyWebhookSignature} from "./crypto-reference.mjs";
const owner="98648151-c762-49ac-ba75-7d85d6ce2eff",license="d0fbd233-ce29-4b5b-89f2-c022d0c47303",sku="redown-unlimited";
const iss="https://gkgckwnnecaeyugpyrnt.supabase.co/functions/v1/licensing-v1";
export async function run(sql){
 const checks=[];const ok=(condition,name)=>{if(!condition)throw Error("CHECK_FAILED:"+name);checks.push(name)};
 const now=Math.floor(Date.now()/1000);
 const raw=utf8('{"id":"evt_fixture","type":"checkout.session.completed","livemode":false}');
 const secret="whsec_"+hex(crypto.getRandomValues(new Uint8Array(32)));
 const hk=await crypto.subtle.importKey("raw",utf8(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 const signature=hex(await crypto.subtle.sign("HMAC",hk,utf8(now+"."+new TextDecoder().decode(raw))));
 const header="t="+now+",v1="+signature;
 ok(await verifyWebhookSignature(raw,header,secret,now),"webhook valid raw-body HMAC");
 ok(!await verifyWebhookSignature(utf8(new TextDecoder().decode(raw)+" "),header,secret,now),"webhook body mutation rejected");
 ok(!await verifyWebhookSignature(raw,header,secret,now+301),"webhook stale timestamp rejected");
 ok(!await verifyWebhookSignature(raw,header,"whsec_wrong",now),"webhook wrong secret rejected");
 ok(!await verifyWebhookSignature(raw,header+",t="+now,secret,now),"webhook ambiguous timestamp rejected");
 const signer=await pair(),kid="sandbox-lab-ephemeral",trust={[kid]:signer.jwk},clients=await Promise.all(Array.from({length:4},()=>pair()));
 ok(signer.privateKey.extractable===false&&clients.every(k=>!k.privateKey.extractable),"nonexportable signing and installation private keys");
 let stage="database";
 const rollback=Error("LAB_ROLLBACK_SUCCESS");
 try{await sql.begin(async tx=>{
  const q=(s,a=[])=>tx.unsafe(s,a);
  await q("set local statement_timeout='10s'");
  await q("set local lock_timeout='5s'");
  const [existing]=await q("select l.state,p.state purchase_state,(select count(*)::int from licensing_dev.activations where license_id=l.id) occupied from licensing_dev.licenses l join licensing_dev.purchases p on p.id=l.purchase_id where l.id=$1 and l.owner_id=$2",[license,owner]);
  ok(existing?.state==="active"&&existing.purchase_state==="paid"&&existing.occupied===0,"actual paid sandbox license, empty installation set");
  const leases=[];
  for(let i=0;i<4;i++){
   stage="challenge_"+(i+1);
   const k=clients[i],challenge=crypto.randomUUID(),nonce=b64(crypto.getRandomValues(new Uint8Array(32))),fingerprint=await thumb(k.jwk);
   const c={owner,license,sku,operation:"activate",challenge,activation:null,thumbprint:fingerprint,nonce,exp:Math.floor(Date.now()/1000)+240};
   const sig=await signBytes(k.privateKey,proofBytes(c)),tick=Math.floor(Date.now()/1000);
   ok(await verifyProof(c,k.jwk,sig,tick),"installation "+(i+1)+" proof verified");
   if(i===0){
    ok(!await verifyProof({...c,owner:crypto.randomUUID()},k.jwk,sig,tick),"wrong-owner proof rejected");
    ok(!await verifyProof(c,clients[1].jwk,sig,tick),"wrong-key proof rejected");
    ok(!await verifyProof(c,k.jwk,sig,c.exp),"expired challenge rejected");
    ok(!await verifyProof({...c,nonce:b64(crypto.getRandomValues(new Uint8Array(32)))},k.jwk,sig,tick),"changed nonce rejected");
   }
   const h=hex(await sha(utf8(nonce)));
   await q("insert into licensing_dev.challenges(id,license_id,owner_id,sku,key_thumbprint,operation,nonce_hash,expires_at) values($1,$2,$3,$4,$5,'activate',decode($6,'hex'),to_timestamp($7))",[challenge,license,owner,sku,fingerprint,h,c.exp]);
   const args=[owner,license,challenge,h,fingerprint,JSON.stringify(k.jwk),kid],reserve="select * from licensing_dev.reserve_verified_lease($1,$2,$3,decode($4,'hex'),$5,($6::text)::jsonb,$7)";
   if(i===3){
    let denied=false;try{await tx.savepoint(async sp=>{await sp.unsafe(reserve,args)})}catch(e){denied=e.message==="INSTALLATION_LIMIT"}
    ok(denied,"fourth distinct installation rejected by real database");
    const [retired]=await q("select licensing_dev.retire_verified_installation($1,$2) as available",[owner,leases[0].activation_id]);
    ok(new Date(retired.available).getTime()>=new Date(leases[0].expires_at).getTime(),"retired slot held until last signed expiry");
    denied=false;try{await tx.savepoint(async sp=>{await sp.unsafe(reserve,args)})}catch(e){denied=e.message==="INSTALLATION_LIMIT"}
    ok(denied,"replacement rejected during retirement window");
    break;
   }
   stage="reserve_"+(i+1);
   const [l]=await q(reserve,args);ok(l.state==="reserved"&&Number(l.refresh_hours)===24&&Number(l.lease_hours)===72,"slot "+(i+1)+" reserved with 24h/72h policy");
   const [replay]=await q(reserve,args);ok(replay.id===l.id,"same challenge returns identical lease reservation "+(i+1));
   const sec=x=>Math.floor(new Date(x).getTime()/1000);
   const claims={v:1,iss,aud:sku,env:"sandbox",jti:l.id,license,activation:l.activation_id,cnf:fingerprint,generation:Number(l.generation),policy_version:Number(l.policy_version),iat:sec(l.issued_at),refresh_after:sec(l.refresh_after),exp:sec(l.expires_at),kid};
   stage="sign_"+(i+1);
   const signed=await issueLease(claims,signer.privateKey,kid);
   const [f]=await q("select * from licensing_dev.finalize_verified_lease($1,$2)",[owner,l.id]);
   ok(f.state==="signed"&&f.id===l.id,"lease "+(i+1)+" finalized before release");
   const expected={iss,aud:sku,env:"sandbox",license,activation:l.activation_id,cnf:fingerprint};
   const valid=await verifyLease(signed,trust,expected,Math.floor(Date.now()/1000),k.privateKey,k.jwk);
   ok(valid&&valid.exp-valid.iat===259200&&valid.refresh_after-valid.iat===86400,"signed lease "+(i+1)+" verified with exact 72h/24h");
   if(i===0){
    ok(!await verifyLease(signed,trust,{...expected,env:"live"},claims.iat,k.privateKey,k.jwk),"sandbox lease rejected by live expectation");
    ok(!await verifyLease(signed,trust,expected,claims.exp,k.privateKey,k.jwk),"expired lease rejected");
    ok(!await verifyLease(signed,trust,expected,claims.iat,clients[1].privateKey,k.jwk),"copied lease rejected without original private key");
    ok(!await verifyLease(signed,{},expected,claims.iat,k.privateKey,k.jwk),"unknown signer rejected");
    const parts=signed.split(".");parts[1]=b64(utf8(JSON.stringify({...claims,exp:claims.exp+1})));
    ok(!await verifyLease(parts.join("."),trust,expected,claims.iat,k.privateKey,k.jwk),"tampered signed claims rejected");
   }
   leases.push(l);
  }
  throw rollback;
 })}catch(e){if(e!==rollback)return {code:"QUALIFICATION_FAILED",stage,detail:typeof e.message==="string"&&e.message.startsWith("CHECK_FAILED:")?e.message:(["PROOF_INVALID","LICENSE_UNAVAILABLE","CHALLENGE_EXPIRED","INSTALLATION_LIMIT","LEASE_UNAVAILABLE","REPLAY_UNAVAILABLE","INSTALLATION_RETIRED","ACTIVATION_REQUIRED"].includes(e.message)?e.message:e.code??"database_or_runtime_error"),checks};}
 const [after]=await sql.unsafe("select (select count(*)::int from licensing_dev.activations where license_id=$1) activations,(select count(*)::int from licensing_dev.challenges where license_id=$1) challenges,(select count(*)::int from licensing_dev.leases where license_id=$1) leases",[license]);
 ok(after.activations===0&&after.challenges===0&&after.leases===0,"all test installation rows rolled back");
 return {code:"QUALIFICATION_PASSED",checks,assertions:checks.length,rolled_back:true,real_stripe_webhook:false,production_signer:false};
}
