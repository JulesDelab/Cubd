// Actual Auth/Data/Storage checks. Disposable local stack ONLY, never hosted.
const fs = require('node:fs');
const { randomUUID } = require('node:crypto');
const assert = require('node:assert/strict');
const { createClient } = require('@supabase/supabase-js');
function okay(result, label) { if (result.error) throw new Error(`${label}: ${result.error.code || result.error.message}`); return result.data; }
async function main() {
  assert.deepEqual(process.argv.slice(2), ['--local-status', 'supabase/.temp/social-local-status.json']);
  const config = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
  assert.equal(config.API_URL, 'http://127.0.0.1:54321', 'Only the disposable local stack is permitted');
  const client = key => createClient(config.API_URL, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const admin = client(config.SERVICE_ROLE_KEY);
  const anon = client(config.ANON_KEY);
  const users = []; const drives = []; const maker = randomUUID(); const car = randomUUID(); let object;
  async function account() {
    const password = `Local_${randomUUID()}!`;
    const email = `${randomUUID()}@example.invalid`;
    const created = okay(await admin.auth.admin.createUser({ email, password, email_confirm: true,
      user_metadata: { username: `Test_${randomUUID().slice(0, 8)}` } }), 'Create disposable user');
    users.push(created.user.id);
    const api = client(config.ANON_KEY);
    const session = okay(await api.auth.signInWithPassword({ email, password }), 'Sign in').session;
    return { id: created.user.id, api, token: session.access_token };
  }
  const readDrive = (api, id) => api.from('drives').select('*').eq('id', id);
  const rpc = async (who, action, target) => okay(await who.api.rpc(`${action}_friendship`, { p_user_id: target.id }), action);
  const photo = async who => fetch(`${config.API_URL}/storage/v1/object/authenticated/drive-photos/${object}`, {
    headers: { Authorization: `Bearer ${who.token}`, apikey: config.ANON_KEY }, cache: 'no-store',
  });
  try {
    // Complete provisioning before another request starts, so cleanup cannot
    // race an in-flight account creation after an earlier request fails.
    const owner = await account();
    const friend = await account();
    const follower = await account();
    const unrelated = await account();
    okay(await admin.from('manufacturers').insert({ id: maker, name: 'Local social test', slug: maker }), 'Catalog maker');
    okay(await admin.from('cars').insert({ id: car, manufacturer_id: maker, model: 'Local social test', year: 2026 }), 'Catalog car');
    okay(await follower.api.from('profile_follows').insert({ follower_id: follower.id, following_id: owner.id }), 'Follow public journal');
    okay(await friend.api.from('profile_follows').insert({ follower_id: friend.id, following_id: owner.id }), 'Independent friend follow');
    object = `${owner.id}/${randomUUID()}.png`;
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jNXcAAAAASUVORK5CYII=', 'base64');
    okay(await owner.api.storage.from('drive-photos').upload(object, png, { contentType: 'image/png', cacheControl: '0', upsert: false }), 'Upload before save');
    const id = randomUUID(); drives.push(id);
    const draft = { id, user_id: owner.id, car_id: car, date_driven: '2026-09-28', handling: 8, power: 9, sound: 10,
      comfort: 7, looks: 9, fuel_economy: 6, ownership_status: 'borrowed', photo_path: `drive-photos/${object}` };
    okay(await owner.api.from('drives').insert(draft).select('id').single(), 'Save drive');
    assert.equal(okay(await readDrive(owner.api, id), 'Fresh persisted read').length, 1);
    assert.ok((await owner.api.from('drives').insert(draft)).error, 'Duplicate ID must not create another drive');
    assert.equal(okay(await readDrive(follower.api, id), 'Public journal follower').length, 1);
    assert.equal((await photo(follower)).status, 200);
    assert.notEqual((await fetch(`${config.API_URL}/storage/v1/object/public/drive-photos/${object}`)).status, 200, 'Old public URL must fail');
    okay(await owner.api.from('profiles').update({ favorite_daily_id: car, favorite_fun_id: car, journal_visibility: 'family_only' }).eq('user_id', owner.id), 'Privacy change');
    for (const outsider of [follower, unrelated]) {
      assert.equal(okay(await readDrive(outsider.api, id), 'Private direct read').length, 0);
      assert.equal(okay(await outsider.api.from('profiles').select('*').eq('user_id', owner.id), 'Private favorites read').length, 0);
      assert.notEqual((await photo(outsider)).status, 200);
      const directory = okay(await outsider.api.rpc('driver_directory', { p_user_ids: [owner.id] }), 'Locked directory');
      assert.equal(directory[0].can_view_journal, false);
      assert.ok(!('favorite_daily_id' in directory[0]));
      assert.equal(okay(await outsider.api.rpc('profile_drive_stats', { p_user_id: owner.id }), 'Private stats')[0].average_rpm, null);
    }
    assert.ok((await anon.from('drives').select('*')).error);
    assert.ok((await anon.rpc('driver_directory')).error);
    assert.ok((await anon.rpc('request_friendship', { p_user_id: owner.id })).error);
    const first = await rpc(owner, 'request', friend); const duplicate = await rpc(owner, 'request', friend);
    assert.equal(first[0].id, duplicate[0].id);
    assert.ok((await owner.api.rpc('accept_friendship', { p_user_id: friend.id })).error, 'Sender acceptance');
    assert.ok((await unrelated.api.rpc('accept_friendship', { p_user_id: owner.id })).error, 'Forged acceptance');
    assert.ok((await friend.api.from('friendships').update({ state: 'accepted', accepted_at: new Date().toISOString() }).eq('id', first[0].id)).error, 'Direct mutation');
    const crossed = await rpc(friend, 'request', owner); assert.equal(crossed[0].state, 'pending'); assert.equal(crossed[0].requester_id, owner.id);
    assert.equal(okay(await readDrive(friend.api, id), 'Pending private read').length, 0);
    assert.notEqual((await photo(friend)).status, 200);
    await rpc(friend, 'accept', owner);
    assert.equal(okay(await friend.api.rpc('family_drive_page'), 'Family feed').length, 1);
    assert.equal(okay(await friend.api.rpc('community_drive_page'), 'Community excludes Family').length, 0);
    assert.equal((await photo(friend)).status, 200);
    // Storage may return success with zero deleted rows; prove bytes survive.
    await friend.api.storage.from('drive-photos').remove([object]);
    assert.equal((await photo(owner)).status, 200, 'Friend deletion removed bytes');
    assert.equal(okay(await friend.api.rpc('public_car_stats', { p_car_id: car }), 'Public-only score')[0].total_drives, 0);
    await rpc(friend, 'remove', owner);
    assert.equal(okay(await readDrive(friend.api, id), 'Removed access').length, 0);
    assert.notEqual((await photo(friend)).status, 200, 'Revoked photo access');
    assert.equal(okay(await friend.api.from('profile_follows').select('*'), 'Preserved independent follow').length, 1);
    okay(await owner.api.from('profiles').update({ journal_visibility: 'public' }).eq('user_id', owner.id), 'Return Public');
    assert.equal(okay(await friend.api.rpc('community_drive_page'), 'Community restored').length, 1);
    assert.equal(okay(await follower.api.rpc('public_car_stats', { p_car_id: car }), 'Public score')[0].average_rpm, 8167);
    okay(await owner.api.from('profiles').update({ journal_visibility: 'family_only' }).eq('user_id', owner.id), 'Return private');
    assert.notEqual((await photo(friend)).status, 200, 'Privacy toggle revocation');
    await friend.api.auth.signOut();
    assert.ok((await friend.api.from('drives').select('*')).error, 'Logout journal access');
    console.log('PASS: local Auth/Data/Storage APIs, private photos and old URLs, pending/crossed requests, forged writes, removal, follow independence, public car scores and logout');
  } finally {
    const cleanup = async (result, label) => { if (result.error) throw new Error(`Cleanup ${label} failed: ${result.error.code || result.error.message}`); };
    if (object) await cleanup(await admin.storage.from('drive-photos').remove([object]), 'photo');
    if (drives.length) await cleanup(await admin.from('drives').delete().in('id', drives), 'drives');
    for (const id of users) {
      await cleanup(await admin.from('profile_follows').delete().or(`follower_id.eq.${id},following_id.eq.${id}`), 'follows');
      await cleanup(await admin.auth.admin.deleteUser(id), 'Auth user');
    }
    await cleanup(await admin.from('cars').delete().eq('id', car), 'car');
    await cleanup(await admin.from('manufacturers').delete().eq('id', maker), 'manufacturer');
  }
}
if (require.main === module) main().catch(error => { console.error(error.message); process.exitCode = 1; });
