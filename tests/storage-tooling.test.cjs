const { test } = require('node:test');
const assert = require('node:assert/strict');
const { inflateSync } = require('node:zlib');
const { configuration } = require('../scripts/create-storage-test-users.cjs');
const { png, denied, verifyImage } = require('../scripts/test-storage-live.cjs');
const ref = 'abcdefghijklmnopqrst';
const env = { SUPABASE_TEST_URL: `https://${ref}.supabase.co`, SUPABASE_TEST_PUBLIC_KEY: 'sb_publishable_test' };
test('Storage tools require an explicit matching Cloud target and a public key', () => {
  assert.throws(() => configuration(env, []));
  assert.throws(() => configuration({ ...env, SUPABASE_TEST_URL: 'https://other.supabase.co' }, ['--project-ref', ref]));
  assert.throws(() => configuration({ ...env, SUPABASE_TEST_PUBLIC_KEY: 'sb_secret_test' }, ['--project-ref', ref]));
  const jwt = `abc.${Buffer.from(JSON.stringify({ role: 'service_role' })).toString('base64url')}.xyz`;
  assert.throws(() => configuration({ ...env, SUPABASE_TEST_PUBLIC_KEY: jwt }, ['--project-ref', ref]));
  assert.equal(configuration(env, ['--project-ref', ref]).ref, ref);
  const prod = 'djuwqfggiavtxvashoil';
  assert.throws(() => configuration({ ...env, SUPABASE_TEST_URL: `https://${prod}.supabase.co` }, ['--project-ref', prod]), /forbidden/);
});
test('Network/server failures and empty successful responses do not count as authorization rejection', () => {
  for (const result of [{ error: null }, { error: { statusCode: 500 } }, { error: { message: 'fetch failed' } }]) {
    assert.throws(() => denied(result, 'test'));
  }
  assert.doesNotThrow(() => denied({ error: { statusCode: '403' } }, 'test'));
  assert.throws(() => denied({ error: { statusCode: '404' } }, 'test'));
  assert.doesNotThrow(() => denied({ error: { statusCode: '404' } }, 'test', true));
});
test('Replacement fixtures encode different valid RGB pixels', () => {
  const bytes = png([255, 0, 0]);
  assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  const start = bytes.indexOf(Buffer.from('IDAT'));
  const length = bytes.readUInt32BE(start - 4);
  assert.deepEqual(inflateSync(bytes.subarray(start + 4, start + 4 + length)), Buffer.from([0, 255, 0, 0]));
  assert.notDeepEqual(bytes, png([0, 0, 255]));
});
test('Fresh image assertions avoid stale URLs and still reject original or corrupted replacement bytes', async () => {
  const original = png([255, 0, 0]);
  const replacement = png([0, 0, 255]);
  let current = original;
  const nonces = new Set();
  const storage = { async download(key, options, parameters) {
    assert.equal(key, 'owner/photo.png');
    assert.ok(options.cacheNonce);
    assert.ok(!nonces.has(options.cacheNonce));
    nonces.add(options.cacheNonce);
    assert.equal(parameters.cache, 'no-store');
    assert.ok(parameters.signal instanceof AbortSignal);
    return { data: new Blob([current]), error: null };
  } };
  await verifyImage(storage, 'owner/photo.png', original, 'Upload');
  current = replacement;
  await verifyImage(storage, 'owner/photo.png', replacement, 'Replacement', original);
  current = original;
  await assert.rejects(verifyImage(storage, 'owner/photo.png', replacement, 'Replacement', original), /Replacement: received the original image/);
  current = Buffer.from('corrupted');
  await assert.rejects(verifyImage(storage, 'owner/photo.png', replacement, 'Owner check'), /Owner check: received different image bytes/);
  await assert.rejects(verifyImage({ download: async () => ({ error: { status: 503 } }) },
    'owner/photo.png', replacement, 'Replacement'), /fresh owner download failed/);
});
