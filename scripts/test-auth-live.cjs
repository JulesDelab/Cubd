// Opt-in integration test against the linked project. Generates disposable users
// through the Admin API (no email delivery), tests public APIs, then removes ONLY
// the profiles/users created by this run. Keys and tokens stay in process memory.
const { execFileSync } = require('node:child_process');
const { readFileSync, writeFileSync, unlinkSync } = require('node:fs');
const { randomBytes } = require('node:crypto');
const { createClient } = require('@supabase/supabase-js');
require('./register-typescript.cjs');
const { emailLinkParams, parseEmailCallback } = require('../src/lib/auth.ts');

if (!process.argv.includes('--linked')) throw new Error('Explicit --linked is required.');
const ref = readFileSync('supabase/.temp/project-ref', 'utf8').trim();
if (!/^[a-z]{20}$/.test(ref)) throw new Error('Invalid linked project reference.');
if (ref === 'djuwqfggiavtxvashoil') throw new Error('Fixture/security tests are forbidden on Cubd PROD.');
const check = (condition, label) => { if (!condition) throw new Error(label); };
const users = [];
let admin;
let stage = 'load project keys';

async function main() {
  const raw = execFileSync(process.execPath, ['node_modules/supabase/dist/supabase.js', 'projects', 'api-keys', '--project-ref', ref, '--output', 'json'],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 60000 });
  const keys = JSON.parse(raw);
  check(Array.isArray(keys), 'Unexpected API key response');
  const service = keys.find(key => key.name === 'service_role')?.api_key;
  const anon = keys.find(key => key.name === 'anon')?.api_key;
  check(service && anon, 'Required project keys unavailable');
  const url = `https://${ref}.supabase.co`;
  const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
  admin = createClient(url, service, options);
  const freshClient = () => createClient(url, anon, options);
  const a = freshClient();
  const b = freshClient();
  const publicClient = freshClient();
  const suffix = randomBytes(6).toString('hex');
  const password = `Cubd-${randomBytes(18).toString('hex')}!`;
  const newPassword = `Cubd-${randomBytes(18).toString('hex')}!`;
  const emailA = `cubd-auth-a-${suffix}@example.invalid`;
  const emailB = `cubd-auth-b-${suffix}@example.invalid`;

  stage = 'generate unconfirmed accounts';
  const generate = async (email, username) => {
    const result = await admin.auth.admin.generateLink({ type: 'signup', email, password,
      options: { data: { username, is_admin: true }, redirectTo: 'cubd://auth/callback' } });
    check(!result.error && result.data.user, 'Test account creation failed');
    users.push(result.data.user.id);
    writeFileSync('supabase/.temp/auth-test-users.json', JSON.stringify(users));
    return result.data;
  };
  const generatedA = await generate(emailA, `Test_A_${suffix}`);
  const generatedB = await generate(emailB, `test_b_${suffix}`);
  stage = 'reject login before confirmation';
  const unconfirmed = await a.auth.signInWithPassword({ email: emailA, password });
  check(unconfirmed.error?.code === 'email_not_confirmed', 'Unconfirmed login was not rejected');

  stage = 'confirm accounts using standard email redirect and token hash';
  const redirect = await fetch(generatedA.properties.action_link, { redirect: 'manual' });
  const location = redirect.headers.get('location');
  check(location?.startsWith('cubd://auth/callback'), 'Standard email callback URL was not allowed');
  const callback = parseEmailCallback(emailLinkParams(location));
  check('access_token' in callback && callback.type === 'email', 'Standard signup callback was not recognized');
  const confirmedA = await a.auth.setSession({ access_token: callback.access_token, refresh_token: callback.refresh_token });
  const confirmedB = await b.auth.verifyOtp({ token_hash: generatedB.properties.hashed_token, type: 'email' });
  check(!confirmedA.error && confirmedA.data.session && !confirmedB.error && confirmedB.data.session, 'Confirmation failed');
  const reused = await freshClient().auth.verifyOtp({ token_hash: generatedA.properties.hashed_token, type: 'email' });
  check(Boolean(reused.error), 'Reused confirmation token was accepted');
  const invalid = await freshClient().auth.verifyOtp({ token_hash: '0'.repeat(64), type: 'email' });
  check(Boolean(invalid.error), 'Invalid token was accepted');

  stage = 'verify real profiles and public reads';
  const profiles = await publicClient.from('profiles').select('user_id, username, is_admin').in('user_id', users);
  check(!profiles.error && profiles.data.length === 2 && profiles.data.every(profile => !profile.is_admin), 'Profile creation/public access failed');
  check(profiles.data.some(profile => profile.username === `Test_A_${suffix}`), 'Username case was not preserved');
  const own = await a.from('profiles').update({ display_name: 'Auth integration test' }).eq('user_id', users[0]).select('user_id');
  check(!own.error && own.data.length === 1, 'Owner update failed');
  const other = await a.from('profiles').update({ display_name: 'Not allowed' }).eq('user_id', users[1]).select('user_id');
  check(!other.error && other.data.length === 0, 'Other profile update was allowed');
  const escalation = await a.from('profiles').update({ is_admin: true }).eq('user_id', users[0]);
  check(Boolean(escalation.error), 'Admin escalation was allowed');
  const history = await a.from('drives').select('*, car:cars!drives_car_id_fkey(*, manufacturer:manufacturers!cars_manufacturer_id_fkey(*))').eq('user_id', users[0]);
  check(!history.error && history.data.length === 0, 'New account history should be empty');

  stage = 'verify password login and persistent storage';
  check(!(await a.auth.signOut()).error, 'Logout failed');
  check(!(await a.auth.getSession()).data.session, 'Logout retained session');
  const storageData = new Map();
  const storage = { getItem: key => storageData.get(key) ?? null, setItem: (key, value) => storageData.set(key, value), removeItem: key => storageData.delete(key) };
  const persistentOptions = { auth: { ...options.auth, persistSession: true, storage } };
  const firstLaunch = createClient(url, anon, persistentOptions);
  check(!(await firstLaunch.auth.signInWithPassword({ email: emailA, password })).error, 'Password login failed');
  const secondLaunch = createClient(url, anon, persistentOptions);
  const restored = await secondLaunch.auth.getSession();
  check(restored.data.session?.user.id === users[0], 'Session did not restore from persisted storage');
  check(!(await secondLaunch.auth.refreshSession()).error, 'Session refresh failed');
  check(!(await secondLaunch.auth.signOut()).error, 'Persistent logout failed');
  const thirdLaunch = createClient(url, anon, persistentOptions);
  check(!(await thirdLaunch.auth.getSession()).data.session, 'Logged-out session restored');
  check(Boolean((await a.auth.signInWithPassword({ email: emailA, password: 'definitely-wrong' })).error), 'Wrong password accepted');

  stage = 'verify password recovery';
  const recovery = await admin.auth.admin.generateLink({ type: 'recovery', email: emailA, options: { redirectTo: 'cubd://auth/callback' } });
  check(!recovery.error, 'Recovery link generation failed');
  const recoveryClient = freshClient();
  const recoveryRedirect = await fetch(recovery.data.properties.action_link, { redirect: 'manual' });
  const recoveryLocation = recoveryRedirect.headers.get('location');
  check(recoveryLocation?.startsWith('cubd://auth/callback'), 'Recovery callback URL was not allowed');
  const recoveryCallback = parseEmailCallback(emailLinkParams(recoveryLocation));
  check('access_token' in recoveryCallback && recoveryCallback.type === 'recovery', 'Standard recovery callback was not recognized');
  const recoverySession = await recoveryClient.auth.setSession({ access_token: recoveryCallback.access_token, refresh_token: recoveryCallback.refresh_token });
  check(!recoverySession.error && recoverySession.data.session, 'Recovery verification failed');
  check(!(await recoveryClient.auth.updateUser({ password: newPassword })).error, 'Password update failed');
  check(!(await recoveryClient.auth.signOut()).error, 'Recovery logout failed');
  check(Boolean((await a.auth.signInWithPassword({ email: emailA, password })).error), 'Old password still accepted');
  check(!(await a.auth.signInWithPassword({ email: emailA, password: newPassword })).error, 'New password login failed');
  await a.auth.signOut();
  await b.auth.signOut();
  console.log('PASS: confirmation, unconfirmed/invalid/reused rejection, real profiles, public reads, owner isolation, admin protection, login/logout, session persistence/refresh, recovery/new password.');
}

main().catch(error => {
  // Do not print arbitrary SDK errors, request URLs, or child-process output.
  console.error(`FAIL during: ${stage}. ${error instanceof Error && !('stdout' in error) ? error.message : 'CLI request failed.'}`);
  process.exitCode = 1;
}).finally(async () => {
  if (!admin || users.length === 0) return;
  const profiles = await admin.from('profiles').delete().in('user_id', users);
  if (profiles.error) { console.error('Test profile cleanup failed.'); process.exitCode = 1; return; }
  for (const id of users) {
    const result = await admin.auth.admin.deleteUser(id);
    if (result.error) { console.error('Test user cleanup failed.'); process.exitCode = 1; }
  }
  if (!process.exitCode) {
    unlinkSync('supabase/.temp/auth-test-users.json');
    console.log('Disposable test accounts removed. No emails were sent.');
  }
});
