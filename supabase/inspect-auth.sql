-- Run the whole script in the hosted Supabase SQL Editor as postgres.
-- Read-only inventory, not a migration or complete schema dump.
-- Requires the existing Cubd tables. Inspect migration rows separately if
-- supabase_migrations.schema_migrations exists; a new DEV may not have it.
-- Returns metadata and counts, not individual account or review records.
-- Check custom function definitions for embedded secrets before sharing.
-- NULL ACLs mean PostgreSQL defaults, not necessarily no access.
begin transaction isolation level repeatable read read only;
set local search_path = pg_catalog, public;
set local statement_timeout = '30s';

select jsonb_build_object(
  'migration_history_table_present', to_regclass('supabase_migrations.schema_migrations') is not null,
  'columns', (
    select coalesce(jsonb_agg(to_jsonb(c) order by c.table_name, c.position), '[]'::jsonb)
    from (
      select r.relname as table_name, a.attnum as position, a.attname as column_name,
        format_type(a.atttypid, a.atttypmod) as data_type,
        a.attnotnull as not_null, a.attidentity as identity_kind,
        a.attgenerated as generated_kind, pg_get_expr(d.adbin, d.adrelid) as default_expression
      from pg_attribute a join pg_class r on r.oid = a.attrelid
      left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
      where r.relnamespace = 'public'::regnamespace
        and r.relkind in ('r', 'p', 'v', 'm') and a.attnum > 0 and not a.attisdropped
    ) c
  ),
  'constraints', (
    select coalesce(jsonb_agg(jsonb_build_object(
      'relation', conrelid::regclass::text, 'name', conname,
      'validated', convalidated, 'definition', pg_get_constraintdef(oid)
    ) order by conrelid::regclass::text, conname), '[]'::jsonb)
    from pg_constraint where connamespace = 'public'::regnamespace
  ),
  'indexes', (
    select coalesce(jsonb_agg(to_jsonb(i) order by i.tablename, i.indexname), '[]'::jsonb)
    from pg_indexes i where schemaname = 'public'
  ),
  'policies', (
    select coalesce(jsonb_agg(to_jsonb(p) order by p.schemaname, p.tablename, p.policyname), '[]'::jsonb)
    from pg_policies p where schemaname in ('public', 'storage')
  ),
  'relations', (
    select coalesce(jsonb_agg(jsonb_build_object(
      'schema', n.nspname, 'name', r.relname, 'kind', r.relkind,
      'owner', pg_get_userbyid(r.relowner), 'rls', r.relrowsecurity,
      'force_rls', r.relforcerowsecurity, 'acl', r.relacl, 'options', r.reloptions,
      'view_definition', case when r.relkind in ('v', 'm') then pg_get_viewdef(r.oid) end
    ) order by n.nspname, r.relname), '[]'::jsonb)
    from pg_class r join pg_namespace n on n.oid = r.relnamespace
    where (n.nspname = 'public' and r.relkind in ('r', 'p', 'v', 'm', 'S'))
      or (n.nspname = 'storage' and r.relname in ('objects', 'buckets'))
  ),
  'column_grants', (
    select coalesce(jsonb_agg(to_jsonb(g) order by g.table_name, g.column_name, g.grantee, g.privilege_type), '[]'::jsonb)
    from information_schema.column_privileges g where table_schema = 'public'
  ),
  'schema_grants', (
    select jsonb_agg(jsonb_build_object('schema', nspname, 'acl', nspacl) order by nspname)
    from pg_namespace where nspname in ('public', 'auth', 'storage')
  ),
  'default_grants', (
    select coalesce(jsonb_agg(jsonb_build_object(
      'owner', pg_get_userbyid(d.defaclrole), 'schema', n.nspname,
      'object_type', d.defaclobjtype, 'acl', d.defaclacl
    ) order by d.defaclrole, d.defaclnamespace, d.defaclobjtype), '[]'::jsonb)
    from pg_default_acl d left join pg_namespace n on n.oid = d.defaclnamespace
    where d.defaclnamespace = 0 or n.nspname in ('public', 'auth', 'storage')
  ),
  'triggers', (
    select coalesce(jsonb_agg(jsonb_build_object(
      'relation', tgrelid::regclass::text, 'name', tgname,
      'enabled', tgenabled, 'definition', pg_get_triggerdef(oid)
    ) order by tgrelid::regclass::text, tgname), '[]'::jsonb)
    from pg_trigger where not tgisinternal and (
      tgrelid = 'auth.users'::regclass or
      tgrelid in (select oid from pg_class where relnamespace = 'public'::regnamespace)
    )
  ),
  'event_triggers', (
    select coalesce(jsonb_agg(jsonb_build_object(
      'name', evtname, 'event', evtevent, 'enabled', evtenabled,
      'tags', evttags, 'function', evtfoid::regprocedure::text
    ) order by evtname), '[]'::jsonb) from pg_event_trigger
  ),
  'functions', (
    select coalesce(jsonb_agg(jsonb_build_object(
      'signature', oid::regprocedure::text, 'owner', pg_get_userbyid(proowner),
      'security_definer', prosecdef, 'acl', proacl, 'definition', pg_get_functiondef(oid)
    ) order by oid::regprocedure::text), '[]'::jsonb)
    from pg_proc where pronamespace = 'public'::regnamespace and prokind in ('f', 'p')
  ),
  'buckets', (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', id, 'name', name, 'public', public,
      'file_size_limit', file_size_limit, 'allowed_mime_types', allowed_mime_types
    ) order by id), '[]'::jsonb) from storage.buckets
  ),
  'compatibility_counts', jsonb_build_object(
    'invalid_usernames', (select count(*) from public.profiles
      where username is null or username !~ '^[A-Za-z0-9_]{3,30}$'),
    'duplicate_username_groups', (select count(*) from (
      select lower(username) from public.profiles group by lower(username) having count(*) > 1
    ) duplicates),
    'drives_with_invalid_ratings', (select count(*) from public.drives d where exists (
      select 1 from unnest(array[d.handling, d.power, d.sound, d.comfort, d.looks, d.fuel_economy]) as rating(value)
      where value is null or not (value between 0 and 10 and value = trunc(value))
    )),
    'drives_with_invalid_ownership', (select count(*) from public.drives
      where ownership_status is null or ownership_status not in ('owned', 'borrowed', 'rented', 'test_drive', 'other')),
    'drives_with_non_owner_photo_path', (select count(*) from public.drives
      where photo_path is not null and photo_path !~
        ('^drive-photos/' || user_id::text || '/[A-Za-z0-9][A-Za-z0-9._-]*$')),
    'suggestions_with_invalid_status', (select count(*) from public.car_suggestions
      where status is null or status not in ('pending', 'approved', 'rejected'))
  )
) as inventory;

rollback;

-- If migration_history_table_present is true, run this separate read-only query:
-- select version, name from supabase_migrations.schema_migrations order by version;
