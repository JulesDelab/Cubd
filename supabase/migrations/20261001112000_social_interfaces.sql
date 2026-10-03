begin;
create function public.driver_directory(p_search text default '', p_user_ids uuid[] default null, p_limit integer default 20)
returns table(user_id uuid, username text, display_name text, journal_visibility text, can_view_journal boolean)
language sql stable security definer set search_path = '' as $$
  select p.user_id, p.username, p.display_name, p.journal_visibility, cubd_private.can_read_journal(p.user_id)
  from public.profiles p where auth.uid() is not null
    and (p_user_ids is null or p.user_id = any(p_user_ids))
    and (coalesce(p_search, '') = '' or position(lower(left(p_search, 30)) in lower(p.username)) > 0)
  order by lower(p.username), p.user_id
  limit greatest(1, least(coalesce(p_limit, 20), 100));
$$;
create function public.family_drive_page(p_limit integer default 11, p_before_created timestamptz default null, p_before_id uuid default null)
returns setof public.drives language sql stable security invoker set search_path = '' as $$
  select d.* from public.drives d where cubd_private.is_family(d.user_id)
    and (p_before_created is null or d.created_at < p_before_created or (d.created_at = p_before_created and d.id > p_before_id))
  order by d.created_at desc, d.id asc limit greatest(1, least(coalesce(p_limit, 11), 21));
$$;
create function public.community_drive_page(p_limit integer default 11, p_before_created timestamptz default null, p_before_id uuid default null)
returns setof public.drives language sql stable security invoker set search_path = '' as $$
  select d.* from public.drives d join public.profiles p on p.user_id = d.user_id
  where p.journal_visibility = 'public' and not cubd_private.is_family(d.user_id)
    and exists (select 1 from public.profile_follows f where f.follower_id = auth.uid() and f.following_id = d.user_id)
    and (p_before_created is null or d.created_at < p_before_created or (d.created_at = p_before_created and d.id > p_before_id))
  order by d.created_at desc, d.id asc limit greatest(1, least(coalesce(p_limit, 11), 21));
$$;
revoke all on function public.driver_directory(text, uuid[], integer),
  public.family_drive_page(integer, timestamptz, uuid), public.community_drive_page(integer, timestamptz, uuid) from public, anon;
grant execute on function public.driver_directory(text, uuid[], integer),
  public.family_drive_page(integer, timestamptz, uuid), public.community_drive_page(integer, timestamptz, uuid) to authenticated;
create function public.incoming_request_count() returns bigint
language sql stable security invoker set search_path = '' as $$
  select count(*) from public.friendships f where f.state = 'pending' and f.requester_id <> auth.uid();
$$;
create function public.connection_directory(p_mode text, p_limit integer default 21, p_after_id uuid default null)
returns table(user_id uuid, username text, display_name text, journal_visibility text, can_view_journal boolean,
  relationship_state text, following boolean)
language sql stable security definer set search_path = '' as $$
  with edges as (
    select case when f.user_low = auth.uid() then f.user_high else f.user_low end target,
      case when f.state = 'accepted' then 'family' when f.requester_id = auth.uid() then 'outgoing' else 'incoming' end relation
    from public.friendships f where auth.uid() in (f.user_low, f.user_high)),
  connections as (select target from edges union select following_id from public.profile_follows where follower_id = auth.uid())
  select p.user_id, p.username, p.display_name, p.journal_visibility, cubd_private.can_read_journal(p.user_id),
    coalesce(e.relation, 'none'), exists(select 1 from public.profile_follows ff where ff.follower_id = auth.uid() and ff.following_id = p.user_id)
  from connections c join public.profiles p on p.user_id = c.target left join edges e on e.target = c.target
  where auth.uid() is not null and (p_after_id is null or p.user_id > p_after_id)
    and ((p_mode = 'requests' and e.relation in ('incoming', 'outgoing')) or (p_mode = 'family' and e.relation = 'family')
      or (p_mode = 'following' and exists(select 1 from public.profile_follows ff where ff.follower_id = auth.uid() and ff.following_id = p.user_id)))
  order by p.user_id limit greatest(1, least(coalesce(p_limit, 21), 21));
$$;
revoke all on function public.incoming_request_count(), public.connection_directory(text, integer, uuid) from public, anon;
grant execute on function public.incoming_request_count(), public.connection_directory(text, integer, uuid) to authenticated;
commit;
