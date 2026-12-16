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
 let body:any,fp:string,recoveryHash:string;
 try{
  body=await bounded(req);
  if(!body||Array.isArray(body)||Object.keys(body).sort().join(",")!=="action,iat,publicJwk,recoveryCode,requestId,signature,version"||body.version!==1||body.action!=="license-mail"||!uuid(body.requestId)||!Number.isSafeInteger(body.iat)||Math.abs(Date.now()/1000-body.iat)>90||typeof body.recoveryCode!=="string"||!/^RDN-[A-Za-z0-9_-]{43}$/.test(body.recoveryCode))throw Error("BODY");
  requestId=body.requestId;const jwk=publicJwk(body.publicJwk);fp=await thumb(jwk);recoveryHash=hex(await sha(utf8(body.recoveryCode)));
  const pub=await crypto.subtle.importKey("jwk",jwk,{name:"ECDSA",namedCurve:"P-256"},false,["verify"]);
  const sig=unb64(body.signature);
  if(sig.length!==64||!await crypto.subtle.verify({name:"ECDSA",hash:"SHA-256"},pub,sig,utf8(JSON.stringify(["redown/guest-license-mail/v1",body.action,requestId,body.iat,fp,recoveryHash]))))throw Error("PROOF");
 }catch{return reply("PROOF_INVALID",403,requestId)}
 const sql=postgres(db,{max:1,prepare:false,connect_timeout:5,idle_timeout:5});
 try{
  const find="select l.id as license_id,p.stripe_payment_id,a.stripe_session_id from licensing_dev.guest_lab_admissions g join licensing_dev.checkout_attempts a on a.id=g.attempt_id join licensing_dev.purchases p on p.checkout_attempt_id=a.id join licensing_dev.licenses l on l.purchase_id=p.id where g.key_thumbprint=$1 and g.recovery_hash=$2 and g.enabled and g.approved_until>clock_timestamp() and l.state='active' and p.state='paid' and not p.livemode and p.stripe_account_id=$3 and p.amount_minor=699 and p.currency='usd' and exists(select 1 from licensing_dev.activations z where z.license_id=l.id and z.key_thumbprint=g.key_thumbprint and z.state='active')";
  const [d]=await sql.unsafe(find,[fp,recoveryHash,account]);
  if(!d)return reply("LICENSE_UNAVAILABLE",403,requestId);
  await checkAccount(key);
  if(!/^cs_test_[A-Za-z0-9]+$/.test(d.stripe_session_id)||!/^pi_[A-Za-z0-9]+$/.test(d.stripe_payment_id))throw fail("PAYMENT_NOT_VERIFIED");
  const s=await stripe(key,"/v1/checkout/sessions/"+d.stripe_session_id);
  const pi=await stripe(key,"/v1/payment_intents/"+d.stripe_payment_id+"?expand%5B%5D=latest_charge");
  const charge=pi.latest_charge;
  if(s.id!==d.stripe_session_id||s.livemode!==false||s.payment_status!=="paid"||s.status!=="complete"||s.amount_total!==699||s.currency!=="usd"||s.payment_intent!==d.stripe_payment_id||pi.id!==d.stripe_payment_id||pi.livemode!==false||pi.status!=="succeeded"||pi.amount_received!==699||pi.currency!=="usd"||charge?.paid!==true||charge?.refunded!==false||charge.amount_refunded!==0||charge.disputed!==false)throw fail("PAYMENT_NOT_VERIFIED");
  const recipient=s.customer_details?.email?.trim().toLowerCase();
  // Never act as an arbitrary email relay. Owner-controlled address only for this sandbox.
  if(recipient!=="developer@tinker.services")return reply("SANDBOX_EMAIL_NOT_ALLOWED",409,requestId);
  const state=await sql.begin(async tx=>{
   const q=(s:string,a:unknown[]=[])=>tx.unsafe(s,a);
   await q("select key_thumbprint from licensing_dev.guest_lab_admissions where key_thumbprint=$1 for update",[fp]);
   const [fresh]=await q(find,[fp,recoveryHash,account]);
   if(!fresh||fresh.license_id!==d.license_id||fresh.stripe_payment_id!==d.stripe_payment_id||fresh.stripe_session_id!==d.stripe_session_id)return "LICENSE_UNAVAILABLE";
   await q("insert into licensing_dev.guest_lab_automatic_recovery_gate(license_id,enabled,expires_at) values($1,true,clock_timestamp()+interval '7 days') on conflict(license_id) do nothing",[d.license_id]);
   const [m]=await q("select * from licensing_dev.guest_lab_license_mail where license_id=$1 for update",[d.license_id]);
   if(m?.state==="accepted")return "LICENSE_MAIL_ALREADY_ACCEPTED";
   if(m?.attempt_count>=3||m?.first_attempt_at&&Date.now()-new Date(m.first_attempt_at).getTime()>23*3600000)return "LICENSE_MAIL_LIMIT";
   if(m?.last_attempt_at&&Date.now()-new Date(m.last_attempt_at).getTime()<60000)return "LICENSE_MAIL_RETRY_LATER";
   if(!Deno.env.get("RESEND_API_KEY")?.trim())return "MAIL_SECRET_MISSING";
   await q("insert into licensing_dev.guest_lab_license_mail(license_id,key_thumbprint,state,attempt_count) values($1,$2,'sending',1) on conflict(license_id) do update set state='sending',attempt_count=licensing_dev.guest_lab_license_mail.attempt_count+1,last_attempt_at=clock_timestamp(),updated_at=clock_timestamp()",[d.license_id,fp]);
   return "SEND";
  });
  if(state!=="SEND")return reply(state,state==="LICENSE_MAIL_ALREADY_ACCEPTED"?200:409,requestId);
  let result:Response;
  try{result=await fetch("https://api.resend.com/emails",{method:"POST",headers:{authorization:"Bearer "+Deno.env.get("RESEND_API_KEY")!.trim(),"content-type":"application/json","Idempotency-Key":"redown-sandbox-license-v1-"+d.license_id},body:JSON.stringify({from:"ReDown — Tinker & Co. <redown@tinker.services>",to:[recipient],subject:"Your ReDown Premium license — sandbox",text:"You're Premium!\n\nThank you for trying ReDown. Your sandbox payment has been verified.\n\nYour license key:\n"+body.recoveryCode+"\n\nKeep this key private. Open ReDown, choose Enter License Key, and activate up to three installations in total. This is a sandbox license, not a live purchase.\n\nTinker & Co."}),redirect:"error",signal:AbortSignal.timeout(10000)})}
  catch{await sql.unsafe("update licensing_dev.guest_lab_license_mail set state='unknown',updated_at=clock_timestamp() where license_id=$1",[d.license_id]);return reply("LICENSE_MAIL_UNKNOWN",503,requestId)}
  let messageId=null;if(result.ok){try{const j=await result.json();if(uuid(j.id))messageId=j.id}catch{}}
  await sql.unsafe("update licensing_dev.guest_lab_license_mail set state=$2,provider_message_id=$3,last_http=$4,updated_at=clock_timestamp() where license_id=$1",[d.license_id,messageId?"accepted":result.ok?"unknown":"failed",messageId,result.status]);
  return reply(messageId?"LICENSE_MAIL_ACCEPTED":result.ok?"LICENSE_MAIL_UNKNOWN":"LICENSE_MAIL_PROVIDER_REJECTED",messageId?200:503,requestId);
 }catch(e){return reply(safeCodes.has(e?.message)?e.message:"AUTHORITY_UNAVAILABLE",503,requestId)}finally{await sql.end({timeout:2})}
});