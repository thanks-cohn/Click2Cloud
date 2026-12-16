// Sandbox transport qualification only. No license issuance, arbitrary recipients, or public mail relay.
import postgres from "npm:postgres@3.4.7";
import {utf8,unb64,thumb,publicJwk} from "./crypto-reference.mjs";
const base="https://gkgckwnnecaeyugpyrnt.supabase.co";
const response=(code:string,status:number,requestId:string)=>Response.json({version:1,code,requestId},{status,headers:{"cache-control":"no-store","x-content-type-options":"nosniff"}});
const uuid=(x:unknown)=>typeof x==="string"&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(x);
Deno.serve(async req=>{
 let requestId=crypto.randomUUID();
 if(req.method!=="POST")return response("METHOD_NOT_ALLOWED",405,requestId);
 if(Deno.env.get("SUPABASE_URL")?.replace(/\/$/,"")!==base)return response("PROJECT_MISMATCH",409,requestId);
 let fp:string;
 try{
  if(!req.body)throw Error("BODY");const reader=req.body.getReader();let n=0;const chunks:Uint8Array[]=[];
  try{while(true){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>8192){await reader.cancel();throw Error("BODY")}chunks.push(value)}}finally{reader.releaseLock()}
  const raw=new Uint8Array(n);let pos=0;for(const c of chunks){raw.set(c,pos);pos+=c.length}
  const b=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(raw));
  if(!b||Object.keys(b).sort().join(",")!=="action,iat,publicJwk,recoveryHash,requestId,signature,version"||b.version!==1||b.action!=="mailtest"||!uuid(b.requestId)||!Number.isSafeInteger(b.iat)||Math.abs(Date.now()/1000-b.iat)>90||typeof b.recoveryHash!=="string"||!/^[0-9a-f]{64}$/.test(b.recoveryHash))throw Error("BODY");
  requestId=b.requestId;const jwk=publicJwk(b.publicJwk);fp=await thumb(jwk);
  const key=await crypto.subtle.importKey("jwk",jwk,{name:"ECDSA",namedCurve:"P-256"},false,["verify"]);
  const sig=unb64(b.signature);
  if(sig.length!==64||!await crypto.subtle.verify({name:"ECDSA",hash:"SHA-256"},key,sig,utf8(JSON.stringify(["redown/guest-lab/v1",b.action,requestId,b.iat,fp,b.recoveryHash]))))throw Error("PROOF");
 }catch{return response("PROOF_INVALID",403,requestId)}
 const db=Deno.env.get("SUPABASE_DB_URL");if(!db)return response("AUTHORITY_UNAVAILABLE",503,requestId);
 const sql=postgres(db,{max:1,prepare:false,connect_timeout:5,idle_timeout:5});
 try{
  const status=await sql.begin(async tx=>{
   const [a]=await tx.unsafe("select key_thumbprint from licensing_dev.guest_lab_admissions where key_thumbprint=$1 and enabled and approved_until>clock_timestamp() for update",[fp]);
   if(!a)return "LAB_ADMISSION_REQUIRED";
   const [p]=await tx.unsafe("select state,attempt_count,last_attempt_at from licensing_dev.guest_lab_mail_probe where key_thumbprint=$1",[fp]);
   if(p?.state==="accepted")return "MAIL_ALREADY_ACCEPTED";
   if(p?.attempt_count>=3)return "MAIL_TEST_LIMIT";
   if(p?.last_attempt_at&&Date.now()-new Date(p.last_attempt_at).getTime()<60000)return "MAIL_RETRY_LATER";
   if(!Deno.env.get("RESEND_API_KEY")?.trim())return "MAIL_SECRET_MISSING";
   await tx.unsafe("insert into licensing_dev.guest_lab_mail_probe(key_thumbprint,attempt_count,last_attempt_at,state) values($1,1,clock_timestamp(),'sending') on conflict(key_thumbprint) do update set attempt_count=licensing_dev.guest_lab_mail_probe.attempt_count+1,last_attempt_at=clock_timestamp(),state='sending',updated_at=clock_timestamp()",[fp]);
   return "SEND";
  });
  if(status!=="SEND")return response(status,status==="MAIL_ALREADY_ACCEPTED"?200:status==="LAB_ADMISSION_REQUIRED"?403:409,requestId);
  let result:Response;
  try{
   result=await fetch("https://api.resend.com/emails",{method:"POST",headers:{"authorization":"Bearer "+Deno.env.get("RESEND_API_KEY")!.trim(),"content-type":"application/json","Idempotency-Key":"redown-sandbox-sender-v1-"+fp},body:JSON.stringify({from:"ReDown — Tinker & Co. <redown@tinker.services>",to:["developer@tinker.services"],subject:"ReDown — outgoing email test",text:"This is a sandbox email from the ReDown licensing backend. It confirms that Supabase can send through Resend using redown@tinker.services. This message contains no license key and no payment has been made by this test. Thank you, Tinker & Co."}),redirect:"error",signal:AbortSignal.timeout(10000)});
  }catch{await sql.unsafe("update licensing_dev.guest_lab_mail_probe set state='unknown',updated_at=clock_timestamp() where key_thumbprint=$1",[fp]);return response("MAIL_DELIVERY_UNKNOWN",503,requestId)}
  let messageId=null;
  if(result.ok){try{const j=await result.json();if(uuid(j.id))messageId=j.id}catch{}}
  const state=messageId?"accepted":result.ok?"unknown":"failed";
  await sql.unsafe("update licensing_dev.guest_lab_mail_probe set state=$2,provider_message_id=$3,last_http=$4,updated_at=clock_timestamp() where key_thumbprint=$1",[fp,state,messageId,result.status]);
  return response(messageId?"MAIL_ACCEPTED":result.ok?"MAIL_DELIVERY_UNKNOWN":result.status===401?"MAIL_KEY_REJECTED":result.status===403?"MAIL_SENDER_REJECTED":result.status===429?"MAIL_RATE_LIMITED":"MAIL_PROVIDER_REJECTED",messageId?200:503,requestId);
 }catch{return response("AUTHORITY_UNAVAILABLE",503,requestId)}finally{await sql.end({timeout:2})}
});