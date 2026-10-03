import { router, useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import { FlatList, Keyboard, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../../hooks/use-auth";
import { useAccount } from "../../hooks/use-account";
import { useSavedDrive } from '../../hooks/use-saved-drive';
import { AccountState, LogoutButton } from "../../components/account-state";
import { AuthButton, AuthField, AuthMessage } from "../../components/auth-ui";
import { DriveHistoryCard } from "../../components/drive-history-card";
import { FavoritePicker } from "../../components/favorite-picker";
import { AppNavigation } from "../../components/app-navigation";
import { ConnectionControls } from '../../components/connection-controls';
import { ConnectionsLink } from '../../components/connections-link';
import { JournalVisibilitySetting } from '../../components/journal-visibility';
import { CarText } from '../../components/car-text';
import { Brand } from "../../constants/brand";
import { JournalLayout, Spacing } from "../../constants/theme";
import { resolveFavorite } from "../../lib/profile";
import { INITIAL_HISTORY_SIZE, type HistoryFilters } from "../../lib/drive-history";
import { formatRPM } from "../../lib/utils";
import type { Drive } from "../../types/drive";
import type { FavoriteSlot } from "../../lib/favorites";
import { blurBeforeNavigation, useScreenFocus } from "../../hooks/use-screen-focus";

export default function ProfilePage() {
  const { userId, savedDrive } = useLocalSearchParams<{ userId: string; savedDrive?: string }>();
  const { user } = useAuth();
  return <ProfileContent key={`${user?.id}:${userId}:${savedDrive ?? ''}`} userId={userId} savedDrive={savedDrive} />;
}

function ProfileContent({ userId, savedDrive }: { userId: string; savedDrive?: string }) {
  const screenFocus = useScreenFocus();
  const { user } = useAuth();
  const [filters, setFilters] = useState<HistoryFilters>({ search: "", year: null });
  const [search, setSearch] = useState("");
  const [year, setYear] = useState("");
  const [filterError, setFilterError] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [expanded, setExpanded] = useState<Set<string>>(new Set(savedDrive ? [savedDrive] : []));
  const [favoriteSlot, setFavoriteSlot] = useState<FavoriteSlot | null>(null);
  const [favoriteMessage, setFavoriteMessage] = useState<string | null>(null);
  const list = useRef<FlatList<Drive>>(null);
  const account = useAccount(userId, INITIAL_HISTORY_SIZE, filters);
  const saved = useSavedDrive(userId, savedDrive);
  const savedEntry = saved.drive;
  const data = account.data;
  const profile = data?.profile;
  const filtered = !!filters.search || filters.year !== null;
  const applyFilters = () => {
    const value = year.trim();
    if (value && (!/^\d{4}$/.test(value) || Number(value) < 1)) {
      setFilterError("Enter a four-digit driven year, or leave it blank.");
      return;
    }
    Keyboard.dismiss();
    setFilterError(null);
    setExpanded(new Set());
    setFilters({ search: search.trim(), year: value ? Number(value) : null });
    list.current?.scrollToOffset({ offset: 0, animated: false });
  };
  const clearFilters = () => {
    setSearch(""); setYear(""); setFilterError(null); setExpanded(new Set());
    setFilters({ search: "", year: null });
  };
  const back = () => {
    blurBeforeNavigation();
    if (router.canGoBack()) router.back();
    else router.replace("/");
  };

  if (data?.identity && !data.identity.canViewJournal) return <SafeAreaView {...screenFocus} style={styles.screen}>
    <View style={styles.content}><Pressable accessibilityRole="button" onPress={back} style={styles.back}><Text style={styles.backText}>‹ Back</Text></Pressable>
      <Text accessibilityRole="header" style={styles.title}>{data.identity.displayName || data.identity.username}</Text>
      <Text style={styles.muted}>@{data.identity.username} · Family-only journal</Text>
      <Text style={styles.note}>Become Family to see this driver’s journal, favorites and photos.</Text>
      <ConnectionControls driver={data.identity} onChanged={account.retry} />
      <AuthButton title="Refresh journal access" secondary onPress={account.retry} />
    </View><AppNavigation active={null} /></SafeAreaView>;
  if (!profile || !data) return <AccountState loading={account.loading} error={account.error} own={userId === user?.id} retry={account.retry} />;
  return <SafeAreaView {...screenFocus} style={styles.screen}>
    <View style={styles.topBar}>
      <Pressable onPress={back} accessibilityRole="button" style={styles.back}><Text style={styles.backText}>‹ Back</Text></Pressable>
      {userId === user?.id && <LogoutButton />}
    </View>
    <FlatList ref={list} data={data.drives.filter(drive => drive.id !== savedEntry?.id)} extraData={expanded} keyExtractor={drive => drive.id}
      contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
      ListHeaderComponent={<>
        <Text style={styles.eyebrow}>{userId === user?.id ? "YOUR DRIVE JOURNAL" : "DRIVE JOURNAL"}</Text>
        <Text accessibilityRole="header" style={styles.title}>{profile.displayName ?? profile.username}</Text>
        <Text style={styles.muted}>@{profile.username}</Text>
        <Text style={styles.note}>{profile.journalVisibility === 'family_only' ? 'Family-only journal' : 'Public journal'}</Text>
        {userId === user?.id ? <ConnectionsLink /> : data.identity && <ConnectionControls driver={data.identity} onChanged={account.retry} />}
        {savedEntry && <AuthMessage>Drive saved to your Journal.</AuthMessage>}
        {savedEntry && <DriveHistoryCard drive={savedEntry} expanded={expanded.has(savedEntry.id)} onToggle={() => setExpanded(previous => {
          const next = new Set(previous); if (next.has(savedEntry.id)) next.delete(savedEntry.id); else next.add(savedEntry.id); return next;
        })} onOpenCar={() => router.push({ pathname: '/car/[carId]', params: { carId: savedEntry.carId } })} />}
        {saved.error && <><AuthMessage error>The requested drive could not be opened. Retry or find it in your Journal.</AuthMessage>
          <AuthButton title="Retry opening saved drive" secondary onPress={saved.retry} /></>}
        <View style={styles.row}>
          <View style={styles.stat}><Text style={styles.number}>{data.stats.carsDriven}</Text><Text style={styles.muted}>Cars driven</Text></View>
          <View style={styles.stat}><Text style={styles.number}>{data.stats.averageRPM === null ? "No ratings yet" : formatRPM(data.stats.averageRPM)}</Text><Text style={styles.muted}>Average RPM</Text></View>
        </View>
        <Text style={styles.note}>Average uses the latest experience with each car across the full history.</Text>
        <Text accessibilityRole="header" style={styles.heading}>Favorites</Text>
        <View style={styles.row}>
          {([["daily", profile.favoriteDailyId], ["fun", profile.favoriteFunId]] as const).map(([slot, id]) => {
            const favorite = resolveFavorite(id, data.cars);
            return <View key={slot} style={styles.stat}><Text style={styles.eyebrow}>{slot.toUpperCase()}</Text>
              <CarText style={styles.car}>{favorite.title}</CarText>
              {!!favorite.details && <Text style={styles.muted}>{favorite.details}</Text>}
              {userId === user?.id && <AuthButton title={`${id ? "Change" : "Choose"} ${slot}`} secondary
                onPress={() => { setFavoriteMessage(null); setFavoriteSlot(slot); }} />}
            </View>;
          })}
        </View>
        {favoriteMessage && <AuthMessage>{favoriteMessage}</AuthMessage>}
        <Text accessibilityRole="header" style={styles.heading}>{userId === user?.id ? "Your Journal" : "Drive Journal"}</Text>
        <Text style={styles.note}>{data.stats.totalDrives} {data.stats.totalDrives === 1 ? "drive" : "drives"} in total · newest first</Text>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: showFilters }} aria-expanded={showFilters} onPress={() => setShowFilters(value => !value)} style={styles.back}>
          <Text style={styles.backText}>{showFilters ? "Hide filters ▴" : filtered ? "Edit filters ▾" : "Search & filter ▾"}</Text>
        </Pressable>
        {filtered && <Text style={styles.note}>Showing {[filters.search, filters.year].filter(Boolean).join(" · ")}</Text>}
        {showFilters && <View style={styles.filters}>
          <AuthField label="Search drive history" placeholder="Manufacturer, model, year or trim" value={search} onChangeText={setSearch} maxLength={100} returnKeyType="search" onSubmitEditing={applyFilters} />
          <AuthField label="Year driven" placeholder="All years" value={year} onChangeText={setYear} maxLength={4} keyboardType="number-pad" onSubmitEditing={applyFilters} />
          {filterError && <AuthMessage error>{filterError}</AuthMessage>}
          <AuthButton title="Apply filters" onPress={applyFilters} secondary />
          {filtered && <AuthButton title="Clear filters" onPress={clearFilters} secondary />}
        </View>}
        <Text style={styles.hint}>Tap a drive to expand its ratings, review and photo.</Text>
      </>}
      ListEmptyComponent={savedEntry && data.drives.length > 0 ? null : <Text style={styles.muted}>{filtered ? "No drives match these filters. Try another car or year." : "No drives yet."}</Text>}
      ListFooterComponent={<View style={styles.footer}>
        {userId === user?.id && <><Text accessibilityRole="header" style={styles.heading}>Journal settings</Text>
          <JournalVisibilitySetting owner={userId} value={profile.journalVisibility} onChanged={account.retry} /></>}
        <Text style={styles.muted} accessibilityLiveRegion="polite">
          {filtered ? `${data.drives.length} matching drives loaded` : `${data.drives.length} of ${data.stats.totalDrives} drives loaded`}
        </Text>
        {account.moreError && <AuthMessage error>Older drives could not load. Your current history is still here.</AuthMessage>}
        {data.nextCursor ? <AuthButton title={account.moreError ? "Retry loading older drives" : "Show more"} busy={account.loadingMore} onPress={() => void account.loadMore()} />
          : data.drives.length > 0 && <Text style={styles.muted}>{filtered ? "All matching drives shown." : "You're all caught up."}</Text>}
      </View>}
      renderItem={({ item }) => <DriveHistoryCard drive={item} expanded={expanded.has(item.id)} onOpenCar={() => {
        blurBeforeNavigation(); router.push({ pathname: "/car/[carId]", params: { carId: item.carId } });
      }} onToggle={() => setExpanded(previous => {
        const next = new Set(previous);
        if (next.has(item.id)) next.delete(item.id); else next.add(item.id);
        return next;
      })} />}
    />
    <AppNavigation active={userId === user?.id ? "journal" : null} />
    {favoriteSlot && userId === user?.id && <FavoritePicker key={favoriteSlot} userId={userId} slot={favoriteSlot}
      currentId={favoriteSlot === "daily" ? profile.favoriteDailyId : profile.favoriteFunId}
      currentCar={data.cars.find(car => car.id === (favoriteSlot === "daily" ? profile.favoriteDailyId : profile.favoriteFunId)) ?? null}
      onClose={() => setFavoriteSlot(null)} onSaved={(favorites, car) => {
        account.applyFavorites(favorites, car);
        setFavoriteMessage(`Favorite ${favoriteSlot} ${car ? "saved" : "cleared"}.`);
        setFavoriteSlot(null);
      }} />}
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Brand.background },
  topBar: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: Spacing.three },
  back: { padding: Spacing.two, minHeight: 48, justifyContent: "center" }, backText: { color: Brand.azure, fontSize: 18, fontWeight: "700" },
  content: { padding: Spacing.three, paddingBottom: Spacing.four, width: "100%", maxWidth: JournalLayout.contentWidth, alignSelf: "center" },
  title: { color: Brand.cream, fontSize: 28, fontWeight: "800", marginVertical: Spacing.two },
  eyebrow: { color: Brand.muted, fontSize: 11, fontWeight: "800", letterSpacing: 1.5 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: Spacing.two },
  stat: { flex: 1, minWidth: 130, paddingVertical: Spacing.three, gap: Spacing.two },
  number: { color: Brand.cream, fontSize: 22, fontWeight: "800" }, muted: { color: Brand.muted, fontSize: 13, lineHeight: 20 },
  note: { color: Brand.muted, fontSize: 12, marginTop: Spacing.two, lineHeight: 18 },
  heading: { color: Brand.cream, fontSize: 20, fontWeight: "800", marginTop: Spacing.four, marginBottom: Spacing.two },
  car: { color: Brand.cream, fontSize: 25, fontWeight: "800" }, filters: { marginVertical: Spacing.three },
  hint: { color: Brand.muted, fontSize: 12, lineHeight: 18, marginBottom: Spacing.three }, footer: { gap: Spacing.two, paddingTop: Spacing.two },
});
