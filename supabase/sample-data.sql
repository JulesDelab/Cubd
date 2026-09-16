-- Run in Supabase SQL Editor as postgres after signing up through Cubd.
-- Replace YOUR_CUBD_USERNAME below. This adds fictional sample activity.
-- Existing profile identity/admin status and populated favorites are preserved.
begin;

do $seed$
declare
  target_username text := 'YOUR_CUBD_USERNAME';
  target_user uuid;
  maker_id uuid;
  vehicle_id uuid;
  daily_id uuid;
  fun_id uuid;
  sample record;
begin
  select user_id into target_user
  from public.profiles
  where lower(username) = lower(trim(target_username));

  if target_user is null then
    raise exception 'Create an account through Cubd first, then replace YOUR_CUBD_USERNAME with its username.';
  end if;

  -- Serialize repeated executions of this sample script.
  perform pg_advisory_xact_lock(20260915, 100);

  for sample in
    select * from (values
      ('BMW', 'bmw', 'M3', 'G80', 'Competition',
       date '2026-09-10', 9, 10, 8, 8, 9, 5, 'test_drive',
       'Sample drive: fast and comfortable, with sharp handling.'),
      ('Mazda', 'mazda', 'MX-5 Miata', 'ND', 'Club',
       date '2026-09-12', 10, 6, 7, 6, 9, 8, 'borrowed',
       'Sample drive: light, responsive, and enjoyable on winding roads.')
    ) as samples(maker, slug, model, generation, trim, driven_on,
                 handling, power, sound, comfort, looks, fuel_economy,
                 ownership, review)
  loop
    select id into maker_id from public.manufacturers
    where lower(name) = lower(sample.maker) or slug = sample.slug
    order by created_at, id limit 1;

    if maker_id is null then
      insert into public.manufacturers (name, slug)
      values (sample.maker, sample.slug) returning id into maker_id;
    end if;

    select id into vehicle_id from public.cars
    where manufacturer_id = maker_id and model = sample.model
      and year = 2024 and generation = sample.generation and trim = sample.trim
    order by created_at, id limit 1;

    if vehicle_id is null then
      insert into public.cars (manufacturer_id, model, year, generation, trim)
      values (maker_id, sample.model, 2024, sample.generation, sample.trim)
      returning id into vehicle_id;
    end if;

    insert into public.drives (
      user_id, car_id, date_driven, handling, power, sound, comfort,
      looks, fuel_economy, review, photo_path, ownership_status
    )
    select target_user, vehicle_id, sample.driven_on,
      sample.handling, sample.power, sample.sound, sample.comfort,
      sample.looks, sample.fuel_economy, sample.review, null, sample.ownership
    where not exists (
      select 1 from public.drives
      where user_id = target_user and car_id = vehicle_id
        and date_driven = sample.driven_on and review = sample.review
    );

    if sample.slug = 'bmw' then daily_id := vehicle_id;
    else fun_id := vehicle_id;
    end if;
  end loop;

  update public.profiles
  set favorite_daily_id = coalesce(favorite_daily_id, daily_id),
      favorite_fun_id = coalesce(favorite_fun_id, fun_id),
      updated_at = now()
  where user_id = target_user
    and (favorite_daily_id is null or favorite_fun_id is null);

  insert into public.car_suggestions (
    user_id, manufacturer, model, year, trim, notes, status
  )
  select target_user, 'Example Motors', 'Sample Coupe', 2024, 'Sport',
    'Test suggestion; fictional vehicle.', 'pending'
  where not exists (
    select 1 from public.car_suggestions
    where user_id = target_user and manufacturer = 'Example Motors'
      and model = 'Sample Coupe' and notes = 'Test suggestion; fictional vehicle.'
  );
end;
$seed$;

-- UUIDs and creation timestamps use database defaults; RPM is calculated by Cubd.
commit;
