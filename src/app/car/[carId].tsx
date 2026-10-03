import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AuthButton, AuthMessage } from "../../components/auth-ui";
import { DriveHistoryCard } from "../../components/drive-history-card";
import { RpmCard } from "../../components/rpm-card";
import { Brand } from "../../constants/brand";
import { MaxContentWidth, Spacing } from "../../constants/theme";
import { blurBeforeNavigation, useScreenFocus } from "../../hooks/use-screen-focus";
import { CAR_MORE_SIZE, CAR_PAGE_SIZE, loadCar, loadCarDrivePage, loadCarStats, loadDriverNames, type CarStats } from "../../lib/car-page";
import { carDetails, carTitle } from "../../lib/catalog";
import { appendDrivePage, type DriveCursor } from "../../lib/drive-history";
import type { Car } from "../../types/car";
import type { Drive } from "../../types/drive";
import { useAuth } from '../../hooks/use-auth';
import { usePrivateFocus } from '../../hooks/use-private-focus';
import { CarText } from '../../components/car-text';

type CarData = { car: Car; drives: Drive[]; names: Record<string, string>; stats: CarStats; nextCursor: DriveCursor | null };

export default function CarPage() {
  const { carId } = useLocalSearchParams<{ carId: string }>();
  return <CarContent key={carId} carId={carId} />;
}

function CarContent({ carId }: { carId: string }) {
  const screenFocus = useScreenFocus();
  const { user } = useAuth();
  const scope = usePrivateFocus();
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState<CarData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [missing, setMissing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState(false);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const request = useRef<AbortController | null>(null);
  const moreBusy = useRef(false);
  useEffect(() => {
    const controller = new AbortController();
    request.current = controller;
    setData(null); setLoading(true); setError(false); setMissing(false); setMoreError(false);
    if (!scope.visible || !user) return () => controller.abort();
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(carId)) {
      setLoading(false); setMissing(true);
      return () => controller.abort();
    }
    void Promise.all([loadCar(carId, controller.signal), loadCarDrivePage(carId, controller.signal, CAR_PAGE_SIZE), loadCarStats(carId, controller.signal)])
      .then(async ([car, page, stats]) => {
        if (!car) { if (!controller.signal.aborted) setMissing(true); return; }
        const names = await loadDriverNames(page.drives, controller.signal);
        if (!controller.signal.aborted) setData({ car, drives: page.drives, names, stats, nextCursor: page.nextCursor });
      }).catch(() => { if (!controller.signal.aborted) setError(true); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [carId, attempt, user?.id, scope.visible, scope.revision]);

  const back = () => { blurBeforeNavigation(); if (router.canGoBack()) router.back(); else router.replace("/"); };
  const loadMore = async () => {
    const controller = request.current;
    const cursor = data?.nextCursor;
    if (!controller || controller.signal.aborted || !cursor || moreBusy.current) return;
    moreBusy.current = true; setLoadingMore(true); setMoreError(false);
    try {
      const page = await loadCarDrivePage(carId, controller.signal, CAR_MORE_SIZE, cursor);
      const names = await loadDriverNames(page.drives, controller.signal);
      if (!controller.signal.aborted) setData(previous => previous ? { ...previous,
        drives: appendDrivePage(previous.drives, page.drives), names: { ...previous.names, ...names }, nextCursor: page.nextCursor } : null);
    } catch { if (!controller.signal.aborted) setMoreError(true); }
    finally { moreBusy.current = false; if (!controller.signal.aborted) setLoadingMore(false); }
  };
  return <SafeAreaView {...screenFocus} style={styles.screen}>
    <View style={styles.topBar}><Pressable onPress={back} accessibilityRole="button" style={styles.back}><Text style={styles.link}>‹ Back</Text></Pressable></View>
    {!scope.visible || loading ? <View style={styles.state}><Text style={styles.muted}>Loading car and public drives…</Text></View>
      : error ? <View style={styles.state}><AuthMessage error>Car details could not load. Check your connection and try again.</AuthMessage>
        <AuthButton title="Retry" onPress={() => setAttempt(value => value + 1)} /></View>
      : missing || !data ? <View style={styles.state}><Text style={styles.muted}>This car is unavailable.</Text></View>
      : <FlatList data={data.drives} extraData={expanded} keyExtractor={drive => drive.id}
        contentContainerStyle={styles.content}
        ListHeaderComponent={<>
          <Text style={styles.eyebrow}>PUBLIC CAR PAGE</Text>
          <CarText accessibilityRole="header" style={styles.title}>{carTitle(data.car)}</CarText>
          <Text style={styles.detail}>{carDetails(data.car)}</Text>
          <View style={styles.stripes}><View style={[styles.stripe, { backgroundColor: Brand.navy }]} />
            <View style={[styles.stripe, { backgroundColor: Brand.azure }]} /><View style={[styles.stripe, { backgroundColor: Brand.red }]} /></View>
          <RpmCard label="COMMUNITY RPM" rpm={data.stats.averageRPM}>
            <View style={styles.scoreMeta}>
              <Text style={styles.muted}>Public journals only. Average of each driver’s latest drive of this car. Each drive’s RPM summarizes six equally weighted ratings.</Text>
              <Text style={styles.muted}>{data.stats.drivers} {data.stats.drivers === 1 ? "driver" : "drivers"} · {data.stats.drives} {data.stats.drives === 1 ? "drive" : "drives"}</Text>
            </View>
          </RpmCard>
          <AuthButton title="Log your drive of this car" onPress={() => { blurBeforeNavigation(); router.push({ pathname: "/drive/new", params: { carId } }); }} />
          <AuthButton title="Refresh public drives" secondary onPress={() => { setExpanded(new Set()); setAttempt(value => value + 1); }} />
          <Text accessibilityRole="header" style={styles.heading}>Public drives & reviews</Text>
          <Text style={styles.muted}>Newest driven date first. Tap a drive to see ratings, review and photo.</Text>
        </>}
        ListEmptyComponent={<Text style={styles.empty}>No public drives yet. Log your experience in your Journal.</Text>}
        ListFooterComponent={<View style={styles.footer}>
          {moreError && <AuthMessage error>Older drives could not load. The drives above are still here.</AuthMessage>}
          {data.nextCursor ? <AuthButton title={moreError ? "Retry older drives" : "Show more"} busy={loadingMore} onPress={() => void loadMore()} />
            : data.drives.length > 0 && <Text style={styles.muted}>All public drives shown.</Text>}
        </View>}
        renderItem={({ item }) => <DriveHistoryCard drive={item} driverName={data.names[item.userId] ?? "Driver unavailable"}
          expanded={expanded.has(item.id)} onToggle={() => setExpanded(previous => {
            const next = new Set(previous); if (next.has(item.id)) next.delete(item.id); else next.add(item.id); return next;
          })} onOpenDriver={() => { blurBeforeNavigation(); router.push({ pathname: "/profile/[userId]", params: { userId: item.userId } }); }} />}
      />}
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Brand.background },
  topBar: { paddingHorizontal: Spacing.three }, back: { minHeight: 48, justifyContent: "center" },
  link: { color: Brand.azure, fontSize: 17, fontWeight: "700" },
  state: { padding: Spacing.four, gap: Spacing.three },
  content: { padding: Spacing.three, paddingBottom: Spacing.six, width: "100%", maxWidth: MaxContentWidth, alignSelf: "center" },
  eyebrow: { color: Brand.muted, fontSize: 11, fontWeight: "800", letterSpacing: 1.5 },
  title: { color: Brand.cream, fontSize: 34, fontWeight: "900", marginTop: Spacing.two },
  detail: { color: Brand.muted, fontSize: 17, marginTop: Spacing.one },
  stripes: { flexDirection: "row", height: 5, borderRadius: 3, overflow: "hidden", marginVertical: Spacing.four }, stripe: { flex: 1 },
  scoreMeta: { gap: Spacing.two, marginTop: Spacing.three },
  muted: { color: Brand.muted, fontSize: 13, lineHeight: 20 },
  heading: { color: Brand.cream, fontSize: 22, fontWeight: "800", marginTop: Spacing.four, marginBottom: Spacing.two },
  empty: { color: Brand.muted, fontSize: 15, lineHeight: 23, marginTop: Spacing.four }, footer: { marginTop: Spacing.two, gap: Spacing.two },
});
