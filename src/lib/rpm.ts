import type { Ratings } from "@/types/rating";

export function calculateRPM(ratings: Ratings): number {
  const average =
    (
      ratings.handling +
      ratings.power +
      ratings.sound +
      ratings.comfort +
      ratings.looks +
      ratings.fuel_economy
    ) / 6;

  return Math.round(average * 1000);
}