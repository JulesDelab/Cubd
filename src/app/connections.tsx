import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppNavigation } from '../components/app-navigation';
import { AuthButton, AuthMessage } from '../components/auth-ui';
import { ConnectionControls } from '../components/connection-controls';
import { Brand } from '../constants/brand';
import { JournalLayout, Spacing } from '../constants/theme';
import { useAuth } from '../hooks/use-auth';
import { usePrivateFocus } from '../hooks/use-private-focus';
import { useScreenFocus, blurBeforeNavigation } from '../hooks/use-screen-focus';
import { loadConnections, type ConnectionsMode } from '../lib/social-api';
import type { Connection } from '../types/social';

type Result = { identity: string; entries: Connection[]; nextId: string | null; loading: boolean; error: boolean; moreError: boolean };
export default function ConnectionsPage() {
  const { user } = useAuth();
  const screenFocus = useScreenFocus();
  const scope = usePrivateFocus();
  const [mode, setMode] = useState<ConnectionsMode>('requests');
  const [attempt, setAttempt] = useState(0);
  const identity = `${user?.id}:${mode}:${scope.visible}:${scope.revision}:${attempt}`;
  const [result, setResult] = useState<Result>({ identity: '', entries: [], nextId: null, loading: true, error: false, moreError: false });
  const active = useRef<AbortController | null>(null);
  const busy = useRef(false);
  useEffect(() => {
    const request = new AbortController(); active.current = request; busy.current = false;
    setResult({ identity, entries: [], nextId: null, loading: true, error: false, moreError: false });
    if (user && scope.visible) void loadConnections(mode, request.signal).then(page => {
      if (!request.signal.aborted) setResult({ identity, ...page, loading: false, error: false, moreError: false });
    }).catch(() => { if (!request.signal.aborted) setResult(previous => ({ ...previous, loading: false, error: true })); });
    return () => request.abort();
  }, [identity, mode, user?.id, scope.visible]);
  const current = result.identity === identity ? result : null;
  const refresh = () => setAttempt(value => value + 1);
  const more = async () => {
    const request = active.current;
    if (!request || request.signal.aborted || !current?.nextId || busy.current) return;
    busy.current = true; setResult(previous => ({ ...previous, loading: true, moreError: false }));
    try {
      const page = await loadConnections(mode, request.signal, current.nextId);
      if (!request.signal.aborted) setResult(previous => ({ ...previous, nextId: page.nextId, loading: false,
        entries: [...previous.entries, ...page.entries.filter(entry => !previous.entries.some(old => old.driver.userId === entry.driver.userId))] }));
    } catch { if (!request.signal.aborted) setResult(previous => ({ ...previous, loading: false, moreError: true })); }
    finally { busy.current = false; }
  };
  return <SafeAreaView {...screenFocus} style={styles.screen}>
    <FlatList data={current?.entries ?? []} keyExtractor={entry => entry.driver.userId} contentContainerStyle={styles.content}
      ListHeaderComponent={<>
        <Pressable accessibilityRole="button" style={styles.action} onPress={() => { blurBeforeNavigation(); if (router.canGoBack()) router.back(); else router.replace('/'); }}><Text style={styles.link}>‹ Back</Text></Pressable>
        <Text accessibilityRole="header" style={styles.title}>Connections</Text>
        <Text style={styles.note}>Family accepts your request. Following keeps up with public journals independently.</Text>
        <View style={styles.tabs}>{(['requests', 'family', 'following'] as const).map(value => <Pressable key={value} accessibilityRole="button"
          accessibilityState={{ selected: mode === value }} style={styles.action} onPress={() => setMode(value)}>
          <Text style={mode === value ? styles.selected : styles.note}>{value.charAt(0).toUpperCase() + value.slice(1)}</Text></Pressable>)}</View>
        <AuthButton title="Find people" secondary onPress={() => router.push('/people')} />
        <AuthButton title="Refresh connections" secondary onPress={refresh} />
        {current?.error && <AuthMessage error>Connections could not load. Check your connection and refresh.</AuthMessage>}
      </>}
      ListEmptyComponent={current?.loading || !current ? <ActivityIndicator color={Brand.azure} /> : !current.error ? <Text style={styles.note}>No {mode} yet.</Text> : null}
      renderItem={({ item }) => <View style={styles.person}>
        <Pressable accessibilityRole="button" style={styles.action} onPress={() => router.push({ pathname: '/profile/[userId]', params: { userId: item.driver.userId } })}>
          <Text style={styles.name}>{item.driver.displayName || item.driver.username}</Text><Text style={styles.note}>@{item.driver.username} · {item.state === 'incoming' ? 'Incoming request' : item.state === 'outgoing' ? 'Request sent' : item.state === 'family' ? 'Family' : 'Following'}</Text>
          {item.driver.journalVisibility === 'family_only' && <Text style={styles.note}>Family-only journal{item.driver.canViewJournal ? '' : ' · Locked'}</Text>}
        </Pressable><ConnectionControls driver={item.driver} onChanged={refresh} />
      </View>}
      ListFooterComponent={<View>{current?.moreError && <AuthMessage error>More connections could not load. Retry.</AuthMessage>}
        {current?.nextId && <AuthButton title="More connections" secondary busy={current.loading} onPress={() => void more()} />}</View>} />
    <AppNavigation active={null} />
  </SafeAreaView>;
}
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Brand.background }, content: { padding: Spacing.three, width: '100%', maxWidth: JournalLayout.contentWidth, alignSelf: 'center' },
  title: { color: Brand.cream, fontSize: 28, fontWeight: '700', marginVertical: Spacing.two }, note: { color: Brand.muted, fontSize: 13, lineHeight: 21 },
  action: { minHeight: 48, justifyContent: 'center' }, link: { color: Brand.azure }, tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.three },
  selected: { color: Brand.azure, fontSize: 14, fontWeight: '700' }, person: { paddingVertical: Spacing.three, borderBottomWidth: 1, borderBottomColor: Brand.border },
  name: { color: Brand.cream, fontSize: 18, fontWeight: '600' },
});
