import { router, useLocalSearchParams } from "expo-router";
import * as Crypto from "expo-crypto";
import * as ImagePicker from "expo-image-picker";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Brand } from "../../constants/brand";
import { JournalLayout, Spacing } from "../../constants/theme";
import { RpmCard } from "../../components/rpm-card";
import { useAuth } from "../../hooks/use-auth";
import { useProfile } from '../../hooks/use-profile';
import { blurBeforeNavigation, useScreenFocus } from "../../hooks/use-screen-focus";
import { carDetails, carTitle, searchRegisteredCars } from "../../lib/catalog";
import { loadCar } from "../../lib/car-page";
import { squareDrivePhoto, type DrivePhoto } from "../../lib/drive-image";
import { saveDrive } from "../../lib/drive-write";
import { calculateRPM } from "../../lib/rpm";
import { nextDriveStep, type DriveStep } from "../../lib/drive-flow";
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
  const own = useProfile(user?.id ?? '');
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
  const mounted = useRef(false);
  const activeUser = useRef(user?.id);
  activeUser.current = user?.id;
  const [driveId] = useState(() => Crypto.randomUUID());
  const [step, setStep] = useState<DriveStep>("car");
  const [stepError, setStepError] = useState<string | null>(null);
  const scroll = useRef<ScrollView>(null);

  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  useEffect(() => { scroll.current?.scrollTo({ y: 0, animated: false }); }, [step]);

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
    if (savingRef.current) return;
    if (step !== "car") { setStep(step === "story" ? "ratings" : "car"); setStepError(null); return; }
    blurBeforeNavigation();
    if (router.canGoBack()) router.back(); else router.replace("/");
  };
  const continueDrive = () => {
    try {
      setStep(nextDriveStep(step, { carId: car?.id ?? null, dateDriven, hasUsage: status !== null, ratings }));
      setStepError(null);
    } catch (error) { setStepError(error instanceof Error ? error.message : "Check your drive details."); }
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
    const ownerId = user.id;
    const stillOwnScreen = () => mounted.current && activeUser.current === ownerId;
    try {
      await saveDrive({ driveId, userId: ownerId, carId: car.id, dateDriven, ratings, ownershipStatus: status, review, photo });
      if (!stillOwnScreen()) return;
      blurBeforeNavigation();
      router.replace({ pathname: "/profile/[userId]", params: { userId: ownerId, savedDrive: driveId } });
    } catch {
      if (stillOwnScreen()) setSaveError("Drive could not be saved. Check your connection and try again. Your entries are still here.");
    } finally { savingRef.current = false; if (stillOwnScreen()) setSaving(false); }
  };

  return <SafeAreaView {...screenFocus} style={styles.screen}>
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        <Pressable accessibilityRole="button" disabled={saving} onPress={back} style={styles.back}><Text style={styles.backText}>‹ Back</Text></Pressable>
        <View style={styles.header}><Text style={styles.eyebrow}>THE DRIVER'S JOURNAL  /  NEW ENTRY</Text>
          <Text accessibilityRole="header" style={styles.title}>Log a drive.</Text>
          <Text style={styles.intro}>Pick the exact car. Rate how it felt. Keep the story.</Text></View>
        <Text accessibilityLiveRegion="polite" style={styles.progress}>{step === "car" ? "1 / 3 · Choose the car" : step === "ratings" ? "2 / 3 · Rate the feeling" : "3 / 3 · Tell the story"}</Text>

        {step === "car" && <>
        <View style={styles.card}>
          <SectionHeader title="The car" detail="Choose an official catalog entry" />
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
          <SectionHeader title="The drive" detail="When and how you used it" />
          <Text style={styles.label}>Date driven</Text>
          <TextInput accessibilityLabel="Date driven, year month day" value={dateDriven} onChangeText={setDateDriven} maxLength={10}
            placeholder="YYYY-MM-DD" placeholderTextColor={Brand.muted} style={styles.input} keyboardType="numbers-and-punctuation" />
          <Text style={styles.label}>Usage</Text>
          <View style={styles.chips}>{OWNERSHIP_STATUSES.map(value => <Pressable key={value} accessibilityRole="radio" accessibilityState={{ selected: status === value }}
            onPress={() => setStatus(value)} style={[styles.chip, status === value && styles.chipSelected]}><Text style={[styles.chipText, status === value && styles.chipTextSelected]}>{STATUS_LABELS[value]}</Text></Pressable>)}</View>
        </View>

        </>}
        {step === "ratings" && <>
        <View style={styles.card}>
          <SectionHeader title="The feeling" detail="Six equal ratings · 0 to 10" />
          <RpmCard label="YOUR EXPERIENCE" rpm={rpm} />
          <Text style={styles.hint}>RPM summarizes your six ratings. Redline starts at 9,000.</Text>
          {RATING_CATEGORIES.map(category => <View key={category} style={styles.ratingRow}><View style={styles.ratingInfo}>
            <Text style={styles.ratingName}>{LABELS[category]}</Text><Text style={styles.ratingHint}>0–10</Text></View>
            <View style={styles.stepper}><Pressable accessibilityRole="button" accessibilityLabel={`Decrease ${LABELS[category]} rating`} onPress={() => updateRating(category, -1)} style={styles.stepButton}><Text style={styles.stepText}>−</Text></Pressable>
              <Text accessibilityLabel={`${LABELS[category]}: ${ratings[category] ?? "not rated"}`} style={styles.ratingValue}>{ratings[category] ?? "—"}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={`Increase ${LABELS[category]} rating`} onPress={() => updateRating(category, 1)} style={styles.stepButton}><Text style={styles.stepText}>+</Text></Pressable></View></View>)}
        </View>
        </>}
        {step === "story" && <>
        {car && <View style={styles.preview}><Text style={styles.carTitle}>{carTitle(car)}</Text><Text style={styles.carDetail}>{carDetails(car)}</Text>
          <Text style={styles.muted}>Driven {formatDate(dateDriven)} · {status ? STATUS_LABELS[status] : ""} · {rpm?.toLocaleString()} RPM</Text></View>}
        <View style={styles.card}>
          <SectionHeader title="The story" detail="Review and photo are optional" />
          <Text style={styles.label}>Review</Text>
          <TextInput accessibilityLabel="Written review" editable={!saving} value={review} onChangeText={setReview} multiline placeholder="What stood out about this car?"
            placeholderTextColor={Brand.muted} style={[styles.input, styles.review]} textAlignVertical="top" />
          <Text style={styles.label}>One square photo</Text>
          {photo && <Image source={{ uri: photo.uri }} accessibilityLabel="Selected drive photo" style={styles.photo} />}
          <View style={styles.photoActions}><Pressable accessibilityRole="button" disabled={photoBusy || saving} onPress={() => void selectPhoto("library")} style={styles.photoButton}><Text style={styles.photoButtonText}>{photo ? "Change photo" : "Choose photo"}</Text></Pressable>
            <Pressable accessibilityRole="button" disabled={photoBusy || saving} onPress={() => void selectPhoto("camera")} style={styles.photoButton}><Text style={styles.photoButtonText}>Take photo</Text></Pressable>
            {photo && <Pressable accessibilityRole="button" disabled={saving} onPress={() => setPhoto(null)} style={styles.photoButton}><Text style={styles.photoButtonText}>Remove</Text></Pressable>}</View>
          {photoBusy && <Text style={styles.muted}>Preparing photo…</Text>}
          {photoError && <Text accessibilityRole="alert" style={styles.error}>{photoError}</Text>}
          <Text style={styles.hint}>One square photo. Your story and photo are optional. {own.profile ? own.profile.journalVisibility === 'family_only' ? 'Shared only with accepted Family.' : 'Shared in your public journal.' : 'Uses your Journal visibility setting.'}</Text>
        </View>

        {saveError && <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.saveError}>{saveError}</Text>}
        <Pressable accessibilityRole="button" accessibilityState={{ disabled: saving || photoBusy, busy: saving }} disabled={saving || photoBusy}
          onPress={() => void submit()} style={[styles.saveButton, (saving || photoBusy) && styles.disabled]}>
          {saving && <ActivityIndicator color={Brand.navyDeep} />}<Text style={styles.saveText}>{saving ? "Saving drive…" : "Save drive  →"}</Text></Pressable>
        <Text style={styles.footer}>Saved to your complete journal and shared according to your journal visibility.</Text>
        </>}
        {stepError && <Text accessibilityRole="alert" style={styles.saveError}>{stepError}</Text>}
        {step !== "story" && <Pressable accessibilityRole="button" onPress={continueDrive} style={styles.saveButton}>
          <Text style={styles.saveText}>{step === "car" ? "Rate this drive →" : "Add your story →"}</Text></Pressable>}
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

function SectionHeader({ title, detail }: { title: string; detail: string }) {
  return <View style={styles.sectionHeader}><View><Text accessibilityRole="header" style={styles.sectionTitle}>{title}</Text><Text style={styles.sectionDetail}>{detail}</Text></View></View>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 }, screen: { flex: 1, backgroundColor: Brand.background },
  content: { paddingHorizontal: Spacing.three, paddingTop: Spacing.two, paddingBottom: Spacing.six, width: "100%", maxWidth: JournalLayout.contentWidth, alignSelf: "center", gap: Spacing.three },
  back: { minHeight: 48, justifyContent: "center" }, backText: { color: Brand.azure, fontSize: 16, fontWeight: "700" },
  header: { paddingTop: Spacing.one, gap: Spacing.two }, eyebrow: { color: Brand.muted, fontSize: 11, fontWeight: "800", letterSpacing: 2 },
  title: { color: Brand.cream, fontSize: 36, fontWeight: "900" }, intro: { color: Brand.muted, fontSize: 15, lineHeight: 22 },
  progress: { color: Brand.azure, fontSize: 13, fontWeight: "600", paddingVertical: Spacing.three, borderBottomWidth: 1, borderBottomColor: Brand.border },
  preview: { paddingVertical: Spacing.three, gap: Spacing.two, borderBottomWidth: 1, borderBottomColor: Brand.border },
  card: { paddingVertical: Spacing.three, gap: Spacing.two },
  sectionHeader: { flexDirection: "row", alignItems: "center", gap: Spacing.three, marginBottom: Spacing.two },
  sectionTitle: { color: Brand.cream, fontSize: 22, fontWeight: "800" }, sectionDetail: { color: Brand.muted, fontSize: 12, marginTop: 2 },
  input: { borderWidth: 1, borderColor: Brand.border, borderRadius: 10, backgroundColor: Brand.background, color: Brand.cream, fontSize: 16, minHeight: 52, paddingHorizontal: 14, paddingVertical: 12 },
  feedback: { flexDirection: "row", gap: Spacing.two, alignItems: "center", flexWrap: "wrap" }, muted: { color: Brand.muted, fontSize: 13, lineHeight: 20 },
  error: { color: "#FFB4C0", fontSize: 13, lineHeight: 20 }, link: { color: Brand.azure, fontWeight: "700", fontSize: 14 },
  selectedCar: { paddingVertical: Spacing.three, flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: Spacing.two },
  carTitle: { color: Brand.cream, fontSize: 16, fontWeight: "800" }, carDetail: { color: Brand.muted, fontSize: 13, marginTop: 3 },
  smallButton: { minHeight: 44, paddingHorizontal: Spacing.two, justifyContent: "center" }, smallButtonText: { color: Brand.azure, fontSize: 14, fontWeight: "700" },
  result: { minHeight: 58, paddingVertical: Spacing.two, borderBottomWidth: 1, borderBottomColor: Brand.border, flexDirection: "row", justifyContent: "space-between", alignItems: "center" }, chevron: { color: Brand.azure, fontSize: 28 },
  hint: { color: Brand.muted, fontSize: 12, lineHeight: 18 }, label: { color: Brand.cream, fontSize: 14, fontWeight: "700", marginTop: Spacing.two },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: Spacing.two }, chip: { minHeight: 44, paddingHorizontal: Spacing.three, borderRadius: 22, borderWidth: 1, borderColor: Brand.border, justifyContent: "center" },
  chipSelected: { borderColor: Brand.azure, backgroundColor: Brand.navy }, chipText: { color: Brand.muted, fontSize: 14, fontWeight: "700" }, chipTextSelected: { color: Brand.cream },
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
