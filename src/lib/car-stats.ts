import type { Tables } from "../types/database";
import { calculateRPM } from "./rpm";

export type ScoreRow = Pick<Tables<"drives">, "id" | "user_id" | "date_driven" | "created_at" |
  "handling" | "power" | "sound" | "comfort" | "looks" | "fuel_economy">;
export type CarStats = { averageRPM: number | null; drivers: number; drives: number };

export function summarizeCarScores(rows: readonly ScoreRow[]): CarStats {
  const latest = new Map<string, ScoreRow>();
  for (const row of rows) {
    const previous = latest.get(row.user_id);
    if (!previous || row.date_driven > previous.date_driven ||
      (row.date_driven === previous.date_driven && row.created_at > previous.created_at) ||
      (row.date_driven === previous.date_driven && row.created_at === previous.created_at && row.id < previous.id)) {
      latest.set(row.user_id, row);
    }
  }
  if (!latest.size) return { averageRPM: null, drivers: 0, drives: rows.length };
  const sum = [...latest.values()].reduce((total, row) => total + calculateRPM({
    handling: row.handling, power: row.power, sound: row.sound,
    comfort: row.comfort, looks: row.looks, fuel_economy: row.fuel_economy,
  }), 0);
  return { averageRPM: Math.round(sum / latest.size), drivers: latest.size, drives: rows.length };
}
