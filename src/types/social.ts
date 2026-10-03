export const JOURNAL_VISIBILITIES = ['public', 'family_only'] as const;
export type JournalVisibility = typeof JOURNAL_VISIBILITIES[number];
export type DirectoryIdentity = {
  userId: string; username: string; displayName: string | null;
  journalVisibility: JournalVisibility; canViewJournal: boolean;
};
export type RelationshipState = 'none' | 'incoming' | 'outgoing' | 'family';
export type Friendship = { id: string; userLow: string; userHigh: string; requesterId: string;
  state: 'pending' | 'accepted'; createdAt: string; acceptedAt: string | null };
export type Connection = { driver: DirectoryIdentity; state: RelationshipState; following: boolean };
