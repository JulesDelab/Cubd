// app/index.tsx

import { useMemo, useState } from "react";
import {
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import {
  fakeCars,
  fakeDrives,
  fakeProfile,
} from "../data/fakeData";

import {
  formatDate,
  getAverageRPM
} from "../lib/utils";

export default function HomePage() {
  const [search, setSearch] = useState("");

  const averageRPM = useMemo(
    () => getAverageRPM(fakeDrives.map((drive) => drive.rpm)),
    [],
  );

  const searchResults = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return [];

    return fakeCars.filter((car) => {
      const searchable = [
        car.manufacturer.name,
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
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>YOUR GARAGE</Text>
            <Text style={styles.title}>
              Hey, {fakeProfile.display_name ?? fakeProfile.username}
            </Text>
          </View>

          <Pressable style={styles.profileButton}>
            <Text style={styles.profileButtonText}>D</Text>
          </Pressable>
        </View>

        {/* RPM Card */}
        <View style={styles.rpmCard}>
          <View style={styles.rpmHeader}>
            <Text style={styles.rpmLabel}>YOUR AVERAGE</Text>

            <View style={styles.redlineBadge}>
              <View style={styles.redlineDot} />
              <Text style={styles.redlineText}>9K REDLINE</Text>
            </View>
          </View>

          <Text style={styles.rpmValue}>
            {averageRPM.toLocaleString()}
          </Text>

          <Text style={styles.rpmUnit}>RPM</Text>

          <View style={styles.tachometer}>
            <View style={styles.tachometerTrack} />
            <View
              style={[
                styles.tachometerFill,
                {
                  width: `${Math.min(100, averageRPM / 100)}%`,
                },
              ]}
            />
            <View
              style={[
                styles.tachometerNeedle,
                {
                  left: `${Math.min(100, averageRPM / 100)}%`,
                },
              ]}
            />
          </View>

          <View style={styles.tachometerLabels}>
            <Text style={styles.tachometerLabel}>0</Text>
            <Text style={styles.tachometerLabel}>5K</Text>
            <Text style={styles.tachometerLabel}>9K</Text>
            <Text style={styles.tachometerLabel}>10K</Text>
          </View>
        </View>

        {/* Search */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>What did you drive?</Text>

          <View style={styles.searchContainer}>
            <Text style={styles.searchIcon}>⌕</Text>

            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search cars..."
              placeholderTextColor="#777"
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
                      {car.manufacturer.name} {car.model}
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
            <Text style={styles.sectionTitle}>Recent drives</Text>

            <Pressable>
              <Text style={styles.seeAll}>See all</Text>
            </Pressable>
          </View>

          {fakeDrives.map((drive) => (
            <Pressable
              key={drive.id}
              style={styles.driveCard}
              onPress={() => {
                // Later:
                // router.push(`/drive/${drive.id}`);
              }}
            >
              <View style={styles.driveInfo}>
                <Text style={styles.driveCar}>
                  {drive.car.manufacturer.name} {drive.car.model}
                </Text>

                <Text style={styles.driveDetails}>
                  {drive.car.year}
                  {drive.car.trim ? ` · ${drive.car.trim}` : ""}
                </Text>

                <Text style={styles.driveDate}>
                  {formatDate(drive.date_driven)}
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
          <Text style={styles.sectionTitle}>Your favorites</Text>

          <View style={styles.favoriteRow}>
            <View style={styles.favoriteCard}>
              <Text style={styles.favoriteLabel}>DAILY</Text>
              <Text style={styles.favoriteCar}>BMW M3</Text>
              <Text style={styles.favoriteArrow}>→</Text>
            </View>

            <View style={styles.favoriteCard}>
              <Text style={styles.favoriteLabel}>FUN</Text>
              <Text style={styles.favoriteCar}>GR86</Text>
              <Text style={styles.favoriteArrow}>→</Text>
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
    backgroundColor: "#0A0A0A",
  },

  container: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 48,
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
    color: "#777",
    marginBottom: 4,
  },

  title: {
    fontSize: 28,
    fontWeight: "800",
    color: "#F5F5F5",
  },

  profileButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#1B1B1B",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#2B2B2B",
  },

  profileButtonText: {
    color: "#FFF",
    fontWeight: "800",
    fontSize: 16,
  },

  rpmCard: {
    backgroundColor: "#111111",
    borderRadius: 24,
    padding: 22,
    marginBottom: 30,
    borderWidth: 1,
    borderColor: "#242424",
  },

  rpmHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  rpmLabel: {
    color: "#777",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.5,
  },

  redlineBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },

  redlineDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#E53935",
  },

  redlineText: {
    color: "#999",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1,
  },

  rpmValue: {
    color: "#F5F5F5",
    fontSize: 64,
    lineHeight: 70,
    fontWeight: "900",
    letterSpacing: -3,
    marginTop: 18,
  },

  rpmUnit: {
    color: "#777",
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 3,
    marginTop: -2,
  },

  tachometer: {
    height: 18,
    marginTop: 28,
    justifyContent: "center",
  },

  tachometerTrack: {
    height: 5,
    width: "100%",
    borderRadius: 3,
    backgroundColor: "#292929",
  },

  tachometerFill: {
    position: "absolute",
    left: 0,
    height: 5,
    borderRadius: 3,
    backgroundColor: "#F5F5F5",
  },

  tachometerNeedle: {
    position: "absolute",
    width: 3,
    height: 18,
    marginLeft: -1.5,
    backgroundColor: "#F5F5F5",
    borderRadius: 2,
  },

  tachometerLabels: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 6,
  },

  tachometerLabel: {
    color: "#555",
    fontSize: 10,
    fontWeight: "700",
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

  sectionTitle: {
    color: "#F2F2F2",
    fontSize: 18,
    fontWeight: "800",
    marginBottom: 12,
  },

  seeAll: {
    color: "#888",
    fontSize: 13,
    fontWeight: "700",
  },

  searchContainer: {
    height: 56,
    borderRadius: 16,
    backgroundColor: "#151515",
    borderWidth: 1,
    borderColor: "#292929",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
  },

  searchIcon: {
    color: "#777",
    fontSize: 27,
    marginRight: 10,
  },

  searchInput: {
    flex: 1,
    color: "#FFF",
    fontSize: 16,
  },

  searchResults: {
    marginTop: 8,
    borderRadius: 16,
    backgroundColor: "#151515",
    borderWidth: 1,
    borderColor: "#292929",
    overflow: "hidden",
  },

  searchResult: {
    paddingHorizontal: 16,
    paddingVertical: 15,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "#252525",
  },

  searchResultTitle: {
    color: "#F5F5F5",
    fontSize: 15,
    fontWeight: "700",
  },

  searchResultSubtitle: {
    color: "#777",
    fontSize: 12,
    marginTop: 3,
  },

  chevron: {
    color: "#666",
    fontSize: 25,
  },

  primaryButton: {
    minHeight: 72,
    borderRadius: 18,
    backgroundColor: "#F2F2F2",
    paddingHorizontal: 18,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 32,
  },

  primaryButtonPlus: {
    fontSize: 30,
    fontWeight: "300",
    color: "#111",
    marginRight: 14,
  },

  primaryButtonTitle: {
    color: "#111",
    fontSize: 16,
    fontWeight: "800",
  },

  primaryButtonSubtitle: {
    color: "#666",
    fontSize: 12,
    marginTop: 3,
  },

  driveCard: {
    minHeight: 92,
    borderRadius: 18,
    backgroundColor: "#131313",
    borderWidth: 1,
    borderColor: "#242424",
    paddingHorizontal: 17,
    paddingVertical: 15,
    marginBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  driveInfo: {
    flex: 1,
  },

  driveCar: {
    color: "#F5F5F5",
    fontSize: 16,
    fontWeight: "800",
  },

  driveDetails: {
    color: "#888",
    fontSize: 12,
    marginTop: 3,
  },

  driveDate: {
    color: "#555",
    fontSize: 11,
    marginTop: 7,
  },

  driveRPM: {
    alignItems: "flex-end",
    marginLeft: 12,
  },

  driveRPMNumber: {
    color: "#F5F5F5",
    fontSize: 20,
    fontWeight: "900",
  },

  driveRPMLabel: {
    color: "#666",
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
    backgroundColor: "#131313",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#242424",
    padding: 16,
    justifyContent: "space-between",
  },

  favoriteLabel: {
    color: "#666",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.5,
  },

  favoriteCar: {
    color: "#F5F5F5",
    fontSize: 17,
    fontWeight: "800",
  },

  favoriteArrow: {
    color: "#777",
    fontSize: 18,
    alignSelf: "flex-end",
  },
});