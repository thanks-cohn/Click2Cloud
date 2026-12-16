create table licensing_dev.guest_lab_mail_probe (
 key_thumbprint text primary key references licensing_dev.guest_lab_admissions(key_thumbprint),
 attempt_count integer not null default 0 check(attempt_count between 0 and 3),
 last_attempt_at timestamptz,
 state text not null default 'ready' check(state in ('ready','sending','accepted','failed','unknown')),
 provider_message_id text,
 last_http integer,
 updated_at timestamptz not null default now()
);
alter table licensing_dev.guest_lab_mail_probe enable row level security;
revoke all on licensing_dev.guest_lab_mail_probe from public,anon,authenticated,service_role;