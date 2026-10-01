import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef } from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { AccountState } from "../components/account-state";
import { RpmCard } from "../components/rpm-card";
import { Brand } from "../constants/brand";
import { useAccount } from "../hooks/use-account";
import { useAuth } from "../hooks/use-auth";
import { blurBeforeNavigation, useScreenFocus } from "../hooks/use-screen-focus";
import type { AccountData } from "../lib/account";
import { resolveFavorite } from "../lib/profile";
import type { Profile } from "../types/profile";
// app/index.tsx

import type { StyleProp, ViewStyle } from "react-native";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";


import { formatDate } from "../lib/utils";

// Martini Racing livery
const MARTINI = Brand;

type MartiniStripeProps = {
  style?: StyleProp<ViewStyle>;
  vertical?: boolean;
};

function MartiniStripe({ style, vertical = false }: MartiniStripeProps) {
  return (
    <View style={[vertical ? styles.stripeCol : styles.stripeRow, style]}>
      <View style={[styles.stripeSegment, { backgroundColor: MARTINI.navy }]} />
      <View style={[styles.stripeSegment, { backgroundColor: MARTINI.azure }]} />
      <View style={[styles.stripeSegment, { backgroundColor: MARTINI.red }]} />
    </View>
  );
}

export default function HomePage() {
  const { user } = useAuth();
  const account = useAccount(user?.id ?? "", 3);
  const firstFocus = useRef(true);
  useFocusEffect(useCallback(() => {
    if (firstFocus.current) firstFocus.current = false;
    else account.retry();
  }, [account.retry]));
  if (!account.data?.profile) return <AccountState loading={account.loading} error={account.error} own retry={account.retry} />;
  return <HomeContent {...account.data} profile={account.data.profile} />;
}

function HomeContent({ profile, drives, cars, stats }: AccountData & { profile: Profile }) {
  const screenFocus = useScreenFocus();

  const summary = { ...stats, history: drives };

  const daily = resolveFavorite(profile.favoriteDailyId, cars);
  const fun = resolveFavorite(profile.favoriteFunId, cars);
  const openProfile = () => {
    blurBeforeNavigation();
    router.push({ pathname: "/profile/[userId]", params: { userId: profile.userId } });
  };
  const openDrive = () => {
    blurBeforeNavigation();
    router.push("/drive/new");
  };
  const openSearch = () => {
    blurBeforeNavigation();
    router.push("/car/search");
  };

  return (
    <SafeAreaView {...screenFocus} style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>YOUR GARAGE</Text>
            <Text style={styles.title}>
              Hey, {profile.displayName ?? profile.username}
            </Text>
            <MartiniStripe style={styles.headerStripe} />
          </View>

          <Pressable style={styles.profileButton} onPress={openProfile} accessibilityRole="button" accessibilityLabel="Open profile">
            <Text style={styles.profileButtonText}>{(profile.displayName ?? profile.username).charAt(0).toUpperCase()}</Text>
          </Pressable>
        </View>

        {/* RPM Card */}
        <RpmCard label="YOUR AVERAGE" rpm={summary.averageRPM} />

        {/* Search */}
        <View style={styles.section}>
          <View style={[styles.sectionTitleInline, { marginBottom: 12 }]}>
            <View style={styles.sectionAccent} />
            <Text style={[styles.sectionTitle, { marginBottom: 0 }]}>
              What did you drive?
            </Text>
          </View>

          <Pressable accessibilityRole="button" accessibilityLabel="Search registered cars" onPress={openSearch} style={styles.searchContainer}>
            <Text style={styles.searchIcon}>⌕</Text>
            <Text style={styles.searchInput}>Search registered cars...</Text>
          </Pressable>
        </View>

        {/* Quick action */}
        <Pressable
          style={styles.primaryButton}
          onPress={openDrive}
          accessibilityRole="button"
        >
          <MartiniStripe vertical style={styles.primaryButtonStripe} />

          <Text style={styles.primaryButtonPlus}>+</Text>

          <View>
            <Text style={styles.primaryButtonTitle}>Log a drive</Text>
            <Text style={styles.primaryButtonSubtitle}>
              Rate your latest experience
            </Text>
          </View>
        </Pressable>

        {/* Recent drives */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionTitleInline}>
              <View style={styles.sectionAccent} />
              <Text style={styles.sectionTitle}>Recent drives</Text>
            </View>

            <Pressable onPress={openProfile} accessibilityRole="button">
              <Text style={styles.seeAll}>See all</Text>
            </Pressable>
          </View>

          {summary.history.length === 0 && <Text style={styles.driveDetails}>No drives yet</Text>}
          {summary.history.slice(0, 3).map((drive) => (
            <Pressable
              key={drive.id}
              style={styles.driveCard}
              accessibilityRole="button"
              accessibilityLabel={`Open ${drive.car.manufacturerName} ${drive.car.model} car page`}
              onPress={() => {
                blurBeforeNavigation();
                router.push({ pathname: "/car/[carId]", params: { carId: drive.carId } });
              }}
            >
              <MartiniStripe vertical style={styles.driveCardStripe} />

              <View style={styles.driveInfo}>
                <Text style={styles.driveCar}>
                  {drive.car.manufacturerName} {drive.car.model}
                </Text>

                <Text style={styles.driveDetails}>
                  {drive.car.year}
                  {drive.car.trim ? ` · ${drive.car.trim}` : ""}
                </Text>

                <Text style={styles.driveDate}>
                  {formatDate(drive.dateDriven)}
                </Text>
              </View>

              <View style={styles.driveRPM}>
                <Text style={styles.driveRPMNumber}>
                  {drive.rpm.toLocaleString()}
                </Text>

                <Text style={styles.driveRPMLabel}>RPM</Text>
              </View>
            </Pressable>
          ))}
        </View>

        {/* Favorites */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionTitleInline}>
              <View style={styles.sectionAccent} />
              <Text style={styles.sectionTitle}>Your favorites</Text>
            </View>
          </View>

          <View style={styles.favoriteRow}>
            <View style={styles.favoriteCard}>
              <Text style={styles.favoriteLabel}>DAILY</Text>
              <MartiniStripe style={styles.favoriteStripe} />
              <Text style={styles.favoriteCar}>{daily.title}</Text>
              <Text style={styles.favoriteDetails}>{daily.details}</Text>
            </View>

            <View style={styles.favoriteCard}>
              <Text style={styles.favoriteLabel}>FUN</Text>
              <MartiniStripe style={styles.favoriteStripe} />
              <Text style={styles.favoriteCar}>{fun.title}</Text>
              <Text style={styles.favoriteDetails}>{fun.details}</Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#070B14",
  },

  container: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 20,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 24,
  },

  eyebrow: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 2,
    color: "#7C8AA5",
    marginBottom: 4,
  },

  title: {
    fontSize: 28,
    fontWeight: "800",
    color: MARTINI.cream,
  },

  headerStripe: {
    width: 46,
    marginTop: 10,
  },

  profileButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: MARTINI.cream,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: MARTINI.navy,
  },

  profileButtonText: {
    color: MARTINI.navy,
    fontWeight: "900",
    fontSize: 17,
    fontStyle: "italic",
  },

  // Stripe primitive
  stripeRow: {
    flexDirection: "row",
    height: 4,
    borderRadius: 2,
    overflow: "hidden",
  },

  stripeCol: {
    flexDirection: "column",
    width: 4,
    borderRadius: 2,
    overflow: "hidden",
  },

  stripeSegment: {
    flex: 1,
  },

  section: {
    marginBottom: 28,
  },

  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },

  sectionTitleInline: {
    flexDirection: "row",
    alignItems: "center",
  },

  sectionAccent: {
    width: 4,
    height: 16,
    borderRadius: 2,
    backgroundColor: MARTINI.red,
    marginRight: 8,
  },

  sectionTitle: {
    color: MARTINI.cream,
    fontSize: 18,
    fontWeight: "800",
  },

  seeAll: {
    color: "#8994AD",
    fontSize: 13,
    fontWeight: "700",
  },

  searchContainer: {
    height: 56,
    borderRadius: 16,
    backgroundColor: "#0F1626",
    borderWidth: 1,
    borderColor: "#1C2740",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
  },

  searchIcon: {
    color: MARTINI.azure,
    fontSize: 27,
    marginRight: 10,
  },

  searchInput: {
    flex: 1,
    color: MARTINI.cream,
    fontSize: 16,
  },

  primaryButton: {
    minHeight: 72,
    borderRadius: 18,
    backgroundColor: MARTINI.cream,
    paddingHorizontal: 18,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 32,
  },

  primaryButtonStripe: {
    height: 40,
    marginRight: 14,
  },

  primaryButtonPlus: {
    fontSize: 30,
    fontWeight: "300",
    color: MARTINI.navy,
    marginRight: 14,
  },

  primaryButtonTitle: {
    color: MARTINI.navy,
    fontSize: 16,
    fontWeight: "800",
  },

  primaryButtonSubtitle: {
    color: "rgba(10, 31, 68, 0.7)",
    fontSize: 12,
    marginTop: 3,
  },

  driveCard: {
    minHeight: 92,
    borderRadius: 18,
    backgroundColor: "#0F1626",
    borderWidth: 1,
    borderColor: "#1C2740",
    paddingHorizontal: 17,
    paddingVertical: 15,
    marginBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  driveCardStripe: {
    height: 58,
    marginRight: 14,
  },

  driveInfo: {
    flex: 1,
  },

  driveCar: {
    color: MARTINI.cream,
    fontSize: 16,
    fontWeight: "800",
  },

  driveDetails: {
    color: "#8994AD",
    fontSize: 12,
    marginTop: 3,
  },

  driveDate: {
    color: "#57607A",
    fontSize: 11,
    marginTop: 7,
  },

  driveRPM: {
    alignItems: "flex-end",
    marginLeft: 12,
  },

  driveRPMNumber: {
    color: MARTINI.cream,
    fontSize: 20,
    fontWeight: "900",
  },

  driveRPMLabel: {
    color: "#6E7A96",
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.5,
    marginTop: 1,
  },

  favoriteRow: {
    flexDirection: "row",
    gap: 10,
  },

  favoriteCard: {
    flex: 1,
    minHeight: 115,
    backgroundColor: "#0F1626",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#1C2740",
    padding: 16,
    justifyContent: "space-between",
  },

  favoriteLabel: {
    color: "#6E7A96",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.5,
  },

  favoriteStripe: {
    width: 26,
    marginTop: 6,
    marginBottom: 6,
  },

  favoriteCar: {
    color: MARTINI.cream,
    fontSize: 17,
    fontWeight: "800",
  },

  favoriteDetails: {
    color: "#8994AD",
    fontSize: 12,
    marginTop: 3,
  },
});
