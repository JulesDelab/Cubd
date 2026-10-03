import { mapDrive } from './adapters';
import { loadDirectory } from './directory';
import { feedPage, validateFeedCursor, FEED_SIZE, FEED_MORE_SIZE, type FeedCursor, type FeedMode, type FeedPage } from './feed';
import { throwSocialError } from './social-api';
import { supabase } from './supabase';

export async function loadFeed(mode: FeedMode, signal: AbortSignal, size = FEED_SIZE, cursor: FeedCursor | null = null): Promise<FeedPage> {
  if (!Number.isInteger(size) || size < 1 || size > FEED_MORE_SIZE) throw new Error('Invalid feed size');
  if (cursor) validateFeedCursor(cursor);
  const result = await supabase.rpc(mode === 'family' ? 'family_drive_page' : 'community_drive_page', {
    p_limit: size + 1, ...(cursor ? { p_before_created: cursor.createdAt, p_before_id: cursor.id } : {}),
  }).select('*, car:cars!drives_car_id_fkey(*, manufacturer:manufacturers!cars_manufacturer_id_fkey(*))')
    .order('created_at', { ascending: false }).order('id').abortSignal(signal);
  if (result.error) throwSocialError(result.error);
  const drives = result.data.map(mapDrive);
  const drivers = await loadDirectory(signal, [...new Set(drives.slice(0, size).map(drive => drive.userId))]);
  // Visibility may change between the drive query and directory query.
  const allowed = new Set(drivers.filter(driver => driver.canViewJournal
    && (mode === 'family' || driver.journalVisibility === 'public')).map(driver => driver.userId));
  const page = feedPage(drives, drivers, size, mode === 'family');
  return { ...page, entries: page.entries.filter(entry => allowed.has(entry.drive.userId)) };
}
export async function searchPeople(search: string, ownId: string, signal: AbortSignal) {
  if (!search.trim()) return [];
  return (await loadDirectory(signal, undefined, search)).filter(driver => driver.userId !== ownId);
}
