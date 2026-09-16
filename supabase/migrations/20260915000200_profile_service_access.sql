-- Service-role access is required for trusted account administration/cleanup.
-- This does not grant additional permissions to anon or authenticated clients.
grant select, insert, update, delete on public.profiles to service_role;
