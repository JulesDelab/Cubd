import { router } from "expo-router";
import { useState } from "react";
import { AuthButton, AuthField, AuthLink, AuthMessage, AuthShell } from "../components/auth-ui";
import { useAuth } from "../hooks/use-auth";
import { useAuthForm } from "../hooks/use-auth-form";
import { validateEmail, validatePassword, validateUsername } from "../lib/auth";

export default function SignupPage() {
  const auth = useAuth();
  const form = useAuthForm();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const submit = () => {
    const validation = validateUsername(username.trim()) ?? validateEmail(email) ?? validatePassword(password, confirmation);
    if (validation) return form.setError(validation);
    void form.run(async () => {
      await auth.signUp(username.trim(), email, password);
      setPassword(""); setConfirmation("");
      router.replace("/check-email");
    });
  };
  return <AuthShell title="Start your story." subtitle="Create your account. We'll email you a link to confirm it's you.">
    <AuthField label="Username" value={username} onChangeText={setUsername} autoComplete="username-new" textContentType="username" placeholder="your_driver_name" editable={!form.busy} maxLength={30} />
    <AuthField label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoComplete="email" textContentType="emailAddress" editable={!form.busy} />
    <AuthField label="Password" value={password} onChangeText={setPassword} password placeholder="At least 8 characters" autoComplete="new-password" textContentType="newPassword" editable={!form.busy} />
    <AuthField label="Confirm password" value={confirmation} onChangeText={setConfirmation} password autoComplete="new-password" textContentType="newPassword" editable={!form.busy} onSubmitEditing={submit} returnKeyType="go" />
    <AuthMessage>Your username and profile are public. Your email stays private.</AuthMessage>
    <AuthMessage error>{form.error}</AuthMessage>
    <AuthButton title="Create account" onPress={submit} busy={form.busy} />
    <AuthLink title="Already have an account? Log in" onPress={() => router.replace("/login")} />
  </AuthShell>;
}
