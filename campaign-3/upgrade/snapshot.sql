-- One-time sandbox ledger snapshot. No private values returned.
begin;
set local lock_timeout='3s';
lock table licensing.orders, licensing.slots, licensing.events, licensing.mail, licensing.origin,
 licensing.legacy_sessions, licensing.legacy_installations in share mode;
do $$begin
 if not exists(select from licensing.origin where mode='sandbox' and account='acct_1NDbyyCddXlFSjNG' and issuer='https://gkgckwnnecaeyugpyrnt.supabase.co/functions/v1/redown-v2')
 or exists(select from licensing.events where not done) or exists(select from licensing.admission where until_at>now())
 or exists(select from licensing.orders where state='pending') or exists(select from licensing.mail where not sent)
 or exists(select from information_schema.columns where table_schema='licensing' and column_name in ('first_try_at','outcome'))
 or exists(select from cron.job where jobname='redown-pre3-expiry') then raise exception 'unsafe preflight'; end if;
end$$;
create schema redown_pre3;
revoke all on schema redown_pre3 from public,anon,authenticated,service_role,redown_runtime;
do $$declare t text;
begin
 foreach t in array array['origin','orders','slots','events','mail','legacy_sessions','legacy_installations'] loop
 execute format('create table redown_pre3.%I as table licensing.%I',t,t);
 execute format('revoke all on redown_pre3.%I from public,anon,authenticated,service_role,redown_runtime',t);
 execute format('alter table redown_pre3.%I enable row level security',t);
 end loop;
end$$;
select cron.schedule('redown-pre3-expiry','* * * * *','delete from redown_pre3.mail where expires<=clock_timestamp()');
commit;
