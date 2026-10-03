import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Brand } from "../constants/brand";
import { JournalLayout, Spacing } from "../constants/theme";
import { useAuth } from "../hooks/use-auth";
import { blurBeforeNavigation } from "../hooks/use-screen-focus";

export function AppNavigation({ active }: { active: "feed" | "cars" | "journal" | null }) {
  const { user } = useAuth();
  const navigate = (destination: "feed" | "cars" | "log" | "journal") => {
    if (destination === active) return;
    blurBeforeNavigation();
    if (destination === "feed") router.dismissTo("/");
    if (destination === "cars") router.navigate("/car/search");
    if (destination === "log") router.push("/drive/new");
    if (destination === "journal" && user) router.navigate({ pathname: "/profile/[userId]", params: { userId: user.id } });
  };
  return <View style={styles.bar}>
    <View style={styles.items}>
      {([['feed', 'Feed', '◌'], ['cars', 'Cars', '⌕'], ['log', 'Log drive', '+'], ['journal', 'Journal', '≡']] as const).map(([destination, label, symbol]) =>
        <Pressable key={destination} accessibilityRole="button" accessibilityState={{ selected: active === destination }}
          accessibilityLabel={label} onPress={() => navigate(destination)} style={styles.item}>
          <Text style={[styles.symbol, destination === "log" && styles.log, active === destination && styles.selected]}>{symbol}</Text>
          <Text style={[styles.label, active === destination && styles.selected]}>{label}</Text>
        </Pressable>)}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  bar: { borderTopWidth: 1, borderTopColor: Brand.border, backgroundColor: Brand.background },
  items: { flexDirection: "row", width: "100%", maxWidth: JournalLayout.contentWidth, alignSelf: "center" },
  item: { flex: 1, alignItems: "center", justifyContent: "center", minHeight: 64, paddingVertical: Spacing.two, gap: Spacing.one },
  symbol: { color: Brand.muted, fontSize: 22, fontWeight: "600" }, log: { color: Brand.azure },
  label: { color: Brand.muted, fontSize: 12, fontWeight: "600" }, selected: { color: Brand.cream },
});
