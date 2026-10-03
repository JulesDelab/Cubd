import { useCallback, useEffect, useRef, useState } from "react";
import { usePrivateFocus } from './use-private-focus';
import { appendFeed, FEED_MORE_SIZE, type FeedMode, type FeedPage } from "../lib/feed";
import { loadFeed } from "../lib/feed-read";
import { FollowingUnavailable } from "../lib/social-api";
import { useAuth } from "./use-auth";

type FeedResult = { identity: string; data: FeedPage | null; error: boolean; unavailable: boolean; refreshing: boolean; moreError: boolean; loadingMore: boolean };
const empty = { data: null, error: false, unavailable: false, refreshing: false, moreError: false, loadingMore: false };

export function useFeed(mode: FeedMode) {
  const { user } = useAuth();
  const scope = usePrivateFocus();
  const identity = `${user?.id}:${mode}:${scope.visible}:${scope.revision}`;
  const [result, setResult] = useState<FeedResult>({ identity: "", ...empty });
  const active = useRef<{ identity: string; controller: AbortController; loadingMore: boolean } | null>(null);
  const refresh = useCallback(async () => {
    active.current?.controller.abort();
    const request = { identity, controller: new AbortController(), loadingMore: false };
    active.current = request;
    setResult({ identity, ...empty, refreshing: true });
    if (!user?.id || !scope.visible) return;
    try {
      const data = await loadFeed(mode, request.controller.signal);
      if (!request.controller.signal.aborted) setResult({ identity, ...empty, data });
    } catch (error) {
      if (!request.controller.signal.aborted) setResult(previous => ({ ...previous, refreshing: false, error: true, unavailable: error instanceof FollowingUnavailable }));
    }
  }, [identity, mode, user?.id, scope.visible]);
  useEffect(() => {
    void refresh();
    return () => active.current?.controller.abort();
  }, [refresh]);
  const current = result.identity === identity ? result : empty;
  const loadMore = async () => {
    const request = active.current;
    const cursor = current.data?.nextCursor;
    if (!request || request.identity !== identity || request.controller.signal.aborted || request.loadingMore || current.refreshing || !cursor) return;
    request.loadingMore = true;
    setResult(previous => ({ ...previous, loadingMore: true, moreError: false }));
    try {
      const data = await loadFeed(mode, request.controller.signal, FEED_MORE_SIZE, cursor);
      if (!request.controller.signal.aborted) setResult(previous => !previous.data ? previous : {
        ...previous, loadingMore: false, data: { entries: appendFeed(previous.data.entries, data.entries), nextCursor: data.nextCursor },
      });
    } catch {
      if (!request.controller.signal.aborted) setResult(previous => ({ ...previous, loadingMore: false, moreError: true }));
    } finally { request.loadingMore = false; }
  };
  return { ...current, loading: !current.data && !current.error, refresh, loadMore };
}
