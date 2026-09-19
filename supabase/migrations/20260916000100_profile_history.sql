begin;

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
grant execute on function public.profile_drive_stats(uuid) to anon, authenticated;
grant execute on function public.profile_drive_page(uuid, integer, date, timestamptz, uuid, text, integer) to anon, authenticated;

commit;
