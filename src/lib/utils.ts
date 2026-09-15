import { MAX_RPM, REDLINE_RPM } from "./rpm";

export function formatRPM(rpm: number): string {
  return `${Math.round(rpm).toLocaleString()} RPM`;
}

export function getRPMPercentage(rpm: number): number {
  return Math.min(100, Math.max(0, (rpm / MAX_RPM) * 100));
}

export function getRedlinePercentage(): number {
  return REDLINE_RPM / MAX_RPM;
}

export function formatDate(date: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return "Unknown date";
  const [year, month, day] = date.split("-").map(Number);
  const parsed = new Date(0);
  parsed.setUTCFullYear(year, month - 1, day);
  if (year < 1 || parsed.getUTCFullYear() !== year ||
      parsed.getUTCMonth() !== month - 1 || parsed.getUTCDate() !== day) return "Unknown date";
  return parsed.toLocaleDateString(undefined, {
    month: "short", day: "numeric", year: "numeric", timeZone: "UTC",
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
