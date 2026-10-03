begin;
set local lock_timeout = '5s';
alter table public.profiles add column journal_visibility text not null default 'public'
  check (journal_visibility in ('public', 'family_only'));

-- Helpers are outside the exposed public API, with fixed search paths. Definer
-- reads avoid recursive profiles/friendships RLS and disclose only a boolean.
create function cubd_private.is_family(p_user_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and exists (
    select 1 from public.friendships f where f.state = 'accepted'
      and f.user_low = least(auth.uid(), p_user_id) and f.user_high = greatest(auth.uid(), p_user_id));
$$;
create function cubd_private.can_read_journal(p_user_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and exists (select 1 from public.profiles p where p.user_id = p_user_id
    and (p.user_id = auth.uid() or p.journal_visibility = 'public' or cubd_private.is_family(p.user_id)));
$$;
revoke all on function cubd_private.is_family(uuid), cubd_private.can_read_journal(uuid) from public, anon;
grant usage on schema cubd_private to authenticated;
grant execute on function cubd_private.is_family(uuid), cubd_private.can_read_journal(uuid) to authenticated;

drop policy profiles_read on public.profiles;
drop policy drives_read on public.drives;
create policy profiles_read on public.profiles for select to authenticated
  using (cubd_private.can_read_journal(user_id));
create policy drives_read on public.drives for select to authenticated
  using (cubd_private.can_read_journal(user_id));
revoke select on public.profiles, public.drives from anon;
revoke execute on function public.profile_drive_stats(uuid),
  public.profile_drive_page(uuid, integer, date, timestamptz, uuid, text, integer) from anon;

drop policy profile_follows_insert on public.profile_follows;
create policy profile_follows_insert on public.profile_follows for insert to authenticated
  with check (follower_id = (select auth.uid()) and exists (
    select 1 from public.profiles p where p.user_id = following_id and p.journal_visibility = 'public'));
commit;
