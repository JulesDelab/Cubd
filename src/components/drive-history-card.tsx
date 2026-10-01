import { Image } from "expo-image";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Brand } from "../constants/brand";
import { Spacing } from "../constants/theme";
import { drivePhotoUrl } from "../lib/drive-photo";
import { formatDate, formatRPM } from "../lib/utils";
import type { Drive } from "../types/drive";
import { RATING_CATEGORIES } from "../types/rating";

export function DriveHistoryCard({ drive, expanded, onToggle, driverName, onOpenCar, onOpenDriver }: {
  drive: Drive; expanded: boolean; onToggle: () => void; driverName?: string; onOpenCar?: () => void; onOpenDriver?: () => void;
}) {
  const title = `${drive.car.manufacturerName} ${drive.car.model}`;
  const photo = drivePhotoUrl(drive.photoPath, process.env.EXPO_PUBLIC_SUPABASE_URL);
  return <View style={styles.card}>
    <Pressable onPress={onToggle} accessibilityRole="button" accessibilityState={{ expanded }} aria-expanded={expanded}
      accessibilityLabel={`${driverName ? `${driverName}, ` : ""}${title}, ${drive.car.year}, ${drive.car.trim ?? ""}, ${formatDate(drive.dateDriven)}, ${formatRPM(drive.rpm)}`}
      accessibilityHint={expanded ? "Collapse drive details" : "Expand ratings, review, usage and photo"}
      style={({ pressed }) => [styles.summary, pressed && styles.pressed]}>
      <DrivePhoto key={`small:${photo}`} url={photo} hasReference={!!drive.photoPath} title={title} />
      <View style={styles.description}>
        <Text style={styles.title}>{driverName ?? title}</Text>
        {driverName && <Text style={styles.muted}>{title}</Text>}
        <Text style={styles.muted}>{[drive.car.year, drive.car.generation, drive.car.trim].filter(Boolean).join(" · ")}</Text>
        <Text style={styles.muted}>{formatDate(drive.dateDriven)}</Text>
        <View style={styles.scoreRow}><Text style={styles.rpm}>{formatRPM(drive.rpm)}</Text>
          <Text style={styles.toggle}>{expanded ? "Less ▴" : "Details ▾"}</Text></View>
      </View>
    </Pressable>
    {onOpenCar && <Pressable accessibilityRole="button" accessibilityLabel={`View ${title} car page`} onPress={onOpenCar} style={styles.carLink}>
      <Text style={styles.toggle}>View car page ›</Text>
    </Pressable>}
    {onOpenDriver && <Pressable accessibilityRole="button" accessibilityLabel={`View ${driverName ?? "driver"} profile`} onPress={onOpenDriver} style={styles.carLink}>
      <Text style={styles.toggle}>View driver profile ›</Text>
    </Pressable>}
    {expanded && <View style={styles.details}>
      <Text style={styles.muted}>Usage: {drive.ownershipStatus.replace(/_/g, " ")}</Text>
      <Text style={styles.explanation}>RPM summarizes these six equally weighted ratings.</Text>
      <View style={styles.ratings}>
        {RATING_CATEGORIES.map(category => <View key={category} style={styles.rating}>
          <Text style={styles.muted}>{category === "fuel_economy" ? "Fuel economy" : category.charAt(0).toUpperCase() + category.slice(1)}</Text>
          <Text style={styles.ratingValue}>{drive.ratings[category]}/10</Text>
        </View>)}
      </View>
      <Text style={styles.review}>{drive.review || "No written review."}</Text>
      {drive.photoPath ? <DrivePhoto key={`large:${photo}`} url={photo} hasReference title={title} large />
        : <Text style={styles.muted}>No photo attached.</Text>}
    </View>}
  </View>;
}

function DrivePhoto({ url, hasReference, title, large = false }: { url: string | null; hasReference: boolean; title: string; large?: boolean }) {
  const [failed, setFailed] = useState(false);
  const size = large ? styles.largePhoto : styles.thumbnail;
  if (!url || failed) return <View style={[styles.placeholder, size]}>
    <Text style={styles.photoText}>{hasReference ? "Photo unavailable" : "No photo"}</Text>
    {large && failed && <Pressable accessibilityRole="button" onPress={() => setFailed(false)} style={styles.retry}>
      <Text style={styles.toggle}>Retry photo</Text>
    </Pressable>}
  </View>;
  return <Image source={{ uri: url }} style={size} contentFit="cover" onError={() => setFailed(true)}
    accessibilityLabel={`Drive photo of ${title}`} accessible={large} cachePolicy="memory-disk" recyclingKey={url} />;
}

const styles = StyleSheet.create({
  card: { backgroundColor: Brand.panel, borderRadius: 16, marginBottom: Spacing.three, overflow: "hidden", borderWidth: 1, borderColor: Brand.border },
  summary: { flexDirection: "row", padding: Spacing.three, gap: Spacing.three, alignItems: "center", minHeight: 88 },
  pressed: { opacity: 0.8 }, description: { flex: 1, minWidth: 0, gap: Spacing.one },
  title: { color: Brand.cream, fontSize: 16, fontWeight: "800" }, muted: { color: Brand.muted, fontSize: 13, lineHeight: 20 },
  scoreRow: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: Spacing.two, alignItems: "center" },
  rpm: { color: Brand.cream, fontSize: 17, fontWeight: "800" }, toggle: { color: Brand.azure, fontSize: 13, fontWeight: "700" },
  thumbnail: { width: 56, height: 56, borderRadius: 8 }, largePhoto: { width: "100%", aspectRatio: 1, borderRadius: 12 },
  placeholder: { backgroundColor: Brand.background, alignItems: "center", justifyContent: "center", padding: Spacing.one },
  photoText: { color: Brand.muted, fontSize: 11, textAlign: "center" }, retry: { minHeight: 48, justifyContent: "center", padding: Spacing.two },
  details: { borderTopWidth: 1, borderTopColor: Brand.border, padding: Spacing.three, gap: Spacing.three },
  carLink: { minHeight: 44, justifyContent: "center", paddingHorizontal: Spacing.three, borderTopWidth: 1, borderTopColor: Brand.border },
  explanation: { color: Brand.muted, fontSize: 12, lineHeight: 19 }, ratings: { flexDirection: "row", flexWrap: "wrap", gap: Spacing.two },
  rating: { flexGrow: 1, flexBasis: "45%", backgroundColor: Brand.background, borderRadius: 8, padding: Spacing.two, gap: Spacing.one },
  ratingValue: { color: Brand.cream, fontSize: 16, fontWeight: "700" }, review: { color: Brand.cream, fontSize: 15, lineHeight: 23 },
});
