import type { Tables } from "../types/database";
import type { Car } from "../types/car";
import { OWNERSHIP_STATUSES, type Drive } from "../types/drive";
import type { Profile } from "../types/profile";
import { SUGGESTION_STATUSES, type CarSuggestion } from "../types/carSuggestion";
import { calculateRPM } from "./rpm";
import { parseVisibility } from './social';

export type CarRow = Tables<"cars"> & { manufacturer: Tables<"manufacturers"> };
export type DriveRow = Tables<"drives"> & { car: CarRow };

function parseStatus<T extends string>(value: string, allowed: readonly T[]): T {
  const status = allowed.find((entry) => entry === value);
  if (!status) throw new RangeError(`Invalid status: ${value}`);
  return status;
}

export function mapCar(row: CarRow): Car {
  if (!row || typeof row.id !== "string" || typeof row.manufacturer_id !== "string" ||
    typeof row.model !== "string" || !row.model.trim() || !Number.isInteger(row.year) ||
    row.year < 1 || !row.manufacturer || typeof row.manufacturer.name !== "string" ||
    !row.manufacturer.name.trim() || (row.generation !== null && typeof row.generation !== "string") ||
    (row.trim !== null && typeof row.trim !== "string")) throw new Error("Invalid catalog car");
  return { id: row.id, manufacturerId: row.manufacturer_id, manufacturerName: row.manufacturer.name,
    model: row.model, generation: row.generation, year: row.year, trim: row.trim };
}

export function mapDrive(row: DriveRow): Drive {
  const ratings = { handling: row.handling, power: row.power, sound: row.sound,
    comfort: row.comfort, looks: row.looks, fuel_economy: row.fuel_economy };
  return { id: row.id, userId: row.user_id, carId: row.car_id, car: mapCar(row.car),
    dateDriven: row.date_driven, ratings, rpm: calculateRPM(ratings),
    review: row.review, photoPath: row.photo_path,
    ownershipStatus: parseStatus(row.ownership_status, OWNERSHIP_STATUSES),
    createdAt: row.created_at, updatedAt: row.updated_at };
}

export function mapProfile(row: Tables<"profiles">): Profile {
  return { userId: row.user_id, username: row.username, displayName: row.display_name,
    favoriteDailyId: row.favorite_daily_id, favoriteFunId: row.favorite_fun_id, journalVisibility: parseVisibility(row.journal_visibility),
    isAdmin: row.is_admin, createdAt: row.created_at, updatedAt: row.updated_at };
}

export function mapCarSuggestion(row: Tables<"car_suggestions">): CarSuggestion {
  return { id: row.id, userId: row.user_id, manufacturer: row.manufacturer, model: row.model,
    year: row.year, trim: row.trim, notes: row.notes,
    status: parseStatus(row.status, SUGGESTION_STATUSES), createdAt: row.created_at };
}
