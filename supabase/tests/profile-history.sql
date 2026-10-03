-- Isolated fixtures and assertions; nothing survives the rollback.
begin;
create temp table history_ids(a uuid, b uuid, m uuid, c1 uuid, c2 uuid);
insert into history_ids values(gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), gen_random_uuid());
grant select on history_ids to anon, authenticated;
insert into auth.users(id, email, raw_user_meta_data)
select a, a::text || '@example.invalid', jsonb_build_object('username', 'Hist_' || substr(a::text,1,8)) from history_ids
union all select b, b::text || '@example.invalid', jsonb_build_object('username', 'Hist_' || substr(b::text,1,8)) from history_ids;
insert into public.manufacturers(id,name,slug) select m, 'History Test Motors', m::text from history_ids;
insert into public.cars(id,manufacturer_id,model,year,trim)
select c1,m,'Roadster',2024,'Sport' from history_ids union all select c2,m,'Tourer',2023,'Daily' from history_ids;
insert into public.drives(id,user_id,car_id,date_driven,created_at,handling,power,sound,comfort,looks,fuel_economy,ownership_status)
select ('10000000-0000-0000-0000-' || lpad(n::text,12,'0'))::uuid,a,c1,'2026-09-10','2026-09-10T12:00:00.123456Z',8,9,10,7,9,6,'borrowed'
from history_ids cross join generate_series(1,35) n;
insert into public.drives(id,user_id,car_id,date_driven,created_at,handling,power,sound,comfort,looks,fuel_economy,ownership_status)
select '20000000-0000-0000-0000-000000000001',a,c2,'2025-01-01','2025-01-01T12:00:00Z',1,1,1,1,1,1,'rented' from history_ids;

select set_config('request.jwt.claim.sub', a::text, true) from history_ids;
set local role authenticated;
do $$ declare s record; first_page uuid[]; next_page uuid[]; last_page uuid[]; begin
 select * into s from public.profile_drive_stats((select a from history_ids));
 if s.cars_driven <> 2 or s.total_drives <> 36 or s.average_rpm <> 4584 then raise exception 'Full-history statistics/rounding incorrect: %',row_to_json(s); end if;
 select * into s from public.profile_drive_stats((select b from history_ids));
 if s.cars_driven <> 0 or s.total_drives <> 0 or s.average_rpm is not null then raise exception 'Empty account statistics incorrect'; end if;
 select array_agg(id) into first_page from public.profile_drive_page((select a from history_ids),11);
 if cardinality(first_page) <> 11 or first_page[1] <> '10000000-0000-0000-0000-000000000001' then raise exception 'Initial page/order incorrect'; end if;
 select array_agg(id) into next_page from public.profile_drive_page((select a from history_ids),21,'2026-09-10','2026-09-10T12:00:00.123456Z',first_page[10]);
 if cardinality(next_page) <> 21 or next_page[1] <> first_page[11] then raise exception 'Cursor skipped or repeated boundary'; end if;
 select array_agg(id) into last_page from public.profile_drive_page((select a from history_ids),21,'2026-09-10','2026-09-10T12:00:00.123456Z',next_page[20]);
 if cardinality(last_page) <> 6 or last_page[1] <> next_page[21] or last_page[6] <> '20000000-0000-0000-0000-000000000001' then raise exception 'Final page incorrect'; end if;
 if (select count(*) from public.profile_drive_page((select a from history_ids),21,null,null,null,'tOuReR',2025)) <> 1 then raise exception 'Search/year filter incorrect'; end if;
 if (select count(*) from public.profile_drive_page((select a from history_ids),21,null,null,null,'Sport',2025)) <> 0 then raise exception 'Filter leaked other year'; end if;
 if (select count(*) from public.profile_drive_page((select a from history_ids),21,null,null,null,'%',null)) <> 0 then raise exception 'Search wildcard not treated literally'; end if;
 if (select count(*) from public.profile_drive_page((select b from history_ids),21)) <> 0 then raise exception 'History leaked other user'; end if;
 if (select count(*) from public.profile_drive_page((select a from history_ids),10000)) <> 21 then raise exception 'Unbounded page allowed'; end if;
end $$;
reset role;

-- Later creation time wins the tie; backdated insert must not change latest-car RPM.
insert into public.drives(user_id,car_id,date_driven,created_at,handling,power,sound,comfort,looks,fuel_economy,ownership_status)
select a,c1,'2026-09-10'::date,'2026-09-10T12:00:00.123457Z'::timestamptz,10,10,10,10,10,10,'owned' from history_ids
union all select a,c2,'2024-01-01'::date,'2026-09-15T12:00:00Z'::timestamptz,10,10,10,10,10,10,'owned' from history_ids;
select set_config('request.jwt.claim.sub', b::text, true) from history_ids;
set local role authenticated;
do $$ declare s record; begin
 select * into s from public.profile_drive_stats((select a from history_ids));
 if s.average_rpm <> 5500 or s.cars_driven <> 2 or s.total_drives <> 38 then raise exception 'Latest ordering or public authenticated stats incorrect'; end if;
 if exists(select 1 from pg_proc where oid in ('public.profile_drive_stats(uuid)'::regprocedure,'public.profile_drive_page(uuid,integer,date,timestamptz,uuid,text,integer)'::regprocedure) and prosecdef) then raise exception 'Queries bypass caller RLS'; end if;
end $$;
reset role;
select 'PASS: public stats, full totals, empty account, repeated drives, rounding, cursor ties, filters, bounded pages and caller security' as result;
-- A real zero-rated drive differs from an account without drives.
insert into public.drives(user_id,car_id,date_driven,handling,power,sound,comfort,looks,fuel_economy,ownership_status)
select b,c1,'2026-09-16',0,0,0,0,0,0,'other' from history_ids;
set local role authenticated;
do $$ declare s record; begin
 select * into s from public.profile_drive_stats((select b from history_ids));
 if s.average_rpm is distinct from 0 or s.cars_driven <> 1 or s.total_drives <> 1 then
   raise exception 'Zero-rated history must have a real zero average';
 end if;
end $$;
reset role;
select 'PASS: zero-rated history retains zero RPM' as result;
rollback;
