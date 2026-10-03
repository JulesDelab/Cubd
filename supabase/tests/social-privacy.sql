-- Disposable only; all rows and writes roll back. Never run on PROD.
begin;
create temp table social_ids(a uuid,b uuid,c uuid,m uuid,car uuid);
insert into social_ids values(gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),gen_random_uuid());
grant select on social_ids to authenticated,anon;
insert into auth.users(id,email,raw_user_meta_data) select id,id::text||'@example.invalid',jsonb_build_object('username','Social_'||substr(id::text,1,8)) from social_ids cross join lateral unnest(array[a,b,c]) id;
insert into public.manufacturers(id,name,slug) select m,'Social test',m::text from social_ids;
insert into public.cars(id,manufacturer_id,model,year) select car,m,'Social test',2026 from social_ids;
insert into public.profile_follows(follower_id,following_id) select b,a from social_ids union all select c,a from social_ids;
update public.profiles set journal_visibility='family_only',favorite_daily_id=(select car from social_ids),favorite_fun_id=(select car from social_ids) where user_id=(select a from social_ids);
insert into public.drives(id,user_id,car_id,date_driven,created_at,handling,power,sound,comfort,looks,fuel_economy,ownership_status,photo_path)
select ('30000000-0000-0000-0000-'||lpad(n::text,12,'0'))::uuid,a,car,'2026-09-28','2026-10-01T12:00:00.123456Z',10,10,10,10,10,10,'borrowed',case when n=1 then 'drive-photos/'||a::text||'/referenced.jpg' end from social_ids cross join generate_series(1,35) n;
insert into public.drives(user_id,car_id,date_driven,handling,power,sound,comfort,looks,fuel_economy,ownership_status) select b,car,'2026-09-28'::date,6,6,6,6,6,6,'other' from social_ids union all select c,car,'2026-09-28'::date,3,3,3,3,3,3,'other' from social_ids;
insert into storage.objects(bucket_id,name) select 'drive-photos',a::text||'/referenced.jpg' from social_ids union all select 'drive-photos',a::text||'/orphan.jpg' from social_ids;
select set_config('request.jwt.claim.sub',a::text,true) from social_ids;
set local role authenticated;
do $$ declare r record; begin
 select * into r from public.request_friendship((select b from social_ids));
 if r.state<>'pending' or r.requester_id<>auth.uid() then raise exception 'Bad request'; end if;
 perform public.request_friendship((select b from social_ids));
 if (select count(*) from public.friendships)<>1 then raise exception 'Duplicate request'; end if;
 begin perform public.accept_friendship((select b from social_ids)); raise exception 'Sender accepted'; exception when insufficient_privilege then null; end;
 begin perform public.decline_friendship((select b from social_ids)); raise exception 'Sender declined'; exception when insufficient_privilege then null; end;
 begin update public.friendships set state='accepted',accepted_at=now(); raise exception 'Direct state write'; exception when insufficient_privilege then null; end;
 if (select count(*) from public.drives where user_id=auth.uid())<>35 or (select count(*) from storage.objects)<>2 then raise exception 'Owner access'; end if;
end $$;
reset role;
select set_config('request.jwt.claim.sub',c::text,true) from social_ids;
set local role authenticated;
do $$ declare r record; begin
 if exists(select 1 from public.profiles where user_id=(select a from social_ids)) or exists(select 1 from public.drives where user_id=(select a from social_ids)) or exists(select 1 from storage.objects) or exists(select 1 from public.friendships) then raise exception 'Follower/private isolation'; end if;
 select * into r from public.driver_directory('',array[(select a from social_ids)]);
 if r.username is null or r.can_view_journal or r.journal_visibility<>'family_only' then raise exception 'Locked directory'; end if;
 select * into r from public.profile_drive_stats((select a from social_ids));
 if r.total_drives<>0 or r.average_rpm is not null or exists(select 1 from public.profile_drive_page((select a from social_ids))) then raise exception 'Private stats/history'; end if;
 if exists(select 1 from public.community_drive_page()) then raise exception 'Private follow in Community'; end if;
 begin perform public.accept_friendship((select a from social_ids)); raise exception 'Forged acceptance'; exception when insufficient_privilege then null; end;
 begin insert into public.profile_follows(follower_id,following_id) select b,c from social_ids; raise exception 'Follow impersonation'; exception when insufficient_privilege then null; end;
end $$;
reset role;
select set_config('request.jwt.claim.sub',b::text,true) from social_ids;
set local role authenticated;
do $$ declare r record; ids uuid[]; begin
 if public.incoming_request_count()<>1 then raise exception 'Incoming count'; end if;
 select * into r from public.request_friendship((select a from social_ids));
 if r.requester_id<>(select a from social_ids) or r.state<>'pending' then raise exception 'Crossed request accepted'; end if;
 if exists(select 1 from public.drives where user_id=(select a from social_ids)) then raise exception 'Pending granted access'; end if;
 begin perform public.cancel_friendship((select a from social_ids)); raise exception 'Recipient cancelled'; exception when insufficient_privilege then null; end;
 perform public.accept_friendship((select a from social_ids)); perform public.accept_friendship((select a from social_ids));
 if public.incoming_request_count()<>0 or not exists(select 1 from public.profiles where user_id=(select a from social_ids) and favorite_daily_id is not null) then raise exception 'Accepted access/count'; end if;
 if (select count(*) from public.family_drive_page(10000))<>21 then raise exception 'Unbounded Family page'; end if;
 select array_agg(id order by created_at desc,id) into ids from public.family_drive_page(20,'2026-10-01T12:00:00.123456Z','30000000-0000-0000-0000-000000000010');
 if cardinality(ids)<>20 or ids[1]<>'30000000-0000-0000-0000-000000000011' then raise exception 'Cursor ties'; end if;
 if (select count(*) from storage.objects)<>1 then raise exception 'Referenced photo/orphan access'; end if;
 -- Storage DELETE permission is verified through the actual Storage API suite.
 select * into r from public.public_car_stats((select car from social_ids));
 if r.drivers<>2 or r.total_drives<>2 or r.average_rpm<>4500 then raise exception 'Private car scores'; end if;
 if (select count(*) from public.public_car_drive_page((select car from social_ids)))<>2 then raise exception 'Private car reviews'; end if;
end $$;
reset role;
select set_config('request.jwt.claim.sub',a::text,true) from social_ids;
set local role authenticated;
update public.profiles set journal_visibility='public' where user_id=auth.uid();
reset role;
select set_config('request.jwt.claim.sub',b::text,true) from social_ids;
set local role authenticated;
do $$ begin
 if exists(select 1 from public.community_drive_page()) then raise exception 'Family in Community'; end if;
 perform public.remove_friendship((select a from social_ids));
 if (select count(*) from public.community_drive_page(10000))<>21 then raise exception 'Independent follow lost'; end if;
 perform public.request_friendship((select a from social_ids)); perform public.cancel_friendship((select a from social_ids)); perform public.cancel_friendship((select a from social_ids));
 if exists(select 1 from public.friendships) then raise exception 'Cancel idempotence'; end if;
 perform public.request_friendship((select a from social_ids));
end $$;
reset role;
select set_config('request.jwt.claim.sub',a::text,true) from social_ids;
set local role authenticated;
select public.decline_friendship((select b from social_ids));
update public.profiles set journal_visibility='family_only' where user_id=auth.uid();
reset role;
select set_config('request.jwt.claim.sub',b::text,true) from social_ids;
set local role authenticated;
do $$ begin
 if exists(select 1 from public.drives where user_id=(select a from social_ids)) or exists(select 1 from storage.objects) then raise exception 'Revoked access survives'; end if;
 if not exists(select 1 from public.profile_follows where following_id=(select a from social_ids)) then raise exception 'Privacy erased follow'; end if;
 delete from public.profile_follows where following_id=(select a from social_ids);
 begin insert into public.profile_follows(follower_id,following_id) select b,a from social_ids; raise exception 'New private follow'; exception when insufficient_privilege then null; end;
end $$;
reset role;
select set_config('request.jwt.claim.sub','',true);
set local role anon;
do $$ begin
 begin perform 1 from public.profiles; raise exception 'Anonymous profiles'; exception when insufficient_privilege then null; end;
 begin perform 1 from public.drives; raise exception 'Anonymous drives'; exception when insufficient_privilege then null; end;
 begin perform public.driver_directory(); raise exception 'Anonymous directory'; exception when insufficient_privilege then null; end;
 begin perform public.family_drive_page(); raise exception 'Anonymous feed'; exception when insufficient_privilege then null; end;
 begin perform public.profile_drive_stats((select a from social_ids)); raise exception 'Anonymous stats'; exception when insufficient_privilege then null; end;
 begin perform public.request_friendship((select a from social_ids)); raise exception 'Anonymous request'; exception when insufficient_privilege then null; end;
 if exists(select 1 from storage.objects) then raise exception 'Anonymous photos'; end if;
end $$;
reset role;
do $$ begin
 if not exists(select 1 from storage.buckets where id='drive-photos' and not public) then raise exception 'Public bucket'; end if;
 if has_table_privilege('authenticated','public.friendships','INSERT') or has_table_privilege('authenticated','public.friendships','UPDATE') or has_table_privilege('authenticated','public.friendships','DELETE') then raise exception 'Direct friendship grants'; end if;
end $$;
select 'PASS: friendship permissions, duplicates/crossed requests, private directory/journal/photos, public-only car scores, visibility flips, revocation and follow independence' as result;
rollback;

