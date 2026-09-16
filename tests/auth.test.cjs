const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeEmail, confirmationDraft, validateEmail, validateUsername, validatePassword, parseEmailCallback, emailLinkParams, canEnterApp, remainingCooldown, authError } = require('../src/lib/auth.ts');

test('email normalization and validation do not modify passwords', () => {
  assert.equal(normalizeEmail(' Driver@Example.com '), 'driver@example.com');
  for (const email of ['', 'driver', 'a b@example.com', 'a@b', 'a@@b.com']) assert.ok(validateEmail(email));
  assert.equal(validateEmail('driver+garage@example.com'), null);
  assert.equal(validatePassword(' a space password ', ' a space password '), null);
});

test('username and signup password boundaries', () => {
  for (const username of ['ab', 'hello world', 'a'.repeat(31), 'car-owner']) assert.ok(validateUsername(username));
  for (const username of ['abc', 'ALEX', 'Jules', 'Driver_123', 'a'.repeat(30)]) assert.equal(validateUsername(username), null);
  assert.ok(validatePassword('short', 'short'));
  assert.ok(validatePassword('long-password', 'different-password'));
  assert.equal(validatePassword('12345678', '12345678'), null);
});

test('callbacks accept only the two supported token types and one token', () => {
  const token = 'a'.repeat(64);
  assert.deepEqual(parseEmailCallback({ token_hash: token, type: 'email' }), { token_hash: token, type: 'email' });
  assert.equal(parseEmailCallback({ token_hash: token, type: 'recovery' }).type, 'recovery');
  for (const params of [{}, { token_hash: token, type: 'signup' }, { token_hash: [token, token], type: 'email' },
    { token_hash: token, type: ['email', 'recovery'] }, { token_hash: 'bad', type: 'email' },
    { token_hash: token, type: 'email', error_code: 'otp_expired' }]) assert.throws(() => parseEmailCallback(params));
});

test('session access remains closed for unconfirmed users and recovery', () => {
  assert.equal(canEnterApp(null, false), false);
  assert.equal(canEnterApp({ email_confirmed_at: null }, false), false);
  const confirmed = { email_confirmed_at: '2026-09-15T12:00:00Z' };
  assert.equal(canEnterApp(confirmed, false), true);
  assert.equal(canEnterApp(confirmed, true), false);
  assert.equal(canEnterApp(null, true), false);
});

test('standard email fragments are parsed without mixing or duplicating credentials', () => {
  const url = 'cubd://auth/callback#access_token=header.payload.signature&refresh_token=refresh_123&type=signup';
  assert.deepEqual(parseEmailCallback(emailLinkParams(url)), { access_token: 'header.payload.signature', refresh_token: 'refresh_123', type: 'email' });
  assert.equal(parseEmailCallback(emailLinkParams(url.replace('type=signup', 'type=recovery'))).type, 'recovery');
  for (const badUrl of [url + '&type=recovery', url.replace('type=signup', 'type=magiclink'),
    url.replace('header.payload.signature', 'invalid'), url + '&token_hash=' + 'a'.repeat(64),
    url.replace('refresh_token=refresh_123', 'refresh_token=')]) {
    assert.throws(() => parseEmailCallback(emailLinkParams(badUrl)));
  }
  assert.throws(() => parseEmailCallback(emailLinkParams('cubd://auth/callback?type=recovery#type=signup&access_token=a.b.c&refresh_token=refresh_123')));
});

test('resend countdown uses wall time across backgrounding and clamps at zero', () => {
  assert.equal(remainingCooldown(1000, 1000), 60);
  assert.equal(remainingCooldown(1000, 1500), 60);
  assert.equal(remainingCooldown(1000, 60000), 1);
  assert.equal(remainingCooldown(1000, 61000), 0);
  assert.equal(remainingCooldown(1000, 999999), 0);
});

test('unconfirmed login preserves resend cooldown across email case and whitespace', () => {
  const previous = { email: 'driver@example.com', sentAt: 1000 };
  assert.deepEqual(confirmationDraft(previous, ' Driver@Example.COM '), previous);
  assert.equal(remainingCooldown(confirmationDraft(previous, 'DRIVER@example.com').sentAt, 1100), 60);
  assert.deepEqual(confirmationDraft(previous, 'other@example.com'), { email: 'other@example.com', sentAt: 0 });
  assert.equal(confirmationDraft(previous, 'driver@example.com', 5000).sentAt, 5000);
  assert.equal(confirmationDraft(null, 'driver@example.com').sentAt, 0);
});

test('errors never expose server internals or tokens', () => {
  assert.equal(authError({ code: 'invalid_credentials', message: 'private detail' }), 'Email or password is incorrect. Please try again.');
  assert.match(authError({ code: 'otp_expired' }), /expired/);
  assert.match(authError({ code: 'over_email_send_rate_limit' }), /wait/);
  assert.match(authError({ code: '23505' }), /username/);
  assert.doesNotMatch(authError(new Error('token_hash=secret')), /secret/);
});
