import type { Car } from "../types/car";
import type { Drive } from "../types/drive";
import { mapCar, mapDrive } from "./adapters";
import { drivePage, validateDriveCursor, type DriveCursor, type DrivePage } from "./drive-history";
import { mapCarStats, type CarStats } from "./car-stats";
import { loadDirectory } from './directory';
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
  const query = supabase.rpc('public_car_drive_page', { p_car_id: carId, p_limit: size + 1,
    ...(cursor ? { p_before_date: cursor.date, p_before_created: cursor.createdAt, p_before_id: cursor.id } : {}),
  }).select(DRIVE_SELECT);
  const { data, error } = await query.order("date_driven", { ascending: false })
    .order("created_at", { ascending: false }).order("id").limit(size + 1).abortSignal(signal);
  if (error) throw error;
  return drivePage(data.map(mapDrive), size);
}

export async function loadCarStats(carId: string, signal: AbortSignal): Promise<CarStats> {
  const { data, error } = await supabase.rpc('public_car_stats', { p_car_id: carId }).abortSignal(signal).single();
  if (error) throw error;
  return mapCarStats(data);
}

export async function loadDriverNames(drives: readonly Drive[], signal: AbortSignal): Promise<Record<string, string>> {
  const ids = [...new Set(drives.map(drive => drive.userId))];
  if (!ids.length) return {};
  const data = await loadDirectory(signal, ids);
  return Object.fromEntries(data.map(row => [row.userId, row.displayName ?? row.username]));
}
