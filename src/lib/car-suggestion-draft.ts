import type { TablesInsert } from "../types/database";

export type CarSuggestionDraft = {
  userId: string;
  manufacturer: string;
  model: string;
  year: string;
  trim: string;
  notes: string;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function prepareCarSuggestion(draft: CarSuggestionDraft): TablesInsert<"car_suggestions"> {
  if (!UUID.test(draft.userId)) throw new Error("Sign in again to suggest a car.");
  const manufacturer = draft.manufacturer.trim();
  const model = draft.model.trim();
  const year = draft.year.trim();
  if (!manufacturer) throw new Error("Enter the manufacturer.");
  if (!model) throw new Error("Enter the model.");
  if (year && (!/^[0-9]{4}$/.test(year) || Number(year) < 1886)) {
    throw new Error("Enter a four-digit model year from 1886 onward or leave it blank.");
  }

  return {
    user_id: draft.userId,
    manufacturer,
    model,
    year: year ? Number(year) : null,
    trim: draft.trim.trim() || null,
    notes: draft.notes.trim() || null,
  };
}
