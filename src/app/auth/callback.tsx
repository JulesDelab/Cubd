import { router, useLocalSearchParams } from "expo-router";
import { clearInitialURL, useLinkingURL } from "expo-linking";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Platform } from "react-native";
import { AuthLink, AuthMessage, AuthShell } from "../../components/auth-ui";
import { Brand } from "../../constants/brand";
import { useAuth } from "../../hooks/use-auth";
import { authError, emailLinkParams, parseEmailCallback } from "../../lib/auth";

export default function AuthCallbackPage() {
  const params = useLocalSearchParams();
  const nativeUrl = useLinkingURL();
  const { verifyEmail } = useAuth();
  const processed = useRef<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const rawUrl = Platform.OS === "web" ? window.location.href : nativeUrl;
    let input;
    try { input = rawUrl ? emailLinkParams(rawUrl) : params; }
    catch { setError("This email link is invalid. Open the latest email or request a new one."); return; }
    // A second email may arrive while this screen is still mounted.
    if (!input.token_hash && !input.access_token && !input.error && !input.error_code && processed.current !== null) return;
    const signature = JSON.stringify(input);
    if (processed.current === signature) return;
    processed.current = signature;
    setError(null);
    // Remove credentials from the visible URL/history immediately after capture.
    if (Platform.OS === "web") window.history.replaceState(window.history.state, "", "/auth/callback");
    else clearInitialURL();
    router.setParams({ token_hash: undefined, access_token: undefined, refresh_token: undefined, type: undefined,
      error: undefined, error_code: undefined, error_description: undefined, "#": "" });
    let parsed;
    try { parsed = parseEmailCallback(input); }
    catch (failure) { setError(failure instanceof Error ? failure.message : "Invalid email link."); return; }
    void verifyEmail(parsed).then(() => {
      if (processed.current === signature) router.replace(parsed.type === "recovery" ? "/reset-password" : "/");
    }).catch(failure => { if (processed.current === signature) setError(authError(failure)); });
  }, [params, nativeUrl, verifyEmail]);
  return <AuthShell title={error ? "Let's try that again." : "Opening your garage…"} subtitle={error ? "We couldn't verify this email link." : "Verifying your email securely."}>
    {error ? <><AuthMessage error>{error}</AuthMessage>
      <AuthLink title="Request a confirmation email" onPress={() => router.replace("/check-email")} />
      <AuthLink title="Request a password reset" onPress={() => router.replace("/forgot-password")} />
      <AuthLink title="Back to login" onPress={() => router.replace("/login")} /></> : <ActivityIndicator color={Brand.azure} accessibilityLabel="Verifying email" />}
  </AuthShell>;
}
