-- Read-only inventory. No user records, credentials, or tokens are selected.
select jsonb_build_object(
  'columns', (select jsonb_agg(to_jsonb(c)) from (select table_name, column_name, data_type, is_nullable, column_default from information_schema.columns where table_schema='public' order by table_name, ordinal_position) c),
  'constraints', (select jsonb_agg(to_jsonb(c)) from (select conrelid::regclass::text as relation, conname, pg_get_constraintdef(oid) as definition from pg_constraint where connamespace='public'::regnamespace) c),
  'policies', (select jsonb_agg(to_jsonb(p)) from pg_policies p where schemaname='public'),
  'triggers', (select jsonb_agg(to_jsonb(t)) from (select tgrelid::regclass::text as relation, pg_get_triggerdef(oid) as definition from pg_trigger where not tgisinternal and (tgrelid='auth.users'::regclass or tgrelid in (select oid from pg_class where relnamespace='public'::regnamespace))) t),
  'functions', (select jsonb_agg(to_jsonb(f)) from (select proname, pg_get_functiondef(oid) as definition from pg_proc where pronamespace='public'::regnamespace and prokind='f') f),
  'grants', (select jsonb_agg(to_jsonb(g)) from information_schema.role_table_grants g where table_schema='public' and grantee in ('anon','authenticated')),
  'rls', (select jsonb_agg(to_jsonb(r)) from (select relname, relrowsecurity from pg_class where relnamespace='public'::regnamespace and relkind='r') r),
  'profile_count', (select count(*) from public.profiles),
  'invalid_usernames', (select count(*) from public.profiles where username !~ '^[a-z0-9_]{3,30}$'),
  'duplicate_usernames', (select count(*) from (select lower(username) from public.profiles group by lower(username) having count(*) > 1) d)
) as inventory;
