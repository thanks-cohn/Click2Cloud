-- Sandbox-only self-service bindings. Applied in tinker-licensing-dev.
-- Preserve existing binding history; no payment, license or slot reset.
create table if not exists licensing_dev.guest_lab_recovery_traffic (
 key_thumbprint text not null check (key_thumbprint ~ '^[A-Za-z0-9_-]{43}$'),
 request_id uuid not null, received_at timestamptz not null default clock_timestamp(),
 primary key(key_thumbprint,request_id)
);
alter table licensing_dev.guest_lab_recovery_traffic enable row level security;
revoke all on licensing_dev.guest_lab_recovery_traffic from public, anon, authenticated;
create index if not exists guest_lab_recovery_traffic_time on licensing_dev.guest_lab_recovery_traffic(received_at);
create table licensing_dev.guest_lab_installations (
 key_thumbprint text primary key check (key_thumbprint ~ '^[A-Za-z0-9_-]{43}$'),
 owner_id uuid not null unique default gen_random_uuid(),
 attempt_id uuid unique references licensing_dev.checkout_attempts(id),
 recovery_hash text unique check (recovery_hash ~ '^[0-9a-f]{64}$'),
 created_at timestamptz not null default clock_timestamp(),
 check ((attempt_id is null) = (recovery_hash is null))
);
alter table licensing_dev.guest_lab_installations enable row level security;
revoke all on licensing_dev.guest_lab_installations from public, anon, authenticated;
insert into licensing_dev.guest_lab_installations(key_thumbprint,owner_id,attempt_id,recovery_hash,created_at)
select key_thumbprint,owner_id,attempt_id,recovery_hash,created_at from licensing_dev.guest_lab_admissions;
alter table licensing_dev.guest_lab_requests drop constraint guest_lab_requests_key_thumbprint_fkey,
 add constraint guest_lab_requests_installation_fkey foreign key(key_thumbprint) references licensing_dev.guest_lab_installations(key_thumbprint);
alter table licensing_dev.guest_lab_license_mail drop constraint guest_lab_license_mail_key_thumbprint_fkey,
 add constraint guest_lab_license_mail_installation_fkey foreign key(key_thumbprint) references licensing_dev.guest_lab_installations(key_thumbprint);
