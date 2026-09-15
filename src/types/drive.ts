import type { Ratings } from "./rating";
import type { Car } from "./car";

export const OWNERSHIP_STATUSES = ["owned", "borrowed", "rented", "test_drive", "other"] as const;
export type OwnershipStatus = (typeof OWNERSHIP_STATUSES)[number];

export type Drive = {
  id: string;
  userId: string;
  carId: string;
  car: Car;
  dateDriven: string;

  ratings: Ratings;

  review: string | null;
  photoPath: string | null;
  ownershipStatus: OwnershipStatus;

  rpm: number;

  createdAt: string;
  updatedAt: string;
};
