export const SUGGESTION_STATUSES = ["pending", "approved", "rejected"] as const;
export type SuggestionStatus = (typeof SUGGESTION_STATUSES)[number];

export type CarSuggestion = {
  id: string;
  userId: string;

  manufacturer: string;
  model: string;
  year: number | null;
  trim: string | null;
  notes: string | null;

  status: SuggestionStatus;

  createdAt: string;
};
