// lib/utils.ts

export const RATING_CATEGORIES = [
  "handling",
  "power",
  "sound",
  "comfort",
  "looks",
  "fuel_economy",
] as const;

export type RatingCategory = (typeof RATING_CATEGORIES)[number];

export function clampRating(value: number): number {
  return Math.min(10, Math.max(0, value));
}

export function formatRPM(rpm: number): string {
  return `${Math.round(rpm).toLocaleString()} RPM`;
}

export function getRPMPercentage(rpm: number): number {
  return Math.min(100, Math.max(0, rpm / 100));
}

export const REDLINE_RPM = 9000;
export const MAX_RPM = 10000;

export function getRedlinePercentage(): number {
  return REDLINE_RPM / MAX_RPM;
}

export function formatDate(date: string): string {
  return new Date(date).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function getAverageRPM(rpms: number[]): number {
  if (rpms.length === 0) return 0;

  return Math.round(
    rpms.reduce((sum, rpm) => sum + rpm, 0) / rpms.length,
  );
}

export function getCarName(
  manufacturer: string,
  model: string,
  year?: number | null,
  trim?: string | null,
): string {
  return [manufacturer, model, year, trim]
    .filter(Boolean)
    .join(" ");
}