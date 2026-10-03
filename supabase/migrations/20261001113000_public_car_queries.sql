begin;
create index drives_car_driver_latest_idx on public.drives
  (car_id, user_id, date_driven desc, created_at desc, id asc);
create function public.public_car_stats(p_car_id uuid)
returns table(total_drives bigint, drivers bigint, average_rpm integer)
language sql stable security invoker set search_path = '' as $$
  with eligible as (select d.* from public.drives d join public.profiles p on p.user_id = d.user_id
    where d.car_id = p_car_id and p.journal_visibility = 'public'),
  latest as (select distinct on (user_id) round((handling + power + sound + comfort + looks + fuel_economy)::numeric / 6 * 1000) rpm
    from eligible order by user_id, date_driven desc, created_at desc, id asc)
  select (select count(*) from eligible), count(*), round(avg(rpm))::integer from latest;
$$;
create function public.public_car_drive_page(p_car_id uuid, p_limit integer default 11,
  p_before_date date default null, p_before_created timestamptz default null, p_before_id uuid default null)
returns setof public.drives language sql stable security invoker set search_path = '' as $$
  select d.* from public.drives d join public.profiles p on p.user_id = d.user_id
  where d.car_id = p_car_id and p.journal_visibility = 'public'
    and (p_before_date is null or d.date_driven < p_before_date
      or (d.date_driven = p_before_date and d.created_at < p_before_created)
      or (d.date_driven = p_before_date and d.created_at = p_before_created and d.id > p_before_id))
  order by d.date_driven desc, d.created_at desc, d.id asc limit greatest(1, least(coalesce(p_limit, 11), 21));
$$;
revoke all on function public.public_car_stats(uuid), public.public_car_drive_page(uuid, integer, date, timestamptz, uuid) from public, anon;
grant execute on function public.public_car_stats(uuid), public.public_car_drive_page(uuid, integer, date, timestamptz, uuid) to authenticated;
commit;
