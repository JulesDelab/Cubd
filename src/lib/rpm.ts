import { MAX_RATING, RATING_CATEGORIES, validateRatings, type Ratings } from "../types/rating";

export const REDLINE_RPM = 9000;
export const MAX_RPM = 10000;

export function calculateRPM(ratings: Ratings): number {
  const invalid = validateRatings(ratings);
  if (invalid.length) throw new RangeError(`Invalid ratings: ${invalid.join(", ")}`);
  const sum = RATING_CATEGORIES.reduce((total, category) => total + ratings[category], 0);
  return Math.round((sum / RATING_CATEGORIES.length) * (MAX_RPM / MAX_RATING));
}
