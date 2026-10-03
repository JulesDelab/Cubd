import { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { AuthButton, AuthMessage } from './auth-ui';
import { Brand } from '../constants/brand';
import { saveVisibility } from '../lib/social-api';
import type { JournalVisibility } from '../types/social';

export function JournalVisibilitySetting({ owner, value, onChanged }: { owner: string; value: JournalVisibility; onChanged: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const active = useRef<AbortController | null>(null);
  const saving = useRef(false);
  useEffect(() => () => active.current?.abort(), []);
  const save = async (next: JournalVisibility) => {
    if (saving.current || next === value) return;
    saving.current = true; setBusy(true); setError(false);
    const controller = new AbortController(); active.current = controller;
    try { await saveVisibility(owner, next, controller.signal); if (!controller.signal.aborted) onChanged(); }
    catch { if (!controller.signal.aborted) setError(true); }
    finally { saving.current = false; if (!controller.signal.aborted) setBusy(false); }
  };
  return <View>
    <Text style={{ color: Brand.muted, fontSize: 13, lineHeight: 21 }}>Journal visibility: {value === 'public' ? 'Public' : 'Family-only'}. Applies to all drives, photos, favorites and statistics. Family-only drives are excluded from public car scores.</Text>
    <AuthButton title={value === 'public' ? 'Public · Selected' : 'Make journal Public'} secondary busy={busy} onPress={() => void save('public')} />
    <AuthButton title={value === 'family_only' ? 'Family-only · Selected' : 'Make journal Family-only'} secondary busy={busy} onPress={() => void save('family_only')} />
    {error && <><AuthMessage error>Visibility could not be confirmed. Refresh to check whether the change saved.</AuthMessage>
      <AuthButton title="Check saved visibility" secondary onPress={onChanged} /></>}
  </View>;
}
