// Sandbox license email, authorized by verified payment and original installation proof.
// Existing webhook is the ONLY payment-to-license issuer. Never trust a redirect or client payment claim.
import postgres from "npm:postgres@3.4.7";
import {b64,unb64,utf8,sha,hex,publicJwk,thumb,issueLease} from "./crypto-reference.mjs";
const base="https://gkgckwnnecaeyugpyrnt.supabase.co",iss=base+"/functions/v1/licensing-guest-lab-v1";
const sku="redown-unlimited",account="acct_1NDbyyCddXlFSjNG",price="price_1UnGhNCddXlFSjNGJACh9nj0",product="prod_VouWQuaL2WfMks",signerName="redown_lab_es256_signer_v1";
const uuid=(v:unknown)=>typeof v==="string"&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v);
const sec=(v:unknown)=>Math.floor(new Date(v as string).getTime()/1000);
const fail=(code:string,status=409)=>Object.assign(Error(code),{status});
const safeCodes=new Set(["INVALID_REQUEST","PROOF_INVALID","RATE_LIMITED","REQUEST_REPLAY","RECOVERY_BINDING_MISMATCH","RECOVERY_CODE_INVALID","PURCHASE_DISABLED","CHECKOUT_REVIEW","STRIPE_ACCOUNT_MISMATCH","STRIPE_REQUEST_FAILED","CHECKOUT_MISMATCH","PAYMENT_NOT_VERIFIED","LICENSE_UNAVAILABLE","INSTALLATION_LIMIT","INSTALLATION_RETIRED","SIGNER_UNAVAILABLE","LEASE_UNAVAILABLE","AUTHORITY_UNAVAILABLE"]);
function reply(code:string,status:number,requestId:string,detail:Record<string,unknown>={}){return Response.json({version:1,code,requestId,...detail},{status,headers:{"cache-control":"no-store","x-content-type-options":"nosniff"}})}
async function bounded(req:Request){if(!req.body)throw fail("INVALID_REQUEST",400);const rd=req.body.getReader(),chunks:Uint8Array[]=[];let n=0;try{while(true){const {done,value}=await rd.read();if(done)break;n+=value.length;if(n>8192){await rd.cancel();throw fail("INVALID_REQUEST",400)}chunks.push(value)}}finally{rd.releaseLock()}const all=new Uint8Array(n);let offset=0;for(const c of chunks){all.set(c,offset);offset+=c.length}try{return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(all))}catch{throw fail("INVALID_REQUEST",400)}}
async function stripe(key:string,path:string,body?:URLSearchParams,idem?:string){
 const headers:Record<string,string>={authorization:"Bearer "+key,"Stripe-Version":"2025-04-30.basil",accept:"application/json"};
 if(body){headers["content-type"]="application/x-www-form-urlencoded";if(idem)headers["Idempotency-Key"]=idem}
 const r=await fetch("https://api.stripe.com"+path,{method:body?"POST":"GET",headers,body,redirect:"error",signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw fail("STRIPE_REQUEST_FAILED",503);return r.json()
}
async function checkAccount(key:string){const a=await stripe(key,"/v1/account");if(a.id!==account)throw fail("STRIPE_ACCOUNT_MISMATCH",503)}
// Presentation only. The validated key contains only ASCII letters, digits, underscores and hyphens.
function licenseEmail(key:string){
 if(!/^RDN-[A-Za-z0-9_-]{43}$/.test(key))throw Error("INVALID_REQUEST");
 const guide="https://redown.online/how-to-activate.html";
 const text="Thank you for supporting ReDown!\n\nYour sandbox payment has been verified. Your Premium license is ready.\n\nYour license key:\n"+key+"\n\nIf Premium is already unlocked, you are all set. To activate another installation, open ReDown, select Enter License Key and paste the entire key. Your sandbox license supports up to three installations in total.\n\nHow to Activate: "+guide+"\n\nKeep your key private. This is a sandbox license, not a live purchase.\n\nNeed help? https://redown.online/support.html\n\nTinker & Co.";
 const html=`<!doctype html><html lang="en"><body style="margin:0;padding:0;background:#fff5f8;font-family:Arial,Helvetica,sans-serif;color:#28212b"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fff5f8"><tr><td align="center" style="padding:28px 12px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border:1px solid #e8dbe1;border-radius:18px"><tr><td align="center" style="padding:28px 24px 12px"><p style="margin:0;color:#28212b;font-size:23px;font-weight:800">ReDown</p><p style="margin:6px 0 18px;font-size:11px;letter-spacing:2px;color:#705c69">PREMIUM · SANDBOX</p><img src="https://redown.online/assets/artwork/cluddy-premium-thank-you.png" alt="Cluddy holding a handmade thank-you drawing" width="220" style="display:block;width:220px;max-width:100%;height:auto;margin:0 auto 18px"><h1 style="margin:0 0 12px;font-size:27px;line-height:1.2;color:#28212b">Thank you for supporting ReDown!</h1><p style="margin:0;font-size:15px;line-height:1.6;color:#554751">Your sandbox payment has been verified. Your Premium license is ready.</p></td></tr><tr><td style="padding:14px 24px 24px"><p style="margin:0 0 8px;font-size:13px;font-weight:bold;color:#28212b">YOUR LICENSE KEY</p><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="padding:16px;background:#f8f5fc;border:1px solid #cfc1dd;border-radius:10px;font-family:Consolas,monospace;font-size:15px;line-height:1.7;word-break:break-all;overflow-wrap:anywhere;color:#28212b">${key}</td></tr></table><p style="font-size:13px;color:#665964;line-height:1.6">Keep your key private. Your sandbox license supports up to three installations in total.</p><p style="font-size:15px;line-height:1.6">Already unlocked? You're all set! To activate another installation, open ReDown, choose <strong>Enter License Key</strong>, and paste your key.</p><table role="presentation" align="center" cellpadding="0" cellspacing="0"><tr><td bgcolor="#30243b" style="border-radius:9px"><a href="${guide}" style="display:inline-block;padding:15px 26px;color:#fff;font-weight:bold;font-size:15px;text-decoration:none">How to Activate</a></td></tr></table><p style="text-align:center;font-size:12px;color:#665964;line-height:1.6">Or visit <a href="${guide}" style="color:#4c3860">${guide}</a></p></td></tr><tr><td style="border-top:1px solid #e8dbe1;padding:20px 24px;text-align:center;font-size:12px;line-height:1.7;color:#665964">This is a sandbox license, not a live purchase.<br>Need help? <a href="https://redown.online/support.html" style="color:#4c3860">ReDown Support</a><br><strong>Tinker &amp; Co.</strong></td></tr></table></td></tr></table></body></html>`;
 return {text,html};
}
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
  const find="select l.id as license_id,p.stripe_payment_id,a.stripe_session_id from licensing_dev.guest_lab_installations g join licensing_dev.checkout_attempts a on a.id=g.attempt_id join licensing_dev.purchases p on p.checkout_attempt_id=a.id join licensing_dev.licenses l on l.purchase_id=p.id where g.key_thumbprint=$1 and g.recovery_hash=$2 and l.state='active' and p.state='paid' and not p.livemode and p.stripe_account_id=$3 and p.amount_minor=699 and p.currency='usd' and exists(select 1 from licensing_dev.activations z where z.license_id=l.id and z.key_thumbprint=g.key_thumbprint and z.state='active')";
  const [d]=await sql.unsafe(find,[fp,recoveryHash,account]);
  if(!d)return reply("LICENSE_UNAVAILABLE",403,requestId);
  await checkAccount(key);
  if(!/^cs_test_[A-Za-z0-9]+$/.test(d.stripe_session_id)||!/^pi_[A-Za-z0-9]+$/.test(d.stripe_payment_id))throw fail("PAYMENT_NOT_VERIFIED");
  const s=await stripe(key,"/v1/checkout/sessions/"+d.stripe_session_id);
  const pi=await stripe(key,"/v1/payment_intents/"+d.stripe_payment_id+"?expand%5B%5D=latest_charge");
  const charge=pi.latest_charge;
  if(s.id!==d.stripe_session_id||s.livemode!==false||s.payment_status!=="paid"||s.status!=="complete"||s.amount_total!==699||s.currency!=="usd"||s.payment_intent!==d.stripe_payment_id||pi.id!==d.stripe_payment_id||pi.livemode!==false||pi.status!=="succeeded"||pi.amount_received!==699||pi.currency!=="usd"||charge?.paid!==true||charge?.refunded!==false||charge.amount_refunded!==0||charge.disputed!==false)throw fail("PAYMENT_NOT_VERIFIED");
  // Recipient is taken only from the server-retrieved paid Stripe Checkout Session.
  const recipient=typeof s.customer_details?.email==="string"?s.customer_details.email.trim():"";
  if(!recipient||recipient.length>254||!/^\S+@\S+\.\S+$/.test(recipient)||/[\r\n<>]/.test(recipient))return reply("CHECKOUT_EMAIL_MISSING_OR_INVALID",409,requestId);
  const state=await sql.begin(async tx=>{
   const q=(s:string,a:unknown[]=[])=>tx.unsafe(s,a);
   await q("select key_thumbprint from licensing_dev.guest_lab_installations where key_thumbprint=$1 for update",[fp]);
   const [fresh]=await q(find,[fp,recoveryHash,account]);
   if(!fresh||fresh.license_id!==d.license_id||fresh.stripe_payment_id!==d.stripe_payment_id||fresh.stripe_session_id!==d.stripe_session_id)return "LICENSE_UNAVAILABLE";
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
  try{result=await fetch("https://api.resend.com/emails",{method:"POST",headers:{authorization:"Bearer "+Deno.env.get("RESEND_API_KEY")!.trim(),"content-type":"application/json","Idempotency-Key":"redown-sandbox-license-v1-"+d.license_id},body:JSON.stringify({from:"ReDown — Tinker & Co. <redown@tinker.services>",to:[recipient],subject:"Your ReDown Premium license — sandbox",text:licenseEmail(body.recoveryCode).text,html:licenseEmail(body.recoveryCode).html}),redirect:"error",signal:AbortSignal.timeout(10000)})}
  catch{await sql.unsafe("update licensing_dev.guest_lab_license_mail set state='unknown',updated_at=clock_timestamp() where license_id=$1",[d.license_id]);return reply("LICENSE_MAIL_UNKNOWN",503,requestId)}
  let messageId=null;if(result.ok){try{const j=await result.json();if(uuid(j.id))messageId=j.id}catch{}}
  await sql.unsafe("update licensing_dev.guest_lab_license_mail set state=$2,provider_message_id=$3,last_http=$4,updated_at=clock_timestamp() where license_id=$1",[d.license_id,messageId?"accepted":result.ok?"unknown":"failed",messageId,result.status]);
  return reply(messageId?"LICENSE_MAIL_ACCEPTED":result.ok?"LICENSE_MAIL_UNKNOWN":"LICENSE_MAIL_PROVIDER_REJECTED",messageId?200:503,requestId);
 }catch(e){return reply(safeCodes.has(e?.message)?e.message:"AUTHORITY_UNAVAILABLE",503,requestId)}finally{await sql.end({timeout:2})}
});