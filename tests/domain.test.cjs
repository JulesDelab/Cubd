const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { formatDate } = require('../src/lib/utils.ts');
const { calculateRPM } = require('../src/lib/rpm.ts');
const { validateRatings, RATING_CATEGORIES } = require('../src/types/rating.ts');
const { mapCar, mapDrive, mapCarSuggestion } = require('../src/lib/adapters.ts');
const { summarizeProfile, resolveFavorite } = require('../src/lib/profile.ts');
const { fakeDriveRows, fakeDrives, fakeCars, fakeProfile } = require('../src/data/fakeData.ts');
const ratings = (value) => Object.fromEntries(RATING_CATEGORIES.map((category) => [category, value]));

test('calendar dates are identical across Toronto, UTC, and Tokyo', () => {
  const script = 'console.log(require("./src/lib/utils.ts").formatDate("2026-09-10"))';
  const results = ['America/Toronto', 'UTC', 'Asia/Tokyo'].map((TZ) =>
    execFileSync(process.execPath, ['--require', './scripts/register-typescript.cjs', '-e', script],
      { env: { ...process.env, TZ }, encoding: 'utf8' }).trim());
  assert.equal(new Set(results).size, 1);
  assert.match(results[0], /10/);
});

test('calendar validation rejects invalid dates without rollover', () => {
  for (const date of ['2026-02-29', '2024-02-30', '2026-13-01', '2026-00-01', '2026-01-00', '0000-01-01', '2026-9-10', 'bad', '2026-09-10T00:00:00Z']) {
    assert.equal(formatDate(date), 'Unknown date', date);
  }
  assert.notEqual(formatDate('2024-02-29'), 'Unknown date');
});

test('RPM endpoints and documented example', () => {
  assert.equal(calculateRPM(ratings(0)), 0);
  assert.equal(calculateRPM(ratings(1)), 1000);
  assert.equal(calculateRPM(ratings(10)), 10000);
  assert.equal(calculateRPM({ handling: 8, power: 9, sound: 10, comfort: 7, looks: 9, fuel_economy: 6 }), 8167);
});

test('invalid ratings identify categories and reject calculation', () => {
  for (const value of [undefined, NaN, Infinity, -Infinity, -1, 11, 0.5, 1.5, '5']) {
    const input = { ...ratings(5), handling: value };
    assert.deepEqual(validateRatings(input), ['handling']);
    assert.throws(() => calculateRPM(input), /handling/);
  }
  const missing = ratings(5);
  delete missing.sound;
  assert.throws(() => calculateRPM(missing), /sound/);
});

test('zero ratings remain real scores through validation, mapping and profile averages', () => {
  for (const category of RATING_CATEGORIES) {
    const input = { ...ratings(6), [category]: 0 };
    assert.deepEqual(validateRatings(input), []);
    assert.equal(calculateRPM(input), 5000);
  }
  const zero = mapDrive({ ...fakeDriveRows[0], ...ratings(0) });
  assert.equal(zero.rpm, 0);
  assert.deepEqual(zero.ratings, ratings(0));
  const summary = summarizeProfile(zero.userId, [zero]);
  assert.equal(summary.carsDriven, 1);
  assert.equal(summary.averageRPM, 0);
});

test('adapters preserve model fields, optional values, and derive RPM from ratings', () => {
  const row = { ...fakeDriveRows[0], ...ratings(10), review: null, photo_path: null };
  const drive = mapDrive(row);
  assert.equal(drive.rpm, 10000);
  assert.equal(drive.car.manufacturerName, 'BMW');
  assert.equal(drive.userId, row.user_id);
  assert.equal(drive.review, null);
  assert.equal(drive.photoPath, null);
  assert.equal(drive.ratings.handling, 10);
  assert.equal(fakeProfile.favoriteDailyId, fakeCars[0].id);
  assert.equal(Object.hasOwn(drive, 'user_id'), false);
});

test('catalog adapter rejects malformed joined cars at the network boundary', () => {
  const car = fakeDriveRows[0].car;
  assert.throws(() => mapCar({ ...car, manufacturer: null }), /Invalid catalog car/);
  assert.throws(() => mapCar({ ...car, year: -1 }), /Invalid catalog car/);
  assert.throws(() => mapCar({ ...car, model: '' }), /Invalid catalog car/);
});

test('all allowed ownership and suggestion statuses are accepted; others rejected', () => {
  for (const ownership_status of ['owned', 'borrowed', 'rented', 'test_drive', 'other']) {
    assert.equal(mapDrive({ ...fakeDriveRows[0], ownership_status }).ownershipStatus, ownership_status);
  }
  assert.throws(() => mapDrive({ ...fakeDriveRows[0], ownership_status: 'previously_owned' }), /Invalid status/);
  const row = { id: 's', user_id: 'u', manufacturer: 'BMW', model: 'M3', year: null, trim: null, notes: null, created_at: '2026-01-01' };
  for (const status of ['pending', 'approved', 'rejected']) assert.equal(mapCarSuggestion({ ...row, status }).status, status);
  assert.throws(() => mapCarSuggestion({ ...row, status: 'anything' }), /Invalid status/);
});

test('latest review per car determines average; history keeps repeats and isolates users', () => {
  const old = { ...fakeDrives[0], id: 'old', dateDriven: '2026-01-01', rpm: 1000 };
  const latest = { ...old, id: 'latest', dateDriven: '2026-09-10', rpm: 9000 };
  const otherCar = { ...fakeDrives[1], rpm: 5000 };
  const otherUser = { ...latest, id: 'other-user', userId: 'someone-else', rpm: 0 };
  const input = [old, otherUser, otherCar, latest];
  const summary = summarizeProfile(fakeProfile.userId, input);
  assert.equal(summary.carsDriven, 2);
  assert.equal(summary.averageRPM, 7000);
  assert.deepEqual(summary.history.map((drive) => drive.id), ['latest', otherCar.id, 'old']);
  assert.equal(input[0], old);
});

test('equal dates use actual creation time then ascending ID for deterministic ties', () => {
  const base = fakeDrives[0];
  const a = { ...base, id: 'a', createdAt: '2026-09-10T23:00:00+03:00', rpm: 9000 };
  const b = { ...base, id: 'b', createdAt: '2026-09-10T20:00:00Z', rpm: 1000 };
  const earlier = { ...base, id: 'c', createdAt: '2026-09-10T19:00:00Z' };
  const summary = summarizeProfile(base.userId, [earlier, b, a]);
  assert.deepEqual(summary.history.map((drive) => drive.id), ['a', 'b', 'c']);
  assert.equal(summary.averageRPM, 9000);
});

test('empty history and favorites have explicit fallback values', () => {
  assert.deepEqual(summarizeProfile('missing', fakeDrives), { history: [], carsDriven: 0, averageRPM: null });
  assert.equal(resolveFavorite(null, fakeCars).title, 'Not selected');
  assert.equal(resolveFavorite('missing', fakeCars).title, 'Car unavailable');
  assert.equal(resolveFavorite(fakeCars[0].id, fakeCars).title, 'BMW M3');
});

test('long histories are retained while repeated cars are counted once', () => {
  const drives = Array.from({ length: 150 }, (_, index) => ({ ...fakeDrives[0], id: String(index).padStart(3, '0') }));
  const summary = summarizeProfile(fakeProfile.userId, drives);
  assert.equal(summary.history.length, 150);
  assert.equal(summary.carsDriven, 1);
});
