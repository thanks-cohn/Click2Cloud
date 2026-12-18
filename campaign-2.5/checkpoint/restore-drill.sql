-- Data-only restore drill. No persistent writes. Execute as one batch.
begin;
do $drill$
declare t text; mismatch boolean;
begin
 if not exists(select from licensing.origin where mode='sandbox'
   and issuer='https://gkgckwnnecaeyugpyrnt.supabase.co/functions/v1/redown-v2'
   and account='acct_1NDbyyCddXlFSjNG') then raise exception 'unexpected origin'; end if;
 foreach t in array array['licenses','activations','checkout_attempts','guest_lab_installations','purchases','leases','price_bindings'] loop
  execute format('create temp table restored_%I (like licensing_dev.%I including constraints including indexes) on commit drop',t,t);
  execute format('insert into pg_temp.restored_%I overriding system value select * from redown_pre25.%I',t,t);
  execute format('select exists((table redown_pre25.%1$I except all table pg_temp.restored_%1$I) union all (table pg_temp.restored_%1$I except all table redown_pre25.%1$I))',t) into mismatch;
  if mismatch then raise exception 'restore mismatch'; end if;
 end loop;
 create temp table restored_mail (like licensing.mail including defaults including indexes) on commit drop;
 insert into pg_temp.restored_mail(id,cipher,expires) values
 (gen_random_uuid(),'expired',now()-interval '1 minute'),(gen_random_uuid(),'current',now()+interval '1 day');
 delete from pg_temp.restored_mail where expires<=clock_timestamp();
 if (select count(*) from pg_temp.restored_mail)<>1 or not exists(select from pg_temp.restored_mail where cipher='current') then
  raise exception 'expiry mismatch';
 end if;
end $drill$;
select now() as checked_at, 'PASS seven snapshot tables and synthetic mail expiry in temporary tables' as result;
rollback;
