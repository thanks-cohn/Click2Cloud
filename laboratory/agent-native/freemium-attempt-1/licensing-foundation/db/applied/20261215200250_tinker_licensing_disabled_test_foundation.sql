-- Development scaffold only: no runtime access, no checkout or license issuance.
create schema licensing_dev;
revoke all on schema licensing_dev from public, anon, authenticated, service_role;
create table licensing_dev.products (
 sku text primary key, display_name text not null, environment text not null default 'test' check(environment='test'), purchase_enabled boolean not null default false, installation_limit smallint not null default 3 check(installation_limit=3), created_at timestamptz not null default now()
);
create table licensing_dev.price_bindings (
 id uuid primary key default gen_random_uuid(), sku text not null references licensing_dev.products(sku), stripe_account_id text not null, stripe_product_id text not null, stripe_price_id text not null, amount_minor bigint not null check(amount_minor>0), currency text not null check(currency ~ '^[a-z]{3}$'), livemode boolean not null default false check(not livemode), enabled boolean not null default false, unique(stripe_account_id,stripe_price_id), unique(id,sku)
);
create table licensing_dev.checkout_attempts (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null, sku text not null references licensing_dev.products(sku), price_binding_id uuid not null, state text not null check(state in ('pending','paid','expired','failed','review')), stripe_session_id text unique, created_at timestamptz not null default now(), updated_at timestamptz not null default now(), foreign key(price_binding_id,sku) references licensing_dev.price_bindings(id,sku), unique(id,owner_id,sku)
);
create unique index checkout_one_pending_per_owner_sku on licensing_dev.checkout_attempts(owner_id,sku) where state='pending';
create table licensing_dev.purchases (
 id uuid primary key default gen_random_uuid(), checkout_attempt_id uuid not null, owner_id uuid not null, sku text not null references licensing_dev.products(sku), stripe_account_id text not null, stripe_payment_id text not null, stripe_session_id text not null, amount_minor bigint not null check(amount_minor>0), currency text not null check(currency ~ '^[a-z]{3}$'), livemode boolean not null default false check(not livemode), state text not null check(state in ('paid','disputed','refunded','lost','review')), prior_enrollment_anchor_utc timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now(), foreign key(checkout_attempt_id,owner_id,sku) references licensing_dev.checkout_attempts(id,owner_id,sku), unique(stripe_account_id,stripe_payment_id), unique(stripe_account_id,stripe_session_id), unique(id,owner_id,sku)
);
create table licensing_dev.licenses (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null, sku text not null references licensing_dev.products(sku), purchase_id uuid not null unique, state text not null check(state in ('active','suspended','revoked','review')), generation bigint not null default 1 check(generation>0), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), foreign key(purchase_id,owner_id,sku) references licensing_dev.purchases(id,owner_id,sku), unique(id,owner_id,sku)
);
create unique index license_one_current_per_owner_sku on licensing_dev.licenses(owner_id,sku) where state in ('active','suspended','review');
create table licensing_dev.activations (
 id uuid primary key default gen_random_uuid(), license_id uuid not null references licensing_dev.licenses(id), slot_number smallint not null check(slot_number between 1 and 3), key_thumbprint text not null, public_jwk jsonb not null check(jsonb_typeof(public_jwk)='object' and not(public_jwk ? 'd')), state text not null check(state in ('active','retired','released')), label text check(length(label)<=100), created_at timestamptz not null default now(), retired_at timestamptz, released_at timestamptz, check((state='active' and retired_at is null and released_at is null) or (state='retired' and retired_at is not null and released_at is null) or (state='released' and retired_at is not null and released_at is not null and released_at>=retired_at)), unique(id,license_id)
);
create unique index activation_occupied_slot on licensing_dev.activations(license_id,slot_number) where state in ('active','retired');
create unique index activation_occupied_key on licensing_dev.activations(license_id,key_thumbprint) where state in ('active','retired');
create table licensing_dev.challenges (
 id uuid primary key default gen_random_uuid(), license_id uuid not null, owner_id uuid not null, sku text not null, activation_id uuid, key_thumbprint text not null, operation text not null check(operation in ('activate','refresh')), nonce_hash bytea not null unique check(octet_length(nonce_hash)=32), created_at timestamptz not null default now(), expires_at timestamptz not null, consumed_at timestamptz, foreign key(license_id,owner_id,sku) references licensing_dev.licenses(id,owner_id,sku), foreign key(activation_id,license_id) references licensing_dev.activations(id,license_id), check(expires_at>created_at), check(operation<>'refresh' or activation_id is not null), check(consumed_at is null or (consumed_at>=created_at and consumed_at<expires_at)), unique(id,license_id)
);
create table licensing_dev.leases (
 id uuid primary key default gen_random_uuid(), license_id uuid not null, activation_id uuid not null, challenge_id uuid not null unique, generation bigint not null check(generation>0), signer_kid text not null, issued_at timestamptz not null, refresh_after timestamptz not null, expires_at timestamptz not null, state text not null check(state in ('reserved','signed','failed')), foreign key(activation_id,license_id) references licensing_dev.activations(id,license_id), foreign key(challenge_id,license_id) references licensing_dev.challenges(id,license_id), check(refresh_after=issued_at+interval '24 hours'), check(expires_at=issued_at+interval '72 hours')
);
create index lease_activation_expiry on licensing_dev.leases(activation_id,expires_at desc);
create table licensing_dev.webhook_events (
 stripe_account_id text not null, stripe_event_id text not null, livemode boolean not null default false check(not livemode), event_type text not null, event_created_at timestamptz not null, received_at timestamptz not null default now(), processed_at timestamptz, state text not null check(state in ('received','processed','review','failed')), primary key(stripe_account_id,stripe_event_id)
);
create table licensing_dev.audit_events (
 id uuid primary key default gen_random_uuid(), occurred_at timestamptz not null default now(), actor_owner_id uuid, license_id uuid references licensing_dev.licenses(id), action_code text not null, outcome_code text not null, correlation_id uuid not null
);
do $$ declare t text; begin
 for t in select tablename from pg_tables where schemaname='licensing_dev' loop
 execute format('alter table licensing_dev.%I enable row level security',t);
 end loop;
end $$;
revoke all on all tables in schema licensing_dev from public, anon, authenticated, service_role;
revoke all on all sequences in schema licensing_dev from public, anon, authenticated, service_role;
revoke all on all functions in schema licensing_dev from public, anon, authenticated, service_role;
alter default privileges in schema licensing_dev revoke all on tables from public, anon, authenticated, service_role;
alter default privileges in schema licensing_dev revoke all on sequences from public, anon, authenticated, service_role;
alter default privileges in schema licensing_dev revoke execute on functions from public, anon, authenticated, service_role;
insert into licensing_dev.products(sku,display_name,purchase_enabled) values('redown-unlimited','ReDown Unlimited',false);

