import { OWNERSHIP_STATUSES, type OwnershipStatus } from "../types/drive";
import { hasCompleteRatings, type Ratings } from "../types/rating";
import { formatDate } from "./utils";

export type DriveFields = {
  driveId: string;
  userId: string;
  carId: string;
  dateDriven: string;
  ratings: Partial<Ratings>;
  review: string;
  ownershipStatus: OwnershipStatus | null;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function prepareDrive(draft: DriveFields) {
  if (!UUID.test(draft.driveId)) throw new Error("Start a new drive and try again.");
  if (!UUID.test(draft.userId) || !UUID.test(draft.carId)) throw new Error("Select a registered car and sign in again.");
  if (formatDate(draft.dateDriven) === "Unknown date") throw new Error("Enter a valid driven date as YYYY-MM-DD.");
  if (!hasCompleteRatings(draft.ratings)) throw new Error("Rate all six categories from 0 to 10.");
  if (!draft.ownershipStatus || !OWNERSHIP_STATUSES.includes(draft.ownershipStatus)) {
    throw new Error("Choose how you used the car.");
  }
  const ratings = draft.ratings;
  return {
    id: draft.driveId, user_id: draft.userId, car_id: draft.carId, date_driven: draft.dateDriven,
    handling: ratings.handling, power: ratings.power, sound: ratings.sound,
    comfort: ratings.comfort, looks: ratings.looks, fuel_economy: ratings.fuel_economy,
    review: draft.review.trim() || null, ownership_status: draft.ownershipStatus,
  };
}
