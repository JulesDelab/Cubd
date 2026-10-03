-- Local/disposable database only. All fixtures and follows are rolled back.
begin;
create temp table follow_ids(a uuid, b uuid, c uuid, m uuid, car uuid);
insert into follow_ids values(gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),gen_random_uuid());
grant select on follow_ids to anon, authenticated;
insert into auth.users(id,email,raw_user_meta_data)
select a,a::text||'@example.invalid',jsonb_build_object('username','FeedA_'||substr(a::text,1,8)) from follow_ids
union all select b,b::text||'@example.invalid',jsonb_build_object('username','FeedB_'||substr(b::text,1,8)) from follow_ids
union all select c,c::text||'@example.invalid',jsonb_build_object('username','FeedC_'||substr(c::text,1,8)) from follow_ids;
insert into public.manufacturers(id,name,slug) select m,'Feed Test Motors',m::text from follow_ids;
insert into public.cars(id,manufacturer_id,model,year) select car,m,'Roadster',2026 from follow_ids;
insert into public.drives(id,user_id,car_id,date_driven,created_at,handling,power,sound,comfort,looks,fuel_economy,ownership_status)
select ('30000000-0000-0000-0000-'||lpad(n::text,12,'0'))::uuid,b,car,'2020-01-01','2026-09-30T12:00:00.123456Z',0,1,2,3,4,5,'borrowed'
from follow_ids cross join generate_series(1,35) n;
insert into public.drives(user_id,car_id,date_driven,created_at,handling,power,sound,comfort,looks,fuel_economy,ownership_status)
select c,car,'2026-09-30','2026-09-30T13:00:00Z',10,10,10,10,10,10,'owned' from follow_ids;

select set_config('request.jwt.claim.sub',a::text,true) from follow_ids;
set local role authenticated;
do $$ declare owner uuid; target uuid; other uuid; first_page uuid[]; next_page uuid[]; begin
 select a,b,c into owner,target,other from follow_ids;
 if (select count(*) from public.following_drive_page()) <> 0 then raise exception 'Empty following feed incorrect'; end if;
 insert into public.profile_follows(follower_id,following_id) values(owner,target);
 if (select count(*) from public.profile_follows) <> 1 then raise exception 'Owner follow/read failed'; end if;
 begin insert into public.profile_follows(follower_id,following_id) values(owner,target);
   raise exception 'Duplicate follow accepted'; exception when unique_violation then null; end;
 begin insert into public.profile_follows(follower_id,following_id) values(owner,owner);
   raise exception 'Self follow accepted'; exception when check_violation then null; end;
 begin insert into public.profile_follows(follower_id,following_id) values(target,other);
   raise exception 'Impersonated follow accepted'; exception when insufficient_privilege then null; end;
 begin update public.profile_follows set following_id=other;
   raise exception 'Relationship update accepted'; exception when insufficient_privilege then null; end;
 select array_agg(id) into first_page from public.following_drive_page(11);
 if cardinality(first_page) <> 11 or first_page[1] <> '30000000-0000-0000-0000-000000000001' then raise exception 'Feed first page/order incorrect'; end if;
 select array_agg(id) into next_page from public.following_drive_page(21,'2026-09-30T12:00:00.123456Z',first_page[10]);
 if cardinality(next_page) <> 21 or next_page[1] <> first_page[11] then raise exception 'Feed cursor skips/repeats a post'; end if;
 if exists(select 1 from public.following_drive_page(21) where user_id <> target) then raise exception 'Feed includes unfollowed driver'; end if;
 if (select count(*) from public.following_drive_page(10000)) <> 21 then raise exception 'Unbounded feed allowed'; end if;
 if exists(select 1 from pg_proc where oid='public.following_drive_page(integer,timestamptz,uuid)'::regprocedure and prosecdef) then raise exception 'Feed bypasses caller security'; end if;
end $$;
reset role;
select set_config('request.jwt.claim.sub',b::text,true) from follow_ids;
set local role authenticated;
do $$ begin
 if exists(select 1 from public.profile_follows) then raise exception 'Another user can read follow list'; end if;
 delete from public.profile_follows where follower_id=(select a from follow_ids);
 if (select count(*) from public.following_drive_page()) <> 0 then raise exception 'Another user inherited following feed'; end if;
end $$;
reset role;
do $$ begin
 if (select count(*) from public.profile_follows where follower_id=(select a from follow_ids)) <> 1 then raise exception 'Cross-user delete removed follow'; end if;
end $$;
set local role anon;
do $$ begin
 begin perform 1 from public.profile_follows; raise exception 'Anonymous relationship read allowed'; exception when insufficient_privilege then null; end;
 begin insert into public.profile_follows(follower_id,following_id) select a,c from follow_ids;
   raise exception 'Anonymous follow allowed'; exception when insufficient_privilege then null; end;
 begin perform 1 from public.following_drive_page(); raise exception 'Anonymous following RPC allowed'; exception when insufficient_privilege then null; end;
 if to_regclass('public.friendships') is null then
   if (select count(*) from public.drives where car_id=(select car from follow_ids)) <> 36 then raise exception 'Public drive reads changed'; end if;
 else
   begin perform 1 from public.drives; raise exception 'Anonymous journals exposed'; exception when insufficient_privilege then null; end;
 end if;
end $$;
reset role;
select set_config('request.jwt.claim.sub',a::text,true) from follow_ids;
set local role authenticated;
delete from public.profile_follows where follower_id=(select a from follow_ids) and following_id=(select b from follow_ids);
do $$ begin
 if exists(select 1 from public.profile_follows) or exists(select 1 from public.following_drive_page()) then raise exception 'Unfollow did not clear following feed'; end if;
end $$;
reset role;
select 'PASS: follow/unfollow, private owner graph, anonymous/cross-user rejection, self/duplicate constraints, bounded chronological feed and timestamp-tie pagination' as result;
rollback;
