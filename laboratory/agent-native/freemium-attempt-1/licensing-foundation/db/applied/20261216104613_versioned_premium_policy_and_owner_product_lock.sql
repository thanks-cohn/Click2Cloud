-- Test-only commercial policy and serialized owner/product boundary.
-- Initial policy unchanged. Future policies are new rows, not edits.
create table licensing_dev.premium_policies (
 sku text not null references licensing_dev.products(sku),
 version integer not null check(version>0),
 installation_limit smallint not null check(installation_limit between 1 and 32),
 refresh_hours smallint not null check(refresh_hours between 1 and 71),
 lease_hours smallint not null check(lease_hours between 2 and 72 and refresh_hours<lease_hours),
 created_at timestamptz not null default now(),
 primary key(sku,version), unique(sku,version,installation_limit),
 unique(sku,version,refresh_hours,lease_hours)
);
insert into licensing_dev.premium_policies(sku,version,installation_limit,refresh_hours,lease_hours)
 values('redown-unlimited',1,3,24,72);
alter table licensing_dev.products drop constraint products_installation_limit_check;
alter table licensing_dev.products add column current_policy_version integer not null default 1;
alter table licensing_dev.products add constraint products_policy_fkey foreign key(sku,current_policy_version,installation_limit) references licensing_dev.premium_policies(sku,version,installation_limit) deferrable initially deferred;
-- The deferrable FK allows new product and first policy to be seeded in one transaction.
alter table licensing_dev.products alter column current_policy_version drop default;
alter table licensing_dev.products alter column installation_limit drop default;
alter table licensing_dev.price_bindings add column policy_version integer not null;
alter table licensing_dev.price_bindings add constraint price_policy_fkey foreign key(sku,policy_version) references licensing_dev.premium_policies(sku,version);
alter table licensing_dev.price_bindings add constraint price_policy_identity unique(id,sku,policy_version);
alter table licensing_dev.price_bindings add constraint sandbox_price_account check(stripe_account_id='acct_1NDbyyCddXlFSjNG');
alter table licensing_dev.checkout_attempts add column policy_version integer not null;
alter table licensing_dev.checkout_attempts add constraint checkout_policy_fkey foreign key(price_binding_id,sku,policy_version) references licensing_dev.price_bindings(id,sku,policy_version);
alter table licensing_dev.checkout_attempts add constraint checkout_policy_identity unique(id,owner_id,sku,policy_version);
alter table licensing_dev.purchases add column policy_version integer not null;
alter table licensing_dev.purchases add constraint purchase_policy_fkey foreign key(checkout_attempt_id,owner_id,sku,policy_version) references licensing_dev.checkout_attempts(id,owner_id,sku,policy_version);
alter table licensing_dev.purchases add constraint purchase_policy_identity unique(id,owner_id,sku,policy_version);
alter table licensing_dev.purchases add constraint sandbox_purchase_account check(stripe_account_id='acct_1NDbyyCddXlFSjNG');
alter table licensing_dev.webhook_events add constraint sandbox_event_account check(stripe_account_id='acct_1NDbyyCddXlFSjNG');
alter table licensing_dev.licenses add column policy_version integer not null;
alter table licensing_dev.licenses add constraint license_policy_fkey foreign key(purchase_id,owner_id,sku,policy_version) references licensing_dev.purchases(id,owner_id,sku,policy_version);
alter table licensing_dev.licenses add constraint license_policy_identity unique(id,sku,policy_version);
alter table licensing_dev.activations drop constraint activations_slot_number_check;
alter table licensing_dev.activations add constraint activation_technical_slot_bound check(slot_number between 1 and 32);
alter table licensing_dev.leases drop constraint leases_check;
alter table licensing_dev.leases drop constraint leases_check1;
alter table licensing_dev.leases add column sku text not null;
alter table licensing_dev.leases add column policy_version integer not null;
alter table licensing_dev.leases add column refresh_hours smallint not null;
alter table licensing_dev.leases add column lease_hours smallint not null;
alter table licensing_dev.leases add constraint lease_license_policy_fkey foreign key(license_id,sku,policy_version) references licensing_dev.licenses(id,sku,policy_version);
alter table licensing_dev.leases add constraint lease_policy_duration_fkey foreign key(sku,policy_version,refresh_hours,lease_hours) references licensing_dev.premium_policies(sku,version,refresh_hours,lease_hours);
alter table licensing_dev.leases add constraint lease_policy_refresh check(refresh_after=issued_at+refresh_hours*interval '1 hour');
alter table licensing_dev.leases add constraint lease_policy_expiry check(expires_at=issued_at+lease_hours*interval '1 hour');
create table licensing_dev.owner_product_locks (
 owner_id uuid not null, sku text not null references licensing_dev.products(sku),
 primary key(owner_id,sku)
);
alter table licensing_dev.premium_policies enable row level security;
alter table licensing_dev.owner_product_locks enable row level security;
revoke all on licensing_dev.premium_policies,licensing_dev.owner_product_locks from public,anon,authenticated,service_role;
create function licensing_dev.immutable_premium_policy() returns trigger
 language plpgsql security invoker set search_path=pg_catalog as $$
 begin raise exception 'POLICY_IMMUTABLE'; end $$;
create trigger premium_policy_immutable before update or delete on licensing_dev.premium_policies
 for each row execute function licensing_dev.immutable_premium_policy();
create function licensing_dev.lock_owner_product(p_owner uuid,p_sku text) returns void
 language plpgsql security invoker set search_path=pg_catalog as $$
 begin
 insert into licensing_dev.owner_product_locks(owner_id,sku) values(p_owner,p_sku) on conflict do nothing;
 perform 1 from licensing_dev.owner_product_locks where owner_id=p_owner and sku=p_sku for update;
 end $$;
revoke all on all functions in schema licensing_dev from public,anon,authenticated,service_role;

