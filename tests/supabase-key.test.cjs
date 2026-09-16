const test = require('node:test');
const assert = require('node:assert/strict');
const { validatePublicSupabaseKey } = require('../src/lib/supabase-key.ts');
const jwt = payload => `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.signature`;

test('client configuration accepts publishable and legacy anon keys', () => {
  for (const key of ['sb_publishable_test-public-key', jwt({ role: 'anon' })]) {
    assert.equal(validatePublicSupabaseKey(key), key);
  }
});

test('client configuration rejects privileged, malformed, and missing keys without leaking values', () => {
  for (const key of [undefined, '', 'sb_secret_private-value', jwt({ role: 'service_role' }),
    jwt({ role: 'authenticated' }), jwt(null), jwt({}), 'header.invalid.signature', 'sb_publishable_', 'not-a-key']) {
    assert.throws(() => validatePublicSupabaseKey(key), error => {
      assert.match(error.message, /EXPO_PUBLIC_SUPABASE_ANON_KEY/);
      if (key) assert.ok(!error.message.includes(key));
      return true;
    });
  }
});
