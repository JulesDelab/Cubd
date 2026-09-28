-- Permission regression suite for a disposable project or explicitly approved
-- DEV schema matching the candidate; never production. Run as postgres;
-- all fixture records roll back.
-- Storage objects are never mutated here. Verify photo behavior through the Storage API.
begin;
create temp table permission_ids(a uuid, b uuid, admin_id uuid, maker uuid, car uuid, drive uuid);
insert into permission_ids values(gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),gen_random_uuid());
grant select on permission_ids to anon, authenticated, service_role;
insert into auth.users(id,email,raw_user_meta_data)
select u, u::text || '@example.invalid', jsonb_build_object('username','Perm_' || substr(u::text,1,8))
from permission_ids cross join lateral unnest(array[a,b,admin_id]) u;
update public.profiles set is_admin=true where user_id=(select admin_id from permission_ids);
insert into public.manufacturers(id,name,slug) select maker,maker::text,maker::text from permission_ids;
insert into public.cars(id,manufacturer_id,model,year) select car,maker,'Permission test',2026 from permission_ids;
insert into public.drives(id,user_id,car_id,date_driven,handling,power,sound,comfort,looks,fuel_economy,ownership_status)
select drive,a,car,'2026-09-19',0,0,0,0,0,0,'other' from permission_ids;
insert into public.car_suggestions(user_id,manufacturer,model) select a,'Test','Submission' from permission_ids;

-- No client maintenance/DDL privileges; no timestamp, identity or admin edits.
do $$ declare t text; r text; begin
  if has_schema_privilege('anon','public','CREATE') or has_schema_privilege('authenticated','public','CREATE') then
    raise exception 'Client schema creation granted';
  end if;
  foreach t in array array['manufacturers','cars','profiles','drives','car_suggestions'] loop
    foreach r in array array['anon','authenticated'] loop
      if has_table_privilege(r,'public.' || t,'TRUNCATE')
        or has_table_privilege(r,'public.' || t,'TRIGGER')
        or has_table_privilege(r,'public.' || t,'REFERENCES') then
        raise exception 'Unexpected client privileges on % for %',t,r;
      end if;
      -- MAINTAIN exists on PostgreSQL 17+.
      if current_setting('server_version_num')::integer >= 170000 then
        if has_table_privilege(r,'public.' || t,'MAINTAIN') then raise exception 'Client maintenance granted'; end if;
      end if;
    end loop;
    if not has_table_privilege('service_role','public.' || t,'SELECT')
      or not has_table_privilege('service_role','public.' || t,'INSERT')
      or not has_table_privilege('service_role','public.' || t,'UPDATE')
      or not has_table_privilege('service_role','public.' || t,'DELETE') then
      raise exception 'Missing service access on %',t;
    end if;
  end loop;
  if has_column_privilege('authenticated','public.profiles','is_admin','UPDATE')
    or has_column_privilege('authenticated','public.profiles','is_admin','INSERT')
    or has_column_privilege('authenticated','public.drives','user_id','UPDATE')
    or has_column_privilege('authenticated','public.drives','created_at','INSERT')
    or has_column_privilege('authenticated','public.drives','updated_at','UPDATE') then
    raise exception 'Protected columns exposed';
  end if;
  if not has_column_privilege('authenticated','public.drives','id','INSERT') then
    raise exception 'Client cannot supply a stable drive ID for retries';
  end if;
end $$;

set local role anon;
do $$ begin
  if not exists(select 1 from public.cars where id=(select car from permission_ids)) then raise exception 'Public catalog blocked'; end if;
  begin
    insert into public.manufacturers(name,slug) values('Intruder','intruder');
    raise exception 'Anonymous catalog write accepted';
  exception when insufficient_privilege then null; end;
  begin
    perform 1 from public.car_suggestions;
    raise exception 'Anonymous suggestions readable';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

-- Timestamp trigger preserves creation time and replaces supplied update time.
do $$ declare original_created timestamptz; actual_created timestamptz; actual_updated timestamptz; begin
  select created_at into original_created from public.drives where id=(select drive from permission_ids);
  update public.drives set created_at='2000-01-01', updated_at='2000-01-01'
    where id=(select drive from permission_ids)
    returning created_at, updated_at into actual_created, actual_updated;
  if actual_created is distinct from original_created or actual_updated is distinct from statement_timestamp() then
    raise exception 'Server timestamps not enforced';
  end if;
end $$;

select set_config('request.jwt.claim.sub',a::text,true) from permission_ids;
set local role authenticated;
do $$ declare n integer; begin
  begin
    insert into public.cars(manufacturer_id,model,year) select maker,'Forbidden',2026 from permission_ids;
    raise exception 'Regular user created catalog entry';
  exception when insufficient_privilege then null; end;
  update public.cars set model='Forbidden' where id=(select car from permission_ids);
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'Regular user edited catalog'; end if;
  delete from public.cars where id=(select car from permission_ids);
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'Regular user deleted catalog'; end if;
  insert into public.car_suggestions(user_id,manufacturer,model) select a,'Test','Second submission' from permission_ids;
  begin
    insert into public.car_suggestions(user_id,manufacturer,model) select b,'Test','Impersonation' from permission_ids;
    raise exception 'Suggestion impersonation accepted';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.car_suggestions(user_id,manufacturer,model,status) select a,'Test','Approved','approved' from permission_ids;
    raise exception 'Preapproved submission accepted';
  exception when insufficient_privilege then null; end;
  update public.car_suggestions set status='approved' where user_id=(select a from permission_ids);
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'Self moderation accepted'; end if;
  begin
    update public.car_suggestions set model='Edited' where user_id=(select a from permission_ids);
    raise exception 'Submission editing accepted';
  exception when insufficient_privilege then null; end;
  begin
    delete from public.car_suggestions where user_id=(select a from permission_ids);
    raise exception 'Submission deletion accepted';
  exception when insufficient_privilege then null; end;
  update public.drives set review='Owner update' where id=(select drive from permission_ids);
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'Owner update blocked'; end if;
  insert into public.drives(id,user_id,car_id,date_driven,handling,power,sound,comfort,looks,fuel_economy,ownership_status)
    select gen_random_uuid(),a,car,'2026-09-20',0,0,0,0,0,0,'other' from permission_ids;
end $$;
reset role;

select set_config('request.jwt.claim.sub',b::text,true) from permission_ids;
set local role authenticated;
do $$ declare n integer; begin
  if exists(select 1 from public.car_suggestions where user_id=(select a from permission_ids)) then raise exception 'Other suggestions exposed'; end if;
end $$;
reset role;

select set_config('request.jwt.claim.sub',admin_id::text,true) from permission_ids;
set local role authenticated;
do $$ declare n integer; m uuid; c uuid; begin
  insert into public.manufacturers(name,slug) values('Admin test','admin-' || gen_random_uuid()) returning id into m;
  insert into public.cars(manufacturer_id,model,year) values(m,'Admin car',2026) returning id into c;
  update public.cars set model='Admin edit' where id=c;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'Admin catalog update blocked'; end if;
  delete from public.cars where id=c;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'Unreferenced car deletion blocked'; end if;
  delete from public.manufacturers where id=m;
  update public.car_suggestions set status='approved' where user_id=(select a from permission_ids);
  get diagnostics n = row_count;
  if n <> 2 then raise exception 'Admin moderation blocked'; end if;
  if exists(select 1 from public.cars where model='Submission') then raise exception 'Moderation silently created catalog entry'; end if;
  begin
    delete from public.cars where id=(select car from permission_ids);
    raise exception 'Referenced car deleted';
  exception when foreign_key_violation then null; end;
  begin
    delete from public.manufacturers where id=(select maker from permission_ids);
    raise exception 'Referenced manufacturer deleted';
  exception when foreign_key_violation then null; end;
  update public.drives set review='Admin intruder' where id=(select drive from permission_ids);
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'Admin edited another user drive'; end if;
  delete from public.drives where id=(select drive from permission_ids);
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'Admin deleted another user drive'; end if;
  update public.profiles set display_name='Admin intruder' where user_id=(select a from permission_ids);
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'Admin edited another profile'; end if;
end $$;
reset role;

-- Owners can delete their own drives. Photo cleanup is a separate Storage API operation.
select set_config('request.jwt.claim.sub',a::text,true) from permission_ids;
set local role authenticated;
do $$ declare n integer; begin
  delete from public.drives where id=(select drive from permission_ids);
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'Owner drive delete blocked'; end if;
end $$;
reset role;
select 'PASS: explicit grants, catalog administration, suggestion moderation, owner isolation and server timestamps' as result;
rollback;
