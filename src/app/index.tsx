import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AccountState } from "../components/account-state";
import { AppNavigation } from "../components/app-navigation";
import { AuthButton, AuthMessage } from "../components/auth-ui";
import { DrivePost } from "../components/drive-post";
import { ConnectionsLink } from '../components/connections-link';
import { Brand } from "../constants/brand";
import { JournalLayout, Spacing } from "../constants/theme";
import { useProfile } from "../hooks/use-profile";
import { useAuth } from "../hooks/use-auth";
import { useFeed } from "../hooks/use-feed";
import { blurBeforeNavigation, useScreenFocus } from "../hooks/use-screen-focus";
import type { FeedEntry, FeedMode } from "../lib/feed";

export default function HomePage() {
  const { user } = useAuth();
  const screenFocus = useScreenFocus();
  const account = useProfile(user?.id ?? "");
  const [mode, setMode] = useState<FeedMode>("family");
  const feed = useFeed(mode);
  const profile = account.profile;
  const list = useRef<FlatList<FeedEntry>>(null);
  useEffect(() => { list.current?.scrollToOffset({ offset: 0, animated: false }); }, [mode]);
  if (!profile) return <AccountState loading={account.loading} error={account.error} own retry={account.retry} />;
  const openPeople = () => { blurBeforeNavigation(); router.push("/people"); };
  return <SafeAreaView {...screenFocus} style={styles.screen}>
    <View style={styles.topBar}>
      <Text style={styles.brand}>CUBD<Text style={styles.dot}>.</Text></Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Open your journal" style={styles.avatar}
        onPress={() => { blurBeforeNavigation(); router.navigate({ pathname: "/profile/[userId]", params: { userId: profile.userId } }); }}>
        <Text style={styles.initial}>{(profile.displayName || profile.username).charAt(0).toUpperCase()}</Text>
      </Pressable>
    </View>
    <FlatList ref={list} data={feed.data?.entries ?? []} keyExtractor={entry => entry.drive.id} contentContainerStyle={styles.content}
      refreshing={feed.refreshing} onRefresh={() => void feed.refresh()}
      ListHeaderComponent={<>
        <Text accessibilityRole="header" style={styles.title}>Catch up on the drives.</Text>
        <View style={styles.feedBar}>
          <View style={styles.tabs}>
            {([['family', 'Family'], ['community', 'Community']] as const).map(([value, label]) =>
              <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: mode === value }}
                onPress={() => setMode(value)} style={[styles.tab, mode === value && styles.activeTab]}>
                <Text style={[styles.tabText, mode === value && styles.activeText]}>{label}</Text>
              </Pressable>)}
          </View>
          <Pressable onPress={openPeople} accessibilityRole="button" style={styles.action}><Text style={styles.link}>Find people</Text></Pressable>
        </View>
        <ConnectionsLink />
        <View style={styles.refreshRow}><Text style={styles.meta}>{mode === "family" ? "Accepted friends · newest posts first" : "Public journals you follow · newest posts first"}</Text>
          <Pressable onPress={() => void feed.refresh()} accessibilityRole="button" disabled={feed.refreshing} style={styles.action}><Text style={styles.link}>Refresh</Text></Pressable></View>
        {feed.error && <View><AuthMessage error>{feed.unavailable
          ? "Social feeds are unavailable until the database upgrade is installed."
          : "The feed could not refresh. Check your connection and retry."}</AuthMessage>
          <AuthButton title="Retry feed" secondary onPress={() => void feed.refresh()} />
          {feed.unavailable && <AuthButton title="Browse Community" secondary onPress={() => setMode("community")} />}</View>}
      </>}
      ListEmptyComponent={<View style={styles.empty}>
        {feed.loading ? <ActivityIndicator color={Brand.azure} accessibilityLabel="Loading drives" /> : !feed.error && <>
          <Text style={styles.emptyTitle}>{mode === "family" ? "Your Family, their drives." : "Meet more drivers."}</Text>
          <Text style={styles.subtitle}>{mode === "family" ? "Send a Family request. Once accepted, their drives appear here. Your complete history lives in Journal." : "Follow public journals to see their drives here. Accepted Family members appear in Family."}</Text>
          <AuthButton title="Find people" secondary onPress={openPeople} />
        </>}
      </View>}
      ListFooterComponent={<View style={styles.footer}>
        {feed.moreError && <AuthMessage error>Older posts could not load. These drives are still here.</AuthMessage>}
        {feed.data?.nextCursor && <AuthButton title={feed.moreError ? "Retry older drives" : "More drives"} secondary busy={feed.loadingMore} onPress={() => void feed.loadMore()} />}
        {!!feed.data?.entries.length && !feed.data.nextCursor && <Text style={styles.meta}>You're caught up. Your journal is always one tap away.</Text>}
      </View>}
      renderItem={({ item }) => <DrivePost entry={item} onOpenDriver={() => {
        blurBeforeNavigation(); router.push({ pathname: "/profile/[userId]", params: { userId: item.drive.userId } });
      }} onOpenCar={() => {
        blurBeforeNavigation(); router.push({ pathname: "/car/[carId]", params: { carId: item.drive.carId } });
      }} />}
    />
    <AppNavigation active="feed" />
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Brand.background },
  topBar: { width: "100%", maxWidth: JournalLayout.contentWidth, alignSelf: "center", paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  brand: { color: Brand.cream, fontSize: 23, fontWeight: "800", letterSpacing: 2 }, dot: { color: Brand.azure },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: Brand.panel, alignItems: "center", justifyContent: "center" },
  initial: { color: Brand.cream, fontWeight: "700", fontSize: 18 },
  content: { width: "100%", maxWidth: JournalLayout.contentWidth, alignSelf: "center", paddingHorizontal: Spacing.three, paddingBottom: Spacing.four },
  title: { color: Brand.cream, fontSize: 20, fontWeight: "700", marginTop: Spacing.two },
  subtitle: { color: Brand.muted, fontSize: 14, lineHeight: 22 },
  feedBar: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", marginTop: Spacing.two, borderBottomWidth: 1, borderBottomColor: Brand.border },
  tabs: { flexDirection: "row", gap: Spacing.three }, tab: { minHeight: 48, justifyContent: "center", borderBottomWidth: 2, borderBottomColor: "transparent" },
  activeTab: { borderBottomColor: Brand.azure }, tabText: { color: Brand.muted, fontSize: 15 }, activeText: { color: Brand.cream, fontWeight: "700" },
  action: { minHeight: 48, justifyContent: "center", paddingHorizontal: Spacing.one }, link: { color: Brand.azure, fontSize: 13, fontWeight: "600" },
  refreshRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between" },
  meta: { color: Brand.muted, fontSize: 12, lineHeight: 19 }, empty: { paddingVertical: Spacing.five, gap: Spacing.three },
  emptyTitle: { color: Brand.cream, fontSize: 22, fontWeight: "600" }, footer: { paddingVertical: Spacing.three },
});
