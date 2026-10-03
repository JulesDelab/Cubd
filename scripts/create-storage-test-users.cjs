// Opt-in Cloud test tooling. Importing this file never creates accounts.
const fs = require('node:fs');
const path = require('node:path');
const { randomBytes } = require('node:crypto');
const { createClient } = require('@supabase/supabase-js');
require('./register-typescript.cjs');
const { validatePublicSupabaseKey } = require('../src/lib/supabase-key.ts');
const credentialsPath = path.resolve(__dirname, '../supabase/.temp/storage-test-users.json');
const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
function check(value, message) { if (!value) throw new Error(message); }
function configuration(env = process.env, args = process.argv.slice(2)) {
  check(args.length === 2 && args[0] === '--project-ref' && /^[a-z]{20}$/.test(args[1]),
    'Pass --project-ref followed by the DEV project reference.');
  const ref = args[1];
  check(ref !== 'djuwqfggiavtxvashoil', 'Fixture/security tests are forbidden on Cubd PROD.');
  check(env.SUPABASE_TEST_URL === `https://${ref}.supabase.co`, 'DEV URL must exactly match the explicit project reference.');
  let key;
  try { key = validatePublicSupabaseKey(env.SUPABASE_TEST_PUBLIC_KEY); }
  catch { throw new Error('SUPABASE_TEST_PUBLIC_KEY must be publishable/anon, never secret/service_role.'); }
  return { ref, url: env.SUPABASE_TEST_URL, key };
}
function client(config) { return createClient(config.url, config.key, options); }
function okay(result, label) {
  check(!result.error, `${label} failed${result.error?.status ? ` (status ${result.error.status})` : ''}.`);
  return result.data;
}
async function login(config, account) {
  const api = client(config);
  const data = okay(await api.auth.signInWithPassword({ email: account.email, password: account.password }), 'Test account login');
  check(data.user?.id === account.id, 'Signed-in identity does not match saved test account.');
  const profile = okay(await api.from('profiles').select('is_admin').eq('user_id', account.id).single(), 'Test profile lookup');
  check(profile.is_admin === false, 'Storage tests require non-admin accounts.');
  return api;
}
async function main() {
  const config = configuration();
  const key = process.env.SUPABASE_TEST_ADMIN_KEY;
  check(key, 'Set SUPABASE_TEST_ADMIN_KEY to the DEV secret/service_role key.');
  fs.mkdirSync(path.dirname(credentialsPath), { recursive: true });
  // Reserve before remote writes: never overwrite credentials for existing accounts.
  const fd = fs.openSync(credentialsPath, 'wx', 0o600);
  const saved = { projectRef: config.ref, users: [] };
  const save = () => fs.writeFileSync(credentialsPath, JSON.stringify(saved, null, 2), { mode: 0o600 });
  fs.closeSync(fd);
  save();
  const admin = createClient(config.url, key, options);
  console.log(`Creating two confirmed test users in ${config.ref}. No emails will be sent.`);
  for (const label of ['a', 'b']) {
    const suffix = randomBytes(6).toString('hex');
    const account = { email: `cubd-storage-${label}-${suffix}@example.invalid`,
      username: `Storage_${label}_${suffix}`, password: `Cubd!9${randomBytes(24).toString('hex')}` };
    // Save before the request so credentials survive an uncertain network result.
    saved.users.push(account);
    save();
    const data = okay(await admin.auth.admin.createUser({ email: account.email, password: account.password,
      email_confirm: true, user_metadata: { username: account.username } }), 'Admin createUser');
    check(data.user?.id, 'Admin API did not return a user ID.');
    account.id = data.user.id;
    save();
    await login(config, account);
    console.log(`PASS: confirmed non-admin account ${account.username}`);
  }
  console.log('Credentials saved to ignored supabase/.temp/storage-test-users.json. Keep this file private.');
}
if (require.main === module) main().catch(error => {
  console.error(error.code === 'EEXIST' ? 'Credentials file already exists. Reuse it for Storage tests; do not overwrite it.' : error.message);
  console.error('If provisioning partly succeeded, inspect the saved accounts in DEV Auth before retrying. No accounts were deleted.');
  process.exitCode = 1;
});
module.exports = { configuration, client, login, check, okay, credentialsPath };
