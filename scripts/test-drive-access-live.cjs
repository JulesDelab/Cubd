// Opt-in DEV Data API check. Uses two saved ordinary accounts and one new drive.
// Never reads the CLI link or uses an admin key. Run only after DEV write approval.
const fs = require('node:fs');
const { randomUUID } = require('node:crypto');
const { configuration, client, login, check, okay, credentialsPath } = require('./create-storage-test-users.cjs');

async function main() {
  const config = configuration();
  const saved = JSON.parse(fs.readFileSync(credentialsPath, 'utf8'));
  check(saved.projectRef === config.ref && saved.users?.length === 2,
    'Saved test accounts do not match the explicit DEV project.');
  const [accountA, accountB] = saved.users;
  check(accountA.id && accountB.id && accountA.id !== accountB.id,
    'Two distinct existing DEV test accounts are required.');

  const a = await login(config, accountA);
  const b = await login(config, accountB);
  const anon = client(config);
  const car = okay(await a.from('cars').select('id').order('id').limit(1).single(),
    'Registered car lookup');
  const driveId = randomUUID();
  const foreignInsertId = randomUUID();
  const anonymousInsertId = randomUUID();
  const testIds = [driveId, foreignInsertId, anonymousInsertId];
  const row = {
    id: driveId, user_id: accountA.id, car_id: car.id,
    date_driven: new Date().toISOString().slice(0, 10),
    handling: 0, power: 1, sound: 2, comfort: 3, looks: 4, fuel_economy: 5,
    review: 'DEV Data API access check', ownership_status: 'test_drive',
  };
  const getDrive = api => api.from('drives').select('id,user_id,review,photo_path').eq('id', driveId).maybeSingle();
  try {
    const insertResult = await a.from('drives').insert(row).select('id').single();
    if (insertResult.error) {
      throw new Error(`Owner drive insert failed (${insertResult.error.code ?? 'no code'}): ${insertResult.error.message}`);
    }
    const inserted = insertResult.data;
    check(inserted.id === driveId, 'Owner insert returned a different drive.');
    check(okay(await getDrive(anon), 'Anonymous public drive read')?.id === driveId,
      'Anonymous public read did not find the drive.');
    check(okay(await getDrive(b), 'Other user public drive read')?.id === driveId,
      'Other user public read did not find the drive.');
    console.log('PASS: owner insert and public drive reads');

    const foreignUpdate = await b.from('drives').update({ review: 'Forbidden' }).eq('id', driveId).select('id');
    check(!foreignUpdate.error && foreignUpdate.data.length === 0, 'Other user drive update was allowed.');
    const foreignDelete = await b.from('drives').delete().eq('id', driveId).select('id');
    check(!foreignDelete.error && foreignDelete.data.length === 0, 'Other user drive delete was allowed.');
    check(okay(await getDrive(a), 'Owner read after foreign attempts')?.id === driveId,
      'Drive was changed or removed by another user.');
    console.log('PASS: cross-user update and delete blocked');

    const transfer = await a.from('drives').update({ user_id: accountB.id }).eq('id', driveId);
    check(Boolean(transfer.error), 'Owner transfer was allowed.');
    const foreignInsert = await b.from('drives').insert({ ...row, id: foreignInsertId });
    check(Boolean(foreignInsert.error), 'Other user inserted a drive under the owner identity.');
    const anonymousInsert = await anon.from('drives').insert({ ...row, id: anonymousInsertId });
    check(Boolean(anonymousInsert.error), 'Anonymous drive insert was allowed.');
    const foreignPhoto = await a.from('drives').update({ photo_path: `drive-photos/${accountB.id}/foreign.jpg` }).eq('id', driveId);
    check(Boolean(foreignPhoto.error), 'Another user photo path was accepted.');
    const protectedRow = okay(await getDrive(a), 'Owner read after protected writes');
    check(protectedRow?.user_id === accountA.id && protectedRow.photo_path === null,
      'Drive ownership or photo reference changed.');
    console.log('PASS: impersonation, ownership transfer, and foreign photo path blocked');

    const escalation = await a.from('profiles').update({ is_admin: true }).eq('user_id', accountA.id);
    check(Boolean(escalation.error), 'Profile admin escalation was allowed.');
    const profile = okay(await a.from('profiles').select('is_admin').eq('user_id', accountA.id).single(), 'Profile read');
    check(profile.is_admin === false, 'Test user gained admin status.');
    const ownUpdate = okay(await a.from('drives').update({ review: 'Owner update' }).eq('id', driveId).select('id').single(), 'Owner drive update');
    check(ownUpdate.id === driveId, 'Owner update returned a different drive.');
    console.log('PASS: admin escalation blocked; owner update allowed');
  } finally {
    // Attempt cleanup even if a forbidden write unexpectedly succeeded.
    for (const api of [a, b]) {
      const deletion = await api.from('drives').delete().in('id', testIds);
      if (deletion.error) process.exitCode = 1;
    }
    const remaining = await anon.from('drives').select('id').in('id', testIds);
    if (remaining.error || remaining.data.length !== 0) {
      console.error(`Cleanup incomplete. Inspect only DEV drive IDs: ${testIds.join(', ')}.`);
      process.exitCode = 1;
    }
    const profile = await a.from('profiles').select('is_admin').eq('user_id', accountA.id).single();
    if (profile.error || profile.data.is_admin) {
      if (!profile.error) await a.from('profiles').update({ is_admin: false }).eq('user_id', accountA.id);
      const restored = await a.from('profiles').select('is_admin').eq('user_id', accountA.id).single();
      if (restored.error || restored.data.is_admin) {
        console.error(`Cleanup incomplete. Inspect DEV profile ${accountA.id}.`);
        process.exitCode = 1;
      }
    }
  }
  if (!process.exitCode) console.log('PASS: DEV Data API access check and drive cleanup. Test accounts retained.');
}

if (require.main === module) main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
