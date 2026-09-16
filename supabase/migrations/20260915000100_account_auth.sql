-- Incremental migration against the inspected existing Cubd schema.
-- See schema-before-auth.json. Existing data is never rewritten.
begin;

do $$
begin
  if exists (select 1 from public.profiles where username !~ '^[a-z0-9_]{3,30}$') then
    raise exception 'Existing usernames do not meet the new format. Resolve explicitly before migrating.';
  end if;
  if exists (select 1 from public.profiles group by lower(username) having count(*) > 1) then
    raise exception 'Existing usernames conflict case-insensitively. Resolve explicitly before migrating.';
  end if;
end;
$$;

alter table public.profiles add constraint profiles_username_format check (username ~ '^[a-z0-9_]{3,30}$');
create unique index profiles_username_lower_key on public.profiles (lower(username));

create function public.create_auth_profile()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  requested_username text := new.raw_user_meta_data ->> 'username';
begin
  if requested_username is null or requested_username !~ '^[a-z0-9_]{3,30}$' then
    raise exception using errcode = '23514', message = 'A valid Cubd username is required.';
  end if;
  insert into public.profiles (user_id, username, is_admin)
  values (new.id, requested_username, false);
  return new;
end;
$$;
revoke all on function public.create_auth_profile() from public, anon, authenticated;
create trigger cubd_create_auth_profile after insert on auth.users
for each row execute function public.create_auth_profile();

-- Remove both table-level and any inherited legacy column-level write grants.
revoke all on public.profiles from public, anon, authenticated;
revoke insert (user_id, username, display_name, favorite_daily_id, favorite_fun_id, created_at, updated_at, is_admin),
       update (user_id, username, display_name, favorite_daily_id, favorite_fun_id, created_at, updated_at, is_admin),
       references (user_id, username, display_name, favorite_daily_id, favorite_fun_id, created_at, updated_at, is_admin)
on public.profiles from public, anon, authenticated;
grant select on public.profiles to anon, authenticated;
grant insert (user_id, username) on public.profiles to authenticated;
grant update (username, display_name, favorite_daily_id, favorite_fun_id) on public.profiles to authenticated;
alter table public.profiles enable row level security;

-- Existing owner INSERT/UPDATE policies are retained. A restrictive policy also
-- protects against future accidental permissive write policies.
create policy cubd_profile_insert_owner on public.profiles as restrictive
for insert to authenticated with check ((select auth.uid()) = user_id and not is_admin);
create policy cubd_profile_update_owner on public.profiles as restrictive
for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy cubd_profiles_public_read on public.profiles for select to anon, authenticated using (true);

-- Keep the documented public read model even though the app opens at Login.
grant select on public.cars, public.manufacturers, public.drives to anon, authenticated;
grant insert, update, delete on public.drives to authenticated;
create policy cubd_cars_public_read on public.cars for select to anon, authenticated using (true);
create policy cubd_manufacturers_public_read on public.manufacturers for select to anon, authenticated using (true);
create policy cubd_drives_public_read on public.drives for select to anon, authenticated using (true);

-- TRUNCATE bypasses RLS; clients never need it, trigger creation, or references.
revoke truncate, trigger, references on public.profiles, public.cars, public.manufacturers, public.drives, public.car_suggestions from public, anon, authenticated;

commit;
