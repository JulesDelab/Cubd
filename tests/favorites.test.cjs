const { test } = require('node:test');
const assert = require('node:assert/strict');
const { persistFavorite } = require('../src/lib/favorites.ts');

const userId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const daily = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const fun = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const row = (overrides = {}) => ({ user_id: userId, favorite_daily_id: daily, favorite_fun_id: fun, ...overrides });

test('favorite writes target the owner and only the selected slot, preserving the other slot', async () => {
  for (const slot of ['daily', 'fun']) {
    const id = slot === 'daily' ? daily : fun;
    const result = await persistFavorite(userId, slot, id, async (owner, patch) => {
      assert.equal(owner, userId);
      assert.deepEqual(patch, { [`favorite_${slot}_id`]: id });
      return row();
    });
    assert.deepEqual(result, { favoriteDailyId: daily, favoriteFunId: fun });
  }
});

test('favorites can use the same catalog car in both slots and can be cleared independently', async () => {
  assert.deepEqual(await persistFavorite(userId, 'fun', daily, async () => row({ favorite_fun_id: daily })),
    { favoriteDailyId: daily, favoriteFunId: daily });
  for (const slot of ['daily', 'fun']) {
    const result = await persistFavorite(userId, slot, null, async (_, patch) => {
      assert.deepEqual(patch, { [`favorite_${slot}_id`]: null });
      return row(patch);
    });
    assert.equal(result[slot === 'daily' ? 'favoriteDailyId' : 'favoriteFunId'], null);
    assert.equal(result[slot === 'daily' ? 'favoriteFunId' : 'favoriteDailyId'], slot === 'daily' ? fun : daily);
  }
});

test('invalid favorite input never starts a database write', async () => {
  const update = async () => { assert.fail('Invalid input reached the database'); };
  await assert.rejects(persistFavorite('', 'daily', daily, update), /Sign in/);
  await assert.rejects(persistFavorite(userId, 'unknown', daily, update), /slot/);
  for (const id of ['', 'fixture-car', undefined]) {
    await assert.rejects(persistFavorite(userId, 'daily', id, update), /registered car/);
  }
});

test('rejected, empty, malformed, mismatched, and cross-owner responses never report success', async () => {
  const failure = new Error('Network unavailable');
  await assert.rejects(persistFavorite(userId, 'daily', daily, async () => { throw failure; }), failure);
  for (const response of [null, [], {}, row({ user_id: fun }), row({ favorite_daily_id: fun }),
    row({ favorite_fun_id: 123 }), row({ favorite_fun_id: 'unknown' })]) {
    await assert.rejects(persistFavorite(userId, 'daily', daily, async () => response), /could not be confirmed/);
  }
  await assert.rejects(persistFavorite(userId, 'daily', null, async () => row()), /could not be confirmed/);
});

test('a lost response can be safely retried with the same slot and selection', async () => {
  let stored = row();
  let attempts = 0;
  const update = async (_, patch) => {
    stored = { ...stored, ...patch };
    if (++attempts === 1) throw new Error('Response lost');
    return stored;
  };
  await assert.rejects(persistFavorite(userId, 'daily', fun, update), /Response lost/);
  assert.deepEqual(await persistFavorite(userId, 'daily', fun, update), { favoriteDailyId: fun, favoriteFunId: fun });
});
