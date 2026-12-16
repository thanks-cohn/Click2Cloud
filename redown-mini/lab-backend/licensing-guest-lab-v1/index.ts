// Sandbox self-service checkout; proof-bound installation identity, no customer account.
// Existing webhook is the ONLY payment-to-license issuer. Never trust a redirect or client payment claim.
import postgres from "npm:postgres@3.4.7";
import {expiredUnpaid,replaceExpired} from "./expired-checkout.mjs";
import {b64,unb64,utf8,sha,hex,publicJwk,thumb,issueLease} from "./crypto-reference.mjs";
const base="https://gkgckwnnecaeyugpyrnt.supabase.co",iss=base+"/functions/v1/licensing-guest-lab-v1";
const sku="redown-unlimited",account="acct_1NDbyyCddXlFSjNG",price="price_1UnGhNCddXlFSjNGJACh9nj0",product="prod_VouWQuaL2WfMks",signerName="redown_lab_es256_signer_v1";
const uuid=(v:unknown)=>typeof v==="string"&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v);
const sec=(v:unknown)=>Math.floor(new Date(v as string).getTime()/1000);
const fail=(code:string,status=409)=>Object.assign(Error(code),{status});
const safeCodes=new Set(["INVALID_REQUEST","PROOF_INVALID","RATE_LIMITED","REQUEST_REPLAY","RECOVERY_BINDING_MISMATCH","PURCHASE_DISABLED","CHECKOUT_REVIEW","STRIPE_ACCOUNT_MISMATCH","STRIPE_REQUEST_FAILED","CHECKOUT_MISMATCH","PAYMENT_NOT_VERIFIED","LICENSE_UNAVAILABLE","INSTALLATION_LIMIT","INSTALLATION_RETIRED","SIGNER_UNAVAILABLE","LEASE_UNAVAILABLE","AUTHORITY_UNAVAILABLE"]);
function reply(code:string,status:number,requestId:string,detail:Record<string,unknown>={}){return Response.json({version:1,code,requestId,...detail},{status,headers:{"cache-control":"no-store","x-content-type-options":"nosniff"}})}
async function bounded(req:Request){if(!req.body)throw fail("INVALID_REQUEST",400);const rd=req.body.getReader(),chunks:Uint8Array[]=[];let n=0;try{while(true){const {done,value}=await rd.read();if(done)break;n+=value.length;if(n>8192){await rd.cancel();throw fail("INVALID_REQUEST",400)}chunks.push(value)}}finally{rd.releaseLock()}const all=new Uint8Array(n);let offset=0;for(const c of chunks){all.set(c,offset);offset+=c.length}try{return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(all))}catch{throw fail("INVALID_REQUEST",400)}}
async function stripe(key:string,path:string,body?:URLSearchParams,idem?:string){
 const headers:Record<string,string>={authorization:"Bearer "+key,"Stripe-Version":"2025-04-30.basil",accept:"application/json"};
 if(body){headers["content-type"]="application/x-www-form-urlencoded";if(idem)headers["Idempotency-Key"]=idem}
 const r=await fetch("https://api.stripe.com"+path,{method:body?"POST":"GET",headers,body,redirect:"error",signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw fail("STRIPE_REQUEST_FAILED",503);return r.json()
}
async function checkAccount(key:string){const a=await stripe(key,"/v1/account");if(a.id!==account)throw fail("STRIPE_ACCOUNT_MISMATCH",503)}
function checkoutView(s:any,attempt:string){
 if(s.livemode!==false||s.mode!=="payment"||s.client_reference_id!==attempt||s.amount_total!==699||s.currency!=="usd"||typeof s.id!=="string"||!/^cs_test_[A-Za-z0-9]+$/.test(s.id))throw fail("CHECKOUT_MISMATCH");
 if(s.status==="complete"||s.payment_status==="paid")return {code:"PAYMENT_PROCESSING"};
 if(s.status!=="open"||s.payment_status!=="unpaid")throw fail("CHECKOUT_REVIEW");
 const u=new URL(s.url);if(u.origin!=="https://checkout.stripe.com"||!u.pathname.includes(s.id)||u.username||u.password)throw fail("CHECKOUT_MISMATCH");
 return {code:"CHECKOUT_OPEN",checkoutUrl:u.href,amountMinor:699,currency:"usd"};
}
Deno.serve(async req=>{
 let requestId=crypto.randomUUID();
 if(req.method!=="POST")return reply("METHOD_NOT_ALLOWED",405,requestId);
 if(Deno.env.get("SUPABASE_URL")?.replace(/\/$/,"")!==base)return reply("PROJECT_MISMATCH",409,requestId);
 const db=Deno.env.get("SUPABASE_DB_URL"),key=Deno.env.get("STRIPE_SECRET_KEY")?.trim();
 if(!db||!key||!/^(sk|rk)_test_/.test(key))return reply("AUTHORITY_UNAVAILABLE",503,requestId);
 let body:any,jwk:any,fp:string,proof:Uint8Array;
 try{
  body=await bounded(req);
  if(!body||Array.isArray(body)||Object.keys(body).sort().join(",")!=="action,iat,publicJwk,recoveryHash,requestId,signature,version"||body.version!==1||!uuid(body.requestId)||!["checkout","claim"].includes(body.action)||!Number.isSafeInteger(body.iat)||Math.abs(Math.floor(Date.now()/1000)-body.iat)>90||typeof body.recoveryHash!=="string"||!/^[a-f0-9]{64}$/.test(body.recoveryHash))throw fail("INVALID_REQUEST",400);
  requestId=body.requestId;jwk=publicJwk(body.publicJwk);fp=await thumb(jwk);
  proof=utf8(JSON.stringify(["redown/guest-lab/v1",body.action,requestId,body.iat,fp,body.recoveryHash]));
  const pub=await crypto.subtle.importKey("jwk",jwk,{name:"ECDSA",namedCurve:"P-256"},false,["verify"]);
  const signature=unb64(body.signature);if(signature.length!==64||!await crypto.subtle.verify({name:"ECDSA",hash:"SHA-256"},pub,signature,proof))throw fail("PROOF_INVALID",403);
 }catch(e){return reply(e?.message==="INVALID_REQUEST"?"INVALID_REQUEST":"PROOF_INVALID",e?.message==="INVALID_REQUEST"?400:403,requestId)}
 const sql=postgres(db,{max:1,prepare:false,connect_timeout:5,idle_timeout:5});
 try{
  // Authorization is based on live installation proof and the payment binding.
  const decision=await sql.begin(async tx=>{
   const q=(s:string,a:unknown[]=[])=>tx.unsafe(s,a);
   await q("set local statement_timeout='8s'");await q("set local lock_timeout='5s'");
   let [g]=await q("select * from licensing_dev.guest_lab_installations where key_thumbprint=$1 for update",[fp]);
   if(!g){
    if(body.action!=="checkout")return {kind:"pending",code:"NO_CHECKOUT"};
    // Throttle automated creation, never require an operator or preapproved fingerprint.
    await q("select pg_advisory_xact_lock(192726,1)");
    [g]=await q("select * from licensing_dev.guest_lab_installations where key_thumbprint=$1 for update",[fp]);
    if(!g){
     const [n]=await q("select count(*) filter(where created_at>clock_timestamp()-interval '1 minute')::int minute_n,count(*) filter(where created_at>clock_timestamp()-interval '1 hour')::int hour_n from licensing_dev.guest_lab_installations");
     if(n.minute_n>=60||n.hour_n>=300)throw fail("RATE_LIMITED",429);
     [g]=await q("insert into licensing_dev.guest_lab_installations(key_thumbprint) values($1) returning *",[fp]);
    }
   }
   if(g.recovery_hash!==null&&g.recovery_hash!==body.recoveryHash)throw fail("RECOVERY_BINDING_MISMATCH",403);
   // Keep replay records longer than accepted timestamp skew. Bound installation traffic.
   await q("delete from licensing_dev.guest_lab_requests where key_thumbprint=$1 and received_at<clock_timestamp()-interval '10 minutes'",[fp]);
   const [count]=await q("select count(*)::int n from licensing_dev.guest_lab_requests where key_thumbprint=$1 and received_at>clock_timestamp()-interval '1 minute'",[fp]);
   if(count.n>=16)throw fail("RATE_LIMITED",429);
   const replay=await q("insert into licensing_dev.guest_lab_requests(key_thumbprint,request_id) values($1,$2) on conflict do nothing returning request_id",[fp,requestId]);
   if(!replay.length)throw fail("REQUEST_REPLAY",409);
   await q("select licensing_dev.lock_owner_product($1,$2)",[g.owner_id,sku]);
   if(body.action==="checkout"&&!g.attempt_id){
    // Sandbox purchase route. General live sale switches stay off.
    const [b]=await q("select b.id,b.policy_version from licensing_dev.price_bindings b join licensing_dev.products p on p.sku=b.sku where b.sku=$1 and b.stripe_account_id=$2 and b.stripe_price_id=$3 and b.stripe_product_id=$4 and b.amount_minor=699 and b.currency='usd' and not b.livemode and not b.enabled and not p.purchase_enabled and b.policy_version=p.current_policy_version and b.policy_version=1",[sku,account,price,product]);
    if(!b)throw fail("PURCHASE_DISABLED",403);
    const [a]=await q("insert into licensing_dev.checkout_attempts(owner_id,sku,price_binding_id,policy_version,state) values($1,$2,$3,$4,'pending') returning id",[g.owner_id,sku,b.id,b.policy_version]);
    await q("update licensing_dev.guest_lab_installations set attempt_id=$2,recovery_hash=$3 where key_thumbprint=$1",[fp,a.id,body.recoveryHash]);g.attempt_id=a.id;
   }
   if(!g.attempt_id)return {kind:"pending",code:"NO_CHECKOUT"};
   const [a]=await q("select id,owner_id,state,stripe_session_id,created_at from licensing_dev.checkout_attempts where id=$1 and owner_id=$2",[g.attempt_id,g.owner_id]);
   if(!a)throw fail("CHECKOUT_REVIEW");
   if(a.state==="paid"){
    const [l]=await q("select l.id,p.stripe_payment_id from licensing_dev.licenses l join licensing_dev.purchases p on p.id=l.purchase_id where p.checkout_attempt_id=$1 and l.owner_id=$2 and l.state='active' and p.state='paid'",[a.id,g.owner_id]);
    if(!l)throw fail("LICENSE_UNAVAILABLE");
    return {kind:"paid",owner:g.owner_id,attempt:a.id,license:l.id,payment:l.stripe_payment_id};
   }
   if(a.state!=="pending")throw fail("CHECKOUT_REVIEW");
   if(body.action==="claim")return {kind:"pending",code:"PAYMENT_PENDING"};
   const [prior]=await q("select 1 from licensing_dev.purchases where owner_id=$1 and sku=$2 limit 1",[g.owner_id,sku]);
   if(prior)throw fail("CHECKOUT_REVIEW");
   if(!a.stripe_session_id&&Date.now()-new Date(a.created_at).getTime()>23*3600000)throw fail("CHECKOUT_REVIEW");
   return {kind:"checkout",owner:g.owner_id,attempt:a.id,session:a.stripe_session_id};
  });
  if(decision.kind==="pending")return reply(decision.code,200,requestId);
  if(decision.kind==="checkout"){
   await checkAccount(key);
   let s;
   if(decision.session){
    s=await stripe(key,"/v1/checkout/sessions/"+decision.session);
    if(s.id!==decision.session)throw fail("CHECKOUT_MISMATCH");
    if(s.status==="expired"){
     // Recheck Stripe only for an expired bound session; ordinary checkout is unchanged.
     const pi=typeof s.payment_intent==="string"&&/^pi_[A-Za-z0-9]+$/.test(s.payment_intent)?await stripe(key,"/v1/payment_intents/"+s.payment_intent):null;
     if(!expiredUnpaid(s,decision.attempt,decision.session,pi))throw fail("CHECKOUT_REVIEW");
     const replacement=await sql.begin(async tx=>{
      const q=(s:string,a:unknown[]=[])=>tx.unsafe(s,a);
      await q("set local statement_timeout='8s'");await q("set local lock_timeout='5s'");
      return replaceExpired(q,{fp,recoveryHash:body.recoveryHash,owner:decision.owner,attempt:decision.attempt,session:decision.session,sku,account,price,product});
     });
     if(replacement.code==="PAYMENT_PROCESSING")return reply("PAYMENT_PROCESSING",200,requestId);
     if(replacement.code!=="REPLACED")throw fail(replacement.code);
     // A concurrent retry can only reuse the new attempt's Stripe idempotency key.
     decision.attempt=replacement.attempt;
     s=undefined;
    }
   }
   if(!s){
    const form=new URLSearchParams({mode:"payment","line_items[0][price]":price,"line_items[0][quantity]":"1","payment_method_types[0]":"card","automatic_tax[enabled]":"false","adaptive_pricing[enabled]":"false",allow_promotion_codes:"false",customer_creation:"always",client_reference_id:decision.attempt,success_url:"https://redown.online/how-to-activate.html",cancel_url:"https://redown.online/?redown_sandbox=cancel","metadata[purpose]":"redown_guest_lab"});
    s=await stripe(key,"/v1/checkout/sessions",form,"redown-guest-lab-"+decision.attempt);
   }
   const view=checkoutView(s,decision.attempt);
   // Bind before returning the URL; the unchanged webhook retries if binding is not yet committed.
   await sql.unsafe("select licensing_dev.bind_verified_checkout_session($1,$2,$3)",[decision.owner,decision.attempt,s.id]);
   return reply(view.code,200,requestId,view);
  }
  // Recheck actual Stripe charge before new authorization (refund/dispute receiver remains a separate gate).
  await checkAccount(key);
  if(typeof decision.payment!=="string"||!/^pi_[A-Za-z0-9]+$/.test(decision.payment))throw fail("PAYMENT_NOT_VERIFIED");
  const pi=await stripe(key,"/v1/payment_intents/"+decision.payment+"?expand%5B%5D=latest_charge");
  const charge=pi.latest_charge;
  if(pi.id!==decision.payment||pi.livemode!==false||pi.status!=="succeeded"||pi.amount_received!==699||pi.currency!=="usd"||charge?.paid!==true||charge?.livemode!==false||charge.refunded!==false||charge.amount_refunded!==0||charge.disputed!==false)throw fail("PAYMENT_NOT_VERIFIED");
  const result=await sql.begin(async tx=>{
   const q=(s:string,a:unknown[]=[])=>tx.unsafe(s,a);
   await q("set local statement_timeout='8s'");await q("set local lock_timeout='5s'");
   const [g]=await q("select owner_id,attempt_id from licensing_dev.guest_lab_installations where key_thumbprint=$1 and recovery_hash=$2 for update",[fp,body.recoveryHash]);
   if(!g||g.owner_id!==decision.owner||g.attempt_id!==decision.attempt)throw fail("RECOVERY_BINDING_MISMATCH",403);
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
