// SANDBOX ONLY. Deployment requires isolated project and Stripe endpoint secret.
// Production replacement must use a narrowly credentialed SQL connection, rate limiting and a separate keyring.
import postgres from "npm:postgres@3.4.7";
import {verifyWebhookSignature} from "./crypto-reference.mjs";
const project="gkgckwnnecaeyugpyrnt",account="acct_1NDbyyCddXlFSjNG",sku="redown-unlimited";
const vaultName="redown_lab_stripe_webhook_v1";
function reply(code:string,status:number){return Response.json({code},{status,headers:{"cache-control":"no-store","x-content-type-options":"nosniff"}})}
function id(s:unknown,prefix:string):s is string{return typeof s==="string"&&s.startsWith(prefix)&&s.length<=255&&/^[a-zA-Z0-9_]+$/.test(s)}
async function rawBody(req:Request){
 if(!req.body)throw Error("BODY_REQUIRED");const rd=req.body.getReader();const chunks:Uint8Array[]=[];let total=0;
 try{while(true){const {done,value}=await rd.read();if(done)break;total+=value.length;if(total>1048576){await rd.cancel();throw Error("BODY_TOO_LARGE")}chunks.push(value)}}finally{rd.releaseLock()}
 const bytes=new Uint8Array(total);let off=0;for(const c of chunks){bytes.set(c,off);off+=c.length}return bytes;
}
async function getStripe(key:string,path:string){
 const r=await fetch("https://api.stripe.com"+path,{headers:{authorization:"Bearer "+key,accept:"application/json"},redirect:"error",signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error("STRIPE_READ_FAILED");return await r.json();
}
Deno.serve(async req=>{
 if(req.method!=="POST")return reply("METHOD_NOT_ALLOWED",405);
 if(Deno.env.get("SUPABASE_URL")?.replace(/\/$/,"")!=="https://"+project+".supabase.co")return reply("PROJECT_MISMATCH",409);
 const h=req.headers.get("stripe-signature");if(!h||h.length>8192||!h.includes("v1="))return reply("SIGNATURE_REQUIRED",401);
 let raw;try{raw=await rawBody(req)}catch{return reply("INVALID_BODY",400)}
 const key=Deno.env.get("STRIPE_SECRET_KEY")?.trim(),db=Deno.env.get("SUPABASE_DB_URL");
 if(!key||!/^(sk|rk)_test_/.test(key)||!db)return reply("AUTHORITY_UNAVAILABLE",503);
 // Direct project connection is intentionally confined to the development-only deployment.
 const sql=postgres(db,{max:1,prepare:false,connect_timeout:5,idle_timeout:5});
 try{
  let secret=Deno.env.get("STRIPE_WEBHOOK_SECRET")?.trim();
  if(!secret){const rows=await sql.unsafe("select decrypted_secret from vault.decrypted_secrets where name=$1",[vaultName]);if(rows.length!==1)return reply("WEBHOOK_NOT_CONFIGURED",503);secret=rows[0].decrypted_secret}
  if(!await verifyWebhookSignature(raw,h,secret,Math.floor(Date.now()/1000)))return reply("SIGNATURE_INVALID",401);
  let incoming;try{incoming=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(raw))}catch{return reply("INVALID_BODY",400)}
  if(incoming.livemode!==false||!id(incoming.id,"evt_")||(incoming.account&&incoming.account!==account))return reply("ENVIRONMENT_MISMATCH",400);
  if(incoming.type!=="checkout.session.completed")return reply("EVENT_UNSUPPORTED",400);
  const a=await getStripe(key,"/v1/account");if(a.id!==account)return reply("ACCOUNT_MISMATCH",503);
  const ev=await getStripe(key,"/v1/events/"+incoming.id);
  const eo=ev.data?.object;
  if(ev.id!==incoming.id||ev.livemode!==false||ev.type!=="checkout.session.completed"||!Number.isSafeInteger(ev.created)||!id(eo?.id,"cs_test_")||eo.id!==incoming.data?.object?.id)return reply("EVENT_MISMATCH",400);
  const s=await getStripe(key,"/v1/checkout/sessions/"+eo.id);
  if(s.id!==eo.id||s.livemode!==false||s.mode!=="payment"||s.status!=="complete"||s.payment_status!=="paid"||!id(s.payment_intent,"pi_")||s.payment_intent!==eo.payment_intent||s.client_reference_id!==eo.client_reference_id||s.amount_total!==eo.amount_total||s.currency!==eo.currency)return reply("PAYMENT_NOT_VERIFIED",409);
  const [li,pi]=await Promise.all([getStripe(key,"/v1/checkout/sessions/"+s.id+"/line_items?limit=2"),getStripe(key,"/v1/payment_intents/"+s.payment_intent+"?expand%5B%5D=latest_charge")]);
  const item=li.data?.[0],c=pi.latest_charge;
  if(li.has_more!==false||li.data?.length!==1||item.quantity!==1||item.amount_total!==s.amount_total||item.currency!==s.currency||item.price?.livemode!==false||!id(item.price?.id,"price_")||!id(item.price?.product,"prod_")||pi.id!==s.payment_intent||pi.status!=="succeeded"||pi.livemode!==false||pi.amount_received!==s.amount_total||pi.currency!==s.currency||pi.customer!==s.customer||c?.paid!==true||c?.livemode!==false||c?.refunded!==false||c?.amount_refunded!==0||c?.disputed!==false)return reply("PAYMENT_NOT_VERIFIED",409);
  const [b]=await sql.unsafe("select a.id::text attempt_id,a.sku,a.owner_id::text owner_id,b.stripe_account_id,b.stripe_price_id,b.stripe_product_id,b.amount_minor::text amount_minor,b.currency from licensing_dev.checkout_attempts a join licensing_dev.price_bindings b on b.id=a.price_binding_id where a.stripe_session_id=$1",[s.id]);
  if(!b)return reply("RETRY_SESSION_UNBOUND",503);
  if(b.attempt_id!==s.client_reference_id||b.sku!==sku||b.stripe_account_id!==account||b.stripe_price_id!==item.price.id||b.stripe_product_id!==item.price.product||Number(b.amount_minor)!==s.amount_total||b.currency!==s.currency)return reply("PAYMENT_MISMATCH",409);
  const [r]=await sql.unsafe("select licensing_dev.accept_verified_paid_checkout($1,to_timestamp($2),$3,$4,$5,$6,$7,$8,$9) result",[ev.id,ev.created,account,s.id,s.payment_intent,item.price.id,item.price.product,s.amount_total,s.currency]);
  const code=r?.result?.code;
  if(["LICENSE_CREATED","EVENT_ALREADY_RECORDED","PAYMENT_ALREADY_RECORDED","DUPLICATE_PAYMENT_REVIEW","PAYMENT_CONFLICT_REVIEW","CHECKOUT_STATE_REVIEW"].includes(code))return reply(code,200);
  return reply(code==="RETRY_SESSION_UNBOUND"?code:"RECONCILIATION_REVIEW",503);
 }catch{return reply("AUTHORITY_UNAVAILABLE",503)}finally{await sql.end({timeout:2})}
});
