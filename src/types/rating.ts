export const RATING_CATEGORIES = [
  "handling",
  "power",
  "sound",
  "comfort",
  "looks",
  "fuel_economy",
] as const;

export type RatingCategory =
  (typeof RATING_CATEGORIES)[number];

export const MIN_RATING = 0;
export const MAX_RATING = 10;

export function validateRatings(ratings: Partial<Record<RatingCategory, unknown>>): RatingCategory[] {
  return RATING_CATEGORIES.filter((category) => {
    const value = ratings[category];
    return typeof value !== "number" || !Number.isFinite(value) ||
      !Number.isInteger(value) || value < MIN_RATING || value > MAX_RATING;
  });
}

export type Ratings = {
  handling: number;
  power: number;
  sound: number;
  comfort: number;
  looks: number;
  fuel_economy: number;
};

export function hasCompleteRatings(ratings: Partial<Ratings>): ratings is Ratings {
  return validateRatings(ratings).length === 0;
}
