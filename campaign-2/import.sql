-- Run once during frozen legacy issuance, sandbox only. No writes to licensing_dev.
begin;
insert into licensing.orders(id,issuer,fp,recovery,price,amount,session,payment,license,state,legacy)
select a.id,o.issuer,g.key_thumbprint,g.recovery_hash,b.stripe_price_id,b.amount_minor,a.stripe_session_id,p.stripe_payment_id,l.id,'paid',true
from licensing_dev.guest_lab_installations g join licensing_dev.checkout_attempts a on a.id=g.attempt_id
join licensing_dev.price_bindings b on a.price_binding_id=b.id
join licensing_dev.purchases p on p.checkout_attempt_id=a.id
join licensing_dev.licenses l on l.purchase_id=p.id
join licensing.origin o on o.mode='sandbox' and o.account=b.stripe_account_id and o.product=b.stripe_product_id
where not b.livemode and b.currency='usd' and p.state='paid' and l.state='active';
insert into licensing.slots select a.license_id,a.key_thumbprint,a.slot_number,a.id,a.state='active'
from licensing_dev.activations a join licensing.orders o on o.license=a.license_id where o.legacy and a.state in ('active','retired');
commit;
