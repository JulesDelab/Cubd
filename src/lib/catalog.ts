import type { Car } from "../types/car";
import { mapCar } from "./adapters";
import { supabase } from "./supabase";

const CAR_SELECT = "*, manufacturer:manufacturers!cars_manufacturer_id_fkey(*)";

export async function searchRegisteredCars(search: string, signal: AbortSignal): Promise<Car[]> {
  const term = search.trim();
  if (!term) return [];
  const tokens = term.toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const anchor = tokens.at(-1) ?? term;
  const pattern = `%${anchor.replace(/[\\%_]/g, "\\$&")}%`;
  const fields = ["model", "generation", "trim"] as const;
  const [manufacturers, ...matches] = await Promise.all([
    supabase.from("manufacturers").select("id").ilike("name", pattern).limit(25).abortSignal(signal),
    ...fields.map(field => supabase.from("cars").select(CAR_SELECT).ilike(field, pattern).limit(25).abortSignal(signal)),
    ...(/^\d{4}$/.test(anchor)
      ? [supabase.from("cars").select(CAR_SELECT).eq("year", Number(anchor)).limit(25).abortSignal(signal)] : []),
  ]);
  if (manufacturers.error) throw manufacturers.error;
  const cars = new Map<string, Car>();
  for (const match of matches) {
    if (match.error) throw match.error;
    for (const row of match.data) cars.set(row.id, mapCar(row));
  }
  const ids = manufacturers.data.map(row => row.id);
  if (ids.length) {
    const result = await supabase.from("cars").select(CAR_SELECT).in("manufacturer_id", ids)
      .limit(25).abortSignal(signal);
    if (result.error) throw result.error;
    for (const row of result.data) cars.set(row.id, mapCar(row));
  }
  return [...cars.values()].filter(car => {
    const identity = `${car.manufacturerName} ${car.model} ${car.generation ?? ""} ${car.year} ${car.trim ?? ""}`.toLocaleLowerCase();
    return tokens.every(token => identity.includes(token));
  }).sort((a, b) =>
    a.manufacturerName.localeCompare(b.manufacturerName) || a.model.localeCompare(b.model) ||
    b.year - a.year || (a.trim ?? "").localeCompare(b.trim ?? "") || a.id.localeCompare(b.id)).slice(0, 30);
}

export function carTitle(car: Car): string {
  return `${car.manufacturerName} ${car.model}`;
}

export function carDetails(car: Car): string {
  return [car.generation, car.year, car.trim].filter(value => value !== null && value !== "").join(" · ");
}
