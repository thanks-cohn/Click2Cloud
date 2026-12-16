-- INTERNAL trusted-server primitives; no API grants. Signature, Auth, rate limit and
-- payment verification MUST occur in a separately qualified server before calling.
-- Every license/payment transition must acquire this same owner+product lock.
create function licensing_dev.release_expired_retired(p_owner uuid,p_sku text)
returns integer language plpgsql security invoker set search_path=pg_catalog as $$
declare n integer;
begin
 perform licensing_dev.lock_owner_product(p_owner,p_sku);
 update licensing_dev.activations a set state='released',released_at=clock_timestamp()
 from licensing_dev.licenses l
 where l.id=a.license_id and l.owner_id=p_owner and l.sku=p_sku and a.state='retired'
 and not exists(select 1 from licensing_dev.leases x where x.activation_id=a.id and x.expires_at>clock_timestamp());
 get diagnostics n=row_count; return n;
end $$;
create function licensing_dev.reserve_verified_lease(p_owner uuid,p_license uuid,p_challenge uuid,
 p_nonce_hash bytea,p_thumbprint text,p_jwk jsonb,p_signer_kid text)
returns licensing_dev.leases language plpgsql security invoker set search_path=pg_catalog as $$
declare l licensing_dev.licenses%rowtype; c licensing_dev.challenges%rowtype; a licensing_dev.activations%rowtype;
 pol licensing_dev.premium_policies%rowtype; lease licensing_dev.leases%rowtype; t timestamptz; slot smallint; occupied integer;
begin
 if p_owner is null or p_license is null or p_challenge is null or p_nonce_hash is null or
 p_thumbprint is null or length(p_thumbprint) not between 1 and 128 or p_signer_kid is null or length(p_signer_kid) not between 1 and 128
 or p_jwk is null or jsonb_typeof(p_jwk)<>'object' or p_jwk ? 'd' then raise exception 'PROOF_INVALID'; end if;
 select * into l from licensing_dev.licenses where id=p_license and owner_id=p_owner;
 if not found then raise exception 'LICENSE_UNAVAILABLE'; end if;
 perform licensing_dev.lock_owner_product(p_owner,l.sku);
 select * into l from licensing_dev.licenses where id=p_license and owner_id=p_owner for update;
 if not found or l.state<>'active' or not exists(select 1 from licensing_dev.purchases p where p.id=l.purchase_id and p.state='paid') then raise exception 'LICENSE_UNAVAILABLE'; end if;
 select * into strict pol from licensing_dev.premium_policies where sku=l.sku and version=l.policy_version;
 select * into c from licensing_dev.challenges where id=p_challenge and license_id=l.id and owner_id=p_owner for update;
 if not found or c.sku<>l.sku or c.nonce_hash<>p_nonce_hash or c.key_thumbprint<>p_thumbprint then raise exception 'PROOF_INVALID'; end if;
 t:=clock_timestamp();
 -- A repeat can recover only the same reservation, while the original challenge remains fresh.
 if c.expires_at<=t then raise exception 'CHALLENGE_EXPIRED'; end if;
 if c.consumed_at is not null then
   select * into lease from licensing_dev.leases where challenge_id=c.id;
   if not found or lease.expires_at<=t or lease.generation<>l.generation or lease.signer_kid<>p_signer_kid or lease.state='failed'
     or not exists(select 1 from licensing_dev.activations z where z.id=lease.activation_id and z.state='active' and z.key_thumbprint=p_thumbprint and z.public_jwk=p_jwk)
   then raise exception 'REPLAY_UNAVAILABLE'; end if;
   return lease;
 end if;
 perform licensing_dev.release_expired_retired(p_owner,l.sku);
 select * into a from licensing_dev.activations where license_id=l.id and key_thumbprint=p_thumbprint and state in ('active','retired');
 if found then
   if a.state<>'active' then raise exception 'INSTALLATION_RETIRED'; end if;
   if a.public_jwk<>p_jwk then raise exception 'PROOF_INVALID'; end if;
   if c.activation_id is not null and c.activation_id<>a.id then raise exception 'PROOF_INVALID'; end if;
 else
   if c.operation<>'activate' or c.activation_id is not null then raise exception 'ACTIVATION_REQUIRED'; end if;
   -- Count across old and replacement licenses, not just current license.
   select count(*) into occupied from licensing_dev.activations z join licensing_dev.licenses old on old.id=z.license_id
    where old.owner_id=p_owner and old.sku=l.sku and z.state in ('active','retired');
   if occupied>=pol.installation_limit then raise exception 'INSTALLATION_LIMIT'; end if;
   select g::smallint into slot from generate_series(1,pol.installation_limit::integer) g
    where not exists(select 1 from licensing_dev.activations z where z.license_id=l.id and z.slot_number=g and z.state in ('active','retired')) order by g limit 1;
   if slot is null then raise exception 'INSTALLATION_LIMIT'; end if;
   insert into licensing_dev.activations(license_id,slot_number,key_thumbprint,public_jwk,state)
    values(l.id,slot,p_thumbprint,p_jwk,'active') returning * into a;
 end if;
 if c.operation='refresh' and c.activation_id is distinct from a.id then raise exception 'PROOF_INVALID'; end if;
 t:=clock_timestamp();
 if c.expires_at<=t then raise exception 'CHALLENGE_EXPIRED'; end if;
 update licensing_dev.challenges set consumed_at=t where id=c.id;
 insert into licensing_dev.leases(license_id,activation_id,challenge_id,generation,signer_kid,issued_at,refresh_after,expires_at,state,sku,policy_version,refresh_hours,lease_hours)
 values(l.id,a.id,c.id,l.generation,p_signer_kid,t,t+pol.refresh_hours*interval '1 hour',t+pol.lease_hours*interval '1 hour','reserved',l.sku,l.policy_version,pol.refresh_hours,pol.lease_hours)
 returning * into lease;
 return lease;
end $$;
-- Call only after signing internally. Never return signed bytes until this succeeds.
create function licensing_dev.finalize_verified_lease(p_owner uuid,p_lease uuid)
returns licensing_dev.leases language plpgsql security invoker set search_path=pg_catalog as $$
declare l licensing_dev.licenses%rowtype; x licensing_dev.leases%rowtype;
begin
 select z.* into l from licensing_dev.licenses z join licensing_dev.leases y on y.license_id=z.id where y.id=p_lease and z.owner_id=p_owner;
 if not found then raise exception 'LEASE_UNAVAILABLE'; end if;
 perform licensing_dev.lock_owner_product(p_owner,l.sku);
 select * into strict l from licensing_dev.licenses where id=l.id for update;
 select * into strict x from licensing_dev.leases where id=p_lease for update;
 if l.state<>'active' or x.generation<>l.generation or x.expires_at<=clock_timestamp() or x.state not in ('reserved','signed')
 or not exists(select 1 from licensing_dev.purchases p where p.id=l.purchase_id and p.state='paid')
 or not exists(select 1 from licensing_dev.activations a where a.id=x.activation_id and a.state='active') then raise exception 'LEASE_UNAVAILABLE'; end if;
 update licensing_dev.leases set state='signed' where id=p_lease returning * into x; return x;
end $$;
create function licensing_dev.retire_verified_installation(p_owner uuid,p_activation uuid)
returns timestamptz language plpgsql security invoker set search_path=pg_catalog as $$
declare l licensing_dev.licenses%rowtype; a licensing_dev.activations%rowtype; until_at timestamptz;
begin
 select z.* into l from licensing_dev.licenses z join licensing_dev.activations y on y.license_id=z.id where y.id=p_activation and z.owner_id=p_owner;
 if not found then raise exception 'INSTALLATION_UNAVAILABLE'; end if;
 perform licensing_dev.lock_owner_product(p_owner,l.sku);
 select * into strict a from licensing_dev.activations where id=p_activation for update;
 if a.state='active' then update licensing_dev.activations set state='retired',retired_at=clock_timestamp() where id=a.id; end if;
 select max(expires_at) into until_at from licensing_dev.leases where activation_id=a.id;
 perform licensing_dev.release_expired_retired(p_owner,l.sku);
 return greatest(clock_timestamp(),coalesce(until_at,clock_timestamp()));
end $$;
revoke all on all functions in schema licensing_dev from public,anon,authenticated,service_role;

