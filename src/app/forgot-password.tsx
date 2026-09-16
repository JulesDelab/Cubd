import { router } from "expo-router";
import { useState } from "react";
import { AuthButton, AuthField, AuthLink, AuthMessage, AuthShell } from "../components/auth-ui";
import { useAuth } from "../hooks/use-auth";
import { useAuthForm } from "../hooks/use-auth-form";
import { validateEmail } from "../lib/auth";

export default function ForgotPasswordPage() {
  const auth = useAuth();
  const form = useAuthForm();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const submit = () => {
    const validation = validateEmail(email);
    if (validation) return form.setError(validation);
    void form.run(async () => { await auth.requestReset(email); setSent(true); });
  };
  return <AuthShell title="Reset your password." subtitle="We'll send a link so you can get back to your garage.">
    <AuthField label="Email" value={email} onChangeText={value => { setEmail(value); setSent(false); }} keyboardType="email-address" autoComplete="email" editable={!form.busy} onSubmitEditing={submit} />
    {sent && <AuthMessage>If an account exists for this email, a reset link is on its way. Check your inbox and spam folder.</AuthMessage>}
    <AuthMessage error>{form.error}</AuthMessage>
    <AuthButton title={sent ? "Reset email requested" : "Send reset link"} onPress={submit} busy={form.busy} disabled={sent} />
    <AuthLink title="Back to login" onPress={() => router.replace("/login")} />
  </AuthShell>;
}
