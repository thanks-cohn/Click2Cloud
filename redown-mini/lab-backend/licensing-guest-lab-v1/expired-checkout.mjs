// Only Stripe's authoritative terminal unpaid state permits a replacement.
export function expiredUnpaid(s,attempt,session,pi=null){
 if(!s||s.id!==session||!/^cs_test_[A-Za-z0-9]+$/.test(s.id)||s.livemode!==false||s.mode!=='payment'||s.client_reference_id!==attempt||s.metadata?.purpose!=='redown_guest_lab'||s.amount_total!==699||s.currency!=='usd'||s.status!=='expired'||s.payment_status!=='unpaid'||s.after_expiration!==null)return false;
 if(s.payment_intent===null)return true;
 return typeof s.payment_intent==='string'&&/^pi_[A-Za-z0-9]+$/.test(s.payment_intent)&&pi?.id===s.payment_intent&&pi.livemode===false&&pi.status==='canceled'&&pi.amount_received===0&&pi.currency==='usd'&&pi.amount===699;
}

// Called in a transaction. Lock order matches checkout and webhook settlement;
// retain the old attempt, never repurpose the old Stripe idempotency key.
export async function replaceExpired(q,{fp,recoveryHash,owner,attempt,session,sku,account,price,product}){
 const [g]=await q("select owner_id,attempt_id from licensing_dev.guest_lab_installations where key_thumbprint=$1 and recovery_hash=$2 for update",[fp,recoveryHash]);
 if(!g||g.owner_id!==owner)return {code:'RECOVERY_BINDING_MISMATCH'};
 await q("select licensing_dev.lock_owner_product($1,$2)",[owner,sku]);
 if(g.attempt_id!==attempt)return {code:'PAYMENT_PROCESSING'};
 const [a]=await q("select id,state,stripe_session_id,price_binding_id,policy_version,prior_enrollment_anchor_utc from licensing_dev.checkout_attempts where id=$1 and owner_id=$2 and sku=$3 for update",[attempt,owner,sku]);
 if(!a||a.state!=='pending'||a.stripe_session_id!==session)return {code:'PAYMENT_PROCESSING'};
 // Prior contradictory purchase evidence blocks replacement, not an invitation to charge again.
 const [p]=await q("select 1 from licensing_dev.purchases where owner_id=$1 and sku=$2 limit 1",[owner,sku]);
 const [l]=await q("select 1 from licensing_dev.licenses where owner_id=$1 and sku=$2 limit 1",[owner,sku]);
 if(p||l)return {code:'CHECKOUT_REVIEW'};
 const [b]=await q("select b.id,b.policy_version from licensing_dev.price_bindings b join licensing_dev.products p on p.sku=b.sku where b.id=$1 and b.sku=$2 and b.stripe_account_id=$3 and b.stripe_price_id=$4 and b.stripe_product_id=$5 and b.amount_minor=699 and b.currency='usd' and not b.livemode and not b.enabled and not p.purchase_enabled and b.policy_version=p.current_policy_version and b.policy_version=1",[a.price_binding_id,sku,account,price,product]);
 if(!b||b.policy_version!==a.policy_version)return {code:'PURCHASE_DISABLED'};
 await q("update licensing_dev.checkout_attempts set state='expired',updated_at=clock_timestamp() where id=$1",[attempt]);
 const [next]=await q("insert into licensing_dev.checkout_attempts(owner_id,sku,price_binding_id,policy_version,state,prior_enrollment_anchor_utc) values($1,$2,$3,$4,'pending',$5) returning id",[owner,sku,b.id,b.policy_version,a.prior_enrollment_anchor_utc]);
 await q("update licensing_dev.guest_lab_installations set attempt_id=$2 where key_thumbprint=$1",[fp,next.id]);
 return {code:'REPLACED',attempt:next.id};
}
