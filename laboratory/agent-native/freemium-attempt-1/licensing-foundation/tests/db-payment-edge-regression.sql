-- Owner-only payment edge-case fixtures; no external Stripe calls or persistent changes.
do $test$
declare
 a licensing_dev.checkout_attempts%rowtype; b licensing_dev.checkout_attempts%rowtype; c licensing_dev.checkout_attempts%rowtype;
 o1 uuid:=gen_random_uuid(); o2 uuid:=gen_random_uuid(); o3 uuid:=gen_random_uuid();
 suffix text:=gen_random_uuid()::text; acct constant text:='acct_1NDbyyCddXlFSjNG';
 sku constant text:='redown-unlimited'; price_id uuid; price_text text; product_text text; r jsonb;
begin
 begin
  select id,stripe_price_id,stripe_product_id into strict price_id,price_text,product_text from licensing_dev.price_bindings where stripe_price_id='price_1UnGhNCddXlFSjNGJACh9nj0';
  if (select purchase_enabled from licensing_dev.products where products.sku='redown-unlimited') then raise exception 'TEST_EXPECT_DISABLED';end if;
  begin perform licensing_dev.reserve_verified_checkout('98648151-c762-49ac-ba75-7d85d6ce2eff',sku,price_id,null);raise exception 'TEST_ACTIVE_REPURCHASE';exception when raise_exception then if sqlerrm<>'ENTITLEMENT_EXISTS' then raise;end if;end;
  update licensing_dev.products set purchase_enabled=true where products.sku='redown-unlimited';
  begin perform licensing_dev.reserve_verified_checkout(o1,sku,price_id,null);raise exception 'TEST_DISABLED_PRICE';exception when raise_exception then if sqlerrm<>'PRICE_UNAVAILABLE' then raise;end if;end;
  update licensing_dev.price_bindings set enabled=true where id=price_id;
  a:=licensing_dev.reserve_verified_checkout(o1,sku,price_id,null);
  update licensing_dev.products set purchase_enabled=false where products.sku='redown-unlimited';
  -- Existing pending attempt is deliberately returned even with disabled gate: adapter MUST separately deny new Stripe session creation.
  if (licensing_dev.reserve_verified_checkout(o1,sku,price_id,null)).id<>a.id then raise exception 'TEST_PENDING_RECOVERY';end if;
  begin perform licensing_dev.reserve_verified_checkout(o2,sku,price_id,null);raise exception 'TEST_DISABLED_NEW';exception when raise_exception then if sqlerrm<>'PURCHASE_DISABLED' then raise;end if;end;
  begin perform licensing_dev.bind_verified_checkout_session(o2,a.id,'fixture_cs_'||suffix);raise exception 'TEST_FOREIGN_BIND';exception when raise_exception then if sqlerrm<>'CHECKOUT_UNAVAILABLE' then raise;end if;end;
  a:=licensing_dev.bind_verified_checkout_session(o1,a.id,'fixture_cs_'||suffix);
  if (licensing_dev.bind_verified_checkout_session(o1,a.id,a.stripe_session_id)).id<>a.id then raise exception 'TEST_BIND_RETRY';end if;
  begin perform licensing_dev.bind_verified_checkout_session(o1,a.id,'fixture_other_'||suffix);raise exception 'TEST_REBIND';exception when raise_exception then if sqlerrm<>'CHECKOUT_CONFLICT' then raise;end if;end;
  begin perform licensing_dev.accept_verified_paid_checkout('fixture_wrong_account_'||suffix,clock_timestamp(),'acct_wrong',a.stripe_session_id,'fixture_pi_'||suffix,price_text,product_text,699,'usd');raise exception 'TEST_WRONG_ACCOUNT';exception when raise_exception then if sqlerrm<>'PAYMENT_EVIDENCE_INVALID' then raise;end if;end;
  r:=licensing_dev.accept_verified_paid_checkout('fixture_evt_'||suffix,clock_timestamp(),acct,a.stripe_session_id,'fixture_pi_'||suffix,'wrong_price',product_text,699,'usd');
  if r->>'code'<>'PAYMENT_MISMATCH' then raise exception 'TEST_WRONG_PRICE';end if;
  r:=licensing_dev.accept_verified_paid_checkout('fixture_evt_'||suffix,clock_timestamp(),acct,a.stripe_session_id,'fixture_pi_'||suffix,price_text,'wrong_product',699,'usd');
  if r->>'code'<>'PAYMENT_MISMATCH' then raise exception 'TEST_WRONG_PRODUCT';end if;
  r:=licensing_dev.accept_verified_paid_checkout('fixture_evt_'||suffix,clock_timestamp(),acct,a.stripe_session_id,'fixture_pi_'||suffix,price_text,product_text,699,'eur');
  if r->>'code'<>'PAYMENT_MISMATCH' then raise exception 'TEST_WRONG_CURRENCY';end if;
  if exists(select 1 from licensing_dev.webhook_events where stripe_event_id='fixture_evt_'||suffix) then raise exception 'TEST_MISMATCH_CONSUMED';end if;
  r:=licensing_dev.accept_verified_paid_checkout('fixture_evt_'||suffix,clock_timestamp(),acct,a.stripe_session_id,'fixture_pi_'||suffix,price_text,product_text,699,'usd');
  if r->>'code'<>'LICENSE_CREATED' then raise exception 'TEST_EXISTING_CHECKOUT_AFTER_DISABLE';end if;
  update licensing_dev.products set purchase_enabled=true where products.sku='redown-unlimited';
  b:=licensing_dev.reserve_verified_checkout(o2,sku,price_id,null);
  begin perform licensing_dev.bind_verified_checkout_session(o2,b.id,a.stripe_session_id);raise exception 'TEST_DUPLICATE_SESSION';exception when unique_violation then null;end;
  b:=licensing_dev.bind_verified_checkout_session(o2,b.id,'fixture_cs2_'||suffix);
  r:=licensing_dev.accept_verified_paid_checkout('fixture_conflict_'||suffix,clock_timestamp(),acct,b.stripe_session_id,'fixture_pi_'||suffix,price_text,product_text,699,'usd');
  if r->>'code'<>'PAYMENT_CONFLICT_REVIEW' or exists(select 1 from licensing_dev.licenses where owner_id=o2) then raise exception 'TEST_DUPLICATE_PAYMENT';end if;
  if not exists(select 1 from licensing_dev.webhook_events where stripe_event_id='fixture_conflict_'||suffix and state='review') then raise exception 'TEST_DURABLE_REVIEW';end if;
  c:=licensing_dev.reserve_verified_checkout(o3,sku,price_id,null);
  c:=licensing_dev.bind_verified_checkout_session(o3,c.id,'fixture_cs3_'||suffix);
  update licensing_dev.checkout_attempts set state='expired' where id=c.id;
  r:=licensing_dev.accept_verified_paid_checkout('fixture_late_'||suffix,clock_timestamp(),acct,c.stripe_session_id,'fixture_pi3_'||suffix,price_text,product_text,699,'usd');
  if r->>'code'<>'CHECKOUT_STATE_REVIEW' or exists(select 1 from licensing_dev.licenses where owner_id=o3) then raise exception 'TEST_LATE_EXPIRED';end if;
  r:=licensing_dev.apply_verified_full_refund('fixture_unknown_refund_'||suffix,clock_timestamp(),acct,'fixture_unknown_'||suffix);
  if r->>'code'<>'RETRY_PAYMENT_UNKNOWN' then raise exception 'TEST_UNKNOWN_REFUND';end if;
  r:=licensing_dev.apply_verified_open_dispute('fixture_unknown_dispute_'||suffix,clock_timestamp(),acct,'fixture_unknown_'||suffix);
  if r->>'code'<>'RETRY_PAYMENT_UNKNOWN' then raise exception 'TEST_UNKNOWN_DISPUTE';end if;
  if (select count(*) from licensing_dev.licenses where owner_id=o1 and state='active')<>1 then raise exception 'TEST_ORIGINAL_LICENSE';end if;
  raise exception using errcode='ZX001',message='ROLLBACK_PAYMENT_EDGE_FIXTURES';
 exception when sqlstate 'ZX001' then if sqlerrm<>'ROLLBACK_PAYMENT_EDGE_FIXTURES' then raise;end if;end;
end $test$;
