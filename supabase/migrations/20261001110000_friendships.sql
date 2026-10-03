begin;
set local lock_timeout = '5s';
create table public.friendships (
  id uuid primary key default gen_random_uuid(),
  user_low uuid not null references public.profiles(user_id) on delete cascade,
  user_high uuid not null references public.profiles(user_id) on delete cascade,
  requester_id uuid not null references public.profiles(user_id) on delete cascade,
  state text not null default 'pending' check (state in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  constraint friendships_pair unique (user_low, user_high),
  constraint friendships_order check (user_low < user_high),
  constraint friendships_requester check (requester_id in (user_low, user_high)),
  constraint friendships_acceptance check ((state = 'accepted') = (accepted_at is not null))
);
create index friendships_high_idx on public.friendships(user_high, state);
alter table public.friendships enable row level security;
revoke all on public.friendships from public, anon, authenticated;
grant select on public.friendships to authenticated;
grant all on public.friendships to service_role;
create policy friendships_participants on public.friendships for select to authenticated
  using ((select auth.uid()) in (user_low, user_high));

-- The unordered unique pair serializes duplicate and crossed requests. A crossed
-- request returns the incoming pending row; it never accepts on the caller's behalf.
create function public.request_friendship(p_user_id uuid) returns setof public.friendships
language plpgsql security definer set search_path = '' as $$
declare caller uuid := auth.uid();
begin
  if caller is null or caller = p_user_id or p_user_id is null then
    raise exception 'Choose another driver' using errcode = '22023';
  end if;
  insert into public.friendships(user_low, user_high, requester_id)
    values (least(caller, p_user_id), greatest(caller, p_user_id), caller)
    on conflict (user_low, user_high) do nothing;
  return query select f.* from public.friendships f
    where f.user_low = least(caller, p_user_id) and f.user_high = greatest(caller, p_user_id);
end;
$$;
create function public.accept_friendship(p_user_id uuid) returns setof public.friendships
language plpgsql security definer set search_path = '' as $$
declare caller uuid := auth.uid(); item public.friendships;
begin
  if caller is null then raise exception 'Sign in required' using errcode = '42501'; end if;
  select * into item from public.friendships f
    where f.user_low = least(caller, p_user_id) and f.user_high = greatest(caller, p_user_id) for update;
  if not found or item.requester_id = caller then
    raise exception 'Only the recipient can accept' using errcode = '42501';
  end if;
  update public.friendships set state = 'accepted', accepted_at = coalesce(accepted_at, now()) where id = item.id;
  return query select * from public.friendships where id = item.id;
end;
$$;
create schema if not exists cubd_private;
revoke all on schema cubd_private from public, anon, authenticated;
create function cubd_private.end_friendship(p_user_id uuid, p_action text) returns void
language plpgsql security definer set search_path = '' as $$
declare caller uuid := auth.uid(); item public.friendships;
begin
  if caller is null then raise exception 'Sign in required' using errcode = '42501'; end if;
  select * into item from public.friendships f
    where f.user_low = least(caller, p_user_id) and f.user_high = greatest(caller, p_user_id) for update;
  if not found then return; end if;
  if not ((p_action = 'cancel' and item.state = 'pending' and item.requester_id = caller)
    or (p_action = 'decline' and item.state = 'pending' and item.requester_id <> caller)
    or (p_action = 'remove' and item.state = 'accepted')) then
    raise exception 'This action is not allowed' using errcode = '42501';
  end if;
  delete from public.friendships where id = item.id;
end;
$$;
revoke all on function cubd_private.end_friendship(uuid, text) from public, anon, authenticated;
create function public.cancel_friendship(p_user_id uuid) returns void
language sql security definer set search_path = '' as $$ select cubd_private.end_friendship(p_user_id, 'cancel'); $$;
create function public.decline_friendship(p_user_id uuid) returns void
language sql security definer set search_path = '' as $$ select cubd_private.end_friendship(p_user_id, 'decline'); $$;
create function public.remove_friendship(p_user_id uuid) returns void
language sql security definer set search_path = '' as $$ select cubd_private.end_friendship(p_user_id, 'remove'); $$;
revoke all on function public.request_friendship(uuid), public.accept_friendship(uuid),
  public.cancel_friendship(uuid), public.decline_friendship(uuid), public.remove_friendship(uuid) from public, anon;
grant execute on function public.request_friendship(uuid), public.accept_friendship(uuid),
  public.cancel_friendship(uuid), public.decline_friendship(uuid), public.remove_friendship(uuid) to authenticated;
commit;
