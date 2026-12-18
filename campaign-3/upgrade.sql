-- Once per v2 project. Old code ignores the additive columns.
begin;
alter table licensing.events add column outcome text;
grant update(outcome) on licensing.events to redown_runtime;
alter table licensing.mail add column first_try_at timestamptz;
-- Never automatically retry previously ambiguous deliveries across the provider window.
update licensing.mail set first_try_at = now()-interval '24 hours' where tries>0 and not sent;
grant update(first_try_at) on licensing.mail to redown_runtime;
commit;
