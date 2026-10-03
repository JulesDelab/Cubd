import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { AuthButton, AuthMessage } from './auth-ui';
import { useAuth } from '../hooks/use-auth';
import { usePrivateFocus } from '../hooks/use-private-focus';
import { changeFriendship, loadRelationship, saveFollow, type FriendshipAction } from '../lib/social-api';
import type { DirectoryIdentity, RelationshipState } from '../types/social';

export function ConnectionControls({ driver, onChanged }: { driver: DirectoryIdentity; onChanged: () => void }) {
  const { user } = useAuth();
  const scope = usePrivateFocus();
  const [status, setStatus] = useState<{ following: boolean; state: RelationshipState } | null>(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const busy = useRef(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => {
    const request = new AbortController(); controller.current = request;
    setStatus(null); setLoading(true); setError(false);
    if (user && user.id !== driver.userId && scope.visible) void loadRelationship(user.id, driver.userId, request.signal)
      .then(value => { if (!request.signal.aborted) setStatus(value); })
      .catch(() => { if (!request.signal.aborted) setError(true); })
      .finally(() => { if (!request.signal.aborted) setLoading(false); });
    return () => request.abort();
  }, [user?.id, driver.userId, attempt, scope.visible, scope.revision]);
  if (!user || user.id === driver.userId || !scope.visible) return null;
  const change = async (action: FriendshipAction | 'follow') => {
    const request = controller.current;
    if (busy.current || !request || request.signal.aborted || !status) return;
    busy.current = true; setLoading(true); setError(false);
    try {
      const next = action === 'follow'
        ? { ...status, following: await saveFollow(user.id, driver.userId, !status.following, request.signal) }
        : await changeFriendship(user.id, driver.userId, action, request.signal);
      if (!request.signal.aborted) { setStatus(next); onChanged(); }
    } catch { if (!request.signal.aborted) { setError(true); setStatus(null); onChanged(); } }
    finally { busy.current = false; if (!request.signal.aborted) setLoading(false); }
  };
  if (error) return <View><AuthMessage error>Connection status could not be confirmed. Check again before making another change.</AuthMessage>
    <AuthButton title="Retry connection status" secondary onPress={() => setAttempt(value => value + 1)} /></View>;
  if (!status) return <AuthButton title="Loading connections" busy={loading} onPress={() => {}} />;
  return <View>
    {(status.following || driver.journalVisibility === 'public') && <AuthButton secondary={status.following}
      title={status.following ? 'Following · Unfollow' : 'Follow public journal'} busy={loading} onPress={() => void change('follow')} />}
    {status.state === 'none' && <AuthButton title="Request Family" secondary busy={loading} onPress={() => void change('request')} />}
    {status.state === 'outgoing' && <AuthButton title="Request sent · Cancel" secondary busy={loading} onPress={() => void change('cancel')} />}
    {status.state === 'incoming' && <><AuthButton title="Accept Family request" busy={loading} onPress={() => void change('accept')} />
      <AuthButton title="Decline request" secondary busy={loading} onPress={() => void change('decline')} /></>}
    {status.state === 'family' && <AuthButton title="Family · Remove friendship" secondary busy={loading} onPress={() => void change('remove')} />}
  </View>;
}
