import { UUID_PATTERN, mapDriverSummary } from './feed';
import { JOURNAL_VISIBILITIES, type JournalVisibility, type DirectoryIdentity, type Friendship, type RelationshipState } from '../types/social';

export function parseVisibility(value: unknown): JournalVisibility {
  const visibility = JOURNAL_VISIBILITIES.find(item => item === value);
  if (!visibility) throw new Error('Invalid journal visibility');
  return visibility;
}
export function mapDirectoryIdentity(row: unknown): DirectoryIdentity {
  const identity = mapDriverSummary(row);
  if (!row || typeof row !== 'object' || !('journal_visibility' in row) ||
    !('can_view_journal' in row) || typeof row.can_view_journal !== 'boolean') throw new Error('Invalid directory identity');
  return { ...identity, journalVisibility: parseVisibility(row.journal_visibility), canViewJournal: row.can_view_journal };
}
export function mapFriendship(row: unknown): Friendship {
  if (!row || typeof row !== 'object' || !('id' in row) || typeof row.id !== 'string' || !UUID_PATTERN.test(row.id) ||
    !('user_low' in row) || typeof row.user_low !== 'string' || !UUID_PATTERN.test(row.user_low) ||
    !('user_high' in row) || typeof row.user_high !== 'string' || !UUID_PATTERN.test(row.user_high) || row.user_low >= row.user_high ||
    !('requester_id' in row) || (row.requester_id !== row.user_low && row.requester_id !== row.user_high) ||
    !('state' in row) || (row.state !== 'pending' && row.state !== 'accepted') ||
    !('created_at' in row) || typeof row.created_at !== 'string' || !Number.isFinite(Date.parse(row.created_at)) ||
    !('accepted_at' in row) || (row.accepted_at !== null && (typeof row.accepted_at !== 'string' || !Number.isFinite(Date.parse(row.accepted_at)))) ||
    (row.state === 'accepted') !== (row.accepted_at !== null)) throw new Error('Invalid friendship');
  return { id: row.id, userLow: row.user_low, userHigh: row.user_high, requesterId: row.requester_id,
    state: row.state, createdAt: row.created_at, acceptedAt: row.accepted_at };
}
export function relationshipState(friendship: Friendship | null, caller: string): RelationshipState {
  if (!friendship) return 'none';
  if (caller !== friendship.userLow && caller !== friendship.userHigh) throw new Error('Not a relationship participant');
  return friendship.state === 'accepted' ? 'family' : friendship.requesterId === caller ? 'outgoing' : 'incoming';
}
