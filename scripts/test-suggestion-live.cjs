// Opt-in DEV suggestion check. Uses two ordinary accounts and cleans up its own row.
const fs = require('node:fs');
const { randomBytes } = require('node:crypto');
const { createClient } = require('@supabase/supabase-js');
const { configuration, client, login, check, okay, credentialsPath } = require('./create-storage-test-users.cjs');
const { prepareCarSuggestion } = require('../src/lib/car-suggestion-draft.ts');

async function main() {
  const config = configuration();
  const saved = JSON.parse(fs.readFileSync(credentialsPath, 'utf8'));
  check(saved.projectRef === config.ref && saved.users?.length === 2,
    'Saved test accounts do not match the explicit DEV project.');
  const [accountA, accountB] = saved.users;
  check(accountA.id && accountB.id && accountA.id !== accountB.id, 'Two distinct DEV test accounts are required.');
  check(process.env.SUPABASE_TEST_ADMIN_KEY, 'Set SUPABASE_TEST_ADMIN_KEY for test-row cleanup.');
  const admin = createClient(config.url, process.env.SUPABASE_TEST_ADMIN_KEY,
    { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  const a = await login(config, accountA);
  const b = await login(config, accountB);
  const anon = client(config);
  const uniqueModel = `SuggestionTest${randomBytes(8).toString('hex')}`;
  const row = prepareCarSuggestion({ userId: accountA.id, manufacturer: 'Cubd Test',
    model: uniqueModel, year: '2024', trim: 'Test trim', notes: 'DEV verification' });

  try {
    const savedSuggestion = okay(await a.from('car_suggestions').insert(row)
      .select('id,user_id,manufacturer,model,year,trim,notes,status').single(), 'Owner suggestion insert');
    check(savedSuggestion.id && savedSuggestion.user_id === accountA.id &&
      savedSuggestion.model === uniqueModel && savedSuggestion.status === 'pending',
    'Suggestion was not saved as pending for its owner.');
    const own = okay(await a.from('car_suggestions').select('id,status')
      .eq('id', savedSuggestion.id).single(), 'Owner suggestion read');
    check(own.status === 'pending', 'Owner could not read the pending suggestion.');
    const foreign = okay(await b.from('car_suggestions').select('id').eq('id', savedSuggestion.id),
      'Other-user suggestion read');
    check(foreign.length === 0, 'Other user could read the suggestion.');
    const anonymous = await anon.from('car_suggestions').select('id').eq('id', savedSuggestion.id);
    check(Boolean(anonymous.error), 'Anonymous suggestion read was allowed.');
    const impersonation = await b.from('car_suggestions').insert({ ...row, model: `${uniqueModel}Foreign` });
    check(Boolean(impersonation.error), 'Other user submitted under the owner identity.');
    console.log('PASS: DEV suggestion insert, pending status, owner read, and access isolation.');
  } finally {
    const matches = await admin.from('car_suggestions').select('id').eq('user_id', accountA.id)
      .in('model', [uniqueModel, `${uniqueModel}Foreign`]);
    if (matches.error) throw new Error('Suggestion cleanup lookup failed.');
    if (matches.data.length) {
      const ids = matches.data.map(item => item.id);
      const deletion = await admin.from('car_suggestions').delete().in('id', ids);
      if (deletion.error) throw new Error(`Suggestion cleanup failed for IDs: ${ids.join(', ')}.`);
      const remaining = await admin.from('car_suggestions').select('id').in('id', ids);
      if (remaining.error || remaining.data.length) {
        throw new Error(`Suggestion cleanup could not be confirmed for IDs: ${ids.join(', ')}.`);
      }
    }
  }
}

if (require.main === module) main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
