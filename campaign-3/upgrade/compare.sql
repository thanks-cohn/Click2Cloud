do $$declare t text; cols text; changed boolean;
begin
 foreach t in array array['origin','orders','slots','events','mail','legacy_sessions','legacy_installations'] loop
 select string_agg(quote_ident(column_name),',' order by ordinal_position) into cols from information_schema.columns where table_schema='redown_pre3' and table_name=t;
 execute format('select exists((table redown_pre3.%1$I except all select %2$s from licensing.%1$I) union all (select %2$s from licensing.%1$I except all table redown_pre3.%1$I))',t,cols) into changed;
 if changed then raise exception 'ledger drift'; end if;
 end loop;
 if has_schema_privilege('redown_runtime','redown_pre3','usage') or has_schema_privilege('anon','redown_pre3','usage') then raise exception 'backup access'; end if;
end$$;
select now() checked_at, 'PASS seven v2 ledger tables equal in both directions, restricted snapshot' result;
