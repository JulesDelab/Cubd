import { router, useLocalSearchParams } from "expo-router";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../../hooks/use-auth";
import { useAccount } from "../../hooks/use-account";
import { AccountState, LogoutButton } from "../../components/account-state";
import { summarizeProfile, resolveFavorite } from "../../lib/profile";
import { formatDate, formatRPM } from "../../lib/utils";
import { RATING_CATEGORIES } from "../../types/rating";
import { blurBeforeNavigation, useScreenFocus } from "../../hooks/use-screen-focus";

export default function ProfilePage() {
  const screenFocus = useScreenFocus();
  const { userId } = useLocalSearchParams<{ userId: string }>();
  const { user } = useAuth();
  const account = useAccount(userId);
  const profile = account.data?.profile;
  const summary = summarizeProfile(userId, account.data?.drives ?? []);
  const back = () => {
    blurBeforeNavigation();
    if (router.canGoBack()) router.back();
    else router.replace("/");
  };

  if (!profile) return <AccountState loading={account.loading} error={account.error} own={userId === user?.id} retry={account.retry} />;
  return (
    <SafeAreaView {...screenFocus} style={styles.screen}>
      <Pressable onPress={back} accessibilityRole="button" style={styles.back}>
        <Text style={styles.backText}>‹ Back</Text>
      </Pressable>
      {!profile ? <View style={styles.content}>
        <Text style={styles.title}>Profile not found</Text>
        <Text style={styles.muted}>This profile is unavailable.</Text>
      </View> : <FlatList
        data={summary.history}
        keyExtractor={(drive) => drive.id}
        contentContainerStyle={styles.content}
        ListHeaderComponent={<>
          <Text style={styles.eyebrow}>PUBLIC PROFILE</Text>
          <Text style={styles.title}>{profile.displayName ?? profile.username}</Text>
          <Text style={styles.muted}>@{profile.username}</Text>
          <View style={styles.stripe} />
          <View style={styles.row}>
            <View style={styles.stat}><Text style={styles.number}>{summary.carsDriven}</Text><Text style={styles.muted}>Cars driven</Text></View>
            <View style={styles.stat}><Text style={styles.number}>{summary.averageRPM === null ? "No ratings yet" : formatRPM(summary.averageRPM)}</Text><Text style={styles.muted}>Average RPM</Text></View>
          </View>
          <Text style={styles.note}>Average uses your latest experience with each car.</Text>
          <Text style={styles.heading}>Favorites</Text>
          <View style={styles.row}>
            {([ ["DAILY", profile.favoriteDailyId], ["FUN", profile.favoriteFunId] ] as const).map(([label, id]) => {
              const favorite = resolveFavorite(id, account.data?.cars ?? []);
              return <View key={label} style={styles.stat}>
                <Text style={styles.eyebrow}>{label}</Text>
                <Text style={styles.car}>{favorite.title}</Text>
                {!!favorite.details && <Text style={styles.muted}>{favorite.details}</Text>}
              </View>;
            })}
          </View>
          <Text style={styles.heading}>Drive history</Text>
        </>}
        ListEmptyComponent={<Text style={styles.muted}>No drives yet</Text>}
        ListFooterComponent={userId === user?.id ? <LogoutButton /> : null}
        renderItem={({ item: drive }) => <View style={styles.card}>
          <Text style={styles.car}>{drive.car.manufacturerName} {drive.car.model}</Text>
          <Text style={styles.muted}>{[drive.car.year, drive.car.trim].filter(Boolean).join(" · ")}</Text>
          <Text style={styles.note}>{formatDate(drive.dateDriven)} · {drive.ownershipStatus.replace("_", " ")}</Text>
          <Text style={styles.rpm}>{formatRPM(drive.rpm)}</Text>
          <View style={styles.ratings}>
            {RATING_CATEGORIES.map((category) => <Text key={category} style={styles.rating}>
              {category === "fuel_economy" ? "Fuel economy" : category.charAt(0).toUpperCase() + category.slice(1)}: {drive.ratings[category]}/10
            </Text>)}
          </View>
          {!!drive.review && <Text style={styles.review}>{drive.review}</Text>}
        </View>}
      />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#070B14" },
  back: { paddingHorizontal: 20, paddingVertical: 12, alignSelf: "flex-start" },
  backText: { color: "#00AEEF", fontSize: 18, fontWeight: "700" },
  content: { padding: 20, paddingBottom: 48 },
  title: { color: "#F5F1E6", fontSize: 28, fontWeight: "800", marginVertical: 6 },
  eyebrow: { color: "#8994AD", fontSize: 11, fontWeight: "800", letterSpacing: 1.5 },
  stripe: { backgroundColor: "#E4002B", height: 4, width: 46, marginVertical: 20 },
  row: { flexDirection: "row", gap: 10 },
  stat: { flex: 1, backgroundColor: "#0F1626", borderRadius: 18, padding: 16, gap: 8 },
  number: { color: "#F5F1E6", fontSize: 22, fontWeight: "800" },
  muted: { color: "#8994AD", fontSize: 13, lineHeight: 20 },
  note: { color: "#8994AD", fontSize: 12, marginTop: 8, lineHeight: 18 },
  heading: { color: "#F5F1E6", fontSize: 20, fontWeight: "800", marginTop: 28, marginBottom: 14 },
  card: { backgroundColor: "#0F1626", borderRadius: 18, padding: 18, marginBottom: 12, borderLeftWidth: 4, borderLeftColor: "#00AEEF" },
  car: { color: "#F5F1E6", fontSize: 17, fontWeight: "800" },
  rpm: { color: "#F5F1E6", fontSize: 22, fontWeight: "900", marginVertical: 12 },
  ratings: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  rating: { color: "#8994AD", fontSize: 12 },
  review: { color: "#F5F1E6", fontSize: 14, lineHeight: 22, marginTop: 14 },
});
