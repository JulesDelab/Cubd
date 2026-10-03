import { parseFollowState, validateFollow } from "./feed";
import { supabase } from "./supabase";
import { mapFriendship, relationshipState, mapDirectoryIdentity, parseVisibility } from './social';
import type { Connection, JournalVisibility } from '../types/social';

export class FollowingUnavailable extends Error {}

export function throwSocialError(error: { code?: string }): never {
  if (error.code === "PGRST202" || error.code === "PGRST205" || error.code === "42P01") {
    throw new FollowingUnavailable("Following is unavailable right now.");
  }
  throw new Error("The request could not be completed. Please retry.");
}

export async function loadRelationship(owner: string, target: string, signal: AbortSignal) {
  validateFollow(owner, target);
  const [following, result] = await Promise.all([
    loadFollowState(owner, target, signal),
    supabase.from('friendships').select('*').eq('user_low', [owner, target].sort()[0])
      .eq('user_high', [owner, target].sort()[1]).abortSignal(signal).maybeSingle(),
  ]);
  if (result.error) throwSocialError(result.error);
  return { following, state: relationshipState(result.data ? mapFriendship(result.data) : null, owner) };
}
export type FriendshipAction = 'request' | 'accept' | 'decline' | 'cancel' | 'remove';
const friendshipRpc = { request: 'request_friendship', accept: 'accept_friendship', decline: 'decline_friendship',
  cancel: 'cancel_friendship', remove: 'remove_friendship' } as const;
export async function changeFriendship(owner: string, target: string, action: FriendshipAction, signal: AbortSignal) {
  validateFollow(owner, target);
  const result = await supabase.rpc(friendshipRpc[action], { p_user_id: target }).abortSignal(signal);
  if (result.error) throwSocialError(result.error);
  return loadRelationship(owner, target, signal);
}
export async function saveVisibility(owner: string, visibility: JournalVisibility, signal: AbortSignal) {
  const value = parseVisibility(visibility);
  const result = await supabase.from('profiles').update({ journal_visibility: value }).eq('user_id', owner)
    .select('journal_visibility').abortSignal(signal).single();
  if (result.error) throwSocialError(result.error);
  if (parseVisibility(result.data.journal_visibility) !== value) throw new Error('Visibility could not be confirmed');
  return value;
}
export async function loadIncomingCount(signal: AbortSignal) {
  const { data, error } = await supabase.rpc('incoming_request_count').abortSignal(signal);
  if (error) throwSocialError(error);
  if (!Number.isSafeInteger(data) || data < 0) throw new Error('Invalid request count');
  return data;
}
export type ConnectionsMode = 'requests' | 'family' | 'following';
export async function loadConnections(mode: ConnectionsMode, signal: AbortSignal, afterId?: string) {
  const { data, error } = await supabase.rpc('connection_directory', {
    p_mode: mode, p_limit: 21, ...(afterId ? { p_after_id: afterId } : {}),
  }).abortSignal(signal);
  if (error) throwSocialError(error);
  const entries: Connection[] = data.slice(0, 20).map(row => {
    const state = row.relationship_state;
    if (!['none', 'incoming', 'outgoing', 'family'].includes(state) || typeof row.following !== 'boolean') throw new Error('Invalid connection');
    if (state !== 'none' && state !== 'incoming' && state !== 'outgoing' && state !== 'family') throw new Error('Invalid connection');
    return { driver: mapDirectoryIdentity(row), state, following: row.following };
  });
  return { entries, nextId: data.length > 20 ? entries.at(-1)?.driver.userId ?? null : null };
}

export async function loadFollowState(owner: string, target: string, signal: AbortSignal): Promise<boolean> {
  validateFollow(owner, target);
  const result = await supabase.from("profile_follows").select("following_id")
    .eq("follower_id", owner).eq("following_id", target).abortSignal(signal);
  if (result.error) throwSocialError(result.error);
  return parseFollowState(result.data, target);
}

export async function saveFollow(owner: string, target: string, following: boolean, signal: AbortSignal): Promise<boolean> {
  validateFollow(owner, target);
  const result = following
    ? await supabase.from("profile_follows").upsert({ follower_id: owner, following_id: target },
      { onConflict: "follower_id,following_id", ignoreDuplicates: true }).abortSignal(signal)
    : await supabase.from("profile_follows").delete().eq("follower_id", owner).eq("following_id", target).abortSignal(signal);
  if (result.error) throwSocialError(result.error);
  const actual = await loadFollowState(owner, target, signal);
  if (actual !== following) throw new Error("Follow status could not be confirmed. Retry to check again.");
  return actual;
}
