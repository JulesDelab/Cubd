const { test } = require('node:test');
const assert = require('node:assert/strict');
const { feedPage, appendFeed, validateFeedCursor, mapDriverSummary, validateFollow, parseFollowState } = require('../src/lib/feed.ts');
const { nextDriveStep } = require('../src/lib/drive-flow.ts');
const { fakeDrives } = require('../src/data/fakeData.ts');
const owner = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const target = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const driver = { userId: owner, username: 'Jules', displayName: null };
const directory = { ...driver, journalVisibility: 'public', canViewJournal: true };

test('feed pagination keeps repeat drives, preserves posted timestamp precision and uses lookahead', () => {
  const drives = Array.from({ length: 11 }, (_, i) => ({ ...fakeDrives[0], id: String(i), userId: owner,
    dateDriven: '2020-01-01', createdAt: '2026-09-30T12:00:00.123456+00:00' }));
  const page = feedPage(drives, [directory], 10, true);
  assert.equal(page.entries.length, 10);
  assert.deepEqual(page.entries[0].driver, directory);
  assert.equal(page.entries[0].family, true);
  assert.equal(feedPage(drives, [directory], 10).entries[0].family, false);
  assert.deepEqual(page.nextCursor, { createdAt: drives[9].createdAt, id: '9' });
  assert.deepEqual(feedPage([], [], 10), { entries: [], nextCursor: null });
  assert.equal(feedPage(drives.slice(0, 10), [], 10).nextCursor, null);
  assert.equal(feedPage(drives.slice(0, 1), [], 10).entries[0].driver, null);
  assert.throws(() => feedPage(drives, [driver], 1000));
});

test('retried feed pages deduplicate posts without merging repeated drives of the same car', () => {
  const a = { drive: { ...fakeDrives[0], id: 'a' }, driver: null };
  const b = { drive: { ...fakeDrives[0], id: 'b' }, driver: null };
  assert.deepEqual(appendFeed([a], [a, b, b]), [a, b]);
});

test('feed cursors reject malformed IDs/timestamps and filter-injection characters', () => {
  const valid = { id: owner, createdAt: '2026-09-30T12:00:00.123456+00:00' };
  assert.doesNotThrow(() => validateFeedCursor(valid));
  for (const bad of [{ ...valid, id: 'x' }, { ...valid, createdAt: 'bad' }, { ...valid, createdAt: `${valid.createdAt}),id.gt.x` }]) {
    assert.throws(() => validateFeedCursor(bad));
  }
});

test('network driver and follow records are validated before use', () => {
  assert.deepEqual(mapDriverSummary({ user_id: owner, username: 'Jules', display_name: null }), driver);
  for (const row of [null, {}, { user_id: owner, username: 'a', display_name: null }, { user_id: owner, username: 'Jules', display_name: 3 }]) assert.throws(() => mapDriverSummary(row));
  assert.equal(parseFollowState([{ following_id: target }], target), true);
  assert.equal(parseFollowState([], target), false);
  for (const rows of [null, {}, [{ following_id: owner }], [{ following_id: target }, { following_id: target }]]) assert.throws(() => parseFollowState(rows, target));
  assert.doesNotThrow(() => validateFollow(owner, target));
  assert.throws(() => validateFollow(owner, owner));
  assert.throws(() => validateFollow('', target));
});

test('drive steps require an exact car, valid calendar date, usage and all six whole-number ratings', () => {
  const fields = { carId: target, dateDriven: '2024-02-29', hasUsage: true, ratings: {} };
  assert.equal(nextDriveStep('car', fields), 'ratings');
  for (const values of [{ ...fields, carId: null }, { ...fields, dateDriven: '2026-02-29' }, { ...fields, hasUsage: false }]) assert.throws(() => nextDriveStep('car', values));
  assert.throws(() => nextDriveStep('ratings', fields));
  const ratings = { handling: 0, power: 10, sound: 8, comfort: 7, looks: 9, fuel_economy: 6 };
  assert.equal(nextDriveStep('ratings', { ...fields, ratings }), 'story');
  assert.throws(() => nextDriveStep('ratings', { ...fields, ratings: { ...ratings, power: 1.5 } }));
});
