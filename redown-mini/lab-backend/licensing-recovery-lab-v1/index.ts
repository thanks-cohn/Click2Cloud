// SANDBOX ONLY — automatic redemption of one explicitly enabled paid fixture; no production identity claims.
// Existing webhook is the ONLY payment-to-license issuer. Never trust a redirect or client payment claim.
import postgres from "npm:postgres@3.4.7";
import {b64,unb64,utf8,sha,hex,publicJwk,thumb,issueLease} from "./crypto-reference.mjs";
const base="https://gkgckwnnecaeyugpyrnt.supabase.co",iss=base+"/functions/v1/licensing-guest-lab-v1";
const sku="redown-unlimited",account="acct_1NDbyyCddXlFSjNG",price="price_1UnGhNCddXlFSjNGJACh9nj0",product="prod_VouWQuaL2WfMks",signerName="redown_lab_es256_signer_v1";
const uuid=(v:unknown)=>typeof v==="string"&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v);
const sec=(v:unknown)=>Math.floor(new Date(v as string).getTime()/1000);
const fail=(code:string,status=409)=>Object.assign(Error(code),{status});
const safeCodes=new Set(["INVALID_REQUEST","PROOF_INVALID","LAB_ADMISSION_REQUIRED","RATE_LIMITED","REQUEST_REPLAY","RECOVERY_BINDING_MISMATCH","RECOVERY_CODE_INVALID","PURCHASE_DISABLED","CHECKOUT_REVIEW","STRIPE_ACCOUNT_MISMATCH","STRIPE_REQUEST_FAILED","CHECKOUT_MISMATCH","PAYMENT_NOT_VERIFIED","LICENSE_UNAVAILABLE","INSTALLATION_LIMIT","INSTALLATION_RETIRED","SIGNER_UNAVAILABLE","LEASE_UNAVAILABLE","AUTHORITY_UNAVAILABLE"]);
function reply(code:string,status:number,requestId:string,detail:Record<string,unknown>={}){return Response.json({version:1,code,requestId,...detail},{status,headers:{"cache-control":"no-store","x-content-type-options":"nosniff"}})}
async function bounded(req:Request){if(!req.body)throw fail("INVALID_REQUEST",400);const rd=req.body.getReader(),chunks:Uint8Array[]=[];let n=0;try{while(true){const {done,value}=await rd.read();if(done)break;n+=value.length;if(n>8192){await rd.cancel();throw fail("INVALID_REQUEST",400)}chunks.push(value)}}finally{rd.releaseLock()}const all=new Uint8Array(n);let offset=0;for(const c of chunks){all.set(c,offset);offset+=c.length}try{return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(all))}catch{throw fail("INVALID_REQUEST",400)}}
async function stripe(key:string,path:string,body?:URLSearchParams,idem?:string){
 const headers:Record<string,string>={authorization:"Bearer "+key,"Stripe-Version":"2025-04-30.basil",accept:"application/json"};
 if(body){headers["content-type"]="application/x-www-form-urlencoded";if(idem)headers["Idempotency-Key"]=idem}
 const r=await fetch("https://api.stripe.com"+path,{method:body?"POST":"GET",headers,body,redirect:"error",signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw fail("STRIPE_REQUEST_FAILED",503);return r.json()
}
async function checkAccount(key:string){const a=await stripe(key,"/v1/account");if(a.id!==account)throw fail("STRIPE_ACCOUNT_MISMATCH",503)}
Deno.serve(async req=>{
 let requestId=crypto.randomUUID();
 if(req.method!=="POST")return reply("METHOD_NOT_ALLOWED",405,requestId);
 if(Deno.env.get("SUPABASE_URL")?.replace(/\/$/,"")!==base)return reply("PROJECT_MISMATCH",409,requestId);
 const db=Deno.env.get("SUPABASE_DB_URL"),key=Deno.env.get("STRIPE_SECRET_KEY")?.trim();
 if(!db||!key||!/^(sk|rk)_test_/.test(key))return reply("AUTHORITY_UNAVAILABLE",503,requestId);
 let body:any,jwk:any,fp:string,proof:Uint8Array,recoveryHash:string;
 try{
  body=await bounded(req);
  if(!body||Array.isArray(body)||Object.keys(body).sort().join(",")!=="action,iat,publicJwk,recoveryCode,requestId,signature,version"||body.version!==1||!uuid(body.requestId)||body.action!=="recover"||!Number.isSafeInteger(body.iat)||Math.abs(Math.floor(Date.now()/1000)-body.iat)>90||typeof body.recoveryCode!=="string"||!/^RDN-[A-Za-z0-9_-]{43}$/.test(body.recoveryCode))throw fail("INVALID_REQUEST",400);
  requestId=body.requestId;jwk=publicJwk(body.publicJwk);fp=await thumb(jwk);
  recoveryHash=hex(await sha(utf8(body.recoveryCode)));
  proof=utf8(JSON.stringify(["redown/guest-recovery-lab/v1",body.action,requestId,body.iat,fp,recoveryHash]));
  const pub=await crypto.subtle.importKey("jwk",jwk,{name:"ECDSA",namedCurve:"P-256"},false,["verify"]);
  const signature=unb64(body.signature);if(signature.length!==64||!await crypto.subtle.verify({name:"ECDSA",hash:"SHA-256"},pub,signature,proof))throw fail("PROOF_INVALID",403);
 }catch(e){return reply(e?.message==="INVALID_REQUEST"?"INVALID_REQUEST":"PROOF_INVALID",e?.message==="INVALID_REQUEST"?400:403,requestId)}
 const sql=postgres(db,{max:1,prepare:false,connect_timeout:5,idle_timeout:5});
 try{
  const decision=await sql.begin(async tx=>{
   const q=(s:string,a:unknown[]=[])=>tx.unsafe(s,a);
   await q("set local statement_timeout='8s'");await q("set local lock_timeout='5s'");
   // Global throttling anchor, then eligible license lookup by recovery hash. Global and per-key limits persist before Stripe calls.
   const [gate]=await q("select license_id from licensing_dev.guest_lab_automatic_recovery_gate where license_id=$1 for update",["981174a1-8c4a-4c5b-9a99-a1071f7e89da"]);
   if(!gate)return {error:"LICENSE_UNAVAILABLE",status:409};
   await q("delete from licensing_dev.guest_lab_automatic_recovery_requests where license_id=$1 and received_at<clock_timestamp()-interval '1 hour'",[gate.license_id]);
   const [n]=await q("select count(*) filter(where received_at>clock_timestamp()-interval '1 minute')::int global_n,count(*) filter(where key_thumbprint=$2 and received_at>clock_timestamp()-interval '10 minutes')::int key_n from licensing_dev.guest_lab_automatic_recovery_requests where license_id=$1",[gate.license_id,fp]);
   if(n.global_n>=60||n.key_n>=8)return {error:"RATE_LIMITED",status:429};
   const inserted=await q("insert into licensing_dev.guest_lab_automatic_recovery_requests(license_id,key_thumbprint,request_id) values($1,$2,$3) on conflict do nothing returning request_id",[gate.license_id,fp,requestId]);
   if(!inserted.length)return {error:"REQUEST_REPLAY",status:409};
   const [g]=await q("select g.owner_id,g.attempt_id from licensing_dev.guest_lab_admissions g join licensing_dev.purchases p on p.checkout_attempt_id=g.attempt_id join licensing_dev.licenses l on l.purchase_id=p.id join licensing_dev.guest_lab_automatic_recovery_gate eligible on eligible.license_id=l.id where eligible.enabled and eligible.expires_at>clock_timestamp() and g.recovery_hash=$1",[recoveryHash]);
   if(!g)return {error:"RECOVERY_CODE_INVALID",status:403};
   const [l]=await q("select l.id,p.stripe_payment_id from licensing_dev.licenses l join licensing_dev.purchases p on p.id=l.purchase_id where p.checkout_attempt_id=$1 and l.owner_id=$2 and l.state='active' and p.state='paid' and not p.livemode and p.stripe_account_id=$3 and p.amount_minor=699 and p.currency='usd'",[g.attempt_id,g.owner_id,account]);
   if(!l)return {error:"LICENSE_UNAVAILABLE",status:409};
   return {owner:g.owner_id,attempt:g.attempt_id,license:l.id,payment:l.stripe_payment_id};
  });
  if(decision.error)return reply(decision.error,decision.status,requestId);
  // Recheck actual Stripe charge before new authorization (refund/dispute receiver remains a separate gate).
  await checkAccount(key);
  if(typeof decision.payment!=="string"||!/^pi_[A-Za-z0-9]+$/.test(decision.payment))throw fail("PAYMENT_NOT_VERIFIED");
  const pi=await stripe(key,"/v1/payment_intents/"+decision.payment+"?expand%5B%5D=latest_charge");
  const charge=pi.latest_charge;
  if(pi.id!==decision.payment||pi.livemode!==false||pi.status!=="succeeded"||pi.amount_received!==699||pi.currency!=="usd"||charge?.paid!==true||charge?.livemode!==false||charge.refunded!==false||charge.amount_refunded!==0||charge.disputed!==false)throw fail("PAYMENT_NOT_VERIFIED");
  const result=await sql.begin(async tx=>{
   const q=(s:string,a:unknown[]=[])=>tx.unsafe(s,a);
   await q("set local statement_timeout='8s'");await q("set local lock_timeout='5s'");
   const [g]=await q("select g.owner_id,g.attempt_id from licensing_dev.guest_lab_automatic_recovery_gate gate join licensing_dev.licenses l on l.id=gate.license_id join licensing_dev.purchases p on p.id=l.purchase_id join licensing_dev.guest_lab_admissions g on g.attempt_id=p.checkout_attempt_id where gate.license_id=$1 and gate.enabled and gate.expires_at>clock_timestamp() and g.recovery_hash=$2 for update of gate,g",[decision.license,recoveryHash]);
   if(!g||g.owner_id!==decision.owner||g.attempt_id!==decision.attempt)throw fail("LICENSE_UNAVAILABLE",409);
   await q("select licensing_dev.lock_owner_product($1,$2)",[g.owner_id,sku]);
   const [l]=await q("select l.id,l.generation from licensing_dev.licenses l join licensing_dev.purchases p on p.id=l.purchase_id where l.id=$1 and l.owner_id=$2 and l.state='active' and p.state='paid' and p.checkout_attempt_id=$3 and p.stripe_payment_id=$4",[decision.license,g.owner_id,g.attempt_id,decision.payment]);
   if(!l)throw fail("LICENSE_UNAVAILABLE");
   const [signerRow]=await q("select decrypted_secret from vault.decrypted_secrets where name=$1",[signerName]);
   if(!signerRow)throw fail("SIGNER_UNAVAILABLE",503);
   const signer=JSON.parse(signerRow.decrypted_secret);if(signer.kid!=="sandbox-es256-v1")throw fail("SIGNER_UNAVAILABLE",503);
   const priv=await crypto.subtle.importKey("pkcs8",unb64(signer.pkcs8),{name:"ECDSA",namedCurve:"P-256"},false,["sign"]);
   // A verified, fresh, replay-protected installation request is the upstream proof for this lab.
   // Reuse a still-current lease instead of issuing one on every poll.
   let [lease]=await q("select x.* from licensing_dev.leases x join licensing_dev.activations a on a.id=x.activation_id where x.license_id=$1 and a.key_thumbprint=$2 and a.public_jwk=($3::text)::jsonb and a.state='active' and x.state='signed' and x.generation=$4 and x.signer_kid=$5 and x.refresh_after>clock_timestamp() order by x.issued_at desc limit 1",[l.id,fp,JSON.stringify(jwk),l.generation,signer.kid]);
   if(!lease){
    const nonceHash=hex(await sha(proof));const [c]=await q("insert into licensing_dev.challenges(license_id,owner_id,sku,key_thumbprint,operation,nonce_hash,expires_at) values($1,$2,$3,$4,'activate',decode($5,'hex'),clock_timestamp()+interval '4 minutes') returning id",[l.id,g.owner_id,sku,fp,nonceHash]);
    [lease]=await q("select * from licensing_dev.reserve_verified_lease($1,$2,$3,decode($4,'hex'),$5,($6::text)::jsonb,$7)",[g.owner_id,l.id,c.id,nonceHash,fp,JSON.stringify(jwk),signer.kid]);
   }
   const claims={v:1,iss,aud:sku,env:"sandbox",jti:lease.id,license:l.id,activation:lease.activation_id,cnf:fp,generation:Number(lease.generation),policy_version:Number(lease.policy_version),iat:sec(lease.issued_at),refresh_after:sec(lease.refresh_after),exp:sec(lease.expires_at),kid:signer.kid};
   const signed=await issueLease(claims,priv,signer.kid);
   const [f]=await q("select * from licensing_dev.finalize_verified_lease($1,$2)",[g.owner_id,lease.id]);if(f?.state!=="signed"||f.id!==lease.id)throw fail("LEASE_UNAVAILABLE");
   return {licenseId:l.id,activationId:lease.activation_id,lease:signed,refreshAfter:lease.refresh_after,expiresAt:lease.expires_at};
  });
  return reply("SIGNED_LEASE_ISSUED",200,requestId,result);
 }catch(e){const code=safeCodes.has(e?.message)?e.message:"AUTHORITY_UNAVAILABLE";return reply(code,e?.status??(code==="AUTHORITY_UNAVAILABLE"?503:409),requestId)}finally{await sql.end({timeout:2})}
});
