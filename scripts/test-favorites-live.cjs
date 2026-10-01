// Opt-in DEV favorite check. Uses existing ordinary accounts; restores their slots.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { configuration, client, login, check, okay, credentialsPath } = require('./create-storage-test-users.cjs');
const { persistFavorite } = require('../src/lib/favorites.ts');

async function main() {
  const config = configuration();
  const saved = JSON.parse(fs.readFileSync(credentialsPath, 'utf8'));
  check(saved.projectRef === config.ref && saved.users?.length === 2,
    'Saved test accounts do not match the explicit DEV project.');
  const [accountA, accountB] = saved.users;
  check(accountA.id && accountB.id && accountA.id !== accountB.id, 'Two distinct DEV test accounts are required.');
  const a = await login(config, accountA);
  const b = await login(config, accountB);
  const anon = client(config);
  const columns = 'user_id,favorite_daily_id,favorite_fun_id,is_admin';
  const read = async (api, id) => okay(await api.from('profiles').select(columns).eq('user_id', id).single(), 'Favorite read');
  const originalA = await read(a, accountA.id);
  const originalB = await read(b, accountB.id);
  const car = okay(await a.from('cars').select('id').order('id').limit(1).single(), 'Registered car lookup');
  const update = async (id, patch) => okay(await a.from('profiles').update(patch).eq('user_id', id)
    .select('user_id,favorite_daily_id,favorite_fun_id').single(), 'Owner favorite update');
  const denied = result => {
    if (result.error) check(result.error.code === '42501', 'Expected a permission rejection, not a network/server failure.');
    else check(Array.isArray(result.data) && result.data.length === 0, 'Forbidden favorite update returned rows.');
  };
  try {
    await persistFavorite(accountA.id, 'daily', car.id, update);
    check((await read(a, accountA.id)).favorite_fun_id === originalA.favorite_fun_id, 'Daily save changed fun.');
    await persistFavorite(accountA.id, 'fun', car.id, update);
    const expected = { ...originalA, favorite_daily_id: car.id, favorite_fun_id: car.id };
    assert.deepEqual(await read(a, accountA.id), expected);
    assert.deepEqual(await read(anon, accountA.id), expected);
    assert.deepEqual(await read(b, accountA.id), expected);
    console.log('PASS: owner saves, independent slots, same car in both slots, and public read-back');

    // A fresh ordinary session proves favorites survive a new login/read.
    assert.deepEqual(await read(await login(config, accountA), accountA.id), expected);
    denied(await b.from('profiles').update({ favorite_daily_id: null, favorite_fun_id: null })
      .eq('user_id', accountA.id).select('user_id'));
    denied(await anon.from('profiles').update({ favorite_daily_id: null })
      .eq('user_id', accountA.id).select('user_id'));
    denied(await a.from('profiles').update({ favorite_fun_id: car.id })
      .eq('user_id', accountB.id).select('user_id'));
    assert.deepEqual(await read(a, accountA.id), expected);
    assert.deepEqual(await read(b, accountB.id), originalB);
    const adminChange = await a.from('profiles').update({ is_admin: true }).eq('user_id', accountA.id);
    check(adminChange.error?.code === '42501', 'Admin escalation did not receive a permission rejection.');
    assert.deepEqual(await read(a, accountA.id), expected);
    const missingCar = await a.from('profiles').update({ favorite_daily_id: randomUUID() }).eq('user_id', accountA.id);
    check(missingCar.error?.code === '23503', 'Missing catalog car did not receive a foreign-key rejection.');
    assert.deepEqual(await read(a, accountA.id), expected);
    console.log('PASS: fresh-session persistence; cross-user, anonymous, admin and invalid-car writes blocked');

    await persistFavorite(accountA.id, 'daily', null, update);
    assert.deepEqual(await read(a, accountA.id), { ...expected, favorite_daily_id: null });
    await persistFavorite(accountA.id, 'fun', null, update);
    assert.deepEqual(await read(anon, accountA.id), { ...expected, favorite_daily_id: null, favorite_fun_id: null });
    console.log('PASS: independently clearing both favorites persists');
  } finally {
    for (const [api, original] of [[a, originalA], [b, originalB]]) {
      try {
        const current = await read(api, original.user_id);
        if (current.favorite_daily_id !== original.favorite_daily_id || current.favorite_fun_id !== original.favorite_fun_id) {
          okay(await api.from('profiles').update({ favorite_daily_id: original.favorite_daily_id, favorite_fun_id: original.favorite_fun_id })
            .eq('user_id', original.user_id), 'Favorite restoration');
        }
        assert.deepEqual(await read(api, original.user_id), original);
      } catch {
        console.error(`Favorite restoration could not be confirmed for test account ${original.user_id}.`);
        process.exitCode = 1;
      }
    }
    if (!process.exitCode) console.log('PASS: original test-account favorites restored');
  }
}

if (require.main === module) main().catch(error => { console.error(error.message); process.exitCode = 1; });
