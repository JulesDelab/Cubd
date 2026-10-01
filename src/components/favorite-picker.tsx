import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { AuthButton, AuthField, AuthMessage } from "./auth-ui";
import { Brand } from "../constants/brand";
import { MaxContentWidth, Spacing } from "../constants/theme";
import { carDetails, carTitle, searchRegisteredCars } from "../lib/catalog";
import { saveFavorite } from "../lib/favorite-write";
import type { FavoriteIds, FavoriteSlot } from "../lib/favorites";
import type { Car } from "../types/car";

export function FavoritePicker({ userId, slot, currentId, currentCar, onClose, onSaved }: {
  userId: string; slot: FavoriteSlot; currentId: string | null; currentCar: Car | null;
  onClose: () => void; onSaved: (favorites: FavoriteIds, car: Car | null) => void;
}) {
  const [search, setSearch] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [results, setResults] = useState<Car[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState(false);
  const [selection, setSelection] = useState<{ id: string | null; car: Car | null }>({ id: currentId, car: currentCar });
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const inFlight = useRef(false);
  const list = useRef<FlatList<Car>>(null);
  const mounted = useRef(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => {
    const controller = new AbortController();
    setResults([]); setSearchError(false); setLoading(!!search.trim());
    if (!search.trim()) return () => controller.abort();
    const timer = setTimeout(() => {
      void searchRegisteredCars(search, controller.signal).then(cars => {
        if (!controller.signal.aborted) { setResults(cars); setLoading(false); }
      }).catch(() => {
        if (!controller.signal.aborted) { setSearchError(true); setLoading(false); }
      });
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [search, attempt]);

  const close = () => { if (!inFlight.current) { Keyboard.dismiss(); onClose(); } };
  const save = async () => {
    if (inFlight.current || selection.id === currentId) return;
    inFlight.current = true; setSaving(true); setSaveError(false); Keyboard.dismiss();
    try {
      const favorites = await saveFavorite(userId, slot, selection.id);
      if (mounted.current) onSaved(favorites, selection.car);
    } catch {
      if (mounted.current) setSaveError(true);
    } finally {
      inFlight.current = false;
      if (mounted.current) setSaving(false);
    }
  };

  return <Modal visible onRequestClose={close} animationType="none">
    <SafeAreaProvider><SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <View style={styles.content}>
          <FlatList ref={list} style={styles.flex} data={results} extraData={[selection.id, saving]} keyExtractor={car => car.id}
            keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
            ListHeaderComponent={<>
              <Text accessibilityRole="header" style={styles.title}>Favorite {slot} car</Text>
              <Text style={styles.note}>Choose an exact car from the catalog. You can use the same car for daily and fun.</Text>
              <AuthField label="Search cars" placeholder="Manufacturer, model, year or trim" value={search}
                onChangeText={setSearch} editable={!saving} maxLength={100} returnKeyType="search" />
              <Text accessibilityLiveRegion="polite" style={styles.selected}>
                {selection.id === null ? "No car selected" : selection.car
                  ? `Selected: ${carTitle(selection.car)} · ${carDetails(selection.car)}` : "Selected car unavailable"}
              </Text>
              <AuthButton title="Clear favorite" secondary disabled={saving || selection.id === null}
                onPress={() => { setSelection({ id: null, car: null }); setSaveError(false); }} />
              {saveError && <AuthMessage error>Your favorite could not be saved. Your selection is still here; check your connection and try again.</AuthMessage>}
              <AuthButton title={saveError ? "Retry saving favorite" : "Save favorite"} busy={saving}
                disabled={selection.id === currentId} onPress={() => void save()} />
              <AuthButton title="Cancel" secondary disabled={saving} onPress={close} />
              {loading && <ActivityIndicator accessibilityLabel="Searching cars" color={Brand.azure} style={styles.loading} />}
              {searchError && <View><AuthMessage error>Cars could not load. Check your connection and retry.</AuthMessage>
                <AuthButton title="Retry search" secondary disabled={saving} onPress={() => setAttempt(value => value + 1)} /></View>}
            </>}
            ListEmptyComponent={!loading && !searchError ? <Text style={styles.note}>{search.trim()
              ? "No matching cars. Try another model, year or trim." : "Search the catalog to choose your favorite."}</Text> : null}
            renderItem={({ item }) => <Pressable accessibilityRole="button"
              accessibilityLabel={`${carTitle(item)}, ${carDetails(item)}${selection.id === item.id ? ", selected" : ""}`}
              accessibilityState={{ selected: selection.id === item.id, disabled: saving }} disabled={saving}
              onPress={() => {
                setSelection({ id: item.id, car: item }); setSaveError(false); Keyboard.dismiss();
                list.current?.scrollToOffset({ offset: 0, animated: false });
              }}
              style={[styles.result, selection.id === item.id && styles.active]}>
              <Text style={styles.car}>{carTitle(item)}{selection.id === item.id ? " ✓" : ""}</Text>
              <Text style={styles.note}>{carDetails(item)}</Text>
            </Pressable>} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView></SafeAreaProvider>
  </Modal>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 }, screen: { flex: 1, backgroundColor: Brand.background },
  content: { flex: 1, width: "100%", maxWidth: MaxContentWidth, alignSelf: "center", padding: Spacing.three },
  title: { color: Brand.cream, fontSize: 24, fontWeight: "800", marginBottom: Spacing.two },
  note: { color: Brand.muted, fontSize: 14, lineHeight: 21, marginBottom: Spacing.two },
  selected: { color: Brand.cream, fontSize: 15, lineHeight: 22 }, loading: { margin: Spacing.three },
  result: { padding: Spacing.three, minHeight: 64, borderRadius: 10, borderWidth: 1, borderColor: Brand.border, marginVertical: Spacing.one },
  active: { borderColor: Brand.azure, backgroundColor: Brand.panel }, car: { color: Brand.cream, fontSize: 17, fontWeight: "700" },
});
