import { persistFavorite, type FavoriteSlot } from "./favorites";
import { supabase } from "./supabase";

export function saveFavorite(userId: string, slot: FavoriteSlot, carId: string | null) {
  return persistFavorite(userId, slot, carId, async (owner, patch) => {
    const result = await supabase.from("profiles").update(patch).eq("user_id", owner)
      .select("user_id, favorite_daily_id, favorite_fun_id").single();
    if (result.error) throw result.error;
    return result.data;
  });
}
