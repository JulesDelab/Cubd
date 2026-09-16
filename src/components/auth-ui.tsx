import { useState, type ReactNode } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Brand } from "../constants/brand";

export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return <SafeAreaView style={authStyles.screen}>
    <KeyboardAvoidingView style={authStyles.flex} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={authStyles.scroll}>
        <View style={authStyles.content}>
          <View style={authStyles.brandRow}><Text style={authStyles.wordmark}>CUBD</Text><Text style={authStyles.tag}>THE DRIVER'S JOURNAL</Text></View>
          <View style={authStyles.stripes}><View style={[authStyles.stripe, { backgroundColor: Brand.navy }]} /><View style={[authStyles.stripe, { backgroundColor: Brand.azure }]} /><View style={[authStyles.stripe, { backgroundColor: Brand.red }]} /></View>
          <View style={authStyles.card}>
            <Text accessibilityRole="header" style={authStyles.title}>{title}</Text>
            <Text style={authStyles.subtitle}>{subtitle}</Text>
            {children}
          </View>
          <Text style={authStyles.footer}>Every car has a story. Keep yours.</Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

export function AuthField({ label, password = false, ...props }: TextInputProps & { label: string; password?: boolean }) {
  const [visible, setVisible] = useState(false);
  return <View style={authStyles.field}>
    <Text style={authStyles.label}>{label}</Text>
    <View style={authStyles.inputRow}>
      <TextInput {...props} accessibilityLabel={label} placeholderTextColor={Brand.muted} autoCapitalize="none" autoCorrect={false}
        secureTextEntry={password && !visible} style={authStyles.input} />
      {password && <Pressable accessibilityRole="button" accessibilityLabel={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`}
        onPress={() => setVisible(!visible)} style={authStyles.reveal}><Text style={authStyles.linkText}>{visible ? "Hide" : "Show"}</Text></Pressable>}
    </View>
  </View>;
}

export function AuthButton({ title, onPress, busy = false, disabled = false, secondary = false }: {
  title: string; onPress: () => void; busy?: boolean; disabled?: boolean; secondary?: boolean;
}) {
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled: disabled || busy, busy }}
    disabled={disabled || busy} onPress={onPress}
    style={[authStyles.button, secondary && authStyles.secondary, (disabled || busy) && authStyles.disabled]}>
    {busy && <ActivityIndicator color={secondary ? Brand.cream : Brand.navyDeep} />}
    <Text style={[authStyles.buttonText, secondary && { color: Brand.cream }]}>{title}</Text>
  </Pressable>;
}

export function AuthLink({ title, onPress }: { title: string; onPress: () => void }) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={authStyles.link}><Text style={authStyles.linkText}>{title}</Text></Pressable>;
}

export function AuthMessage({ children, error = false }: { children: ReactNode; error?: boolean }) {
  if (!children) return null;
  return <Text accessibilityRole={error ? "alert" : undefined} accessibilityLiveRegion="polite" style={[authStyles.message, error && authStyles.error]}>{children}</Text>;
}

export const authStyles = StyleSheet.create({
  flex: { flex: 1 }, screen: { flex: 1, backgroundColor: Brand.background },
  scroll: { flexGrow: 1, justifyContent: "center", padding: 24 },
  content: { width: "100%", maxWidth: 460, alignSelf: "center" },
  brandRow: { gap: 6, marginBottom: 20 }, wordmark: { color: Brand.cream, fontSize: 40, fontWeight: "900", letterSpacing: 5 },
  tag: { color: Brand.muted, fontSize: 11, fontWeight: "700", letterSpacing: 2 },
  stripes: { height: 5, flexDirection: "row", marginBottom: 28 }, stripe: { flex: 1 },
  card: { padding: 24, borderRadius: 20, backgroundColor: Brand.panel, borderColor: Brand.border, borderWidth: 1 },
  title: { color: Brand.cream, fontSize: 28, fontWeight: "800", marginBottom: 10 },
  subtitle: { color: Brand.muted, fontSize: 15, lineHeight: 23, marginBottom: 24 },
  field: { gap: 8, marginBottom: 18 }, label: { color: Brand.cream, fontWeight: "600", fontSize: 14 },
  inputRow: { flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: Brand.border, borderRadius: 10, backgroundColor: Brand.background },
  input: { flex: 1, minWidth: 0, minHeight: 52, color: Brand.cream, fontSize: 16, paddingHorizontal: 14, paddingVertical: 12 },
  reveal: { paddingHorizontal: 12, minHeight: 48, justifyContent: "center" },
  button: { minHeight: 52, padding: 14, backgroundColor: Brand.azure, borderRadius: 10, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 10, marginTop: 10 },
  secondary: { backgroundColor: "transparent", borderColor: Brand.border, borderWidth: 1 },
  buttonText: { color: Brand.navyDeep, fontSize: 16, fontWeight: "800", textAlign: "center" }, disabled: { opacity: 0.55 },
  link: { minHeight: 48, justifyContent: "center", alignItems: "center", padding: 8 }, linkText: { color: Brand.azure, fontSize: 14, fontWeight: "600" },
  message: { color: Brand.cream, fontSize: 14, lineHeight: 21, marginBottom: 12 }, error: { color: "#FFB4C0" },
  footer: { color: Brand.muted, textAlign: "center", fontSize: 12, marginTop: 24 },
});
