-- Owner/admin-only regression fixture. No Stripe API or real signing.
-- All fixture mutations are inside a deliberately rolled-back subtransaction.
do $test$
declare
 o uuid:=gen_random_uuid(); v text:=o::text; acct text:='acct_1NDbyyCddXlFSjNG';
 pr uuid; a licensing_dev.checkout_attempts%rowtype; a2 licensing_dev.checkout_attempts%rowtype;
 r jsonb; l uuid; l2 uuid; c uuid; h bytea; j jsonb; x licensing_dev.leases%rowtype;
 first_activation uuid; first_lease uuid; i integer; k text;
begin
 begin
  insert into licensing_dev.price_bindings(sku,stripe_account_id,stripe_product_id,stripe_price_id,amount_minor,currency,policy_version,enabled)
  values('redown-unlimited',acct,'fixture_product','fixture_price_'||v,123,'usd',1,true) returning id into pr;
  begin perform licensing_dev.reserve_verified_checkout(o,'redown-unlimited',pr,null);raise exception 'TEST_DISABLED_BYPASS';exception when raise_exception then if sqlerrm<>'PURCHASE_DISABLED' then raise;end if;end;
  update licensing_dev.products set purchase_enabled=true where sku='redown-unlimited';
  a:=licensing_dev.reserve_verified_checkout(o,'redown-unlimited',pr,clock_timestamp()-interval '10 days');
  a2:=licensing_dev.reserve_verified_checkout(o,'redown-unlimited',pr,null);
  if a.id<>a2.id then raise exception 'TEST_DUPLICATE_ATTEMPT';end if;
  r:=licensing_dev.accept_verified_paid_checkout('fixture_evt_'||v,clock_timestamp(),acct,'fixture_cs_'||v,'fixture_pi_'||v,'fixture_price_'||v,'fixture_product',123,'usd');
  if r->>'code'<>'RETRY_SESSION_UNBOUND' then raise exception 'TEST_UNBOUND';end if;
  a:=licensing_dev.bind_verified_checkout_session(o,a.id,'fixture_cs_'||v);
  r:=licensing_dev.accept_verified_paid_checkout('fixture_evt_'||v,clock_timestamp(),acct,'fixture_cs_'||v,'fixture_pi_'||v,'fixture_price_'||v,'fixture_product',124,'usd');
  if r->>'code'<>'PAYMENT_MISMATCH' then raise exception 'TEST_AMOUNT';end if;
  r:=licensing_dev.accept_verified_paid_checkout('fixture_evt_'||v,clock_timestamp(),acct,'fixture_cs_'||v,'fixture_pi_'||v,'fixture_price_'||v,'fixture_product',123,'usd');
  if r->>'code'<>'LICENSE_CREATED' then raise exception 'TEST_ISSUE';end if; l:=(r->>'license_id')::uuid;
  r:=licensing_dev.accept_verified_paid_checkout('fixture_evt_'||v,clock_timestamp(),acct,'fixture_cs_'||v,'fixture_pi_'||v,'fixture_price_'||v,'fixture_product',123,'usd');
  if r->>'code'<>'EVENT_ALREADY_RECORDED' then raise exception 'TEST_EVENT_REPLAY';end if;
  for i in 1..3 loop
   k:='fixture_key_'||i; j:=jsonb_build_object('kty','EC','crv','P-256','x',k,'y','fixture');h:=decode(lpad(to_hex(i),64,'0'),'hex');
   insert into licensing_dev.challenges(license_id,owner_id,sku,key_thumbprint,operation,nonce_hash,expires_at) values(l,o,'redown-unlimited',k,'activate',h,clock_timestamp()+interval '5 minutes') returning id into c;
   x:=licensing_dev.reserve_verified_lease(o,l,c,h,k,j,'fixture_signer');
   if x.expires_at-x.issued_at<>interval '72 hours' or x.refresh_after-x.issued_at<>interval '24 hours' then raise exception 'TEST_TIMING';end if;
   if (licensing_dev.reserve_verified_lease(o,l,c,h,k,j,'fixture_signer')).id<>x.id then raise exception 'TEST_REPLAY';end if;
   x:=licensing_dev.finalize_verified_lease(o,x.id);
   if i=1 then first_activation:=x.activation_id;first_lease:=x.id;end if;
  end loop;
  k:='fixture_key_4';j:=jsonb_build_object('kty','EC','crv','P-256','x',k,'y','fixture');h:=decode(lpad('4',64,'0'),'hex');
  insert into licensing_dev.challenges(license_id,owner_id,sku,key_thumbprint,operation,nonce_hash,expires_at) values(l,o,'redown-unlimited',k,'activate',h,clock_timestamp()+interval '5 minutes') returning id into c;
  begin perform licensing_dev.reserve_verified_lease(o,l,c,h,k,j,'fixture_signer');raise exception 'TEST_FOURTH';exception when raise_exception then if sqlerrm<>'INSTALLATION_LIMIT' then raise;end if;end;
  begin perform licensing_dev.reserve_verified_lease(gen_random_uuid(),l,c,h,k,j,'fixture_signer');raise exception 'TEST_WRONG_OWNER';exception when raise_exception then if sqlerrm<>'LICENSE_UNAVAILABLE' then raise;end if;end;
  perform licensing_dev.retire_verified_installation(o,first_activation);
  begin perform licensing_dev.reserve_verified_lease(o,l,c,h,k,j,'fixture_signer');raise exception 'TEST_RETIRED_SLOT';exception when raise_exception then if sqlerrm<>'INSTALLATION_LIMIT' then raise;end if;end;
  r:=licensing_dev.apply_verified_open_dispute('fixture_dispute_'||v,clock_timestamp(),acct,'fixture_pi_'||v);
  if r->>'code'<>'DISPUTE_SUSPENDED' then raise exception 'TEST_DISPUTE';end if;
  begin perform licensing_dev.finalize_verified_lease(o,first_lease);raise exception 'TEST_DISPUTE_SIGN';exception when raise_exception then if sqlerrm<>'LEASE_UNAVAILABLE' then raise;end if;end;
  r:=licensing_dev.apply_verified_full_refund('fixture_refund_'||v,clock_timestamp(),acct,'fixture_pi_'||v);
  if r->>'renewal_anchor_known'<>'true' or (select state from licensing_dev.licenses where id=l)<>'revoked' then raise exception 'TEST_REFUND';end if;
  r:=licensing_dev.accept_verified_paid_checkout('fixture_late_'||v,clock_timestamp(),acct,'fixture_cs_'||v,'fixture_pi_'||v,'fixture_price_'||v,'fixture_product',123,'usd');
  if r->>'code'<>'PAYMENT_ALREADY_RECORDED' or (select state from licensing_dev.licenses where id=l)<>'revoked' then raise exception 'TEST_RESURRECTION';end if;
  -- Future policy is a distinct version. Existing license keeps version 1.
  insert into licensing_dev.premium_policies(sku,version,installation_limit,refresh_hours,lease_hours) values('redown-unlimited',999999,4,12,48);
  update licensing_dev.products set current_policy_version=999999,installation_limit=4 where sku='redown-unlimited';
  insert into licensing_dev.price_bindings(sku,stripe_account_id,stripe_product_id,stripe_price_id,amount_minor,currency,policy_version,enabled) values('redown-unlimited',acct,'fixture_product','fixture_price2_'||v,124,'usd',999999,true) returning id into pr;
  a:=licensing_dev.reserve_verified_checkout(o,'redown-unlimited',pr,null);a:=licensing_dev.bind_verified_checkout_session(o,a.id,'fixture_cs2_'||v);
  r:=licensing_dev.accept_verified_paid_checkout('fixture_paid2_'||v,clock_timestamp(),acct,'fixture_cs2_'||v,'fixture_pi2_'||v,'fixture_price2_'||v,'fixture_product',124,'usd');
  if r->>'code'<>'LICENSE_CREATED' then raise exception 'TEST_REBUY';end if;l2:=(r->>'license_id')::uuid;
  if (select policy_version from licensing_dev.licenses where id=l)<>1 then raise exception 'TEST_GRANDFATHER';end if;
  k:='fixture_key_5';j:=jsonb_build_object('kty','EC','crv','P-256','x',k,'y','fixture');h:=decode(lpad('5',64,'0'),'hex');
  insert into licensing_dev.challenges(license_id,owner_id,sku,key_thumbprint,operation,nonce_hash,expires_at) values(l2,o,'redown-unlimited',k,'activate',h,clock_timestamp()+interval '5 minutes') returning id into c;
  x:=licensing_dev.reserve_verified_lease(o,l2,c,h,k,j,'fixture_signer');
  if x.expires_at-x.issued_at<>interval '48 hours' or x.refresh_after-x.issued_at<>interval '12 hours' then raise exception 'TEST_POLICY2';end if;
  k:='fixture_key_6';j:=jsonb_build_object('kty','EC','crv','P-256','x',k,'y','fixture');h:=decode(lpad('6',64,'0'),'hex');
  insert into licensing_dev.challenges(license_id,owner_id,sku,key_thumbprint,operation,nonce_hash,expires_at) values(l2,o,'redown-unlimited',k,'activate',h,clock_timestamp()+interval '5 minutes') returning id into c;
  begin perform licensing_dev.reserve_verified_lease(o,l2,c,h,k,j,'fixture_signer');raise exception 'TEST_OLD_SLOTS_BYPASS';exception when raise_exception then if sqlerrm<>'INSTALLATION_LIMIT' then raise;end if;end;
  update licensing_dev.leases set issued_at=issued_at-interval '74 hours',refresh_after=refresh_after-interval '74 hours',expires_at=expires_at-interval '74 hours' where id=first_lease;
  x:=licensing_dev.reserve_verified_lease(o,l2,c,h,k,j,'fixture_signer');
  if x.activation_id=first_activation then raise exception 'TEST_REUSE_ID';end if;
  begin update licensing_dev.premium_policies set installation_limit=8 where sku='redown-unlimited' and version=1;raise exception 'TEST_MUTABLE_POLICY';exception when raise_exception then if sqlerrm<>'POLICY_IMMUTABLE' then raise;end if;end;
  raise exception using errcode='ZX001',message='ROLLBACK_TEST_FIXTURES';
 exception when sqlstate 'ZX001' then if sqlerrm<>'ROLLBACK_TEST_FIXTURES' then raise;end if;end;
end $test$;
