import type { Drive } from "../types/drive";
import { formatDate } from "./utils";

export const INITIAL_HISTORY_SIZE = 10;
export const MORE_HISTORY_SIZE = 20;
export type HistoryFilters = { search: string; year: number | null };
export type DriveCursor = { date: string; createdAt: string; id: string };
export type DrivePage = { drives: Drive[]; nextCursor: DriveCursor | null };
export type ProfileStats = { carsDriven: number; averageRPM: number | null; totalDrives: number };

export function drivePage(drives: Drive[], size: number): DrivePage {
  const visible = drives.slice(0, size);
  const last = visible.at(-1);
  return { drives: visible, nextCursor: drives.length > size && last
    ? { date: last.dateDriven, createdAt: last.createdAt, id: last.id } : null };
}

export function validateDriveCursor(cursor: DriveCursor) {
  if (formatDate(cursor.date) === "Unknown date" || !Number.isFinite(Date.parse(cursor.createdAt)) ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(cursor.id)) {
    throw new Error("Invalid history cursor");
  }
}

export function appendDrivePage(existing: readonly Drive[], incoming: readonly Drive[]) {
  const seen = new Set(existing.map(drive => drive.id));
  return [...existing, ...incoming.filter(drive => {
    if (seen.has(drive.id)) return false;
    seen.add(drive.id);
    return true;
  })];
}

export function mapProfileStats(value: unknown): ProfileStats {
  if (typeof value !== "object" || value === null || !("cars_driven" in value) ||
    !("average_rpm" in value) || !("total_drives" in value)) throw new Error("Invalid profile statistics");
  const { cars_driven: cars, average_rpm: rpm, total_drives: total } = value;
  if (typeof cars !== "number" || !Number.isSafeInteger(cars) || cars < 0 ||
    typeof total !== "number" || !Number.isSafeInteger(total) || total < cars ||
    (cars === 0 ? rpm !== null || total !== 0 : typeof rpm !== "number" || !Number.isInteger(rpm) || rpm < 0 || rpm > 10000)) {
    throw new Error("Invalid profile statistics");
  }
  return { carsDriven: cars, averageRPM: typeof rpm === "number" ? rpm : null, totalDrives: total };
}
