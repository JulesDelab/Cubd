import { mapDirectoryIdentity } from './social';
import { UUID_PATTERN } from './feed';
import { supabase } from './supabase';

export async function loadDirectory(signal: AbortSignal, ids?: string[], search = '') {
  if (ids?.some(id => !UUID_PATTERN.test(id)) || (ids && ids.length > 100)) throw new Error('Invalid directory request');
  if (ids?.length === 0) return [];
  const { data, error } = await supabase.rpc('driver_directory', {
    p_search: search.trim(), ...(ids ? { p_user_ids: ids } : {}), p_limit: ids ? 100 : 20,
  }).abortSignal(signal);
  if (error) throw error;
  return data.map(mapDirectoryIdentity);
}
