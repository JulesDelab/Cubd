import { prepareCarSuggestion, type CarSuggestionDraft } from "./car-suggestion-draft";
import { supabase } from "./supabase";

export async function saveCarSuggestion(draft: CarSuggestionDraft): Promise<string> {
  const row = prepareCarSuggestion(draft);
  const result = await supabase.from("car_suggestions").insert(row).select("id, status").single();
  if (result.error) throw result.error;
  if (typeof result.data?.id !== "string" || result.data.status !== "pending") {
    throw new Error("The suggestion could not be confirmed. Check your connection before retrying.");
  }
  return result.data.id;
}
