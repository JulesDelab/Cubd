import { router } from "expo-router";
import { useState } from "react";
import { AuthButton, AuthField, AuthMessage, AuthShell } from "../components/auth-ui";
import { useAuth } from "../hooks/use-auth";
import { useAuthForm } from "../hooks/use-auth-form";
import { validatePassword } from "../lib/auth";

export default function ResetPasswordPage() {
  const auth = useAuth();
  const form = useAuthForm();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const submit = () => {
    const validation = validatePassword(password, confirmation);
    if (validation) return form.setError(validation);
    void form.run(async () => {
      await auth.resetPassword(password);
      setPassword(""); setConfirmation("");
      router.replace({ pathname: "/login", params: { reset: "success" } });
    });
  };
  return <AuthShell title="A fresh start." subtitle="Choose a new password for your account.">
    <AuthField label="New password" value={password} onChangeText={setPassword} password placeholder="At least 8 characters" autoComplete="new-password" textContentType="newPassword" editable={!form.busy} />
    <AuthField label="Confirm new password" value={confirmation} onChangeText={setConfirmation} password autoComplete="new-password" textContentType="newPassword" editable={!form.busy} onSubmitEditing={submit} />
    <AuthMessage error>{form.error}</AuthMessage>
    <AuthButton title="Update password" onPress={submit} busy={form.busy} />
    <AuthButton title="Cancel and log out" secondary busy={form.busy} onPress={() => { void form.run(async () => { await auth.signOut(); router.replace("/login"); }); }} />
  </AuthShell>;
}
