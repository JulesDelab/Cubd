-- Proposed follow/feed schema. Not yet applied or verified on DEV; use the
-- approved dashboard-first workflow in README before recording deployment.
begin;
set local lock_timeout = '5s';
create table public.profile_follows (
  id uuid primary key default gen_random_uuid(),
  follower_id uuid not null references public.profiles(user_id),
  following_id uuid not null references public.profiles(user_id),
  created_at timestamptz not null default now(),
  constraint profile_follows_unique unique (follower_id, following_id),
  constraint profile_follows_not_self check (follower_id <> following_id)
);
alter table public.profile_follows enable row level security;
revoke all on public.profile_follows from public, anon, authenticated, service_role;
grant select, delete on public.profile_follows to authenticated;
grant insert (follower_id, following_id) on public.profile_follows to authenticated;
grant select, insert, update, delete on public.profile_follows to service_role;
create policy profile_follows_read on public.profile_follows for select to authenticated
  using (follower_id = (select auth.uid()));
create policy profile_follows_insert on public.profile_follows for insert to authenticated
  with check (follower_id = (select auth.uid()));
create policy profile_follows_delete on public.profile_follows for delete to authenticated
  using (follower_id = (select auth.uid()));
create index drives_feed_order_idx on public.drives (created_at desc, id asc);
create index drives_driver_feed_idx on public.drives (user_id, created_at desc, id asc);
create function public.following_drive_page(
  p_limit integer default 11, p_before_created timestamptz default null, p_before_id uuid default null
)
returns setof public.drives
language sql stable security invoker set search_path = '' as $$
  select d.* from public.drives d
  where (select auth.uid()) is not null
    and exists (select 1 from public.profile_follows f
      where f.follower_id = (select auth.uid()) and f.following_id = d.user_id)
    and (p_before_created is null or d.created_at < p_before_created
      or (d.created_at = p_before_created and d.id > p_before_id))
  order by d.created_at desc, d.id asc
  limit greatest(1, least(coalesce(p_limit, 11), 21));
$$;
revoke all on function public.following_drive_page(integer, timestamptz, uuid) from public, anon;
grant execute on function public.following_drive_page(integer, timestamptz, uuid) to authenticated;
commit;
