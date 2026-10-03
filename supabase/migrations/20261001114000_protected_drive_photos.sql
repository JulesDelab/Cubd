begin;
set local lock_timeout = '5s';
create index drives_photo_path_idx on public.drives(photo_path) where photo_path is not null;
-- Keep bucket ID and object references. The public endpoint must stop serving
-- bytes before a compatible client makes Family-only journals available.
update storage.buckets set public = false where id = 'drive-photos';
-- Enable privacy changes only in the transaction that protects photo bytes.
grant update(journal_visibility) on public.profiles to authenticated;
create policy drive_photos_journal_read on storage.objects for select to authenticated
  using (bucket_id = 'drive-photos' and exists (
    select 1 from public.drives d where d.photo_path = 'drive-photos/' || name
      and cubd_private.can_read_journal(d.user_id)));
-- Existing owner-folder policies still permit upload before a drive is saved
-- and cleanup after failure. Their UPDATE/DELETE ownership checks are retained.
commit;
