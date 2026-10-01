const test = require('node:test');
const assert = require('node:assert/strict');
const { summarizeCarScores } = require('../src/lib/car-stats.ts');

function score(user_id, id, date_driven, created_at, rating) {
  return { user_id, id, date_driven, created_at, handling: rating, power: rating,
    sound: rating, comfort: rating, looks: rating, fuel_economy: rating };
}

test('car average uses one latest drive per driver across full history', () => {
  const rows = [
    score('alice', 'a1', '2026-01-01', '2026-01-02T00:00:00Z', 10),
    score('bob', 'b1', '2026-05-01', '2026-05-02T00:00:00Z', 8),
    score('alice', 'a2', '2026-06-01', '2026-06-02T00:00:00Z', 6),
  ];
  assert.deepEqual(summarizeCarScores(rows), { averageRPM: 7000, drivers: 2, drives: 3 });
  assert.deepEqual(summarizeCarScores([]), { averageRPM: null, drivers: 0, drives: 0 });
});

test('latest means driven date, then creation time, then smallest ID', () => {
  const rows = [
    score('alice', 'z', '2026-06-01', '2026-06-02T00:00:00Z', 3),
    score('alice', 'a', '2026-06-01', '2026-06-02T00:00:00Z', 9),
    score('alice', 'q', '2026-05-01', '2026-07-02T00:00:00Z', 1),
    score('bob', 'b', '2026-06-01', '2026-06-01T00:00:00Z', 0),
  ];
  assert.deepEqual(summarizeCarScores(rows), { averageRPM: 4500, drivers: 2, drives: 4 });
  assert.throws(() => summarizeCarScores([score('alice', 'a', '2026-06-01', '2026-06-02T00:00:00Z', 11)]));
});

test('averages rounded drive RPM, including zero ratings', () => {
  const mixed = { ...score('alice', 'a', '2026-06-01', '2026-06-02T00:00:00Z', 0),
    handling: 8, power: 9, sound: 10, comfort: 7, looks: 9, fuel_economy: 6 };
  assert.deepEqual(summarizeCarScores([mixed, score('bob', 'b', '2026-06-01', '2026-06-02T00:00:00Z', 0)]),
    { averageRPM: 4084, drivers: 2, drives: 2 });
});
