import type { Ratings } from "../types/rating";
import { hasCompleteRatings } from "../types/rating";
import { formatDate } from "./utils";

export type DriveStep = "car" | "ratings" | "story";
export function nextDriveStep(step: DriveStep, fields: { carId: string | null; dateDriven: string; hasUsage: boolean; ratings: Partial<Ratings> }): DriveStep {
  if (step === "car") {
    if (!fields.carId) throw new Error("Choose the exact car before continuing.");
    if (formatDate(fields.dateDriven) === "Unknown date") throw new Error("Enter a valid date as YYYY-MM-DD.");
    if (!fields.hasUsage) throw new Error("Choose how you used the car.");
    return "ratings";
  }
  if (step === "ratings" && !hasCompleteRatings(fields.ratings)) throw new Error("Rate all six categories to continue.");
  return "story";
}
