import { useCallback, useEffect, useRef, useState } from "react";
import { loadAccount, loadDrivePage, type AccountData } from "../lib/account";
import { appendDrivePage, INITIAL_HISTORY_SIZE, MORE_HISTORY_SIZE, type HistoryFilters } from "../lib/drive-history";
import { useAuth } from "./use-auth";
import type { FavoriteIds } from "../lib/favorites";
import type { Car } from "../types/car";

type AccountResult = { identity: string; data: AccountData | null; error: boolean; loadingMore: boolean; moreError: boolean };
const empty = { data: null, error: false, loadingMore: false, moreError: false };

export function useAccount(userId: string, initialSize = INITIAL_HISTORY_SIZE, filters?: HistoryFilters) {
  const { user } = useAuth();
  const search = filters?.search ?? "";
  const year = filters?.year ?? null;
  const identity = JSON.stringify([user?.id, userId, initialSize, search, year]);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<AccountResult>({ identity: "", ...empty });
  const active = useRef<{ identity: string; controller: AbortController; loadingMore: boolean } | null>(null);
  useEffect(() => {
    const request = { identity, controller: new AbortController(), loadingMore: false };
    active.current = request;
    setResult({ identity, ...empty });
    if (user?.id) {
      void loadAccount(userId, request.controller.signal, initialSize, { search, year }).then(data => {
        if (!request.controller.signal.aborted) setResult({ identity, ...empty, data });
      }).catch(() => {
        if (!request.controller.signal.aborted) setResult({ identity, ...empty, error: true });
      });
    }
    return () => request.controller.abort();
  }, [identity, user?.id, userId, initialSize, search, year, attempt]);

  // Never render the previous account/filter's data while a new request starts.
  const current = result.identity === identity ? result : empty;
  const loadMore = async () => {
    const request = active.current;
    const cursor = current.data?.nextCursor;
    if (!cursor || !request || request.identity !== identity || request.loadingMore || request.controller.signal.aborted) return;
    request.loadingMore = true;
    setResult(previous => ({ ...previous, loadingMore: true, moreError: false }));
    try {
      const page = await loadDrivePage(userId, request.controller.signal, MORE_HISTORY_SIZE, cursor, { search, year });
      if (!request.controller.signal.aborted) setResult(previous => previous.identity !== identity || !previous.data ? previous : {
        ...previous, loadingMore: false, data: { ...previous.data,
          drives: appendDrivePage(previous.data.drives, page.drives), nextCursor: page.nextCursor },
      });
    } catch {
      if (!request.controller.signal.aborted) setResult(previous => ({ ...previous, loadingMore: false, moreError: true }));
    } finally { request.loadingMore = false; }
  };
  const retry = useCallback(() => setAttempt(value => value + 1), []);
  const applyFavorites = (favorites: FavoriteIds, car: Car | null) => {
    setResult(previous => previous.identity !== identity || !previous.data?.profile ? previous : {
      ...previous, data: { ...previous.data, profile: { ...previous.data.profile, ...favorites },
        cars: car ? [...previous.data.cars.filter(entry => entry.id !== car.id), car] : previous.data.cars },
    });
  };
  return { ...current, loading: !current.data && !current.error, loadMore, retry, applyFavorites };
}
