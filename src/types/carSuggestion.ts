export type CarSuggestion = {
  id: string;
  userId: string;

  manufacturer: string;
  model: string;
  year: number | null;
  trim: string | null;
  notes: string | null;

  status: string;

  createdAt: string;
};