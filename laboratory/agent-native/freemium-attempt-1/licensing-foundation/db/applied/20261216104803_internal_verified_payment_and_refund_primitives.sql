-- Payment evidence is accepted ONLY from a trusted, separately verified Stripe adapter.
-- No browser/API grants. Never call these primitives with raw webhook or client claims.
alter table licensing_dev.checkout_attempts add column prior_enrollment_anchor_utc timestamptz;
alter table licensing_dev.checkout_attempts add constraint checkout_anchor_past check(prior_enrollment_anchor_utc is null or prior_enrollment_anchor_utc<=created_at);
create function licensing_dev.protect_price_binding() returns trigger
 language plpgsql security invoker set search_path=pg_catalog as $$
 begin
 if (new.id,new.sku,new.stripe_account_id,new.stripe_product_id,new.stripe_price_id,new.amount_minor,new.currency,new.livemode,new.policy_version)
 is distinct from (old.id,old.sku,old.stripe_account_id,old.stripe_product_id,old.stripe_price_id,old.amount_minor,old.currency,old.livemode,old.policy_version)
 then raise exception 'PRICE_BINDING_IMMUTABLE'; end if; return new;
 end $$;
create trigger price_binding_immutable before update on licensing_dev.price_bindings for each row execute function licensing_dev.protect_price_binding();
-- Reserve first, use attempt UUID as Stripe idempotency key, then attach verified session.
-- Unknown create response MUST be recovered with the same idempotency key, never new checkout.
create function licensing_dev.reserve_verified_checkout(p_owner uuid,p_sku text,p_price uuid,p_anchor timestamptz)
returns licensing_dev.checkout_attempts language plpgsql security invoker set search_path=pg_catalog as $$
declare a licensing_dev.checkout_attempts%rowtype; b licensing_dev.price_bindings%rowtype; product licensing_dev.products%rowtype;
begin
 if p_owner is null or p_sku is null or p_price is null then raise exception 'CHECKOUT_INVALID';end if;
 perform licensing_dev.lock_owner_product(p_owner,p_sku);
 if exists(select 1 from licensing_dev.licenses where owner_id=p_owner and sku=p_sku and state in ('active','suspended','review')) then raise exception 'ENTITLEMENT_EXISTS';end if;
 select * into a from licensing_dev.checkout_attempts where owner_id=p_owner and sku=p_sku and state='pending';
 if found then return a;end if;
 select * into product from licensing_dev.products where sku=p_sku for share;
 if not found or not product.purchase_enabled then raise exception 'PURCHASE_DISABLED';end if;
 select * into b from licensing_dev.price_bindings where id=p_price and sku=p_sku and enabled for share;
 if not found or b.policy_version<>product.current_policy_version then raise exception 'PRICE_UNAVAILABLE';end if;
 insert into licensing_dev.checkout_attempts(owner_id,sku,price_binding_id,policy_version,state,prior_enrollment_anchor_utc)
 values(p_owner,p_sku,b.id,b.policy_version,'pending',p_anchor) returning * into a;
 return a;
end $$;
create function licensing_dev.bind_verified_checkout_session(p_owner uuid,p_attempt uuid,p_session text)
returns licensing_dev.checkout_attempts language plpgsql security invoker set search_path=pg_catalog as $$
declare a licensing_dev.checkout_attempts%rowtype;
begin
 if p_session is null or length(p_session) not between 1 and 255 then raise exception 'SESSION_INVALID';end if;
 select * into a from licensing_dev.checkout_attempts where id=p_attempt and owner_id=p_owner;
 if not found then raise exception 'CHECKOUT_UNAVAILABLE';end if;
 perform licensing_dev.lock_owner_product(p_owner,a.sku);
 select * into strict a from licensing_dev.checkout_attempts where id=p_attempt for update;
 if a.stripe_session_id=p_session then return a;end if;
 if a.state<>'pending' or a.stripe_session_id is not null then raise exception 'CHECKOUT_CONFLICT';end if;
 update licensing_dev.checkout_attempts set stripe_session_id=p_session,updated_at=clock_timestamp() where id=a.id returning * into a;return a;
end $$;
-- Call only after raw signature + authoritative Stripe paid state and matched line-item
-- quantity=1, mode=payment, account, session, payment, product, currency and amount.
-- If webhook arrives before session binding, return RETRY_SESSION_UNBOUND without claiming event.
create function licensing_dev.accept_verified_paid_checkout(p_event text,p_event_at timestamptz,p_account text,
 p_session text,p_payment text,p_price text,p_product text,p_amount bigint,p_currency text)
returns jsonb language plpgsql security invoker set search_path=pg_catalog as $$
declare a licensing_dev.checkout_attempts%rowtype; b licensing_dev.price_bindings%rowtype; prior licensing_dev.purchases%rowtype;
 pur licensing_dev.purchases%rowtype; l licensing_dev.licenses%rowtype; n integer; result_code text;
begin
 if p_account is distinct from 'acct_1NDbyyCddXlFSjNG' or p_event is null or p_event_at is null or p_session is null or p_payment is null or p_price is null or p_product is null or p_amount is null or p_currency is null
 or length(p_event)>255 or length(p_payment)>255 then raise exception 'PAYMENT_EVIDENCE_INVALID';end if;
 select * into a from licensing_dev.checkout_attempts where stripe_session_id=p_session;
 if not found then return jsonb_build_object('code','RETRY_SESSION_UNBOUND');end if;
 perform licensing_dev.lock_owner_product(a.owner_id,a.sku);
 select * into strict a from licensing_dev.checkout_attempts where id=a.id for update;
 select * into strict b from licensing_dev.price_bindings where id=a.price_binding_id;
 if (b.stripe_account_id,b.stripe_price_id,b.stripe_product_id,b.amount_minor,b.currency) is distinct from (p_account,p_price,p_product,p_amount,p_currency) then
 return jsonb_build_object('code','PAYMENT_MISMATCH');end if;
 insert into licensing_dev.webhook_events(stripe_account_id,stripe_event_id,event_type,event_created_at,state)
 values(p_account,p_event,'verified_paid_checkout',p_event_at,'received') on conflict do nothing;
 get diagnostics n=row_count;
 if n=0 then return jsonb_build_object('code','EVENT_ALREADY_RECORDED');end if;
 select * into prior from licensing_dev.purchases where stripe_account_id=p_account and (stripe_payment_id=p_payment or stripe_session_id=p_session) limit 1;
 if found then
  if prior.stripe_payment_id=p_payment and prior.stripe_session_id=p_session and prior.checkout_attempt_id=a.id then result_code:='PAYMENT_ALREADY_RECORDED';
  else result_code:='PAYMENT_CONFLICT_REVIEW';end if;
 elsif a.state not in ('pending','paid') then
  -- A paid event on an expired or otherwise terminal local attempt is preserved for owner review.
  result_code:='CHECKOUT_STATE_REVIEW';
  insert into licensing_dev.purchases(checkout_attempt_id,owner_id,sku,stripe_account_id,stripe_payment_id,stripe_session_id,amount_minor,currency,state,policy_version,prior_enrollment_anchor_utc)
  values(a.id,a.owner_id,a.sku,p_account,p_payment,p_session,p_amount,p_currency,'review',a.policy_version,a.prior_enrollment_anchor_utc);
 else
  if exists(select 1 from licensing_dev.licenses where owner_id=a.owner_id and sku=a.sku and state in ('active','suspended','review')) then
   result_code:='DUPLICATE_PAYMENT_REVIEW';
  else result_code:='LICENSE_CREATED';end if;
  insert into licensing_dev.purchases(checkout_attempt_id,owner_id,sku,stripe_account_id,stripe_payment_id,stripe_session_id,amount_minor,currency,state,policy_version,prior_enrollment_anchor_utc)
  values(a.id,a.owner_id,a.sku,p_account,p_payment,p_session,p_amount,p_currency,case when result_code='LICENSE_CREATED' then 'paid' else 'review' end,a.policy_version,a.prior_enrollment_anchor_utc) returning * into pur;
  if result_code='LICENSE_CREATED' then
   insert into licensing_dev.licenses(owner_id,sku,purchase_id,state,policy_version) values(a.owner_id,a.sku,pur.id,'active',a.policy_version) returning * into l;
  end if;
  update licensing_dev.checkout_attempts set state=case when result_code='LICENSE_CREATED' then 'paid' else 'review' end,updated_at=clock_timestamp() where id=a.id;
 end if;
 update licensing_dev.webhook_events set state=case when result_code in ('LICENSE_CREATED','PAYMENT_ALREADY_RECORDED') then 'processed' else 'review' end,processed_at=clock_timestamp() where stripe_account_id=p_account and stripe_event_id=p_event;
 return jsonb_build_object('code',result_code,'license_id',l.id);
end $$;
-- Caller MUST reconcile current Stripe full refund, not just a historical event.
-- Never automatically re-enable a revoked license; preserve anchor for client transition.
create function licensing_dev.apply_verified_full_refund(p_event text,p_event_at timestamptz,p_account text,p_payment text)
returns jsonb language plpgsql security invoker set search_path=pg_catalog as $$
declare pur licensing_dev.purchases%rowtype; l licensing_dev.licenses%rowtype; n integer;
begin
 if p_account is distinct from 'acct_1NDbyyCddXlFSjNG' or p_event is null or p_event_at is null or p_payment is null then raise exception 'PAYMENT_EVIDENCE_INVALID';end if;
 select * into pur from licensing_dev.purchases where stripe_account_id=p_account and stripe_payment_id=p_payment;
 if not found then return jsonb_build_object('code','RETRY_PAYMENT_UNKNOWN');end if;
 perform licensing_dev.lock_owner_product(pur.owner_id,pur.sku);
 select * into strict pur from licensing_dev.purchases where id=pur.id for update;
 insert into licensing_dev.webhook_events(stripe_account_id,stripe_event_id,event_type,event_created_at,state)
 values(p_account,p_event,'verified_full_refund',p_event_at,'received') on conflict do nothing;
 get diagnostics n=row_count;
 if n=0 then return jsonb_build_object('code','EVENT_ALREADY_RECORDED');end if;
 update licensing_dev.purchases set state='refunded',updated_at=clock_timestamp() where id=pur.id;
 select * into l from licensing_dev.licenses where purchase_id=pur.id for update;
 if found then
  if l.state<>'revoked' then update licensing_dev.licenses set state='revoked',generation=generation+1,updated_at=clock_timestamp() where id=l.id;end if;
  update licensing_dev.activations set state='retired',retired_at=clock_timestamp() where license_id=l.id and state='active';
  perform licensing_dev.release_expired_retired(pur.owner_id,pur.sku);
 end if;
 update licensing_dev.webhook_events set state='processed',processed_at=clock_timestamp() where stripe_account_id=p_account and stripe_event_id=p_event;
 return jsonb_build_object('code','FULL_REFUND_RECORDED','renewal_anchor_known',pur.prior_enrollment_anchor_utc is not null);
end $$;
revoke all on all functions in schema licensing_dev from public,anon,authenticated,service_role;

