import { router } from "expo-router";
import { useState } from "react";
import { ActivityIndicator } from "react-native";
import { useAuth } from "../hooks/use-auth";
import { useAuthForm } from "../hooks/use-auth-form";
import { createMissingProfile } from "../lib/account";
import { validateUsername } from "../lib/auth";
import { Brand } from "../constants/brand";
import { AuthButton, AuthField, AuthLink, AuthMessage, AuthShell } from "./auth-ui";

export function AccountState({ loading, error, own, retry }: { loading: boolean; error: boolean; own: boolean; retry: () => void }) {
  const auth = useAuth();
  const form = useAuthForm();
  const initial = auth.user?.user_metadata.username;
  const [username, setUsername] = useState(typeof initial === "string" ? initial : "");
  const create = () => {
    const validation = validateUsername(username.trim());
    if (validation) return form.setError(validation);
    void form.run(async () => {
      if (!auth.user) return;
      await createMissingProfile(auth.user.id, username.trim());
      retry();
    });
  };
  return <AuthShell title={loading ? "Loading your garage…" : error ? "Couldn't load this profile." : own ? "Finish your profile." : "Profile not found."}
    subtitle={loading ? "Fetching the latest details." : error ? "Check your connection and try again." : own ? "Choose your public username to complete account setup." : "This profile is unavailable."}>
    {loading ? <ActivityIndicator color={Brand.azure} /> : <>
      {!error && own && <><AuthField label="Username" value={username} onChangeText={setUsername} maxLength={30} editable={!form.busy} /><AuthButton title="Create profile" onPress={create} busy={form.busy} /></>}
      <AuthMessage error>{form.error}</AuthMessage>
      <AuthButton title="Try again" secondary onPress={retry} />
      {!own && <AuthLink title="Back to Home" onPress={() => router.replace("/")} />}
      <AuthButton title="Log out" secondary busy={form.busy} onPress={() => { void form.run(auth.signOut); }} />
    </>}
  </AuthShell>;
}

export function LogoutButton() {
  const auth = useAuth();
  const form = useAuthForm();
  return <><AuthMessage error>{form.error}</AuthMessage><AuthButton title="Log out" secondary busy={form.busy} onPress={() => { void form.run(auth.signOut); }} /></>;
}
