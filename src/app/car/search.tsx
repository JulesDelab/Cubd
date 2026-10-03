import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Keyboard, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppNavigation } from "../../components/app-navigation";
import { Brand } from "../../constants/brand";
import { JournalLayout, Spacing } from "../../constants/theme";
import { blurBeforeNavigation, useScreenFocus } from "../../hooks/use-screen-focus";
import { carDetails, carTitle, searchRegisteredCars } from "../../lib/catalog";
import type { Car } from "../../types/car";

export default function CarSearchPage() {
  const screenFocus = useScreenFocus();
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<Car[]>([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const term = search.trim();
    if (!term) { setResults([]); setSearching(false); setError(false); return; }
    const controller = new AbortController();
    setResults([]); setSearching(true); setError(false);
    const timer = setTimeout(() => {
      void searchRegisteredCars(term, controller.signal).then(cars => {
        if (!controller.signal.aborted) setResults(cars);
      }).catch(() => {
        if (!controller.signal.aborted) setError(true);
      }).finally(() => {
        if (!controller.signal.aborted) setSearching(false);
      });
    }, 300);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [search, attempt]);
  const back = () => { blurBeforeNavigation(); if (router.canGoBack()) router.back(); else router.replace("/"); };
  const open = (car: Car) => {
    Keyboard.dismiss(); blurBeforeNavigation();
    router.push({ pathname: "/car/[carId]", params: { carId: car.id } });
  };
  const suggest = () => { Keyboard.dismiss(); blurBeforeNavigation(); router.push("/car/suggest"); };
  return <SafeAreaView {...screenFocus} style={styles.screen}>
    <View style={styles.content}>
      <Pressable onPress={back} accessibilityRole="button" style={styles.back}><Text style={styles.link}>‹ Back</Text></Pressable>
      <Text style={styles.eyebrow}>THE CAR CATALOG</Text>
      <Text accessibilityRole="header" style={styles.title}>Find a car.</Text>
      <Text style={styles.note}>Search the exact model, generation, year and trim to see its public drives.</Text>
      <TextInput accessibilityLabel="Search cars" value={search} onChangeText={setSearch}
        placeholder="Manufacturer, model, year or trim" placeholderTextColor={Brand.muted}
        autoCorrect={false} returnKeyType="search" style={styles.input} />
      {searching && <View style={styles.feedback}><ActivityIndicator color={Brand.azure} /><Text style={styles.note}>Searching catalog…</Text></View>}
      {error && <View style={styles.feedback}><Text accessibilityRole="alert" style={styles.error}>Catalog unavailable. Check your connection.</Text>
        <Pressable onPress={() => setAttempt(value => value + 1)} accessibilityRole="button" style={styles.back}><Text style={styles.link}>Retry</Text></Pressable></View>}
      <FlatList data={results} keyExtractor={car => car.id} keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.list}
        ListEmptyComponent={!searching && !error ? <Text style={styles.note}>{search.trim() ? "No registered car found. Try another search." : "Start typing to explore registered cars."}</Text> : null}
        ListFooterComponent={!searching && !error ? <Pressable onPress={suggest} accessibilityRole="button"
          style={styles.suggest}><Text style={styles.link}>Can't find your car? Suggest it →</Text></Pressable> : null}
        renderItem={({ item }) => <Pressable onPress={() => open(item)} accessibilityRole="button"
          accessibilityLabel={`Open ${carTitle(item)}, ${carDetails(item)}`} style={styles.result}>
          <View style={styles.resultText}><Text style={styles.carTitle}>{carTitle(item)}</Text><Text style={styles.note}>{carDetails(item)}</Text></View>
          <Text style={styles.chevron}>›</Text>
        </Pressable>} />
    </View>
    <AppNavigation active="cars" />
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Brand.background },
  content: { flex: 1, width: "100%", maxWidth: JournalLayout.contentWidth, alignSelf: "center", padding: Spacing.three },
  back: { minHeight: 48, justifyContent: "center" }, link: { color: Brand.azure, fontSize: 16, fontWeight: "700" },
  eyebrow: { color: Brand.muted, fontSize: 11, fontWeight: "800", letterSpacing: 2, marginTop: Spacing.four },
  title: { color: Brand.cream, fontSize: 34, fontWeight: "900", marginTop: Spacing.two },
  note: { color: Brand.muted, fontSize: 14, lineHeight: 21 },
  input: { minHeight: 52, backgroundColor: Brand.panel, borderColor: Brand.border, borderWidth: 1,
    borderRadius: 12, color: Brand.cream, fontSize: 16, paddingHorizontal: Spacing.three, marginTop: Spacing.four },
  feedback: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: Spacing.two, marginTop: Spacing.three },
  error: { color: "#FFB4C0", fontSize: 14 }, list: { paddingTop: Spacing.three, paddingBottom: Spacing.four, flexGrow: 1 },
  result: { minHeight: 72, borderBottomColor: Brand.border, borderBottomWidth: 1, flexDirection: "row", alignItems: "center", gap: Spacing.two },
  resultText: { flex: 1 }, carTitle: { color: Brand.cream, fontSize: 17, fontWeight: "800" }, chevron: { color: Brand.azure, fontSize: 28 },
  suggest: { minHeight: 48, justifyContent: "center", marginTop: Spacing.two },
});
