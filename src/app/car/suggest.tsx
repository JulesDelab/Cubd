import { router } from "expo-router";
import { useRef, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Brand } from "../../constants/brand";
import { MaxContentWidth, Spacing } from "../../constants/theme";
import { useAuth } from "../../hooks/use-auth";
import { blurBeforeNavigation, useScreenFocus } from "../../hooks/use-screen-focus";
import { saveCarSuggestion } from "../../lib/car-suggestion";
import { prepareCarSuggestion } from "../../lib/car-suggestion-draft";

export default function SuggestCarPage() {
  const screenFocus = useScreenFocus();
  const { user } = useAuth();
  const [manufacturer, setManufacturer] = useState("");
  const [model, setModel] = useState("");
  const [year, setYear] = useState("");
  const [trim, setTrim] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedCar, setSubmittedCar] = useState<string | null>(null);
  const savingRef = useRef(false);

  const back = () => {
    blurBeforeNavigation();
    if (router.canGoBack()) router.back(); else router.replace("/");
  };
  const submit = async () => {
    if (savingRef.current || submittedCar) return;
    setError(null);
    const draft = { userId: user?.id ?? "", manufacturer, model, year, trim, notes };
    try {
      prepareCarSuggestion(draft);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Check the car details and try again.");
      return;
    }
    savingRef.current = true;
    setSaving(true);
    try {
      await saveCarSuggestion(draft);
      setSubmittedCar(`${draft.manufacturer.trim()} ${draft.model.trim()}`);
    } catch {
      setError("Suggestion could not be confirmed. Check your connection and try again. Your entries are still here.");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return <SafeAreaView {...screenFocus} style={styles.screen}>
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        <Pressable accessibilityRole="button" onPress={back} style={styles.back}>
          <Text style={styles.link}>‹  Back to search</Text>
        </Pressable>
        <Text style={styles.eyebrow}>THE CAR CATALOG</Text>
        {submittedCar ? <View style={styles.card}>
          <Text accessibilityRole="header" style={styles.title}>Suggestion sent.</Text>
          <Text accessibilityLiveRegion="polite" style={styles.note}>Your {submittedCar} suggestion is pending admin review.</Text>
          <Text style={styles.note}>An admin must add the car to the official catalog before you can log a drive for it.</Text>
          <Pressable accessibilityRole="button" onPress={back} style={styles.primaryButton}>
            <Text style={styles.primaryText}>Back to search</Text>
          </Pressable>
        </View> : <>
          <Text accessibilityRole="header" style={styles.title}>Suggest a car.</Text>
          <Text style={styles.note}>Can't find the exact car? Send its details for catalog review.</Text>
          <View style={styles.card}>
            <Text style={styles.label}>Manufacturer *</Text>
            <TextInput accessibilityLabel="Manufacturer, required" value={manufacturer} onChangeText={setManufacturer} editable={!saving}
              placeholder="e.g. BMW" placeholderTextColor={Brand.muted} autoCapitalize="words"
              autoCorrect={false} style={styles.input} />
            <Text style={styles.label}>Model *</Text>
            <TextInput accessibilityLabel="Model, required" value={model} onChangeText={setModel} editable={!saving}
              placeholder="e.g. M3" placeholderTextColor={Brand.muted} autoCapitalize="words"
              autoCorrect={false} style={styles.input} />
            <Text style={styles.label}>Model year (optional)</Text>
            <TextInput accessibilityLabel="Model year, optional" value={year} onChangeText={setYear} editable={!saving}
              placeholder="e.g. 2024" placeholderTextColor={Brand.muted} keyboardType="number-pad"
              style={styles.input} />
            <Text style={styles.label}>Trim (optional)</Text>
            <TextInput accessibilityLabel="Trim, optional" value={trim} onChangeText={setTrim} editable={!saving}
              placeholder="e.g. Competition" placeholderTextColor={Brand.muted} autoCapitalize="words"
              style={styles.input} />
            <Text style={styles.label}>Notes (optional)</Text>
            <TextInput accessibilityLabel="Notes, optional" value={notes} onChangeText={setNotes} editable={!saving}
              placeholder="Add generation or other details that help identify the stock car"
              placeholderTextColor={Brand.muted} multiline textAlignVertical="top" style={[styles.input, styles.notes]} />
            <Text style={styles.hint}>* Required. A suggestion does not add a car to the catalog.</Text>
          </View>
          {error && <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>{error}</Text>}
          <Pressable accessibilityRole="button" accessibilityState={{ disabled: saving, busy: saving }}
            disabled={saving} onPress={() => void submit()} style={[styles.primaryButton, saving && styles.disabled]}>
            {saving && <ActivityIndicator color={Brand.navyDeep} />}
            <Text style={styles.primaryText}>{saving ? "Sending suggestion…" : "Send suggestion"}</Text>
          </Pressable>
        </>}
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 }, screen: { flex: 1, backgroundColor: Brand.background },
  content: { width: "100%", maxWidth: MaxContentWidth, alignSelf: "center", paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two, paddingBottom: Spacing.six, gap: Spacing.three },
  back: { minHeight: 48, justifyContent: "center" }, link: { color: Brand.azure, fontSize: 16, fontWeight: "700" },
  eyebrow: { color: Brand.muted, fontSize: 11, fontWeight: "800", letterSpacing: 2, marginTop: Spacing.two },
  title: { color: Brand.cream, fontSize: 34, fontWeight: "900" },
  note: { color: Brand.muted, fontSize: 15, lineHeight: 22 },
  card: { backgroundColor: Brand.panel, borderColor: Brand.border, borderWidth: 1, borderRadius: 20,
    padding: Spacing.three, gap: Spacing.two },
  label: { color: Brand.cream, fontSize: 14, fontWeight: "700", marginTop: Spacing.two },
  input: { minHeight: 52, backgroundColor: Brand.background, borderColor: Brand.border, borderWidth: 1,
    borderRadius: 12, color: Brand.cream, fontSize: 16, paddingHorizontal: Spacing.three, paddingVertical: 12 },
  notes: { minHeight: 112 }, hint: { color: Brand.muted, fontSize: 12, lineHeight: 18, marginTop: Spacing.two },
  error: { color: "#FFB4C0", fontSize: 14, lineHeight: 21 },
  primaryButton: { minHeight: 56, backgroundColor: Brand.azure, borderRadius: 12,
    alignItems: "center", justifyContent: "center", flexDirection: "row", gap: Spacing.two, marginTop: Spacing.two },
  primaryText: { color: Brand.navyDeep, fontSize: 17, fontWeight: "900" }, disabled: { opacity: 0.55 },
});
