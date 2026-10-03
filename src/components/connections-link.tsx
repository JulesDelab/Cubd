import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { Pressable, Text } from 'react-native';
import { useAuth } from '../hooks/use-auth';
import { usePrivateFocus } from '../hooks/use-private-focus';
import { loadIncomingCount } from '../lib/social-api';
import { Brand } from '../constants/brand';
export function ConnectionsLink() {
  const { user } = useAuth();
  const scope = usePrivateFocus();
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    const request = new AbortController(); setCount(null);
    if (user && scope.visible) void loadIncomingCount(request.signal).then(value => { if (!request.signal.aborted) setCount(value); }).catch(() => {});
    return () => request.abort();
  }, [user?.id, scope.visible, scope.revision]);
  // This link is used on Feed and /profile/[userId]; document-relative '..'
  // resolves to the root Connections route from both locations.
  return <Pressable accessibilityRole="button" style={{ minHeight: 48, justifyContent: 'center' }} onPress={() => router.push('../connections')}>
    <Text style={{ color: Brand.azure, fontSize: 13 }}>Connections{count !== null && count > 0 ? ` · ${count} incoming ${count === 1 ? 'request' : 'requests'}` : ''}</Text>
  </Pressable>;
}
