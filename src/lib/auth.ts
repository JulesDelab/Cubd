export const RESEND_SECONDS = 60;
export const MIN_PASSWORD_LENGTH = 8;

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export type PendingConfirmation = { email: string; sentAt: number };

export function confirmationDraft(previous: PendingConfirmation | null, email: string, sentAt?: number): PendingConfirmation {
  const normalized = normalizeEmail(email);
  return { email: normalized, sentAt: sentAt ?? (previous?.email === normalized ? previous.sentAt : 0) };
}

export function validateEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(email))
    ? null : "Enter a valid email address.";
}

export function validateUsername(username: string) {
  return /^[A-Za-z0-9_]{3,30}$/.test(username)
    ? null : "Use 3–30 letters, numbers, or underscores.";
}

export function validatePassword(password: string, confirmation: string) {
  if (password.length < MIN_PASSWORD_LENGTH) return "Use at least 8 characters for your password.";
  if (password !== confirmation) return "Your passwords do not match.";
  return null;
}

export function authError(error: unknown): string {
  const code = typeof error === "object" && error !== null && "code" in error ? error.code : null;
  switch (code) {
    case "invalid_credentials": return "Email or password is incorrect. Please try again.";
    case "email_not_confirmed": return "Confirm your email before logging in.";
    case "weak_password": return "Choose a stronger password. Use at least 8 characters and follow the password requirements.";
    case "same_password": return "Choose a password different from your current password.";
    case "user_already_exists": case "email_exists": return "Unable to create this account. Try logging in or resetting your password.";
    case "over_email_send_rate_limit": return "Email sending limit reached. Please wait and try again later.";
    case "over_request_rate_limit": return "Too many attempts. Please wait a minute before trying again.";
    case "email_address_not_authorized": return "Email delivery isn't available for this address yet. Please contact support.";
    case "otp_expired": return "This email link has expired or was already used. Request a new one.";
    case "23505": return "That username is already taken. Please choose another.";
    case "unexpected_failure": return "Account setup could not finish. Try another username or try again later.";
    default: return "We couldn't complete that request. Check your connection and try again.";
  }
}

export type EmailCallback = { token_hash: string; type: "email" | "recovery" }
  | { access_token: string; refresh_token: string; type: "email" | "recovery" };

export function emailLinkParams(url: string): Record<string, string | string[]> {
  const parsed = new URL(url);
  const all = new URLSearchParams(parsed.search);
  new URLSearchParams(parsed.hash.slice(1)).forEach((value, key) => all.append(key, value));
  const result: Record<string, string | string[]> = {};
  all.forEach((_, key) => { const values = all.getAll(key); result[key] = values.length === 1 ? values[0] : values; });
  return result;
}

export function parseEmailCallback(params: Record<string, string | string[] | undefined>): EmailCallback {
  if (params.error || params.error_code) throw new Error("This email link is invalid or expired. Request a new one.");
  const token = params.token_hash;
  const type = params.type;
  // Default Supabase emails verify at Supabase, then redirect with a session.
  if (params.access_token || params.refresh_token) {
    const access = params.access_token;
    const refresh = params.refresh_token;
    if (params.token_hash || typeof access !== "string" || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(access) || access.length > 8192 ||
      typeof refresh !== "string" || !/^[\w-]{8,2048}$/.test(refresh) || (type !== "signup" && type !== "recovery")) {
      throw new Error("This email link is incomplete. Open the latest email or request a new one.");
    }
    return { access_token: access, refresh_token: refresh, type: type === "signup" ? "email" : "recovery" };
  }
  if (typeof token !== "string" || !/^[a-f0-9]{32,128}$/i.test(token) || (type !== "email" && type !== "recovery")) {
    throw new Error("This email link is incomplete. Open the latest email or request a new one.");
  }
  return { token_hash: token, type };
}

export function canEnterApp(user: { email_confirmed_at?: string | null } | null, recovering: boolean) {
  return Boolean(user?.email_confirmed_at) && !recovering;
}

export function remainingCooldown(sentAt: number, now = Date.now()) {
  return Math.max(0, Math.ceil((sentAt + RESEND_SECONDS * 1000 - now) / 1000));
}
