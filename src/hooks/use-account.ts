import { useEffect, useState } from "react";
import { loadAccount, type AccountData } from "../lib/account";
import { useAuth } from "./use-auth";

export function useAccount(userId: string) {
  const { user } = useAuth();
  const identity = `${user?.id ?? ""}:${userId}`;
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ identity: string; data: AccountData | null; error: boolean }>({ identity: "", data: null, error: false });
  useEffect(() => {
    const controller = new AbortController();
    setResult({ identity, data: null, error: false });
    if (!user?.id) return () => controller.abort();
    void loadAccount(userId, controller.signal).then(data => {
      if (!controller.signal.aborted) setResult({ identity, data, error: false });
    }).catch(() => {
      if (!controller.signal.aborted) setResult({ identity, data: null, error: true });
    });
    return () => controller.abort();
  }, [identity, user?.id, userId, attempt]);
  // Never render the previous account's data while a new request is starting.
  const current = result.identity === identity ? result : { data: null, error: false };
  return { ...current, loading: !current.data && !current.error, retry: () => setAttempt(value => value + 1) };
}
