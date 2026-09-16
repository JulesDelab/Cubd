import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { AuthButton, AuthField, AuthLink, AuthMessage, AuthShell } from "../components/auth-ui";
import { useAuth } from "../hooks/use-auth";
import { useAuthForm } from "../hooks/use-auth-form";
import { validateEmail } from "../lib/auth";

export default function LoginPage() {
  const auth = useAuth();
  const form = useAuthForm();
  const { reset } = useLocalSearchParams<{ reset?: string }>();
  const [email, setEmail] = useState(auth.pending?.email ?? "");
  const [password, setPassword] = useState("");
  const submit = () => {
    const validation = validateEmail(email) ?? (!password ? "Enter your password." : null);
    if (validation) return form.setError(validation);
    void form.run(async () => {
      try { await auth.signIn(email, password); }
      catch (error) {
        if (typeof error === "object" && error && "code" in error && error.code === "email_not_confirmed") {
          await auth.rememberConfirmation(email);
          router.push("/check-email");
          return;
        }
        throw error;
      }
      setPassword("");
      router.replace("/");
    });
  };
  return <AuthShell title="Welcome back." subtitle="Log in to your garage and pick up where you left off.">
    {reset === "success" && <AuthMessage>Your password has been updated. Log in with your new password.</AuthMessage>}
    <AuthField label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoComplete="email" textContentType="emailAddress" editable={!form.busy} />
    <AuthField label="Password" value={password} onChangeText={setPassword} password autoComplete="current-password" textContentType="password" editable={!form.busy} onSubmitEditing={submit} returnKeyType="go" />
    <AuthMessage error>{form.error}</AuthMessage>
    <AuthButton title="Log in" onPress={submit} busy={form.busy} />
    <AuthLink title="Forgot password?" onPress={() => router.push("/forgot-password")} />
    <AuthButton title="Create an account" secondary onPress={() => router.push("/signup")} />
  </AuthShell>;
}
