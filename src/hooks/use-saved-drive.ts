import { useEffect, useState } from 'react';
import type { Drive } from '../types/drive';
import { supabase } from '../lib/supabase';
import { mapDrive } from '../lib/adapters';
import { UUID_PATTERN } from '../lib/feed';
import { useAuth } from './use-auth';
import { usePrivateFocus } from './use-private-focus';

// A backdated save might be outside the journal's first page. Load exactly that
// confirmed entry instead of changing chronological history or scanning pages.
export function useSavedDrive(ownerId: string, driveId?: string) {
  const { user } = useAuth();
  const scope = usePrivateFocus();
  const identity = `${user?.id}:${ownerId}:${driveId}:${scope.visible}:${scope.revision}`;
  const [result, setResult] = useState<{ identity: string; drive: Drive | null; error: boolean }>({ identity: '', drive: null, error: false });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController(); setResult({ identity, drive: null, error: false });
    if (scope.visible && user?.id === ownerId && driveId && UUID_PATTERN.test(driveId)) {
      void (async () => {
        const { data, error } = await supabase.from('drives').select('*, car:cars!drives_car_id_fkey(*, manufacturer:manufacturers!cars_manufacturer_id_fkey(*))')
          .eq('id', driveId).eq('user_id', ownerId).abortSignal(controller.signal).single();
          if (error) throw error;
          if (!controller.signal.aborted) setResult({ identity, drive: mapDrive(data), error: false });
      })().catch(() => { if (!controller.signal.aborted) setResult({ identity, drive: null, error: true }); });
    }
    return () => controller.abort();
  }, [identity, driveId, ownerId, user?.id, scope.visible, attempt]);
  return { ...(result.identity === identity ? result : { drive: null, error: false }), retry: () => setAttempt(value => value + 1) };
}
