import type { JournalVisibility } from './social';
export type Profile = {
  userId: string;
  username: string;
  displayName: string | null;
  journalVisibility: JournalVisibility;

  favoriteDailyId: string | null;
  favoriteFunId: string | null;

  isAdmin: boolean;

  createdAt: string;
  updatedAt: string;
};
