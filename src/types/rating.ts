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

export type Ratings = {
  handling: number;
  power: number;
  sound: number;
  comfort: number;
  looks: number;
  fuel_economy: number;
};