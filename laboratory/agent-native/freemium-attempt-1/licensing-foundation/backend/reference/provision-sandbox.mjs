// Owner-only sandbox provisioning; never deploy as customer endpoint.
import {b64,unb64,utf8,publicJwk,thumb,signBytes} from "./crypto-reference.mjs";
const endpoint="https://gkgckwnnecaeyugpyrnt.supabase.co/functions/v1/stripe-licensing-webhook-v1";
const account="acct_1NDbyyCddXlFSjNG",signerName="redown_lab_es256_signer_v1",webhookName="redown_lab_stripe_webhook_v1";
export async function provision(sql,key){
 const results={signer:null,webhook:null};
 async function stored(name){const r=await sql.unsafe("select decrypted_secret from vault.decrypted_secrets where name=$1",[name]);if(r.length>1)throw Error("VAULT_DUPLICATE");return r[0]?.decrypted_secret}
 async function save(name,value,description){await sql.unsafe("select vault.create_secret($1,$2,$3)",[value,name,description])}
 let encoded=await stored(signerName);
 if(!encoded){
  const pair=await crypto.subtle.generateKey({name:"ECDSA",namedCurve:"P-256"},true,["sign","verify"]);
  const jwk=publicJwk(await crypto.subtle.exportKey("jwk",pair.publicKey));
  const pkcs8=b64(await crypto.subtle.exportKey("pkcs8",pair.privateKey));
  encoded=JSON.stringify({kid:"sandbox-es256-v1",jwk,pkcs8});
  await save(signerName,encoded,"ReDown sandbox-only ES256 private signer; never export into client or production");
 }
 // Re-read stored secret instead of using generated in-memory key.
 const s=JSON.parse(await stored(signerName));
 const priv=await crypto.subtle.importKey("pkcs8",unb64(s.pkcs8),{name:"ECDSA",namedCurve:"P-256"},false,["sign"]);
 const pub=await crypto.subtle.importKey("jwk",publicJwk(s.jwk),{name:"ECDSA",namedCurve:"P-256"},false,["verify"]);
 const message=crypto.getRandomValues(new Uint8Array(32));
 const signature=unb64(await signBytes(priv,message));
 if(priv.extractable||!await crypto.subtle.verify({name:"ECDSA",hash:"SHA-256"},pub,signature,message))throw Error("SIGNER_VERIFY_FAILED");
 results.signer={code:"PERSISTENT_SIGNER_VERIFIED",kid:s.kid,jwk:s.jwk,thumbprint:await thumb(s.jwk)};
 if(!key||!/^(sk|rk)_test_/.test(key)){results.webhook={code:"TEST_STRIPE_KEY_REQUIRED"};return results}
 const get=async path=>{const r=await fetch("https://api.stripe.com"+path,{headers:{authorization:"Bearer "+key},redirect:"error",signal:AbortSignal.timeout(10000)});return {status:r.status,data:await r.json()}};
 const a=await get("/v1/account"),b=await get("/v1/balance");
 if(a.status!==200||a.data.id!==account||b.status!==200||b.data.livemode!==false){results.webhook={code:"ACCOUNT_OR_MODE_MISMATCH"};return results}
 const list=await get("/v1/webhook_endpoints?limit=100");
 if(list.status!==200){results.webhook={code:"WEBHOOK_LIST_PERMISSION_REQUIRED",stripe_status:list.status};return results}
 if(list.data.has_more){results.webhook={code:"WEBHOOK_LIST_INCOMPLETE"};return results}
 const prior=list.data.data?.filter(x=>x.url===endpoint);
 if(prior?.length){results.webhook={code:"EXISTING_ENDPOINT_REVIEW",endpoint_ids:prior.map(x=>x.id),vault_secret_exists:!!await stored(webhookName)};return results}
 if(await stored(webhookName)){results.webhook={code:"EXISTING_SECRET_REVIEW"};return results}
 const form=new URLSearchParams({url:endpoint,"enabled_events[0]":"checkout.session.completed",description:"ReDown sandbox licensing qualification","metadata[purpose]":"redown_licensing_lab"});
 const response=await fetch("https://api.stripe.com/v1/webhook_endpoints",{method:"POST",headers:{authorization:"Bearer "+key,"content-type":"application/x-www-form-urlencoded","idempotency-key":"redown-lab-webhook-v1"},body:form,redirect:"error",signal:AbortSignal.timeout(12000)});
 const w=await response.json();
 if(!response.ok){results.webhook={code:"WEBHOOK_CREATE_REJECTED",stripe_status:response.status,stripe_code:typeof w.error?.code==="string"?w.error.code:null};return results}
 if(w.livemode!==false||w.url!==endpoint||typeof w.id!=="string"||!w.id.startsWith("we_")||typeof w.secret!=="string"||!w.secret.startsWith("whsec_")){results.webhook={code:"WEBHOOK_CREATION_REVIEW",endpoint_id:w.id??null};return results}
 try{await save(webhookName,w.secret,"ReDown sandbox Checkout webhook signing secret");}catch{results.webhook={code:"ENDPOINT_CREATED_SECRET_STORAGE_FAILED",endpoint_id:w.id};return results}
 results.webhook={code:"WEBHOOK_REGISTERED_SECRET_STORED",endpoint_id:w.id,livemode:false,events:w.enabled_events,secret_readback:!!await stored(webhookName)};
 return results;
}
