import type { Car } from "../types/car";
import type { Drive } from "../types/drive";
import type { Profile } from "../types/profile";
import { supabase } from "./supabase";
import { mapCar, mapDrive, mapProfile } from "./adapters";

export type AccountData = { profile: Profile | null; drives: Drive[]; cars: Car[] };

export async function loadAccount(userId: string, signal: AbortSignal): Promise<AccountData> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)) {
    return { profile: null, drives: [], cars: [] };
  }
  const profileResult = await supabase.from("profiles").select("*").eq("user_id", userId).abortSignal(signal).maybeSingle();
  if (profileResult.error) throw profileResult.error;
  if (!profileResult.data) return { profile: null, drives: [], cars: [] };
  const profile = mapProfile(profileResult.data);
  const drives: Drive[] = [];
  // Fetch the entire history instead of silently truncating at Supabase's row limit.
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const result = await supabase.from("drives").select("*, car:cars!drives_car_id_fkey(*, manufacturer:manufacturers!cars_manufacturer_id_fkey(*))")
      .eq("user_id", userId).order("date_driven", { ascending: false }).order("created_at", { ascending: false }).order("id")
      .range(offset, offset + pageSize - 1).abortSignal(signal);
    if (result.error) throw result.error;
    drives.push(...result.data.map(mapDrive));
    if (result.data.length < pageSize) break;
  }
  const cars = new Map(drives.map(drive => [drive.carId, drive.car]));
  const favoriteIds = [profile.favoriteDailyId, profile.favoriteFunId].filter((id): id is string => id !== null && !cars.has(id));
  if (favoriteIds.length) {
    const result = await supabase.from("cars").select("*, manufacturer:manufacturers!cars_manufacturer_id_fkey(*)")
      .in("id", favoriteIds).abortSignal(signal);
    if (result.error) throw result.error;
    for (const row of result.data) cars.set(row.id, mapCar(row));
  }
  return { profile, drives, cars: [...cars.values()] };
}

export async function createMissingProfile(userId: string, username: string) {
  const { error } = await supabase.from("profiles").insert({ user_id: userId, username });
  if (error) throw error;
}
