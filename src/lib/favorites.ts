export type FavoriteSlot = "daily" | "fun";
export type FavoriteIds = { favoriteDailyId: string | null; favoriteFunId: string | null };
export type FavoritePatch = { favorite_daily_id: string | null } | { favorite_fun_id: string | null };

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function persistFavorite(userId: string, slot: FavoriteSlot, carId: string | null,
  update: (userId: string, patch: FavoritePatch) => Promise<unknown>): Promise<FavoriteIds> {
  if (!uuid.test(userId)) throw new Error("Sign in to choose favorites.");
  if (slot !== "daily" && slot !== "fun") throw new Error("Choose a favorite slot.");
  if (carId !== null && !uuid.test(carId)) throw new Error("Choose a registered car.");
  // Update only the chosen slot, so changing daily never overwrites fun.
  const patch = slot === "daily" ? { favorite_daily_id: carId } : { favorite_fun_id: carId };
  const row = await update(userId, patch);
  if (!row || typeof row !== "object" || !("user_id" in row) || row.user_id !== userId ||
    !("favorite_daily_id" in row) || !("favorite_fun_id" in row) ||
    !validCarId(row.favorite_daily_id) || !validCarId(row.favorite_fun_id) ||
    (slot === "daily" ? row.favorite_daily_id : row.favorite_fun_id) !== carId) {
    throw new Error("Your favorite could not be confirmed. Please try again.");
  }
  return { favoriteDailyId: row.favorite_daily_id, favoriteFunId: row.favorite_fun_id };
}

function validCarId(value: unknown): value is string | null {
  return value === null || (typeof value === "string" && uuid.test(value));
}
