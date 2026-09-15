import type { Car } from "../types/car";
import type { Drive } from "../types/drive";
import { getAverageRPM } from "./utils";

export function summarizeProfile(userId: string, drives: readonly Drive[]) {
  const history = drives.filter((drive) => drive.userId === userId).sort((a, b) =>
    b.dateDriven.localeCompare(a.dateDriven) ||
    Date.parse(b.createdAt) - Date.parse(a.createdAt) || a.id.localeCompare(b.id));
  const latest = new Map<string, Drive>();
  for (const drive of history) if (!latest.has(drive.carId)) latest.set(drive.carId, drive);
  return { history, carsDriven: latest.size,
    averageRPM: latest.size ? getAverageRPM([...latest.values()].map((drive) => drive.rpm)) : null };
}

export function resolveFavorite(id: string | null, cars: readonly Car[]) {
  const car = cars.find((entry) => entry.id === id);
  return { title: id === null ? "Not selected" : car ? `${car.manufacturerName} ${car.model}` : "Car unavailable",
    details: car ? [car.year, car.trim].filter(Boolean).join(" · ") : "" };
}
