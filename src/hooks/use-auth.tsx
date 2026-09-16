import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Session } from "@supabase/supabase-js";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { AppState, Platform } from "react-native";
import { supabase } from "../lib/supabase";
import { confirmationDraft, normalizeEmail, type EmailCallback, type PendingConfirmation } from "../lib/auth";

const RECOVERY_KEY = "cubd.auth.recovery";
const CONFIRMATION_KEY = "cubd.auth.pending-confirmation";

function callbackUrl() {
  if (Platform.OS !== "web") return "cubd://auth/callback";
  if (typeof window === "undefined") throw new Error("Open the app in your browser to continue.");
  return `${window.location.origin}/auth/callback`;
}

function useAuthController() {
  const [session, setSession] = useState<Session | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [initializationError, setInitializationError] = useState(false);
  const [recovering, setRecovering] = useState(false);
  const [pending, setPending] = useState<PendingConfirmation | null>(null);
  const [retry, setRetry] = useState(0);
  const verification = useRef<{ token: string; result: Promise<void> } | null>(null);

  useEffect(() => {
    let active = true;
    let authRevision = 0;
    setInitializing(true);
    setInitializationError(false);
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, next) => {
      authRevision++;
      if (!active) return;
      setSession(next);
      if (event === "PASSWORD_RECOVERY") setRecovering(true);
      if (event === "SIGNED_OUT") setRecovering(false);
    });
    const revision = authRevision;
    void Promise.all([
      supabase.auth.getSession(), AsyncStorage.getItem(RECOVERY_KEY), AsyncStorage.getItem(CONFIRMATION_KEY),
    ]).then(([result, recovery, saved]) => {
      if (!active) return;
      if (result.error) throw result.error;
      if (authRevision === revision) setSession(result.data.session);
      setRecovering(recovery === "true" && Boolean(result.data.session));
      if (saved) {
        try {
          const value: unknown = JSON.parse(saved);
          if (typeof value === "object" && value !== null && "email" in value && typeof value.email === "string" &&
            "sentAt" in value && typeof value.sentAt === "number" && Number.isFinite(value.sentAt)) {
            setPending({ email: value.email, sentAt: value.sentAt });
          }
        } catch { /* A damaged draft must not prevent login. */ }
      }
    }).catch(() => { if (active) setInitializationError(true); })
      .finally(() => { if (active) setInitializing(false); });
    const updateRefresh = (state: string) => {
      if (state === "active") supabase.auth.startAutoRefresh();
      else supabase.auth.stopAutoRefresh();
    };
    const listener = Platform.OS !== "web" ? AppState.addEventListener("change", updateRefresh) : null;
    if (Platform.OS !== "web") updateRefresh(AppState.currentState);
    return () => { active = false; subscription.unsubscribe(); listener?.remove(); if (Platform.OS !== "web") supabase.auth.stopAutoRefresh(); };
  }, [retry]);

  const rememberConfirmation = useCallback(async (email: string, sentAt?: number) => {
    const next = confirmationDraft(pending, email, sentAt);
    setPending(next);
    await AsyncStorage.setItem(CONFIRMATION_KEY, JSON.stringify(next));
  }, [pending]);

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) throw error;
    setSession(null);
    setRecovering(false);
    setPending(null);
    await AsyncStorage.multiRemove([RECOVERY_KEY, CONFIRMATION_KEY]);
  }, []);

  const signIn = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email: normalizeEmail(email), password });
    if (error) throw error;
    if (!data.user.email_confirmed_at) {
      await signOut();
      throw { code: "email_not_confirmed" };
    }
    await AsyncStorage.multiRemove([RECOVERY_KEY, CONFIRMATION_KEY]);
    setPending(null);
    setRecovering(false);
    setSession(data.session);
  };

  const signUp = async (username: string, email: string, password: string) => {
    const { data, error } = await supabase.auth.signUp({
      email: normalizeEmail(email), password,
      options: { data: { username }, emailRedirectTo: callbackUrl() },
    });
    if (error) throw error;
    // Confirmation must also be enabled in the hosted project's Auth settings.
    if (data.session) {
      await signOut();
      throw new Error("Email confirmation is not configured. Please contact support.");
    }
    await rememberConfirmation(email, Date.now());
  };

  const resend = async (email: string) => {
    const { error } = await supabase.auth.resend({ type: "signup", email: normalizeEmail(email), options: { emailRedirectTo: callbackUrl() } });
    if (error) throw error;
    await rememberConfirmation(email, Date.now());
  };

  const requestReset = async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(normalizeEmail(email), { redirectTo: callbackUrl() });
    if (error && error.code !== "user_not_found") throw error;
  };

  const verifyEmail = useCallback((input: EmailCallback) => {
    const token = "token_hash" in input ? input.token_hash : input.access_token;
    if (verification.current?.token === token) return verification.current.result;
    const result = (async () => {
      const recovery = input.type === "recovery";
      // Set before verifyOtp emits SIGNED_IN, so recovery cannot briefly open Home.
      setRecovering(recovery);
      try {
        await AsyncStorage.setItem(RECOVERY_KEY, recovery ? "true" : "false");
        const { data, error } = "token_hash" in input
          ? await supabase.auth.verifyOtp(input)
          : await supabase.auth.setSession({ access_token: input.access_token, refresh_token: input.refresh_token });
        if (error) throw error;
        if (!data.session || !data.user?.email_confirmed_at) throw new Error("No confirmed session returned.");
        setSession(data.session);
        if (!recovery) {
          setPending(null);
          await AsyncStorage.removeItem(CONFIRMATION_KEY);
        }
      } catch (error) {
        setRecovering(false);
        await AsyncStorage.removeItem(RECOVERY_KEY);
        throw error;
      }
    })();
    verification.current = { token, result };
    // Retain only while the callback is in progress (including Strict Mode's replay).
    void result.finally(() => { setTimeout(() => { if (verification.current?.result === result) verification.current = null; }, 1000); }).catch(() => {});
    return result;
  }, []);

  const resetPassword = async (password: string) => {
    if (!recovering || !session) throw new Error("Open a new password reset link first.");
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw error;
    await signOut();
  };

  return { session, user: session?.user ?? null, initializing, initializationError, recovering, pending,
    signIn, signUp, signOut, resend, requestReset, resetPassword, verifyEmail, rememberConfirmation,
    retryInitialization: () => setRetry(value => value + 1) };
}

const AuthContext = createContext<ReturnType<typeof useAuthController> | null>(null);
export function AuthProvider({ children }: { children: ReactNode }) {
  const auth = useAuthController();
  return <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>;
}
export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error("useAuth must be used inside AuthProvider");
  return auth;
}
