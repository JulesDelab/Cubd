import type { Car } from "../types/car";
import type { Drive } from "../types/drive";
import type { Profile } from "../types/profile";
import { supabase } from "./supabase";
import { mapCar, mapDrive, mapProfile } from "./adapters";
import { drivePage, mapProfileStats, validateDriveCursor, INITIAL_HISTORY_SIZE, type DriveCursor, type DrivePage, type HistoryFilters, type ProfileStats } from "./drive-history";

export type AccountData = { profile: Profile | null; drives: Drive[]; cars: Car[]; stats: ProfileStats; nextCursor: DriveCursor | null };
const emptyAccount: AccountData = { profile: null, drives: [], cars: [], stats: { carsDriven: 0, averageRPM: null, totalDrives: 0 }, nextCursor: null };
const noFilters: HistoryFilters = { search: "", year: null };

export async function loadDrivePage(userId: string, signal: AbortSignal, size = INITIAL_HISTORY_SIZE,
  cursor: DriveCursor | null = null, filters: HistoryFilters = noFilters): Promise<DrivePage> {
  if (!Number.isInteger(size) || size < 1 || size > 20) throw new Error("Invalid history page size");
  if (cursor) validateDriveCursor(cursor);
  const { data, error } = await supabase.rpc("profile_drive_page", {
    p_user_id: userId, p_limit: size + 1,
    ...(cursor ? { p_before_date: cursor.date, p_before_created: cursor.createdAt, p_before_id: cursor.id } : {}),
    p_search: filters.search.trim(), ...(filters.year === null ? {} : { p_year: filters.year }),
  }).select("*, car:cars!drives_car_id_fkey(*, manufacturer:manufacturers!cars_manufacturer_id_fkey(*))")
    .order("date_driven", { ascending: false }).order("created_at", { ascending: false }).order("id").abortSignal(signal);
  if (error) throw error;
  return drivePage(data.map(mapDrive), size);
}

export async function loadAccount(userId: string, signal: AbortSignal, size = INITIAL_HISTORY_SIZE, filters = noFilters): Promise<AccountData> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)) {
    return emptyAccount;
  }
  const profileResult = await supabase.from("profiles").select("*").eq("user_id", userId).abortSignal(signal).maybeSingle();
  if (profileResult.error) throw profileResult.error;
  if (!profileResult.data) return emptyAccount;
  const profile = mapProfile(profileResult.data);
  const [page, statsResult] = await Promise.all([
    loadDrivePage(userId, signal, size, null, filters),
    supabase.rpc("profile_drive_stats", { p_user_id: userId }).abortSignal(signal).single(),
  ]);
  if (statsResult.error) throw statsResult.error;
  const stats = mapProfileStats(statsResult.data);
  const { drives, nextCursor } = page;
  const cars = new Map(drives.map(drive => [drive.carId, drive.car]));
  const favoriteIds = [profile.favoriteDailyId, profile.favoriteFunId].filter((id): id is string => id !== null && !cars.has(id));
  if (favoriteIds.length) {
    const result = await supabase.from("cars").select("*, manufacturer:manufacturers!cars_manufacturer_id_fkey(*)")
      .in("id", favoriteIds).abortSignal(signal);
    if (result.error) throw result.error;
    for (const row of result.data) cars.set(row.id, mapCar(row));
  }
  return { profile, drives, cars: [...cars.values()], stats, nextCursor };
}

export async function createMissingProfile(userId: string, username: string) {
  const { error } = await supabase.from("profiles").insert({ user_id: userId, username });
  if (error) throw error;
}
