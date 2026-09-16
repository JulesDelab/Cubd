import { router } from "expo-router";
import { useEffect, useState } from "react";
import { AuthButton, AuthField, AuthLink, AuthMessage, AuthShell } from "../components/auth-ui";
import { useAuth } from "../hooks/use-auth";
import { useAuthForm } from "../hooks/use-auth-form";
import { remainingCooldown, validateEmail } from "../lib/auth";

export default function CheckEmailPage() {
  const auth = useAuth();
  const form = useAuthForm();
  const [email, setEmail] = useState(auth.pending?.email ?? "");
  const [now, setNow] = useState(Date.now());
  const [sent, setSent] = useState(false);
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer); }, []);
  const seconds = remainingCooldown(auth.pending?.sentAt ?? 0, now);
  const resend = () => {
    const validation = validateEmail(email);
    if (validation) return form.setError(validation);
    if (seconds > 0) return;
    void form.run(async () => { await auth.resend(email); setNow(Date.now()); setSent(true); });
  };
  return <AuthShell title="Check your email." subtitle="Open the confirmation link to finish creating your account and enter your garage.">
    <AuthField label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoComplete="email" editable={!form.busy} />
    <AuthMessage>If an account is awaiting confirmation, an email will arrive shortly. Check your spam folder too.</AuthMessage>
    {sent && <AuthMessage>A new confirmation email has been requested.</AuthMessage>}
    <AuthMessage error>{form.error}</AuthMessage>
    <AuthButton title={seconds > 0 ? `Resend in ${seconds}s` : "Resend confirmation"} disabled={seconds > 0} onPress={resend} busy={form.busy} />
    <AuthLink title="Already confirmed? Log in" onPress={() => router.replace("/login")} />
    <AuthLink title="Use a different signup email" onPress={() => router.replace("/signup")} />
  </AuthShell>;
}
