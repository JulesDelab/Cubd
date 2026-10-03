const test = require('node:test');
const assert = require('node:assert/strict');
const { drivePage, appendDrivePage, mapProfileStats, validateDriveCursor } = require('../src/lib/drive-history.ts');
const { drivePhotoUrl } = require('../src/lib/drive-photo.ts');
const { fakeDrives } = require('../src/data/fakeData.ts');

test('history uses lookahead without losing the first drive of the next page', () => {
  const drives = Array.from({ length: 35 }, (_, i) => ({ ...fakeDrives[0], id: String(i) }));
  const first = drivePage(drives.slice(0, 11), 10);
  assert.equal(first.drives.length, 10);
  assert.equal(first.nextCursor.id, '9');
  const next = drivePage(drives.slice(10, 31), 20);
  const last = drivePage(drives.slice(30), 20);
  assert.equal(next.nextCursor.id, '29');
  assert.equal(last.nextCursor, null);
  assert.deepEqual(appendDrivePage(appendDrivePage(first.drives, next.drives), last.drives), drives);
  assert.equal(drivePage(drives.slice(0, 10), 10).nextCursor, null);
  assert.deepEqual(drivePage([], 10), { drives: [], nextCursor: null });
});

test('retries do not duplicate entries and repeated drives of the same car remain separate', () => {
  const a = { ...fakeDrives[0], id: 'a' }, b = { ...fakeDrives[0], id: 'b' };
  assert.deepEqual(appendDrivePage([a], [a, b, b]), [a, b]);
});

test('statistics validate empty, zero-rated, rounded and malformed server results', () => {
  assert.deepEqual(mapProfileStats({ cars_driven: 0, average_rpm: null, total_drives: 0 }), { carsDriven: 0, averageRPM: null, totalDrives: 0 });
  assert.equal(mapProfileStats({ cars_driven: 2, average_rpm: 8167, total_drives: 150 }).averageRPM, 8167);
  assert.equal(mapProfileStats({ cars_driven: 1, average_rpm: 0, total_drives: 3 }).averageRPM, 0);
  for (const value of [null, {}, { cars_driven: 0, average_rpm: 0, total_drives: 0 },
    { cars_driven: 2, average_rpm: 5000, total_drives: 1 }, { cars_driven: 1, average_rpm: null, total_drives: 1 },
    { cars_driven: 1, average_rpm: 10001, total_drives: 1 }, { cars_driven: '1', average_rpm: 5000, total_drives: 1 }]) {
    assert.throws(() => mapProfileStats(value));
  }
});

test('cursor validation preserves timestamp precision and rejects malformed boundaries', () => {
  const cursor = { id: '00000000-0000-0000-0000-000000000001', date: '2026-09-15', createdAt: '2026-09-15T10:00:00.123456+00:00' };
  assert.doesNotThrow(() => validateDriveCursor(cursor));
  assert.equal(cursor.createdAt, '2026-09-15T10:00:00.123456+00:00');
  for (const invalid of [{ ...cursor, id: 'bad' }, { ...cursor, date: '2026-02-30' }, { ...cursor, createdAt: 'bad' }]) {
    assert.throws(() => validateDriveCursor(invalid));
  }
});

test('photos resolve authenticated references and reject unsafe or external paths', () => {
  assert.equal(drivePhotoUrl('https://images.example.com/photo.jpg', undefined), null);
  assert.equal(drivePhotoUrl('drive-photos/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/photo.jpg', 'https://project.supabase.co'), 'https://project.supabase.co/storage/v1/object/authenticated/drive-photos/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/photo.jpg');
  for (const value of [null, 'image.jpg', '../secret', 'bucket/../secret', 'javascript:alert(1)', 'http://images.example.com/a', 'https://user:password@images.example.com/a']) {
    assert.equal(drivePhotoUrl(value, 'https://project.supabase.co'), null);
  }
});
