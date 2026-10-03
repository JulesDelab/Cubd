-- Cubd V1 application schema captured from verified DEV dbehyovkurbuvdccbige.
-- Apply only through migration tooling to a fresh Supabase project.
-- Supabase supplies auth.users, auth.uid(), Storage and API roles.
begin;
set local search_path = public, pg_catalog;
set local lock_timeout = '5s';

create table public.manufacturers (
  id uuid default gen_random_uuid() not null,
  name text not null,
  slug text not null,
  created_at timestamp with time zone default now() not null);
create table public.cars (
  id uuid default gen_random_uuid() not null,
  manufacturer_id uuid not null,
  model text not null,
  year smallint not null,
  trim text,
  generation text,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null);
create table public.profiles (
  user_id uuid not null,
  username text not null,
  display_name text,
  favorite_daily_id uuid,
  favorite_fun_id uuid,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  is_admin boolean default false not null);
create table public.drives (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  car_id uuid not null,
  date_driven date not null,
  handling numeric not null,
  power numeric not null,
  sound numeric not null,
  comfort numeric not null,
  looks numeric not null,
  fuel_economy numeric not null,
  review text,
  photo_path text,
  ownership_status text not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null);
create table public.car_suggestions (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  manufacturer text not null,
  model text not null,
  year smallint,
  trim text,
  notes text,
  status text default 'pending' not null,
  created_at timestamp with time zone default now() not null);
alter table public.car_suggestions add constraint car_suggestions_pkey PRIMARY KEY (id);
alter table public.cars add constraint cars_pkey PRIMARY KEY (id);
alter table public.drives add constraint drives_pkey PRIMARY KEY (id);
alter table public.manufacturers add constraint manufacturers_name_key UNIQUE (name);
alter table public.manufacturers add constraint manufacturers_pkey PRIMARY KEY (id);
alter table public.manufacturers add constraint manufacturers_slug_key UNIQUE (slug);
alter table public.profiles add constraint profiles_pkey PRIMARY KEY (user_id);
alter table public.car_suggestions add constraint car_suggestions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id);
alter table public.cars add constraint cars_manufacturer_id_fkey FOREIGN KEY (manufacturer_id) REFERENCES manufacturers(id);
alter table public.drives add constraint drives_car_id_fkey FOREIGN KEY (car_id) REFERENCES cars(id);
alter table public.drives add constraint drives_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id);
alter table public.profiles add constraint profiles_favorite_daily_id_fkey FOREIGN KEY (favorite_daily_id) REFERENCES cars(id);
alter table public.profiles add constraint profiles_favorite_fun_id_fkey FOREIGN KEY (favorite_fun_id) REFERENCES cars(id);
alter table public.profiles add constraint profiles_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id);

alter table public.drives add constraint drives_handling_rating check (handling between 0 and 10 and handling = trunc(handling));
alter table public.drives add constraint drives_power_rating check (power between 0 and 10 and power = trunc(power));
alter table public.drives add constraint drives_sound_rating check (sound between 0 and 10 and sound = trunc(sound));
alter table public.drives add constraint drives_comfort_rating check (comfort between 0 and 10 and comfort = trunc(comfort));
alter table public.drives add constraint drives_looks_rating check (looks between 0 and 10 and looks = trunc(looks));
alter table public.drives add constraint drives_fuel_economy_rating check (fuel_economy between 0 and 10 and fuel_economy = trunc(fuel_economy));
alter table public.drives add constraint drives_ownership_status check (ownership_status in ('owned','borrowed','rented','test_drive','other'));
-- A drive may reference only a photo in its owner's bucket folder.
alter table public.drives add constraint drives_photo_owner_path check (
  photo_path is null or photo_path ~ ('^drive-photos/' || user_id::text || '/[A-Za-z0-9][A-Za-z0-9._-]*$'));
alter table public.car_suggestions add constraint car_suggestions_status check (status in ('pending','approved','rejected'));
CREATE INDEX cars_manufacturer_id_idx ON public.cars USING btree (manufacturer_id);
CREATE INDEX cars_model_idx ON public.cars USING btree (model);
CREATE INDEX cars_year_idx ON public.cars USING btree (year);
CREATE INDEX drives_user_id_idx ON public.drives USING btree (user_id);
CREATE INDEX drives_car_id_idx ON public.drives USING btree (car_id);
CREATE INDEX drives_date_driven_idx ON public.drives USING btree (date_driven);

-- Explicit permissions override inherited table grants, including MAINTAIN.
revoke create on schema public from public, anon, authenticated;
grant usage on schema public to anon, authenticated, service_role;
revoke all on public.manufacturers, public.cars, public.profiles, public.drives,
  public.car_suggestions from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.manufacturers, public.cars,
  public.profiles, public.drives, public.car_suggestions to service_role;
grant select on public.manufacturers, public.cars, public.profiles, public.drives to anon, authenticated;
grant select on public.car_suggestions to authenticated;
grant insert (name, slug), update (name, slug), delete on public.manufacturers to authenticated;
grant insert (manufacturer_id, model, year, trim, generation),
  update (manufacturer_id, model, year, trim, generation), delete on public.cars to authenticated;
grant insert (user_id, username), update (username, display_name, favorite_daily_id, favorite_fun_id)
  on public.profiles to authenticated;
grant insert (id, user_id, car_id, date_driven, handling, power, sound, comfort, looks, fuel_economy, review, photo_path, ownership_status),
  update (car_id, date_driven, handling, power, sound, comfort, looks, fuel_economy, review, photo_path, ownership_status),
  delete on public.drives to authenticated;
grant insert (user_id, manufacturer, model, year, trim, notes), update (status)
  on public.car_suggestions to authenticated;

alter table public.manufacturers enable row level security;
alter table public.cars enable row level security;
alter table public.profiles enable row level security;
alter table public.drives enable row level security;
alter table public.car_suggestions enable row level security;

create policy profiles_read on public.profiles for select to anon, authenticated using (true);
create policy profiles_insert on public.profiles for insert to authenticated
  with check ((select auth.uid()) = user_id and not is_admin);
create policy profiles_update on public.profiles for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy drives_read on public.drives for select to anon, authenticated using (true);
create policy drives_insert on public.drives for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy drives_update on public.drives for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy drives_delete on public.drives for delete to authenticated using ((select auth.uid()) = user_id);

create policy manufacturers_read on public.manufacturers for select to anon, authenticated using (true);
create policy manufacturers_insert on public.manufacturers for insert to authenticated with check (exists (select 1 from public.profiles where user_id = (select auth.uid()) and is_admin));
create policy manufacturers_update on public.manufacturers for update to authenticated using (exists (select 1 from public.profiles where user_id = (select auth.uid()) and is_admin)) with check (exists (select 1 from public.profiles where user_id = (select auth.uid()) and is_admin));
create policy manufacturers_delete on public.manufacturers for delete to authenticated using (exists (select 1 from public.profiles where user_id = (select auth.uid()) and is_admin));

create policy cars_read on public.cars for select to anon, authenticated using (true);
create policy cars_insert on public.cars for insert to authenticated with check (exists (select 1 from public.profiles where user_id = (select auth.uid()) and is_admin));
create policy cars_update on public.cars for update to authenticated using (exists (select 1 from public.profiles where user_id = (select auth.uid()) and is_admin)) with check (exists (select 1 from public.profiles where user_id = (select auth.uid()) and is_admin));
create policy cars_delete on public.cars for delete to authenticated using (exists (select 1 from public.profiles where user_id = (select auth.uid()) and is_admin));

create policy suggestions_read on public.car_suggestions for select to authenticated
  using (user_id = (select auth.uid()) or exists (
    select 1 from public.profiles where user_id = (select auth.uid()) and is_admin));
create policy suggestions_insert on public.car_suggestions for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'pending');
create policy suggestions_moderate on public.car_suggestions for update to authenticated
  using (exists (select 1 from public.profiles where user_id = (select auth.uid()) and is_admin))
  with check (status in ('approved', 'rejected') and exists (
    select 1 from public.profiles where user_id = (select auth.uid()) and is_admin));

alter table public.profiles add constraint profiles_username_format check (username ~ '^[A-Za-z0-9_]{3,30}$');
create unique index profiles_username_lower_key on public.profiles (lower(username));

create function public.create_auth_profile()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  requested_username text := new.raw_user_meta_data ->> 'username';
begin
  if requested_username is null or requested_username !~ '^[A-Za-z0-9_]{3,30}$' then
    raise exception using errcode = '23514', message = 'A valid Cubd username is required.';
  end if;
  insert into public.profiles (user_id, username, is_admin)
  values (new.id, requested_username, false);
  return new;
end;
$$;

revoke all on function public.create_auth_profile() from public, anon, authenticated, service_role;
create trigger cubd_create_auth_profile after insert on auth.users
  for each row execute function public.create_auth_profile();

-- Client INSERT grants omit timestamps; defaults assign creation time.
-- Client UPDATE grants omit identity/ownership and timestamp fields.
create function public.set_updated_at() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  new.created_at := old.created_at;
  new.updated_at := statement_timestamp();
  return new;
end;
$$;
revoke all on function public.set_updated_at() from public, anon, authenticated, service_role;
create trigger cars_updated_at before update on public.cars
  for each row execute function public.set_updated_at();
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger drives_updated_at before update on public.drives
  for each row execute function public.set_updated_at();


create index drives_profile_history_idx on public.drives
  (user_id, date_driven desc, created_at desc, id asc);

-- Read as the caller: existing public-read RLS remains authoritative.
create function public.profile_drive_stats(p_user_id uuid)
returns table (cars_driven bigint, average_rpm integer, total_drives bigint)
language sql stable security invoker set search_path = '' as $$
  with latest as (
    select distinct on (d.car_id)
      round((d.handling + d.power + d.sound + d.comfort + d.looks + d.fuel_economy)::numeric / 6 * 1000) as rpm
    from public.drives d where d.user_id = p_user_id
    order by d.car_id, d.date_driven desc, d.created_at desc, d.id asc
  )
  select count(*), round(avg(rpm))::integer,
    (select count(*) from public.drives d where d.user_id = p_user_id)
  from latest;
$$;

create function public.profile_drive_page(
  p_user_id uuid, p_limit integer default 11,
  p_before_date date default null, p_before_created timestamptz default null,
  p_before_id uuid default null, p_search text default '', p_year integer default null
)
returns setof public.drives
language sql stable security invoker set search_path = '' as $$
  select d.* from public.drives d
  join public.cars c on c.id = d.car_id
  join public.manufacturers m on m.id = c.manufacturer_id
  where d.user_id = p_user_id
    and (p_year is null or extract(year from d.date_driven) = p_year)
    and (coalesce(trim(p_search), '') = '' or
      position(lower(trim(p_search)) in lower(concat_ws(' ', m.name, c.model, c.generation, c.year, c.trim))) > 0)
    and (p_before_date is null or d.date_driven < p_before_date
      or (d.date_driven = p_before_date and d.created_at < p_before_created)
      or (d.date_driven = p_before_date and d.created_at = p_before_created and d.id > p_before_id))
  order by d.date_driven desc, d.created_at desc, d.id asc
  limit greatest(1, least(coalesce(p_limit, 11), 21));
$$;

revoke all on function public.profile_drive_stats(uuid) from public;
revoke all on function public.profile_drive_page(uuid, integer, date, timestamptz, uuid, text, integer) from public;
revoke all on function public.profile_drive_stats(uuid) from service_role;
revoke all on function public.profile_drive_page(uuid, integer, date, timestamptz, uuid, text, integer) from service_role;
grant execute on function public.profile_drive_stats(uuid) to anon, authenticated;
grant execute on function public.profile_drive_page(uuid, integer, date, timestamptz, uuid, text, integer) to anon, authenticated;



-- Public downloads are provided by the public bucket. Metadata listing and
-- SELECT needed by replacement/deletion are restricted to the owner's folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('drive-photos', 'drive-photos', true, 5242880, array['image/jpeg','image/png','image/webp']);
create policy drive_photos_select on storage.objects for select to authenticated
  using (bucket_id = 'drive-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy drive_photos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'drive-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy drive_photos_update on storage.objects for update to authenticated
  using (bucket_id = 'drive-photos' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'drive-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy drive_photos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'drive-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

commit;
