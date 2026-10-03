import { useCallback, useEffect, useState } from "react";
import { loadProfile } from "../lib/account";
import type { Profile } from "../types/profile";
import { usePrivateFocus } from './use-private-focus';
import { useAuth } from './use-auth';

export function useProfile(userId: string) {
  const { user } = useAuth();
  const scope = usePrivateFocus();
  const identity = `${user?.id}:${userId}:${scope.visible}:${scope.revision}`;
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ userId: string; profile: Profile | null; loading: boolean; error: boolean }>({
    userId: "", profile: null, loading: true, error: false,
  });
  useEffect(() => {
    const request = new AbortController();
    setResult({ userId: identity, profile: null, loading: true, error: false });
    if (!scope.visible || !user) return () => request.abort();
    void loadProfile(userId, request.signal).then(profile => {
      if (!request.signal.aborted) setResult({ userId: identity, profile, loading: false, error: false });
    }).catch(() => {
      if (!request.signal.aborted) setResult({ userId: identity, profile: null, loading: false, error: true });
    });
    return () => request.abort();
  }, [userId, attempt, identity, scope.visible, user?.id]);
  const retry = useCallback(() => setAttempt(value => value + 1), []);
  return { ...(result.userId === identity ? result : { profile: null, loading: true, error: false }), retry };
}
