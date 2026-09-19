-- Reconstructed application baseline from schema-before-auth.json; see README.md (Database).
-- Requires Supabase-managed auth.users, auth.uid(), anon, authenticated and service_role.
-- Run only on an empty application schema. Existing projects must baseline migration history.
begin;
set local search_path = public, pg_catalog;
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
  handling numeric(3,1) not null,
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
  status text default '''pending'''::text not null,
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
alter table public.manufacturers enable row level security;
revoke all on public.manufacturers from public, anon, authenticated;
grant all on public.manufacturers to service_role;
alter table public.cars enable row level security;
revoke all on public.cars from public, anon, authenticated;
grant all on public.cars to service_role;
alter table public.car_suggestions enable row level security;
revoke all on public.car_suggestions from public, anon, authenticated;
grant all on public.car_suggestions to service_role;
alter table public.drives enable row level security;
revoke all on public.drives from public, anon, authenticated;
grant all on public.drives to service_role;
alter table public.profiles enable row level security;
revoke all on public.profiles from public, anon, authenticated;
grant all on public.profiles to service_role;
create policy "Users can update own profile" on public.profiles as PERMISSIVE for UPDATE to authenticated using ((auth.uid() = user_id)) with check ((auth.uid() = user_id));
create policy "Authenticated users can view profiles" on public.profiles as PERMISSIVE for SELECT to authenticated using (true);
create policy "Users can create own profile" on public.profiles as PERMISSIVE for INSERT to authenticated with check ((auth.uid() = user_id));
create policy "Users can delete own profile" on public.profiles as PERMISSIVE for DELETE to authenticated using ((auth.uid() = user_id));
create policy "Authenticated users can view manufacturers" on public.manufacturers as PERMISSIVE for SELECT to authenticated using (true);
create policy "Admins can insert manufacturers" on public.manufacturers as PERMISSIVE for INSERT to authenticated with check ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.user_id = auth.uid()) AND (profiles.is_admin = true)))));
create policy "Admins can update manufacturers" on public.manufacturers as PERMISSIVE for UPDATE to authenticated using ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.user_id = auth.uid()) AND (profiles.is_admin = true))))) with check ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.user_id = auth.uid()) AND (profiles.is_admin = true)))));
create policy "Admins can delete manufacturers" on public.manufacturers as PERMISSIVE for DELETE to authenticated using ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.user_id = auth.uid()) AND (profiles.is_admin = true)))));
create policy "Authenticated users can view cars" on public.cars as PERMISSIVE for SELECT to authenticated using (true);
create policy "Admins can insert cars" on public.cars as PERMISSIVE for INSERT to authenticated with check ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.user_id = auth.uid()) AND (profiles.is_admin = true)))));
create policy "Admins can update cars" on public.cars as PERMISSIVE for UPDATE to authenticated using ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.user_id = auth.uid()) AND (profiles.is_admin = true))))) with check ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.user_id = auth.uid()) AND (profiles.is_admin = true)))));
create policy "Admins can delete cars" on public.cars as PERMISSIVE for DELETE to authenticated using ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.user_id = auth.uid()) AND (profiles.is_admin = true)))));
create policy "Authenticated users can view drives" on public.drives as PERMISSIVE for SELECT to authenticated using (true);
create policy "Users can create own drives" on public.drives as PERMISSIVE for INSERT to authenticated with check ((auth.uid() = user_id));
create policy "Users can update own drives" on public.drives as PERMISSIVE for UPDATE to authenticated using ((auth.uid() = user_id)) with check ((auth.uid() = user_id));
create policy "Users can delete own drives" on public.drives as PERMISSIVE for DELETE to authenticated using ((auth.uid() = user_id));
create policy "Users can view own car suggestions" on public.car_suggestions as PERMISSIVE for SELECT to authenticated using ((auth.uid() = user_id));
create policy "Admins can view all car suggestions" on public.car_suggestions as PERMISSIVE for SELECT to authenticated using ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.user_id = auth.uid()) AND (profiles.is_admin = true)))));
create policy "Users can create own car suggestions" on public.car_suggestions as PERMISSIVE for INSERT to authenticated with check ((auth.uid() = user_id));
create policy "Users can update own car suggestions" on public.car_suggestions as PERMISSIVE for UPDATE to authenticated using ((auth.uid() = user_id)) with check ((auth.uid() = user_id));
create policy "Admins can update car suggestions" on public.car_suggestions as PERMISSIVE for UPDATE to authenticated using ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.user_id = auth.uid()) AND (profiles.is_admin = true))))) with check ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.user_id = auth.uid()) AND (profiles.is_admin = true)))));
create policy "Users can delete own car suggestions" on public.car_suggestions as PERMISSIVE for DELETE to authenticated using ((auth.uid() = user_id));
create policy "Admins can delete car suggestions" on public.car_suggestions as PERMISSIVE for DELETE to authenticated using ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.user_id = auth.uid()) AND (profiles.is_admin = true)))));
-- Legacy non-DML grants are intentionally omitted; following auth migrations grant required access.
-- Platform rls_auto_enable event helper is not application DDL; RLS is explicit above.
CREATE INDEX cars_manufacturer_id_idx ON public.cars USING btree (manufacturer_id);
CREATE INDEX cars_model_idx ON public.cars USING btree (model);
CREATE INDEX cars_year_idx ON public.cars USING btree (year);
CREATE INDEX drives_user_id_idx ON public.drives USING btree (user_id);
CREATE INDEX drives_car_id_idx ON public.drives USING btree (car_id);
CREATE INDEX drives_date_driven_idx ON public.drives USING btree (date_driven);
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('drive-photos', 'drive-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']);
create policy "Users can upload their own drive photos 1rvzwh0_0" on storage.objects for INSERT to authenticated with check (((bucket_id = 'drive-photos'::text) AND ((storage.foldername(name))[1] = ( SELECT (auth.uid())::text AS uid))));
create policy "Users can delete their own drive photos 1rvzwh0_0" on storage.objects for DELETE to authenticated using (((bucket_id = 'drive-photos'::text) AND ((storage.foldername(name))[1] = ( SELECT (auth.uid())::text AS uid))));

commit;
