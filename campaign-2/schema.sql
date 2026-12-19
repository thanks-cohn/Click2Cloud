begin;
create schema licensing;
revoke all on schema licensing from public;
create table licensing.origin(singleton boolean primary key default true check(singleton), issuer text unique not null, mode text not null check(mode in ('sandbox','live')),account text not null,product text not null);
create table licensing.admission(fp text primary key,until_at timestamptz not null);
create table licensing.nonces(id uuid primary key,created timestamptz default now());
create table licensing.orders(
 id uuid primary key, issuer text references licensing.origin(issuer) not null, fp text not null,
 recovery text unique not null,price text not null, amount int not null check(amount>0),
 created timestamptz not null default now(), session text unique,payment text unique,license uuid unique,
 state text not null default 'pending',legacy boolean not null default false);
create unique index current_order on licensing.orders(fp) where state in ('pending','paid');
create table licensing.slots(license uuid references licensing.orders(license),fp text,slot int check(slot between 1 and 3),activation uuid unique not null,active boolean not null default true,primary key(license,fp),unique(license,slot));
create table licensing.events(id text primary key,session text not null,done boolean default false);
create table licensing.mail(id uuid primary key references licensing.orders(id),cipher text not null,ready boolean default false,sent boolean default false,tries int default 0,next_at timestamptz default now(),expires timestamptz default now()+interval '30 days');
revoke all on all tables in schema licensing from public;
commit;
