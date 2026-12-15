-- Keep the automatic RLS event trigger; prevent direct invocation by API roles.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;

