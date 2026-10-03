import { Pressable, StyleSheet, Text, View } from "react-native";
import { Brand } from "../constants/brand";
import { Spacing } from "../constants/theme";
import { DrivePhoto } from './drive-photo';
import { CarText } from './car-text';
import { formatDate, formatRPM } from "../lib/utils";
import type { Drive } from "../types/drive";
import { RATING_CATEGORIES } from "../types/rating";

export function DriveHistoryCard({ drive, expanded, onToggle, driverName, onOpenCar, onOpenDriver }: {
  drive: Drive; expanded: boolean; onToggle: () => void; driverName?: string; onOpenCar?: () => void; onOpenDriver?: () => void;
}) {
  const title = `${drive.car.manufacturerName} ${drive.car.model}`;
  return <View style={styles.card}>
    <Pressable onPress={onToggle} accessibilityRole="button" accessibilityState={{ expanded }} aria-expanded={expanded}
      accessibilityLabel={`${driverName ? `${driverName}, ` : ""}${title}, ${drive.car.year}, ${drive.car.trim ?? ""}, ${formatDate(drive.dateDriven)}, ${formatRPM(drive.rpm)}`}
      accessibilityHint={expanded ? "Collapse drive details" : "Expand ratings, review, usage and photo"}
      style={({ pressed }) => [styles.summary, pressed && styles.pressed]}>
      {drive.photoPath && <DrivePhoto reference={drive.photoPath} title={title} style={styles.thumbnail} />}
      <View style={styles.description}>
        <CarText style={styles.title}>{title}</CarText>
        {driverName && <Text style={styles.muted}>Driven by {driverName}</Text>}
        <Text style={styles.muted}>{[drive.car.year, drive.car.generation, drive.car.trim].filter(Boolean).join(" · ")}</Text>
        <Text style={styles.muted}>{formatDate(drive.dateDriven)}</Text>
        <View style={styles.scoreRow}><CarText style={styles.rpm}>{formatRPM(drive.rpm)}</CarText>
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
      {drive.photoPath ? <DrivePhoto reference={drive.photoPath} title={title} style={styles.largePhoto} />
        : <Text style={styles.muted}>No photo attached.</Text>}
    </View>}
  </View>;
}

const styles = StyleSheet.create({
  card: { paddingVertical: Spacing.three, borderBottomWidth: 1, borderBottomColor: Brand.border },
  summary: { flexDirection: "row", gap: Spacing.three, alignItems: "center", minHeight: 88 },
  pressed: { opacity: 0.8 }, description: { flex: 1, minWidth: 0, gap: Spacing.one },
  title: { color: Brand.cream, fontSize: 23, fontWeight: "800" }, muted: { color: Brand.muted, fontSize: 13, lineHeight: 20 },
  scoreRow: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: Spacing.two, alignItems: "center" },
  rpm: { color: Brand.cream, fontSize: 17, fontWeight: "800" }, toggle: { color: Brand.azure, fontSize: 13, fontWeight: "700" },
  thumbnail: { width: 56, height: 56, borderRadius: 8 }, largePhoto: { width: "100%", aspectRatio: 1, borderRadius: 12 },
  placeholder: { backgroundColor: Brand.background, alignItems: "center", justifyContent: "center", padding: Spacing.one },
  photoText: { color: Brand.muted, fontSize: 11, textAlign: "center" }, retry: { minHeight: 48, justifyContent: "center", padding: Spacing.two },
  details: { paddingTop: Spacing.three, gap: Spacing.three },
  carLink: { minHeight: 44, justifyContent: "center" },
  explanation: { color: Brand.muted, fontSize: 12, lineHeight: 19 }, ratings: { flexDirection: "row", flexWrap: "wrap", gap: Spacing.two },
  rating: { flexGrow: 1, flexBasis: "45%", paddingVertical: Spacing.two, gap: Spacing.one },
  ratingValue: { color: Brand.cream, fontSize: 16, fontWeight: "700" }, review: { color: Brand.cream, fontSize: 15, lineHeight: 23 },
});
