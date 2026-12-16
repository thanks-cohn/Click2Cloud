-- Verified current dispute state only; no new leases while unresolved.
-- No automatic permanent revocation or free transition for disputes.
create function licensing_dev.apply_verified_open_dispute(p_event text,p_event_at timestamptz,p_account text,p_payment text)
returns jsonb language plpgsql security invoker set search_path=pg_catalog as $$
declare pur licensing_dev.purchases%rowtype; l licensing_dev.licenses%rowtype; n integer; outcome text;
begin
 if p_account is distinct from 'acct_1NDbyyCddXlFSjNG' or p_event is null or p_event_at is null or p_payment is null then raise exception 'PAYMENT_EVIDENCE_INVALID';end if;
 select * into pur from licensing_dev.purchases where stripe_account_id=p_account and stripe_payment_id=p_payment;
 if not found then return jsonb_build_object('code','RETRY_PAYMENT_UNKNOWN');end if;
 perform licensing_dev.lock_owner_product(pur.owner_id,pur.sku);
 select * into strict pur from licensing_dev.purchases where id=pur.id for update;
 insert into licensing_dev.webhook_events(stripe_account_id,stripe_event_id,event_type,event_created_at,state)
 values(p_account,p_event,'verified_open_dispute',p_event_at,'received') on conflict do nothing;
 get diagnostics n=row_count;
 if n=0 then return jsonb_build_object('code','EVENT_ALREADY_RECORDED');end if;
 if pur.state in ('paid','disputed') then
  update licensing_dev.purchases set state='disputed',updated_at=clock_timestamp() where id=pur.id;
  select * into l from licensing_dev.licenses where purchase_id=pur.id for update;
  if found and l.state='active' then
   update licensing_dev.licenses set state='suspended',generation=generation+1,updated_at=clock_timestamp() where id=l.id;
  end if;
  outcome:='DISPUTE_SUSPENDED';
 else
  outcome:='DISPUTE_REVIEW_NO_ENTITLEMENT_CHANGE';
 end if;
 update licensing_dev.webhook_events set state=case when outcome='DISPUTE_SUSPENDED' then 'processed' else 'review' end,processed_at=clock_timestamp() where stripe_account_id=p_account and stripe_event_id=p_event;
 return jsonb_build_object('code',outcome);
end $$;
revoke all on all functions in schema licensing_dev from public,anon,authenticated,service_role;

