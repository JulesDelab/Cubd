-- Runs inside a transaction; test accounts and catalog data are rolled back.
begin;
create temp table auth_test_ids (a uuid, b uuid, manufacturer uuid, car uuid, drive uuid);
insert into auth_test_ids values (gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), gen_random_uuid());
grant select on auth_test_ids to anon, authenticated;

insert into auth.users (id, email, raw_user_meta_data)
select a, a::text || '@example.invalid', '{"username":"Cubd_Auth_Test_A", "is_admin":true}'::jsonb from auth_test_ids
union all select b, b::text || '@example.invalid', '{"username":"cubd_auth_test_b"}'::jsonb from auth_test_ids;

do $$ begin
  if (select count(*) from public.profiles where user_id in (select a from auth_test_ids union all select b from auth_test_ids)) <> 2 then
    raise exception 'Profile trigger did not create both profiles';
  end if;
  if exists (select 1 from public.profiles where user_id=(select a from auth_test_ids) and is_admin) then
    raise exception 'Signup metadata granted admin';
  end if;
  if not exists (select 1 from public.profiles where user_id=(select a from auth_test_ids) and username='Cubd_Auth_Test_A') then
    raise exception 'Username capitalization was not preserved';
  end if;
  begin
    insert into auth.users(id, email, raw_user_meta_data) values (gen_random_uuid(), 'invalid-name@example.invalid', '{"username":"Bad Name"}');
    raise exception 'Invalid username accepted';
  exception when check_violation then null; end;
  begin
    insert into auth.users(id, email, raw_user_meta_data) values (gen_random_uuid(), 'duplicate-name@example.invalid', '{"username":"cubd_auth_test_a"}');
    raise exception 'Duplicate username accepted';
  exception when unique_violation then null; end;
end $$;

insert into public.manufacturers(id, name, slug) select manufacturer, manufacturer::text, manufacturer::text from auth_test_ids;
insert into public.cars(id, manufacturer_id, model, year) select car, manufacturer, 'Auth test', 2024 from auth_test_ids;
insert into public.drives(id, user_id, car_id, date_driven, handling, power, sound, comfort, looks, fuel_economy, ownership_status)
select drive, b, car, current_date, 7, 7, 7, 7, 7, 7, 'borrowed' from auth_test_ids;

set local role anon;
do $$ begin
  if to_regclass('public.friendships') is null then
    if (select count(*) from public.profiles where user_id in (select a from auth_test_ids union all select b from auth_test_ids)) <> 2 then raise exception 'Public profile reads blocked'; end if;
    if not exists (select 1 from public.drives where id=(select drive from auth_test_ids)) then raise exception 'Public drive reads blocked'; end if;
  else
    begin perform 1 from public.profiles; raise exception 'Anonymous profiles exposed'; exception when insufficient_privilege then null; end;
    begin perform 1 from public.drives; raise exception 'Anonymous drives exposed'; exception when insufficient_privilege then null; end;
  end if;
  begin
    update public.profiles set display_name='intruder' where user_id=(select a from auth_test_ids);
    raise exception 'Anonymous update granted';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

select set_config('request.jwt.claim.sub', a::text, true) from auth_test_ids;
set local role authenticated;
do $$ declare affected integer; begin
  update public.profiles set display_name='Owner A' where user_id=(select a from auth_test_ids);
  get diagnostics affected = row_count;
  if affected <> 1 then raise exception 'Own profile update failed'; end if;
  update public.profiles set display_name='intruder' where user_id=(select b from auth_test_ids);
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'Other profile update allowed'; end if;
  begin
    update public.profiles set is_admin=true where user_id=(select a from auth_test_ids);
    raise exception 'Admin escalation allowed';
  exception when insufficient_privilege then null; end;
  begin
    update public.profiles set user_id=(select b from auth_test_ids) where user_id=(select a from auth_test_ids);
    raise exception 'Profile ownership transfer allowed';
  exception when insufficient_privilege then null; end;
  update public.drives set review='intruder' where id=(select drive from auth_test_ids);
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'Other drive update allowed'; end if;
  delete from public.drives where id=(select drive from auth_test_ids);
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'Other drive deletion allowed'; end if;
end $$;
reset role;
select set_config('request.jwt.claim.sub', b::text, true) from auth_test_ids;
set local role authenticated;
do $$ declare affected integer; begin
  update public.drives set review='Owner B' where id=(select drive from auth_test_ids);
  get diagnostics affected = row_count;
  if affected <> 1 then raise exception 'Own drive update blocked'; end if;
  begin
    update public.drives set user_id=(select a from auth_test_ids) where id=(select drive from auth_test_ids);
    raise exception 'Drive ownership transfer allowed';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
select 'PASS: profile creation, username constraints, public reads, owner writes, admin protection, drive isolation' as result;
rollback;
