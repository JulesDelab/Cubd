-- Run only on a disposable project or explicitly approved DEV schema that matches
-- the candidate; never on production. All fixture records are rolled back.
begin;
do $$
declare
  u uuid := gen_random_uuid();
  m uuid;
  c uuid;
  d uuid;
  category text;
  invalid numeric;
begin
  if not exists(select 1 from storage.buckets where id='drive-photos' and public = (to_regclass('public.friendships') is null)
    and file_size_limit=5242880 and allowed_mime_types=array['image/jpeg','image/png','image/webp']) then
    raise exception 'Photo bucket configuration differs from captured baseline';
  end if;
  insert into auth.users(id, email, raw_user_meta_data)
  values(u, u::text || '@example.invalid', jsonb_build_object('username', 'Base_' || substr(u::text,1,8)));
  insert into public.manufacturers(name, slug) values(u::text, u::text) returning id into m;
  insert into public.cars(manufacturer_id, model, year, generation, trim)
  values(m, 'Baseline', 2026, 'First', 'Sport') returning id into c;
  insert into public.drives(user_id, car_id, date_driven, handling, power, sound, comfort, looks, fuel_economy, ownership_status)
  values(u, c, '2024-02-29', 1, 10, 8, 7, 9, 6, 'other') returning id into d;
  if not exists(select 1 from public.drives where id=d and review is null and photo_path is null) then
    raise exception 'Optional review/photo or UUID defaults failed';
  end if;
  update public.drives set photo_path='drive-photos/' || u::text || '/drive.jpg' where id=d;
  begin
    update public.drives set photo_path='drive-photos/' || gen_random_uuid()::text || '/drive.jpg' where id=d;
    raise exception 'Another user photo path accepted';
  exception when check_violation then null; end;
  begin
    update public.drives set photo_path='https://example.invalid/photo.jpg' where id=d;
    raise exception 'External photo URL accepted';
  exception when check_violation then null; end;
  begin
    update public.drives set photo_path='drive-photos/' || u::text || '/../other.jpg' where id=d;
    raise exception 'Nested photo path accepted';
  exception when check_violation then null; end;
  update public.drives set photo_path=null where id=d;
  insert into public.drives(user_id, car_id, date_driven, handling, power, sound, comfort, looks, fuel_economy, ownership_status)
  values(u, c, '2024-02-29', 1, 10, 8, 7, 9, 6, 'owned');
  update public.profiles set favorite_daily_id=c, favorite_fun_id=c where user_id=u;
  foreach category in array array['handling','power','sound','comfort','looks','fuel_economy'] loop
    -- Both endpoints must persist exactly, including zero for every category.
    execute format('update public.drives set %I=0 where id=$1', category) using d;
    execute format('select %I from public.drives where id=$1', category) into invalid using d;
    if invalid is distinct from 0 then raise exception 'Zero rating not preserved: %', category; end if;
    execute format('update public.drives set %I=10 where id=$1', category) using d;
    begin
      execute format('update public.drives set %I=null where id=$1', category) using d;
      raise exception 'Missing rating accepted: %', category;
    exception when not_null_violation then null; end;
    foreach invalid in array array[-1, 11, 0.5, 1.5, 1.01, 'NaN'::numeric, 'Infinity'::numeric] loop
      begin
        execute format('update public.drives set %I=$1 where id=$2', category) using invalid, d;
        raise exception 'Invalid rating accepted: % = %', category, invalid;
      exception when check_violation then null;
      end;
    end loop;
  end loop;
  begin
    update public.drives set car_id=gen_random_uuid() where id=d;
    raise exception 'Missing car accepted';
  exception when foreign_key_violation then null; end;
  begin
    update public.drives set user_id=gen_random_uuid() where id=d;
    raise exception 'Missing Auth user accepted';
  exception when foreign_key_violation then null; end;
  begin
    update public.drives set ownership_status='invalid' where id=d;
    raise exception 'Invalid usage accepted';
  exception when check_violation then null; end;
  insert into public.car_suggestions(user_id,manufacturer,model) values(u,'Test','Test');
  if not exists(select 1 from public.car_suggestions where user_id=u and status='pending') then
    raise exception 'Suggestion default is not pending';
  end if;
  begin
    update public.car_suggestions set status='invalid' where user_id=u;
    raise exception 'Invalid suggestion status accepted';
  exception when check_violation then null; end;
  if (select count(*) from pg_class where relnamespace='public'::regnamespace and relname in
    ('profiles','drives','cars','manufacturers','car_suggestions') and relkind='r' and relrowsecurity) <> 5 then
    raise exception 'Expected RLS on all five V1 application tables';
  end if;
end $$;
select 'PASS: UUIDs, relationships, repeat drives, owner photo paths, optional fields, all six integer 0-10 rating constraints and statuses' as result;
rollback;
