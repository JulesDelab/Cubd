import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { useAuth } from "../hooks/use-auth";
import { loadFollowState, saveFollow, FollowingUnavailable } from "../lib/social-api";
import { AuthButton, AuthMessage } from "./auth-ui";

export function FollowButton({ userId, username }: { userId: string; username: string }) {
  const { user } = useAuth();
  const [following, setFollowing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const busy = useRef(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => {
    const request = new AbortController(); controller.current = request;
    setLoading(true); setError(false); setUnavailable(false);
    if (!user || user.id === userId) return () => request.abort();
    void loadFollowState(user.id, userId, request.signal).then(value => {
      if (!request.signal.aborted) setFollowing(value);
    }).catch(failure => {
      if (!request.signal.aborted) { setError(true); setUnavailable(failure instanceof FollowingUnavailable); }
    }).finally(() => { if (!request.signal.aborted) setLoading(false); });
    return () => request.abort();
  }, [user?.id, userId, attempt]);
  if (!user || user.id === userId) return null;
  const toggle = async () => {
    const request = controller.current;
    if (busy.current || !request || request.signal.aborted) return;
    busy.current = true; setLoading(true); setError(false);
    try {
      const value = await saveFollow(user.id, userId, !following, request.signal);
      if (!request.signal.aborted) setFollowing(value);
    } catch {
      if (!request.signal.aborted) setError(true);
    } finally {
      busy.current = false;
      if (!request.signal.aborted) setLoading(false);
    }
  };
  return <View>
    <AuthButton title={error ? "Retry follow status" : following ? `Following @${username} · Unfollow` : `Follow @${username}`}
      busy={loading} secondary={following || error} onPress={() => {
        if (error) setAttempt(value => value + 1); else void toggle();
      }} />
    {error && <AuthMessage error>{unavailable ? "Following is unavailable right now. You can still read this journal." : "Follow status could not be confirmed. Retry before making another change."}</AuthMessage>}
  </View>;
}
