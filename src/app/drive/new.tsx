import { router, useLocalSearchParams } from "expo-router";
import * as Crypto from "expo-crypto";
import * as ImagePicker from "expo-image-picker";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Brand } from "../../constants/brand";
import { MaxContentWidth, Spacing } from "../../constants/theme";
import { useAuth } from "../../hooks/use-auth";
import { blurBeforeNavigation, useScreenFocus } from "../../hooks/use-screen-focus";
import { carDetails, carTitle, searchRegisteredCars } from "../../lib/catalog";
import { loadCar } from "../../lib/car-page";
import { squareDrivePhoto, type DrivePhoto } from "../../lib/drive-image";
import { saveDrive } from "../../lib/drive-write";
import { calculateRPM, MAX_RPM, REDLINE_RPM } from "../../lib/rpm";
import { formatDate } from "../../lib/utils";
import { OWNERSHIP_STATUSES, type OwnershipStatus } from "../../types/drive";
import { RATING_CATEGORIES, hasCompleteRatings, type RatingCategory, type Ratings } from "../../types/rating";
import type { Car } from "../../types/car";

const LABELS: Record<RatingCategory, string> = {
  handling: "Handling", power: "Power", sound: "Sound", comfort: "Comfort", looks: "Looks", fuel_economy: "Fuel economy",
};
const STATUS_LABELS: Record<OwnershipStatus, string> = {
  owned: "Owned", borrowed: "Borrowed", rented: "Rented", test_drive: "Test drive", other: "Other",
};
function localToday(): string {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export default function NewDrivePage() {
  const { carId } = useLocalSearchParams<{ carId?: string }>();
  const screenFocus = useScreenFocus();
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<Car[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [car, setCar] = useState<Car | null>(null);
  const [ignoreRouteCar, setIgnoreRouteCar] = useState(false);
  const [carLookupBusy, setCarLookupBusy] = useState(false);
  const [carLookupError, setCarLookupError] = useState(false);
  const [carLookupAttempt, setCarLookupAttempt] = useState(0);
  const [dateDriven, setDateDriven] = useState(localToday);
  const [status, setStatus] = useState<OwnershipStatus | null>(null);
  const [ratings, setRatings] = useState<Partial<Ratings>>({});
  const [review, setReview] = useState("");
  const [photo, setPhoto] = useState<DrivePhoto | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [driveId] = useState(() => Crypto.randomUUID());

  useEffect(() => {
    if (!carId || car || ignoreRouteCar) return;
    const controller = new AbortController();
    setCarLookupBusy(true); setCarLookupError(false);
    void loadCar(carId, controller.signal).then(found => {
      if (!controller.signal.aborted) {
        if (found) setCar(found); else setCarLookupError(true);
      }
    }).catch(() => { if (!controller.signal.aborted) setCarLookupError(true); })
      .finally(() => { if (!controller.signal.aborted) setCarLookupBusy(false); });
    return () => controller.abort();
  }, [carId, car, ignoreRouteCar, carLookupAttempt]);

  useEffect(() => {
    const term = search.trim();
    if (!term || car) { setResults([]); setSearching(false); setSearchError(false); return; }
    const controller = new AbortController();
    setResults([]);
    setSearching(true);
    setSearchError(false);
    const timer = setTimeout(() => {
      void searchRegisteredCars(term, controller.signal).then(cars => {
        if (!controller.signal.aborted) setResults(cars);
      }).catch(() => {
        if (!controller.signal.aborted) setSearchError(true);
      }).finally(() => {
        if (!controller.signal.aborted) setSearching(false);
      });
    }, 300);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [search, car, retry]);

  const rpm = hasCompleteRatings(ratings) ? calculateRPM(ratings) : null;
  const back = () => {
    blurBeforeNavigation();
    if (router.canGoBack()) router.back(); else router.replace("/");
  };
  const suggestCar = () => { blurBeforeNavigation(); router.push("/car/suggest"); };
  const selectPhoto = async (source: "camera" | "library") => {
    if (photoBusy || savingRef.current) return;
    setPhotoError(null);
    setPhotoBusy(true);
    try {
      if (Platform.OS !== "web") {
        const permission = source === "camera" ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted) { setPhotoError("Allow photo access to add an image, or save without one."); return; }
      }
      const options: ImagePicker.ImagePickerOptions = {
        mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], allowsMultipleSelection: false, quality: 1,
      };
      const picked = source === "camera" ? await ImagePicker.launchCameraAsync(options)
        : await ImagePicker.launchImageLibraryAsync(options);
      if (picked.canceled || !picked.assets?.[0]) return;
      setPhoto(await squareDrivePhoto(picked.assets[0]));
    } catch {
      setPhotoError("This image could not be prepared. Try another photo.");
    } finally { setPhotoBusy(false); }
  };
  const updateRating = (category: RatingCategory, change: number) => {
    setRatings(previous => ({ ...previous, [category]: Math.max(0, Math.min(10,
      (previous[category] ?? (change < 0 ? 1 : 0)) + change)) }));
  };
  const submit = async () => {
    if (savingRef.current) return;
    setSaveError(null);
    if (!user?.id || !car) { setSaveError("Select a registered car before saving."); return; }
    if (formatDate(dateDriven) === "Unknown date") { setSaveError("Enter a valid driven date as YYYY-MM-DD."); return; }
    if (!hasCompleteRatings(ratings)) { setSaveError("Rate all six categories before saving."); return; }
    if (!status) { setSaveError("Choose how you used the car."); return; }
    savingRef.current = true;
    setSaving(true);
    try {
      await saveDrive({ driveId, userId: user.id, carId: car.id, dateDriven, ratings, ownershipStatus: status, review, photo });
      blurBeforeNavigation();
      if (carId) router.replace({ pathname: "/car/[carId]", params: { carId: car.id } });
      else router.replace({ pathname: "/profile/[userId]", params: { userId: user.id } });
    } catch {
      setSaveError("Drive could not be saved. Check your connection and try again. Your entries are still here.");
    } finally { savingRef.current = false; setSaving(false); }
  };

  return <SafeAreaView {...screenFocus} style={styles.screen}>
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        <Pressable accessibilityRole="button" onPress={back} style={styles.back}><Text style={styles.backText}>‹  Back to garage</Text></Pressable>
        <View style={styles.header}><Text style={styles.eyebrow}>THE DRIVER'S JOURNAL  /  NEW ENTRY</Text>
          <Text accessibilityRole="header" style={styles.title}>Log a drive.</Text>
          <Text style={styles.intro}>Pick the exact car. Rate how it felt. Keep the story.</Text></View>
        <View style={styles.stripes}><View style={[styles.stripe, { backgroundColor: Brand.navy }]} /><View style={[styles.stripe, { backgroundColor: Brand.azure }]} /><View style={[styles.stripe, { backgroundColor: Brand.red }]} /></View>

        <View style={styles.card}>
          <SectionHeader number="01" title="The car" detail="Choose an official catalog entry" />
          {carLookupBusy && <View style={styles.feedback}><ActivityIndicator color={Brand.azure} /><Text style={styles.muted}>Loading selected car…</Text></View>}
          {carLookupError && <View style={styles.feedback}><Text accessibilityRole="alert" style={styles.error}>Selected car unavailable. Search for a car or retry.</Text>
            <Pressable accessibilityRole="button" onPress={() => setCarLookupAttempt(value => value + 1)}><Text style={styles.link}>Retry</Text></Pressable></View>}
          {car ? <View style={styles.selectedCar}><View><Text style={styles.carTitle}>{carTitle(car)}</Text><Text style={styles.carDetail}>{carDetails(car)}</Text></View>
            <Pressable accessibilityRole="button" accessibilityLabel="Change selected car" onPress={() => { setIgnoreRouteCar(true); setCar(null); setSearch(""); }} style={styles.smallButton}><Text style={styles.smallButtonText}>Change</Text></Pressable></View>
            : <><TextInput accessibilityLabel="Search registered cars" value={search} onChangeText={setSearch} placeholder="Manufacturer, model, year or trim"
              placeholderTextColor={Brand.muted} style={styles.input} autoCorrect={false} returnKeyType="search" />
              {searching && <View style={styles.feedback}><ActivityIndicator color={Brand.azure} /><Text style={styles.muted}>Searching catalog…</Text></View>}
              {searchError && <View style={styles.feedback}><Text accessibilityRole="alert" style={styles.error}>Catalog unavailable. Check your connection.</Text>
                <Pressable accessibilityRole="button" onPress={() => setRetry(value => value + 1)}><Text style={styles.link}>Retry</Text></Pressable></View>}
              {!searching && !searchError && search.trim() !== "" && results.length === 0 && <Text style={styles.muted}>No registered car found. Try another search.</Text>}
              {results.map(item => <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`Select ${carTitle(item)}, ${carDetails(item)}`}
                onPress={() => { setCar(item); setSearch(""); }} style={styles.result}>
                <View><Text style={styles.carTitle}>{carTitle(item)}</Text><Text style={styles.carDetail}>{carDetails(item)}</Text></View><Text style={styles.chevron}>›</Text>
              </Pressable>)}
              <Text style={styles.hint}>Only registered cars can be logged. Missing cars need catalog approval first.</Text>
              <Pressable accessibilityRole="button" onPress={suggestCar} style={styles.smallButton}>
                <Text style={styles.smallButtonText}>Can't find your car? Suggest it →</Text>
              </Pressable></>}
        </View>

        <View style={styles.card}>
          <SectionHeader number="02" title="The drive" detail="When and how you used it" />
          <Text style={styles.label}>Date driven</Text>
          <TextInput accessibilityLabel="Date driven, year month day" value={dateDriven} onChangeText={setDateDriven} maxLength={10}
            placeholder="YYYY-MM-DD" placeholderTextColor={Brand.muted} style={styles.input} keyboardType="numbers-and-punctuation" />
          <Text style={styles.label}>Usage</Text>
          <View style={styles.chips}>{OWNERSHIP_STATUSES.map(value => <Pressable key={value} accessibilityRole="radio" accessibilityState={{ selected: status === value }}
            onPress={() => setStatus(value)} style={[styles.chip, status === value && styles.chipSelected]}><Text style={[styles.chipText, status === value && styles.chipTextSelected]}>{STATUS_LABELS[value]}</Text></Pressable>)}</View>
        </View>

        <View style={styles.card}>
          <SectionHeader number="03" title="The feeling" detail="Six equal ratings · 0 to 10" />
          <View style={styles.rpmCard}><View style={styles.rpmOuter}><View style={styles.rpmMiddle}><View style={styles.rpmFace}>
            <Text accessibilityLiveRegion="polite" style={[styles.rpmNumber, rpm !== null && rpm >= REDLINE_RPM && styles.redline]}>{rpm === null ? "—" : rpm.toLocaleString()}</Text>
            <Text style={styles.rpmUnit}>RPM</Text></View></View></View>
            <Text style={styles.rpmHelp}>{rpm === null ? "Rate all six to see your RPM." : `${Math.round(rpm / MAX_RPM * 100)}% of the 10,000 RPM scale`}</Text>
            <Text style={styles.hint}>RPM summarizes your six ratings. Redline starts at 9,000.</Text></View>
          {RATING_CATEGORIES.map(category => <View key={category} style={styles.ratingRow}><View style={styles.ratingInfo}>
            <Text style={styles.ratingName}>{LABELS[category]}</Text><Text style={styles.ratingHint}>0–10</Text></View>
            <View style={styles.stepper}><Pressable accessibilityRole="button" accessibilityLabel={`Decrease ${LABELS[category]} rating`} onPress={() => updateRating(category, -1)} style={styles.stepButton}><Text style={styles.stepText}>−</Text></Pressable>
              <Text accessibilityLabel={`${LABELS[category]}: ${ratings[category] ?? "not rated"}`} style={styles.ratingValue}>{ratings[category] ?? "—"}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={`Increase ${LABELS[category]} rating`} onPress={() => updateRating(category, 1)} style={styles.stepButton}><Text style={styles.stepText}>+</Text></Pressable></View></View>)}
        </View>

        <View style={styles.card}>
          <SectionHeader number="04" title="The story" detail="Both are optional" />
          <Text style={styles.label}>Review</Text>
          <TextInput accessibilityLabel="Written review" value={review} onChangeText={setReview} multiline placeholder="What stood out about this car?"
            placeholderTextColor={Brand.muted} style={[styles.input, styles.review]} textAlignVertical="top" />
          <Text style={styles.label}>One square photo</Text>
          {photo && <Image source={{ uri: photo.uri }} accessibilityLabel="Selected drive photo" style={styles.photo} />}
          <View style={styles.photoActions}><Pressable accessibilityRole="button" disabled={photoBusy || saving} onPress={() => void selectPhoto("library")} style={styles.photoButton}><Text style={styles.photoButtonText}>{photo ? "Change photo" : "Choose photo"}</Text></Pressable>
            <Pressable accessibilityRole="button" disabled={photoBusy || saving} onPress={() => void selectPhoto("camera")} style={styles.photoButton}><Text style={styles.photoButtonText}>Take photo</Text></Pressable>
            {photo && <Pressable accessibilityRole="button" disabled={saving} onPress={() => setPhoto(null)} style={styles.photoButton}><Text style={styles.photoButtonText}>Remove</Text></Pressable>}</View>
          {photoBusy && <Text style={styles.muted}>Preparing photo…</Text>}
          {photoError && <Text accessibilityRole="alert" style={styles.error}>{photoError}</Text>}
          <Text style={styles.hint}>JPEG · square crop · up to 5 MB · public once saved</Text>
        </View>

        {saveError && <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.saveError}>{saveError}</Text>}
        <Pressable accessibilityRole="button" accessibilityState={{ disabled: saving || photoBusy, busy: saving }} disabled={saving || photoBusy}
          onPress={() => void submit()} style={[styles.saveButton, (saving || photoBusy) && styles.disabled]}>
          {saving && <ActivityIndicator color={Brand.navyDeep} />}<Text style={styles.saveText}>{saving ? "Saving drive…" : "Save drive  →"}</Text></Pressable>
        <Text style={styles.footer}>Your drive will appear on this car’s public page and your profile after it is saved.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

function SectionHeader({ number, title, detail }: { number: string; title: string; detail: string }) {
  return <View style={styles.sectionHeader}><Text style={styles.sectionNumber}>{number}</Text><View><Text accessibilityRole="header" style={styles.sectionTitle}>{title}</Text><Text style={styles.sectionDetail}>{detail}</Text></View></View>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 }, screen: { flex: 1, backgroundColor: Brand.background },
  content: { paddingHorizontal: Spacing.three, paddingTop: Spacing.two, paddingBottom: Spacing.six, width: "100%", maxWidth: MaxContentWidth, alignSelf: "center", gap: Spacing.three },
  back: { minHeight: 48, justifyContent: "center" }, backText: { color: Brand.azure, fontSize: 16, fontWeight: "700" },
  header: { paddingTop: Spacing.one, gap: Spacing.two }, eyebrow: { color: Brand.muted, fontSize: 11, fontWeight: "800", letterSpacing: 2 },
  title: { color: Brand.cream, fontSize: 36, fontWeight: "900" }, intro: { color: Brand.muted, fontSize: 15, lineHeight: 22 },
  stripes: { height: 5, flexDirection: "row", borderRadius: 4, overflow: "hidden" }, stripe: { flex: 1 },
  card: { backgroundColor: Brand.panel, borderColor: Brand.border, borderWidth: 1, borderRadius: 20, padding: Spacing.three, gap: Spacing.two },
  sectionHeader: { flexDirection: "row", alignItems: "center", gap: Spacing.three, marginBottom: Spacing.two },
  sectionNumber: { color: Brand.azure, fontSize: 18, fontWeight: "900", fontStyle: "italic" },
  sectionTitle: { color: Brand.cream, fontSize: 22, fontWeight: "800" }, sectionDetail: { color: Brand.muted, fontSize: 12, marginTop: 2 },
  input: { borderWidth: 1, borderColor: Brand.border, borderRadius: 10, backgroundColor: Brand.background, color: Brand.cream, fontSize: 16, minHeight: 52, paddingHorizontal: 14, paddingVertical: 12 },
  feedback: { flexDirection: "row", gap: Spacing.two, alignItems: "center", flexWrap: "wrap" }, muted: { color: Brand.muted, fontSize: 13, lineHeight: 20 },
  error: { color: "#FFB4C0", fontSize: 13, lineHeight: 20 }, link: { color: Brand.azure, fontWeight: "700", fontSize: 14 },
  selectedCar: { borderColor: Brand.azure, borderWidth: 1, borderRadius: 12, padding: Spacing.three, flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: Spacing.two },
  carTitle: { color: Brand.cream, fontSize: 16, fontWeight: "800" }, carDetail: { color: Brand.muted, fontSize: 13, marginTop: 3 },
  smallButton: { minHeight: 44, paddingHorizontal: Spacing.two, justifyContent: "center" }, smallButtonText: { color: Brand.azure, fontSize: 14, fontWeight: "700" },
  result: { minHeight: 58, paddingVertical: Spacing.two, borderBottomWidth: 1, borderBottomColor: Brand.border, flexDirection: "row", justifyContent: "space-between", alignItems: "center" }, chevron: { color: Brand.azure, fontSize: 28 },
  hint: { color: Brand.muted, fontSize: 12, lineHeight: 18 }, label: { color: Brand.cream, fontSize: 14, fontWeight: "700", marginTop: Spacing.two },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: Spacing.two }, chip: { minHeight: 44, paddingHorizontal: Spacing.three, borderRadius: 22, borderWidth: 1, borderColor: Brand.border, justifyContent: "center" },
  chipSelected: { borderColor: Brand.azure, backgroundColor: Brand.navy }, chipText: { color: Brand.muted, fontSize: 14, fontWeight: "700" }, chipTextSelected: { color: Brand.cream },
  rpmCard: { backgroundColor: Brand.background, borderRadius: 18, alignItems: "center", padding: Spacing.three, gap: Spacing.two },
  rpmOuter: { width: 164, height: 164, borderRadius: 82, backgroundColor: Brand.navy, alignItems: "center", justifyContent: "center" },
  rpmMiddle: { width: 150, height: 150, borderRadius: 75, backgroundColor: Brand.red, alignItems: "center", justifyContent: "center" },
  rpmFace: { width: 140, height: 140, borderRadius: 70, backgroundColor: Brand.panel, borderWidth: 4, borderColor: Brand.azure, alignItems: "center", justifyContent: "center" },
  rpmNumber: { color: Brand.cream, fontSize: 30, fontWeight: "900", fontVariant: ["tabular-nums"] }, redline: { color: "#FFB4C0" }, rpmUnit: { color: Brand.azure, fontSize: 12, fontWeight: "800", letterSpacing: 2 },
  rpmHelp: { color: Brand.cream, fontSize: 15, fontWeight: "700", textAlign: "center" },
  ratingRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: Spacing.two, paddingVertical: Spacing.two, borderBottomWidth: 1, borderBottomColor: Brand.border },
  ratingInfo: { flex: 1 }, ratingName: { color: Brand.cream, fontSize: 16, fontWeight: "700" }, ratingHint: { color: Brand.muted, fontSize: 12 },
  stepper: { flexDirection: "row", alignItems: "center", gap: Spacing.one }, stepButton: { width: 44, height: 44, borderRadius: 10, backgroundColor: Brand.navy, alignItems: "center", justifyContent: "center" },
  stepText: { color: Brand.cream, fontSize: 25, fontWeight: "700" }, ratingValue: { color: Brand.cream, fontSize: 22, fontWeight: "900", width: 34, textAlign: "center", fontVariant: ["tabular-nums"] },
  review: { minHeight: 125 }, photo: { width: "100%", maxWidth: 280, aspectRatio: 1, borderRadius: 12, alignSelf: "center" },
  photoActions: { flexDirection: "row", flexWrap: "wrap", gap: Spacing.two }, photoButton: { minHeight: 44, paddingHorizontal: Spacing.three, borderRadius: 10, borderWidth: 1, borderColor: Brand.border, justifyContent: "center" },
  photoButtonText: { color: Brand.azure, fontSize: 14, fontWeight: "700" }, saveError: { color: "#FFB4C0", fontSize: 14, lineHeight: 21 },
  saveButton: { backgroundColor: Brand.azure, borderRadius: 12, minHeight: 56, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: Spacing.two },
  saveText: { color: Brand.navyDeep, fontSize: 17, fontWeight: "900" }, disabled: { opacity: 0.55 }, footer: { color: Brand.muted, fontSize: 12, textAlign: "center", lineHeight: 18 },
});
