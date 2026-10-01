import type { Car } from "../types/car";
import type { Drive } from "../types/drive";
import { mapCar, mapDrive } from "./adapters";
import { drivePage, validateDriveCursor, type DriveCursor, type DrivePage } from "./drive-history";
import { summarizeCarScores, type CarStats, type ScoreRow } from "./car-stats";
import { supabase } from "./supabase";

export type { CarStats } from "./car-stats";

export const CAR_PAGE_SIZE = 10;
export const CAR_MORE_SIZE = 20;
const CAR_SELECT = "*, manufacturer:manufacturers!cars_manufacturer_id_fkey(*)";
const DRIVE_SELECT = "*, car:cars!drives_car_id_fkey(*, manufacturer:manufacturers!cars_manufacturer_id_fkey(*))";

export async function loadCar(carId: string, signal: AbortSignal): Promise<Car | null> {
  const { data, error } = await supabase.from("cars").select(CAR_SELECT).eq("id", carId)
    .abortSignal(signal).maybeSingle();
  if (error) throw error;
  return data ? mapCar(data) : null;
}

export async function loadCarDrivePage(carId: string, signal: AbortSignal, size = CAR_PAGE_SIZE,
  cursor: DriveCursor | null = null): Promise<DrivePage> {
  if (!Number.isInteger(size) || size < 1 || size > CAR_MORE_SIZE) throw new Error("Invalid car page size");
  if (cursor) validateDriveCursor(cursor);
  let query = supabase.from("drives").select(DRIVE_SELECT).eq("car_id", carId);
  if (cursor) query = query.or(`date_driven.lt.${cursor.date},and(date_driven.eq.${cursor.date},created_at.lt.${cursor.createdAt}),and(date_driven.eq.${cursor.date},created_at.eq.${cursor.createdAt},id.gt.${cursor.id})`);
  const { data, error } = await query.order("date_driven", { ascending: false })
    .order("created_at", { ascending: false }).order("id").limit(size + 1).abortSignal(signal);
  if (error) throw error;
  return drivePage(data.map(mapDrive), size);
}

export async function loadCarStats(carId: string, signal: AbortSignal): Promise<CarStats> {
  // Keyset batches cover the whole car, independently of the visible review page.
  const rows: ScoreRow[] = [];
  let lastId: string | null = null;
  for (;;) {
    let query = supabase.from("drives").select("id,user_id,date_driven,created_at,handling,power,sound,comfort,looks,fuel_economy")
      .eq("car_id", carId);
    if (lastId) query = query.gt("id", lastId);
    const { data, error } = await query.order("id").limit(500).abortSignal(signal);
    if (error) throw error;
    rows.push(...data);
    if (data.length < 500) break;
    lastId = data[data.length - 1].id;
  }
  return summarizeCarScores(rows);
}

export async function loadDriverNames(drives: readonly Drive[], signal: AbortSignal): Promise<Record<string, string>> {
  const ids = [...new Set(drives.map(drive => drive.userId))];
  if (!ids.length) return {};
  const { data, error } = await supabase.from("profiles").select("user_id,username,display_name")
    .in("user_id", ids).abortSignal(signal);
  if (error) throw error;
  return Object.fromEntries(data.map(row => [row.user_id, row.display_name ?? row.username]));
}
