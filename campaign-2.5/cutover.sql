-- Sandbox only. Execute after rehearsal with legacy writers quiesced.
begin;
set local lock_timeout='3s';
lock table licensing_dev.checkout_attempts,licensing_dev.guest_lab_installations,licensing_dev.activations in share row exclusive mode;
do $$begin
 if not exists(select 1 from licensing.origin where mode='sandbox') then raise exception 'wrong origin'; end if;
 if exists(select from licensing_dev.checkout_attempts where stripe_session_id is null and state='pending') then raise exception 'unbound legacy checkout';end if;
end$$;
insert into licensing.legacy_sessions select stripe_session_id from licensing_dev.checkout_attempts where stripe_session_id is not null;
insert into licensing.legacy_installations select key_thumbprint from licensing_dev.guest_lab_installations where attempt_id is not null union select key_thumbprint from licensing_dev.activations;
-- Freeze new legacy checkout only. Historical settlement uses UPDATE.
create function licensing.guard_old() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_table_name='checkout_attempts' then raise exception 'CHECKOUT_REVIEW'; end if;
 if exists(select from licensing.orders where license=new.license_id) then raise exception 'MIGRATED_LICENSE';end if;
 return new;
end$$;
revoke execute on function licensing.guard_old() from public;
create trigger prevent_new_legacy before insert on licensing_dev.checkout_attempts for each row execute function licensing.guard_old();
create trigger prevent_split_slots before insert on licensing_dev.activations for each row execute function licensing.guard_old();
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
