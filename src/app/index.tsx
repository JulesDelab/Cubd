import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { AccountState } from "../components/account-state";
import { Brand } from "../constants/brand";
import { useAccount } from "../hooks/use-account";
import { useAuth } from "../hooks/use-auth";
import { blurBeforeNavigation, useScreenFocus } from "../hooks/use-screen-focus";
import type { AccountData } from "../lib/account";
import { resolveFavorite, summarizeProfile } from "../lib/profile";
import { MAX_RPM, REDLINE_RPM } from "../lib/rpm";
import type { Profile } from "../types/profile";
// app/index.tsx

import { useMemo, useState } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { fakeCars } from "../data/fakeData";

import { formatDate } from "../lib/utils";

// Martini Racing livery
const MARTINI = Brand;

// Circular tachometer geometry
const GAUGE_SIZE = 230;
const GAUGE_RADIUS = GAUGE_SIZE / 2;
const GAUGE_CENTER = GAUGE_RADIUS;
const RING_NAVY = GAUGE_SIZE + 30;
const RING_RED = GAUGE_SIZE + 20;
const RING_AZURE = GAUGE_SIZE + 10;
const RING_RED_OFFSET = (RING_NAVY - RING_RED) / 2;
const RING_AZURE_OFFSET = (RING_NAVY - RING_AZURE) / 2;
const FACE_OFFSET = (RING_NAVY - GAUGE_SIZE) / 2;

const START_ANGLE = -130;
const END_ANGLE = 130;
const SWEEP = END_ANGLE - START_ANGLE;

const TICK_VALUES = Array.from({ length: 21 }, (_, i) => i * 500);
const LABEL_VALUES = [
  { value: 0, label: "0" },
  { value: 2000, label: "2" },
  { value: 4000, label: "4" },
  { value: 6000, label: "6" },
  { value: 8000, label: "8" },
  { value: 10000, label: "10" },
];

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
  const account = useAccount(user?.id ?? "");
  if (!account.data?.profile) return <AccountState loading={account.loading} error={account.error} own retry={account.retry} />;
  return <HomeContent {...account.data} profile={account.data.profile} />;
}

function HomeContent({ profile, drives, cars }: AccountData & { profile: Profile }) {
  const screenFocus = useScreenFocus();
  const [search, setSearch] = useState("");

  const summary = useMemo(
    () => summarizeProfile(profile.userId, drives),
    [profile.userId, drives],
  );

  const averageRPM = summary.averageRPM ?? 0;
  const daily = resolveFavorite(profile.favoriteDailyId, cars);
  const fun = resolveFavorite(profile.favoriteFunId, cars);
  const openProfile = () => {
    blurBeforeNavigation();
    router.push({ pathname: "/profile/[userId]", params: { userId: profile.userId } });
  };

  const isRedline = averageRPM >= REDLINE_RPM;
  const needleAngle =
    START_ANGLE + Math.min(1, averageRPM / MAX_RPM) * SWEEP;

  const searchResults = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return [];

    return fakeCars.filter((car) => {
      const searchable = [
        car.manufacturerName,
        car.model,
        car.year,
        car.trim,
        car.generation,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return searchable.includes(query);
    });
  }, [search]);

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
        <View style={styles.rpmCard}>
          <View style={styles.rpmHeader}>
            <Text style={styles.rpmLabel}>YOUR AVERAGE</Text>
          </View>

          {/* Circular tachometer */}
          <View style={styles.gaugeWrapper}>
            <View style={styles.gaugeRingNavy} />
            <View style={styles.gaugeRingRed} />
            <View style={styles.gaugeRingAzure} />

            <View style={styles.gaugeFace}>
              {TICK_VALUES.map((value) => {
                const fraction = value / MAX_RPM;
                const angle = START_ANGLE + fraction * SWEEP;
                const isMajor = value % 1000 === 0;
                const isRedlineTick = value >= REDLINE_RPM;
                const length = isMajor ? 14 : 7;
                const width = isMajor ? 3 : 2;

                return (
                  <View
                    key={`tick-${value}`}
                    style={[
                      styles.tickAnchor,
                      { transform: [{ rotate: `${angle}deg` }] },
                    ]}
                  >
                    <View
                      style={[
                        styles.tick,
                        {
                          width,
                          height: length,
                          left: -width / 2,
                          top: -(GAUGE_RADIUS - 6),
                          backgroundColor: isRedlineTick
                            ? MARTINI.red
                            : isMajor
                            ? MARTINI.cream
                            : "#3A4560",
                        },
                      ]}
                    />
                  </View>
                );
              })}

              {LABEL_VALUES.map(({ value, label }) => {
                const fraction = value / MAX_RPM;
                const angle = START_ANGLE + fraction * SWEEP;
                const tint = value >= REDLINE_RPM;

                return (
                  <View
                    key={`label-${value}`}
                    style={[
                      styles.tickAnchor,
                      { transform: [{ rotate: `${angle}deg` }] },
                    ]}
                  >
                    <View
                      style={[
                        styles.gaugeLabelBox,
                        {
                          top: -(GAUGE_RADIUS - 38),
                          transform: [{ rotate: `${-angle}deg` }],
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.gaugeLabelText,
                          tint && { color: MARTINI.red },
                        ]}
                      >
                        {label}
                      </Text>
                    </View>
                  </View>
                );
              })}

              {/* Needle */}
              <View
                style={[
                  styles.tickAnchor,
                  { transform: [{ rotate: `${needleAngle}deg` }] },
                ]}
              >
                <View
                  style={[
                    styles.needle,
                    {
                      height: GAUGE_RADIUS - 34,
                      top: -(GAUGE_RADIUS - 34),
                      backgroundColor: isRedline ? MARTINI.red : MARTINI.cream,
                    },
                  ]}
                />
                <View
                  style={[
                    styles.needleTail,
                    { backgroundColor: isRedline ? MARTINI.red : MARTINI.cream },
                  ]}
                />
              </View>

              {/* Hub */}
              <View style={styles.hub}>
                <View style={styles.hubDot} />
              </View>

              {/* Digital readout */}
              <View style={styles.gaugeDigitalWrap}>
                <Text style={styles.gaugeDigital}>
                  {summary.averageRPM === null ? "—" : averageRPM.toLocaleString()}
                </Text>
                <Text style={styles.gaugeDigitalUnit}>{summary.averageRPM === null ? "No ratings yet" : "RPM"}</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Search */}
        <View style={styles.section}>
          <View style={[styles.sectionTitleInline, { marginBottom: 12 }]}>
            <View style={styles.sectionAccent} />
            <Text style={[styles.sectionTitle, { marginBottom: 0 }]}>
              What did you drive?
            </Text>
          </View>

          <Text style={styles.driveDetails}>Demo catalog · drive logging is coming next</Text>
          <View style={styles.searchContainer}>
            <Text style={styles.searchIcon}>⌕</Text>

            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search cars..."
              placeholderTextColor="#6E7A96"
              style={styles.searchInput}
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>

          {searchResults.length > 0 && (
            <View style={styles.searchResults}>
              {searchResults.map((car) => (
                <Pressable
                  key={car.id}
                  style={styles.searchResult}
                  onPress={() => {
                    setSearch("");
                    // Later:
                    // router.push(`/car/${car.id}`);
                  }}
                >
                  <View>
                    <Text style={styles.searchResultTitle}>
                      {car.manufacturerName} {car.model}
                    </Text>

                    <Text style={styles.searchResultSubtitle}>
                      {car.year}
                      {car.trim ? ` · ${car.trim}` : ""}
                    </Text>
                  </View>

                  <Text style={styles.chevron}>›</Text>
                </Pressable>
              ))}
            </View>
          )}
        </View>

        {/* Quick action */}
        <Pressable
          style={styles.primaryButton}
          onPress={() => {
            // Later:
            // router.push("/search");
          }}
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
              onPress={() => {
                // Later:
                // router.push(`/drive/${drive.id}`);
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

  rpmCard: {
    backgroundColor: "#0D1526",
    borderRadius: 24,
    padding: 22,
    marginBottom: 30,
    borderWidth: 1,
    borderColor: "#1C2740",
  },

  rpmHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  rpmLabel: {
    color: "#7C8AA5",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.5,
  },

  // Circular tachometer
  gaugeWrapper: {
    width: RING_NAVY,
    height: RING_NAVY,
    alignSelf: "center",
    marginTop: 18,
    marginBottom: 4,
  },

  gaugeRingNavy: {
    position: "absolute",
    width: RING_NAVY,
    height: RING_NAVY,
    borderRadius: RING_NAVY / 2,
    backgroundColor: MARTINI.navy,
  },

  gaugeRingRed: {
    position: "absolute",
    left: RING_RED_OFFSET,
    top: RING_RED_OFFSET,
    width: RING_RED,
    height: RING_RED,
    borderRadius: RING_RED / 2,
    backgroundColor: MARTINI.red,
  },

  gaugeRingAzure: {
    position: "absolute",
    left: RING_AZURE_OFFSET,
    top: RING_AZURE_OFFSET,
    width: RING_AZURE,
    height: RING_AZURE,
    borderRadius: RING_AZURE / 2,
    backgroundColor: MARTINI.azure,
  },

  gaugeFace: {
    position: "absolute",
    left: FACE_OFFSET,
    top: FACE_OFFSET,
    width: GAUGE_SIZE,
    height: GAUGE_SIZE,
    borderRadius: GAUGE_RADIUS,
    backgroundColor: "#0A1220",
  },

  tickAnchor: {
    position: "absolute",
    left: GAUGE_CENTER,
    top: GAUGE_CENTER,
    width: 0,
    height: 0,
  },

  tick: {
    position: "absolute",
    borderRadius: 2,
  },

  gaugeLabelBox: {
    position: "absolute",
    width: 30,
    height: 16,
    left: -15,
    alignItems: "center",
    justifyContent: "center",
  },

  gaugeLabelText: {
    color: MARTINI.cream,
    fontSize: 12,
    fontWeight: "800",
  },

  needle: {
    position: "absolute",
    width: 4,
    left: -2,
    borderRadius: 2,
  },

  needleTail: {
    position: "absolute",
    width: 4,
    height: 16,
    left: -2,
    top: 0,
    borderRadius: 2,
  },

  hub: {
    position: "absolute",
    left: GAUGE_CENTER - 10,
    top: GAUGE_CENTER - 10,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: MARTINI.cream,
    borderWidth: 2,
    borderColor: MARTINI.navy,
    alignItems: "center",
    justifyContent: "center",
  },

  hubDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: MARTINI.red,
  },

  gaugeDigitalWrap: {
    position: "absolute",
    left: 0,
    right: 0,
    top: GAUGE_CENTER + 26,
    alignItems: "center",
  },

  gaugeDigital: {
    color: MARTINI.cream,
    fontSize: 30,
    fontWeight: "900",
    letterSpacing: -1,
  },

  gaugeDigitalUnit: {
    color: "#7C8AA5",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 3,
    marginTop: 2,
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

  searchResults: {
    marginTop: 8,
    borderRadius: 16,
    backgroundColor: "#0F1626",
    borderWidth: 1,
    borderColor: "#1C2740",
    overflow: "hidden",
  },

  searchResult: {
    paddingHorizontal: 16,
    paddingVertical: 15,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "#1C2740",
  },

  searchResultTitle: {
    color: MARTINI.cream,
    fontSize: 15,
    fontWeight: "700",
  },

  searchResultSubtitle: {
    color: "#7C8AA5",
    fontSize: 12,
    marginTop: 3,
  },

  chevron: {
    color: MARTINI.azure,
    fontSize: 25,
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
