import { Image } from 'expo-image';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, type StyleProp, type ImageStyle } from 'react-native';
import { useAuth } from '../hooks/use-auth';
import { usePrivateFocus } from '../hooks/use-private-focus';
import { drivePhotoSource } from '../lib/drive-photo';
import { Brand } from '../constants/brand';

export function DrivePhoto({ reference, title, style }: { reference: string | null; title: string; style: StyleProp<ImageStyle> }) {
  const { session } = useAuth();
  const scope = usePrivateFocus();
  const source = useMemo(() => drivePhotoSource(reference, process.env.EXPO_PUBLIC_SUPABASE_URL, session?.access_token,
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY), [reference, session?.access_token]);
  const authEpoch = useRef({ token: session?.access_token, revision: 0 });
  if (authEpoch.current.token !== session?.access_token) authEpoch.current = { token: session?.access_token, revision: authEpoch.current.revision + 1 };
  const identity = `${session?.user.id}:${authEpoch.current.revision}:${reference}:${scope.visible}:${scope.revision}`;
  const [failure, setFailure] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const requestKey = `${identity}:${retry}`;
  const [webPhoto, setWebPhoto] = useState<{ identity: string; uri: string } | null>(null);
  useEffect(() => {
    if (Platform.OS !== 'web' || !scope.visible || !source) return;
    const controller = new AbortController(); let objectUrl: string | null = null;
    // Expo Image 57's headers loader uses no-cache on web, which still stores
    // bytes. Fetch with no-store ourselves and revoke the transient blob URL.
    void fetch(source.uri, { headers: source.headers, cache: 'no-store', signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error('Photo unavailable');
        const blob = await response.blob();
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(blob); setWebPhoto({ identity: requestKey, uri: objectUrl });
      }).catch(() => { if (!controller.signal.aborted) setFailure(requestKey); });
    return () => { controller.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [requestKey, scope.visible, source]);
  if (!reference || !scope.visible || !session) return null;
  if (!source || failure === requestKey) return <View><Text style={styles.note}>Photo unavailable</Text>
    {source && <Pressable accessibilityRole="button" style={styles.retry} onPress={() => { setFailure(null); setRetry(value => value + 1); }}>
      <Text style={styles.link}>Retry photo</Text></Pressable>}</View>;
  if (Platform.OS === 'web' && webPhoto?.identity !== requestKey) return <Text style={styles.note}>Loading photo…</Text>;
  return <Image key={requestKey} source={Platform.OS === 'web' && webPhoto ? { uri: webPhoto.uri } : source} style={style} contentFit="cover" cachePolicy="none"
    recyclingKey={`${session.user.id}:${reference}:${scope.revision}:${retry}`} accessible accessibilityLabel={`Drive photo of ${title}`}
    onError={() => setFailure(requestKey)} />;
}
const styles = StyleSheet.create({ note: { color: Brand.muted, fontSize: 12 },
  retry: { minHeight: 48, justifyContent: 'center' }, link: { color: Brand.azure } });
