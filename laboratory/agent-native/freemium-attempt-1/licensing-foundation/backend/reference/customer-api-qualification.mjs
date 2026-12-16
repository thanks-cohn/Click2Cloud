// Owner-only sandbox test runner; never deploy permanently.
import {b64,unb64,utf8,hex,thumb,pair,signBytes,verifyLease} from "./crypto-reference.mjs";
const base="https://gkgckwnnecaeyugpyrnt.supabase.co",iss=base+"/functions/v1/licensing-v1",sku="redown-unlimited",owner="98648151-c762-49ac-ba75-7d85d6ce2eff",license="d0fbd233-ce29-4b5b-89f2-c022d0c47303",attempt="1e11726a-b0a8-483b-8568-da87395f8049";
const trust={"sandbox-es256-v1":{kty:"EC",crv:"P-256",x:"owBlhFQKH-ns9bI0XTQ2GjM7CDhQKfUUohUZ6QjtGLo",y:"4uYje7pJy9GTr9gZcAdeNkwqJqr6WCBmLmwzKU3__8E"}};
const password=()=>"Aa!7"+hex(crypto.getRandomValues(new Uint8Array(32)));
function envKey(legacy,modern,prefix){const k=Deno.env.get(legacy);if(k)return k;try{return Object.values(JSON.parse(Deno.env.get(modern)||"{}")).find(x=>typeof x==="string"&&x.startsWith(prefix))}catch{return undefined}}
export async function run(sql){
 const checks=[];let stage="preflight",token=null,rotated=false,cleanup=false,authCleanup=false;
 const keys=await Promise.all(Array.from({length:4},()=>pair()));
 const prints=await Promise.all(keys.map(k=>thumb(k.jwk)));
 const q=(s,a=[])=>sql.unsafe(s,a);
 const ok=(condition,name,actual)=>{if(!condition)throw Object.assign(Error("CHECK_FAILED:"+name),{actual:actual??null});checks.push(name)};
 const admin=envKey("SUPABASE_SERVICE_ROLE_KEY","SUPABASE_SECRET_KEYS","sb_secret_"),pub=envKey("SUPABASE_ANON_KEY","SUPABASE_PUBLISHABLE_KEYS","sb_publishable_");
 if(!admin||!pub)return {code:"AUTH_KEYS_UNAVAILABLE",checks};
 const call=async(path,key,method,body,bearer)=>{const headers={apikey:key,"content-type":"application/json"};if(bearer)headers.authorization="Bearer "+bearer;else if(key.startsWith("ey"))headers.authorization="Bearer "+key;const r=await fetch(base+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),redirect:"error",signal:AbortSignal.timeout(15000)});return {status:r.status,body:await r.json().catch(()=>({}))}};
 const api=async(operation,fields={},bearer=token)=>call("/functions/v1/licensing-v1",pub,"POST",{version:1,requestId:crypto.randomUUID(),operation,...fields},bearer);
 const expect=async(op,fields,status,code,name)=>{const r=await api(op,fields);ok(r.status===status&&r.body.code===code,name,{status:r.status,code:r.body.code});return r.body};
 let failure=null;
 try{
  const [pre]=await q("select (select count(*)::int from licensing_dev.activations where license_id=$1) activations,(select count(*)::int from licensing_dev.leases where license_id=$1) leases,(select count(*)::int from licensing_dev.challenges where license_id=$1) challenges",[license]);ok(pre.activations===0&&pre.leases===0&&pre.challenges===0,"empty fixture installations before test");
  stage="auth";const pw=password();const changed=await call("/auth/v1/admin/users/"+owner,admin,"PUT",{password:pw});ok(changed.status===200&&changed.body.id===owner,"synthetic password rotated privately",{status:changed.status});rotated=true;
  const login=await call("/auth/v1/token?grant_type=password",pub,"POST",{email:changed.body.email,password:pw});ok(login.status===200&&typeof login.body.access_token==="string","real password authentication",{status:login.status});token=login.body.access_token;
  const status=await expect("status",{sku},200,"STATUS","authenticated status read");ok(status.entitlement?.licenseId===license&&status.entitlement.state==="active"&&status.entitlement.installationLimit===3,"paid entitlement and 3-slot policy");
  await expect("checkout.status",{attemptId:attempt},200,"CHECKOUT_STATUS","own checkout lookup");
  await expect("checkout.status",{attemptId:crypto.randomUUID()},404,"CHECKOUT_UNAVAILABLE","unknown checkout denied");
  await expect("checkout.create",{sku},403,"PURCHASE_DISABLED","general purchase gate still disabled");
  await expect("status",{sku,ownerId:crypto.randomUUID()},400,"INVALID_REQUEST","caller owner override rejected");
  const act=[];
  for(let i=0;i<4;i++){
   stage="activation_"+(i+1);const k=keys[i];
   const c=await expect("challenge.create",{sku,licenseId:license,purpose:"activate",publicJwk:k.jwk},200,"CHALLENGE_CREATED","challenge "+(i+1)+" from deployed API");
   const sig=await signBytes(k.privateKey,unb64(c.signingBytes)),request={challengeId:c.challengeId,nonce:c.nonce,signature:sig,publicJwk:k.jwk};
   if(i===0){await expect("activation.complete",{...request,signature:await signBytes(keys[1].privateKey,unb64(c.signingBytes))},403,"PROOF_INVALID","wrong key proof denied");await expect("activation.complete",{...request,nonce:b64(crypto.getRandomValues(new Uint8Array(32)))},403,"PROOF_INVALID","mutated nonce denied")}
   if(i===3){await expect("activation.complete",request,409,"INSTALLATION_LIMIT","fourth installation refused by deployed API");break}
   const l=await expect("activation.complete",request,200,"LEASE_ISSUED","installation "+(i+1)+" receives signed lease");
   const expected={iss,aud:sku,env:"sandbox",license,activation:l.activationId,cnf:prints[i]};
   const claims=await verifyLease(l.lease,trust,expected,Math.floor(Date.now()/1000),k.privateKey,k.jwk);
   ok(claims&&claims.exp-claims.iat===259200&&claims.refresh_after-claims.iat===86400,"persistent pinned signer and lease policy "+(i+1));
   act.push({activation:l.activationId,claims,request,expected});
   if(i===0){const replay=await expect("activation.complete",request,200,"LEASE_ISSUED","challenge replay recovers same authorization");const r=await verifyLease(replay.lease,trust,expected,Math.floor(Date.now()/1000),k.privateKey,k.jwk);ok(r&&r.jti===claims.jti,"replay retains exact lease ID");}
  }
  stage="refresh";const c=await expect("challenge.create",{sku,licenseId:license,purpose:"refresh",publicJwk:keys[0].jwk,activationId:act[0].activation},200,"CHALLENGE_CREATED","refresh challenge");
  const refreshed=await expect("activation.refresh",{challengeId:c.challengeId,nonce:c.nonce,signature:await signBytes(keys[0].privateKey,unb64(c.signingBytes)),publicJwk:keys[0].jwk,activationId:act[0].activation},200,"LEASE_ISSUED","actual refresh issuance");
  const r=await verifyLease(refreshed.lease,trust,act[0].expected,Math.floor(Date.now()/1000),keys[0].privateKey,keys[0].jwk);ok(r&&r.jti!==act[0].claims.jti,"refresh keeps installation but creates new lease");
  stage="retirement";const retired=await expect("installation.retire",{activationId:act[0].activation},200,"INSTALLATION_RETIRED","fresh session retires installation");
  ok(new Date(retired.availableAt).getTime()>=r.exp*1000,"retirement waits through latest expiry");
  await expect("challenge.create",{sku,licenseId:license,purpose:"refresh",publicJwk:keys[0].jwk,activationId:act[0].activation},404,"INSTALLATION_UNAVAILABLE","retired installation cannot refresh");
  const listed=await expect("installations.list",{sku},200,"INSTALLATIONS","installation management read");
  ok(listed.installations.length===3&&listed.installations.filter(a=>a.state==="active").length===2&&listed.installations.filter(a=>a.state==="retired").length===1,"2 active plus 1 retired slot");
  stage="logout";const out=await call("/auth/v1/logout?scope=global",pub,"POST",{},token);ok(out.status===204||out.status===200,"session revocation accepted",{status:out.status});
  const revoked=await api("status",{sku});ok(revoked.status===401&&["AUTH_REQUIRED","SESSION_REVOKED"].includes(revoked.body.code),"revoked session refused",{status:revoked.status,code:revoked.body.code});
 }catch(e){failure={stage,detail:e.message?.startsWith("CHECK_FAILED:")?e.message:e.code??"runtime_error",actual:e.actual??null}}
 finally{
  // Delete only the temporary key-bound records of this owner-only test. No JWS leaves this harness.
  try{await sql.begin(async tx=>{
   const x=(s,a=[])=>tx.unsafe(s,a);await x("select licensing_dev.lock_owner_product($1,$2)",[owner,sku]);
   for(const fingerprint of prints){
    await x("delete from licensing_dev.leases where license_id=$1 and activation_id in (select id from licensing_dev.activations where license_id=$1 and key_thumbprint=$2)",[license,fingerprint]);
    await x("delete from licensing_dev.challenges where license_id=$1 and owner_id=$2 and key_thumbprint=$3",[license,owner,fingerprint]);
    await x("delete from licensing_dev.activations where license_id=$1 and key_thumbprint=$2",[license,fingerprint]);
   }
  });const [after]=await q("select (select count(*)::int from licensing_dev.activations where license_id=$1) activations,(select count(*)::int from licensing_dev.leases where license_id=$1) leases,(select count(*)::int from licensing_dev.challenges where license_id=$1) challenges",[license]);cleanup=after.activations===0&&after.leases===0&&after.challenges===0;}catch{}
  try{if(token)await call("/auth/v1/logout?scope=global",pub,"POST",{},token);if(rotated){const x=await call("/auth/v1/admin/users/"+owner,admin,"PUT",{password:password()});authCleanup=x.status===200}}catch{}
 }
 if(cleanup)checks.push("all temporary test installation rows removed");if(authCleanup)checks.push("synthetic password randomized again, no retained login secret");
 return {code:!failure&&cleanup&&authCleanup?"CUSTOMER_API_QUALIFIED":"CUSTOMER_API_FAILED",checks,assertions:checks.length,failure,cleanup,authCleanup};
}
