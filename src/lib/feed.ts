import type { Drive } from "../types/drive";
import type { DirectoryIdentity } from '../types/social';

export type FeedMode = "family" | "community";
export type FeedCursor = { createdAt: string; id: string };
export type DriverSummary = { userId: string; username: string; displayName: string | null };
export type FeedEntry = { drive: Drive; driver: DirectoryIdentity | null; family: boolean };
export type FeedPage = { entries: FeedEntry[]; nextCursor: FeedCursor | null };
export const FEED_SIZE = 10;
export const FEED_MORE_SIZE = 20;
export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function validateFeedCursor(cursor: FeedCursor) {
  if (!UUID_PATTERN.test(cursor.id) || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/.test(cursor.createdAt) ||
    !Number.isFinite(Date.parse(cursor.createdAt))) throw new Error("Invalid feed cursor");
}

export function mapDriverSummary(row: unknown): DriverSummary {
  if (!row || typeof row !== "object" || !("user_id" in row) || typeof row.user_id !== "string" || !UUID_PATTERN.test(row.user_id) ||
    !("username" in row) || typeof row.username !== "string" || !/^[A-Za-z0-9_]{3,30}$/.test(row.username) ||
    !("display_name" in row) || (row.display_name !== null && typeof row.display_name !== "string")) throw new Error("Invalid driver profile");
  return { userId: row.user_id, username: row.username, displayName: row.display_name };
}

export function feedPage(drives: Drive[], drivers: readonly DirectoryIdentity[], size: number, family = false): FeedPage {
  if (!Number.isInteger(size) || size < 1 || size > FEED_MORE_SIZE) throw new Error("Invalid feed page size");
  const byId = new Map(drivers.map(driver => [driver.userId, driver]));
  const visible = drives.slice(0, size);
  const last = visible.at(-1);
  return { entries: visible.map(drive => ({ drive, driver: byId.get(drive.userId) ?? null, family })),
    nextCursor: drives.length > size && last ? { createdAt: last.createdAt, id: last.id } : null };
}

export function appendFeed(existing: readonly FeedEntry[], incoming: readonly FeedEntry[]): FeedEntry[] {
  const seen = new Set(existing.map(entry => entry.drive.id));
  return [...existing, ...incoming.filter(entry => {
    if (seen.has(entry.drive.id)) return false;
    seen.add(entry.drive.id); return true;
  })];
}

export function validateFollow(owner: string, target: string) {
  if (!UUID_PATTERN.test(owner) || !UUID_PATTERN.test(target) || owner === target) throw new Error("Choose another public profile to follow.");
}

export function parseFollowState(rows: unknown, target: string): boolean {
  if (!Array.isArray(rows) || rows.length > 1 || rows.some(row => !row || typeof row !== "object" || row.following_id !== target)) {
    throw new Error("Follow status could not be confirmed.");
  }
  return rows.length === 1;
}

