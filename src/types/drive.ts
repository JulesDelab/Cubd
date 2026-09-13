import type { Ratings } from "./rating";

export type OwnershipStatus = string;

export type Drive = {
  id: string;
  userId: string;
  carId: string;
  dateDriven: string;

  ratings: Ratings;

  review: string | null;
  photoPath: string | null;
  ownershipStatus: OwnershipStatus;

  rpm: number;

  createdAt: string;
  updatedAt: string;
};