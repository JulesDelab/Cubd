-- Preserve chosen capitalization while retaining the existing lower(username)
-- unique index. "Jules" and "jules" cannot be registered as separate users.
begin;
alter table public.profiles drop constraint profiles_username_format;
alter table public.profiles add constraint profiles_username_format check (username ~ '^[A-Za-z0-9_]{3,30}$');

create or replace function public.create_auth_profile()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  requested_username text := new.raw_user_meta_data ->> 'username';
begin
  if requested_username is null or requested_username !~ '^[A-Za-z0-9_]{3,30}$' then
    raise exception using errcode = '23514', message = 'A valid Cubd username is required.';
  end if;
  insert into public.profiles (user_id, username, is_admin)
  values (new.id, requested_username, false);
  return new;
end;
$$;
commit;
