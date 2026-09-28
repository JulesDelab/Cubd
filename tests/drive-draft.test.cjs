const { test } = require('node:test');
const assert = require('node:assert/strict');
const { prepareDrive } = require('../src/lib/drive-draft.ts');
const { persistDrive } = require('../src/lib/drive-persistence.ts');

const userId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const carId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const driveId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const ratings = { handling: 0, power: 10, sound: 8, comfort: 7, looks: 9, fuel_economy: 6 };
const draft = () => ({ driveId, userId, carId, dateDriven: '2024-02-29', ratings: { ...ratings }, review: '  Great drive.  ', ownershipStatus: 'borrowed' });

test('drive insert uses a registered car ID and preserves zero, date, and optional review', () => {
  const result = prepareDrive(draft());
  assert.deepEqual(result, {
    id: driveId, user_id: userId, car_id: carId, date_driven: '2024-02-29', ...ratings,
    review: 'Great drive.', ownership_status: 'borrowed',
  });
  assert.equal(prepareDrive({ ...draft(), review: '  ' }).review, null);
});

test('drive insert rejects missing identity, invalid dates, ratings, and usage', () => {
  assert.throws(() => prepareDrive({ ...draft(), carId: '' }), /registered car/);
  assert.throws(() => prepareDrive({ ...draft(), driveId: '' }), /new drive/);
  assert.throws(() => prepareDrive({ ...draft(), userId: '' }), /sign in/);
  assert.throws(() => prepareDrive({ ...draft(), dateDriven: '2026-02-29' }), /valid driven date/);
  assert.throws(() => prepareDrive({ ...draft(), ratings: { ...ratings, sound: 1.5 } }), /Rate all six/);
  assert.throws(() => prepareDrive({ ...draft(), ratings: { handling: 5 } }), /Rate all six/);
  assert.throws(() => prepareDrive({ ...draft(), ownershipStatus: null }), /Choose how/);
  assert.throws(() => prepareDrive({ ...draft(), ownershipStatus: 'leased' }), /Choose how/);
});

test('photo is uploaded under the owner before the drive references its Storage path', async () => {
  const events = [];
  const bytes = new ArrayBuffer(3);
  const operations = {
    photoBytes: async photo => { assert.equal(photo.uri, 'local-photo'); events.push('bytes'); return bytes; },
    find: async id => { assert.equal(id, driveId); events.push('find'); return null; },
    upload: async (path, actual) => { assert.equal(path, `${userId}/${driveId}.jpg`); assert.equal(actual, bytes); events.push('upload'); return path; },
    insert: async row => { assert.equal(row.photo_path, `drive-photos/${userId}/${driveId}.jpg`); events.push('insert'); return driveId; },
    remove: async () => { throw new Error('No cleanup expected'); },
  };
  assert.equal(await persistDrive({ ...draft(), photo: { uri: 'local-photo' } }, operations), driveId);
  assert.deepEqual(events, ['find', 'bytes', 'upload', 'insert']);
});

test('photo insert failure attempts cleanup and leaves the failure visible', async () => {
  const events = [];
  const failure = new Error('insert rejected');
  const operations = {
    photoBytes: async () => new ArrayBuffer(1),
    find: async () => { events.push('find'); return null; },
    upload: async path => { events.push('upload'); return path; },
    insert: async () => { events.push('insert'); throw failure; },
    remove: async path => { assert.equal(path, `${userId}/${driveId}.jpg`); events.push('remove'); },
  };
  await assert.rejects(persistDrive({ ...draft(), photo: { uri: 'local-photo' } }, operations), failure);
  assert.deepEqual(events, ['find', 'upload', 'insert', 'find', 'remove']);
});

test('lost insert response resolves to the committed drive without deleting its photo', async () => {
  const events = [];
  let committed = false;
  const operations = {
    photoBytes: async () => new ArrayBuffer(1),
    find: async () => { events.push('find'); return committed ? driveId : null; },
    upload: async path => { events.push('upload'); return path; },
    insert: async () => { events.push('insert'); committed = true; throw new Error('response lost'); },
    remove: async () => { events.push('remove'); },
  };
  assert.equal(await persistDrive({ ...draft(), photo: { uri: 'local-photo' } }, operations), driveId);
  assert.deepEqual(events, ['find', 'upload', 'insert', 'find']);
  assert.equal(await persistDrive({ ...draft(), photo: { uri: 'local-photo' } }, operations), driveId);
  assert.deepEqual(events, ['find', 'upload', 'insert', 'find', 'find']);
});

test('uncertain insert outcome retains the uploaded photo when read-back fails', async () => {
  let checks = 0;
  let removed = false;
  const failure = new Error('response lost');
  const operations = {
    photoBytes: async () => new ArrayBuffer(1),
    find: async () => { if (++checks === 1) return null; throw new Error('read failed'); },
    upload: async path => path,
    insert: async () => { throw failure; },
    remove: async () => { removed = true; },
  };
  await assert.rejects(persistDrive({ ...draft(), photo: { uri: 'local-photo' } }, operations), failure);
  assert.equal(removed, false);
});

test('retry keeps the same drive and photo path after a failed cleanup', async () => {
  const paths = [];
  let attempts = 0;
  const operations = {
    photoBytes: async () => new ArrayBuffer(1),
    find: async () => null,
    upload: async path => { paths.push(path); return path; },
    insert: async row => { if (++attempts === 1) throw new Error('insert failed'); return row.id; },
    remove: async () => { throw new Error('cleanup failed'); },
  };
  const entry = { ...draft(), photo: { uri: 'local-photo' } };
  await assert.rejects(persistDrive(entry, operations), /insert failed/);
  assert.equal(await persistDrive(entry, operations), driveId);
  assert.deepEqual(paths, [`${userId}/${driveId}.jpg`, `${userId}/${driveId}.jpg`]);
});

test('upload failure cannot insert a drive with a missing photo', async () => {
  let inserted = false;
  const operations = {
    photoBytes: async () => new ArrayBuffer(1), find: async () => null,
    upload: async () => { throw new Error('upload failed'); },
    insert: async () => { inserted = true; return 'saved-id'; }, remove: async () => {},
  };
  await assert.rejects(persistDrive({ ...draft(), photo: { uri: 'local-photo' } }, operations), /upload failed/);
  assert.equal(inserted, false);
});
