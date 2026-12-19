-- Production only; additive, no deletion.
create table licensing.public_budget (
 scope text primary key check(length(scope)<=64),
 bucket timestamptz not null,
 hits integer not null check(hits between 1 and 120)
);
alter table licensing.public_budget enable row level security;
create policy runtime_public_budget on licensing.public_budget for all to redown_runtime using(true) with check(true);
revoke all on licensing.public_budget from public, anon, authenticated;
grant select, insert, update on licensing.public_budget to redown_runtime;
