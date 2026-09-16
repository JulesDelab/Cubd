// This checks client configuration, not JWT authenticity; Supabase verifies keys.
export function validatePublicSupabaseKey(key: string | undefined): string {
  if (!key) throw new Error("Missing EXPO_PUBLIC_SUPABASE_ANON_KEY");
  if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) return key;

  const parts = key.split(".");
  if (parts.length === 3 && parts.every(part => /^[A-Za-z0-9_-]+$/.test(part))) {
    try {
      const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
      const payload: unknown = JSON.parse(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "=")));
      if (typeof payload === "object" && payload !== null && "role" in payload && payload.role === "anon") {
        return key;
      }
    } catch { /* Reject malformed keys without exposing their contents. */ }
  }

  throw new Error("EXPO_PUBLIC_SUPABASE_ANON_KEY must be a Supabase publishable key or legacy anon key. Never use a secret or service_role key in the app. Replace the key and restart Expo; revoke any exposed secret key in Supabase.");
}
