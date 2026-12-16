// Development-only customer API. Restricted to the synthetic account; never ship as production.
// Runtime DB credential and Vault use are sandbox-only. No anonymous access or public SQL RPC.
import postgres from "npm:postgres@3.4.7";
import {b64,unb64,utf8,sha,hex,publicJwk,thumb,proofBytes,verifyProof,issueLease} from "./crypto-reference.mjs";
const project="gkgckwnnecaeyugpyrnt",base="https://"+project+".supabase.co",iss=base+"/functions/v1/licensing-v1",sku="redown-unlimited",fixture="98648151-c762-49ac-ba75-7d85d6ce2eff",signerName="redown_lab_es256_signer_v1";
const uuid=(x:unknown):x is string=>typeof x==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(x);
const sec=(x:unknown)=>Math.floor(new Date(x as string).getTime()/1000);
const fail=(code:string,status:number)=>Object.assign(Error(code),{status});
function reply(code:string,status:number,requestId:string,extra:Record<string,unknown>={}){return Response.json({version:1,code,requestId,...extra},{status,headers:{"cache-control":"no-store","x-content-type-options":"nosniff"}})}
function publicKey(){const old=Deno.env.get("SUPABASE_ANON_KEY");if(old)return old;try{return Object.values(JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS")||"{}")).find(x=>typeof x==="string"&&x.startsWith("sb_publishable_")) as string|undefined}catch{return undefined}}
async function readJson(req:Request){
 if(!req.body)throw fail("INVALID_REQUEST",400);const reader=req.body.getReader();let size=0;const chunks:Uint8Array[]=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>16384){await reader.cancel();throw fail("INVALID_REQUEST",400)}chunks.push(value)}}finally{reader.releaseLock()}
 const all=new Uint8Array(size);let at=0;for(const c of chunks){all.set(c,at);at+=c.length}
 try{return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(all))}catch{throw fail("INVALID_REQUEST",400)}
}
const methods:Record<string,string[]>={
 "status":["sku"],"checkout.create":["sku"],"checkout.status":["attemptId"],"installations.list":["sku"],"installation.retire":["activationId"],
 "challenge.create":["sku","licenseId","purpose","publicJwk","activationId"],"activation.complete":["challengeId","nonce","signature","publicJwk"],"activation.refresh":["challengeId","nonce","signature","publicJwk","activationId"]
};
const errors:Record<string,number>={INVALID_REQUEST:400,AUTH_REQUIRED:401,SESSION_REVOKED:401,LAB_ACCOUNT_REQUIRED:403,REAUTH_REQUIRED:403,LICENSE_UNAVAILABLE:409,INSTALLATION_UNAVAILABLE:404,INSTALLATION_LIMIT:409,INSTALLATION_RETIRED:409,ACTIVATION_REQUIRED:409,PROOF_INVALID:403,CHALLENGE_EXPIRED:409,REPLAY_UNAVAILABLE:409,LEASE_UNAVAILABLE:409,PURCHASE_DISABLED:403,RATE_LIMITED:429,CHECKOUT_UNAVAILABLE:404,SIGNER_UNAVAILABLE:503};
Deno.serve(async req=>{
 let requestId=crypto.randomUUID();
 if(req.method!=="POST")return reply("METHOD_NOT_ALLOWED",405,requestId);
 if(Deno.env.get("SUPABASE_URL")?.replace(/\/$/,"")!==base)return reply("PROJECT_MISMATCH",409,requestId);
 const token=req.headers.get("authorization")?.match(/^Bearer ([A-Za-z0-9_.-]+)$/i)?.[1];
 if(!token||token.length>8192)return reply("AUTH_REQUIRED",401,requestId);
 const pub=publicKey(),db=Deno.env.get("SUPABASE_DB_URL");if(!pub||!db)return reply("AUTHORITY_UNAVAILABLE",503,requestId);
 let user,claims;
 try{
  const r=await fetch(base+"/auth/v1/user",{headers:{apikey:pub,authorization:"Bearer "+token},redirect:"error",signal:AbortSignal.timeout(8000)});
  if(r.status===401||r.status===403)return reply("AUTH_REQUIRED",401,requestId);if(!r.ok)return reply("AUTHORITY_UNAVAILABLE",503,requestId);
  user=await r.json();
  // Decode only after Auth has verified the very same access token.
  claims=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(unb64(token.split(".")[1])));
 }catch{return reply("AUTHORITY_UNAVAILABLE",503,requestId)}
 if(user.id!==fixture||user.app_metadata?.licensing_lab!=="customer_001"||!user.email_confirmed_at)return reply("LAB_ACCOUNT_REQUIRED",403,requestId);
 if(claims.sub!==user.id||!uuid(claims.session_id))return reply("AUTH_REQUIRED",401,requestId);
 const owner=user.id;
 let body;
 try{body=await readJson(req);if(!body||Array.isArray(body)||body.version!==1||!uuid(body.requestId)||typeof body.operation!=="string"||!Object.hasOwn(methods,body.operation))throw fail("INVALID_REQUEST",400);requestId=body.requestId;const allowed=new Set(["version","requestId","operation",...methods[body.operation]]);if(Object.keys(body).some(x=>!allowed.has(x)))throw fail("INVALID_REQUEST",400)}
 catch{return reply("INVALID_REQUEST",400,requestId)}
 const sql=postgres(db,{max:1,prepare:false,connect_timeout:5,idle_timeout:5});
 try{
  const result=await sql.begin(async tx=>{
   const q=(s:string,a:unknown[]=[])=>tx.unsafe(s,a);
   await q("set local statement_timeout='8s'");await q("set local lock_timeout='5s'");
   const [session]=await q("select created_at from auth.sessions where id=$1 and user_id=$2 and (not_after is null or not_after>clock_timestamp())",[claims.session_id,owner]);
   if(!session)throw fail("SESSION_REVOKED",401);
   const operation=body.operation;
   if(["status","checkout.create","installations.list","challenge.create"].includes(operation)&&body.sku!==sku)throw fail("INVALID_REQUEST",400);
   if(operation==="checkout.create")throw fail("PURCHASE_DISABLED",403);
   if(operation==="checkout.status"){
    if(!uuid(body.attemptId))throw fail("INVALID_REQUEST",400);
    const [a]=await q("select id,state,policy_version from licensing_dev.checkout_attempts where id=$1 and owner_id=$2",[body.attemptId,owner]);if(!a)throw fail("CHECKOUT_UNAVAILABLE",404);return {code:"CHECKOUT_STATUS",attempt:a};
   }
   await q("select licensing_dev.lock_owner_product($1,$2)",[owner,sku]);
   const [license]=await q("select l.id,l.state,l.generation::text,l.policy_version,p.state purchase_state,pol.installation_limit,pol.refresh_hours,pol.lease_hours from licensing_dev.licenses l join licensing_dev.purchases p on p.id=l.purchase_id join licensing_dev.premium_policies pol on pol.sku=l.sku and pol.version=l.policy_version where l.owner_id=$1 and l.sku=$2 order by l.created_at desc limit 1",[owner,sku]);
   if(operation==="status"||operation==="installations.list"){
    await q("select licensing_dev.release_expired_retired($1,$2)",[owner,sku]);
    const installations=await q("select a.id,a.slot_number,a.state,a.created_at,a.retired_at,(select max(expires_at) from licensing_dev.leases where activation_id=a.id) available_at from licensing_dev.activations a join licensing_dev.licenses l on l.id=a.license_id where l.owner_id=$1 and l.sku=$2 order by a.created_at",[owner,sku]);
    return {code:operation==="status"?"STATUS":"INSTALLATIONS",entitlement:license?{licenseId:license.id,state:license.state,purchaseState:license.purchase_state,policyVersion:license.policy_version,installationLimit:license.installation_limit,refreshHours:license.refresh_hours,leaseHours:license.lease_hours}:null,installations};
   }
   if(operation==="installation.retire"){
    if(!uuid(body.activationId))throw fail("INVALID_REQUEST",400);
    // Lab: require a session created by a fresh interactive password login in the last 10 minutes.
    if(Date.now()-new Date(session.created_at).getTime()>600000)throw fail("REAUTH_REQUIRED",403);
    const [ret]=await q("select licensing_dev.retire_verified_installation($1,$2) available_at",[owner,body.activationId]);return {code:"INSTALLATION_RETIRED",availableAt:ret.available_at};
   }
   if(!license||license.state!=="active"||license.purchase_state!=="paid")throw fail("LICENSE_UNAVAILABLE",409);
   if(operation==="challenge.create"){
    if(body.licenseId!==license.id||!["activate","refresh"].includes(body.purpose))throw fail("PROOF_INVALID",403);
    if(body.purpose==="activate"&&body.activationId!==undefined&&body.activationId!==null)throw fail("INVALID_REQUEST",400);
    let jwk;try{jwk=publicJwk(body.publicJwk)}catch{throw fail("PROOF_INVALID",403)}
    const fingerprint=await thumb(jwk);let activation=null;
    if(body.purpose==="refresh"){
     if(!uuid(body.activationId))throw fail("INVALID_REQUEST",400);
     const [a]=await q("select id,public_jwk,key_thumbprint,state from licensing_dev.activations where id=$1 and license_id=$2",[body.activationId,license.id]);
     if(!a||a.state!=="active"||a.key_thumbprint!==fingerprint)throw fail("INSTALLATION_UNAVAILABLE",404);activation=a.id;
    }
    const [rate]=await q("select count(*)::int n from licensing_dev.challenges where owner_id=$1 and created_at>clock_timestamp()-interval '5 minutes'",[owner]);
    if(rate.n>=20)throw fail("RATE_LIMITED",429);
    const challenge=crypto.randomUUID(),nonce=b64(crypto.getRandomValues(new Uint8Array(32))),digest=hex(await sha(utf8(nonce)));
    const [c]=await q("insert into licensing_dev.challenges(id,license_id,owner_id,sku,activation_id,key_thumbprint,operation,nonce_hash,expires_at) values($1,$2,$3,$4,$5,$6,$7,decode($8,'hex'),date_trunc('second',clock_timestamp())+interval '240 seconds') returning expires_at",[challenge,license.id,owner,sku,activation,fingerprint,body.purpose,digest]);
    const proof={owner,license:license.id,sku,operation:body.purpose,challenge,activation,thumbprint:fingerprint,nonce,exp:sec(c.expires_at)};
    return {code:"CHALLENGE_CREATED",challengeId:challenge,nonce,expiresAt:c.expires_at,proof,signingBytes:b64(proofBytes(proof))};
   }
   if(!["activation.complete","activation.refresh"].includes(operation)||!uuid(body.challengeId)||typeof body.nonce!=="string"||typeof body.signature!=="string")throw fail("INVALID_REQUEST",400);
   const [c]=await q("select id,license_id,activation_id,key_thumbprint,operation,expires_at,encode(nonce_hash,'hex') nonce_hash from licensing_dev.challenges where id=$1 and owner_id=$2 and license_id=$3",[body.challengeId,owner,license.id]);
   if(!c||c.operation!==(operation==="activation.complete"?"activate":"refresh")||(operation==="activation.refresh"&&body.activationId!==c.activation_id))throw fail("PROOF_INVALID",403);
   let jwk;try{jwk=publicJwk(body.publicJwk)}catch{throw fail("PROOF_INVALID",403)}
   const h=hex(await sha(utf8(body.nonce)));const proof={owner,license:license.id,sku,operation:c.operation,challenge:c.id,activation:c.activation_id,thumbprint:c.key_thumbprint,nonce:body.nonce,exp:sec(c.expires_at)};
   if(h!==c.nonce_hash||!await verifyProof(proof,jwk,body.signature,Math.floor(Date.now()/1000)))throw fail("PROOF_INVALID",403);
   const keys=await q("select decrypted_secret from vault.decrypted_secrets where name=$1",[signerName]);if(keys.length!==1)throw fail("SIGNER_UNAVAILABLE",503);
   const signer=JSON.parse(keys[0].decrypted_secret);if(signer.kid!=="sandbox-es256-v1")throw fail("SIGNER_UNAVAILABLE",503);
   const privateKey=await crypto.subtle.importKey("pkcs8",unb64(signer.pkcs8),{name:"ECDSA",namedCurve:"P-256"},false,["sign"]);
   const [l]=await q("select * from licensing_dev.reserve_verified_lease($1,$2,$3,decode($4,'hex'),$5,($6::text)::jsonb,$7)",[owner,license.id,c.id,h,c.key_thumbprint,JSON.stringify(jwk),signer.kid]);
   const leaseClaims={v:1,iss,aud:sku,env:"sandbox",jti:l.id,license:license.id,activation:l.activation_id,cnf:c.key_thumbprint,generation:Number(l.generation),policy_version:Number(l.policy_version),iat:sec(l.issued_at),refresh_after:sec(l.refresh_after),exp:sec(l.expires_at),kid:signer.kid};
   const lease=await issueLease(leaseClaims,privateKey,signer.kid);
   const [f]=await q("select * from licensing_dev.finalize_verified_lease($1,$2)",[owner,l.id]);if(f.state!=="signed"||f.id!==l.id)throw fail("LEASE_UNAVAILABLE",409);
   return {code:"LEASE_ISSUED",activationId:l.activation_id,lease,refreshAfter:l.refresh_after,expiresAt:l.expires_at};
  });
  // Return signed bytes only once the reservation/finalization transaction has committed.
  const {code,...extra}=result;return reply(code,200,requestId,extra);
 }catch(e){const code=typeof e.message==="string"&&Object.hasOwn(errors,e.message)?e.message:"AUTHORITY_UNAVAILABLE";return reply(code,errors[code]??503,requestId)}finally{await sql.end({timeout:2})}
});
