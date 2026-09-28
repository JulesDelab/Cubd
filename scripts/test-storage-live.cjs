// Uses only ordinary user sessions; no Admin API, SQL, CLI link, or app .env.
const fs = require('node:fs');
const { randomBytes } = require('node:crypto');
const { deflateSync } = require('node:zlib');
const { configuration, client, login, check, okay, credentialsPath } = require('./create-storage-test-users.cjs');
const bucket = 'drive-photos';
function png(color) {
  const chunk = (type, data) => {
    const bytes = Buffer.concat([Buffer.from(type), data]);
    let crc = 0xffffffff;
    for (const byte of bytes) {
      crc ^= byte;
      for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
    }
    const length = Buffer.alloc(4); length.writeUInt32BE(data.length);
    const checksum = Buffer.alloc(4); checksum.writeUInt32BE((crc ^ 0xffffffff) >>> 0);
    return Buffer.concat([length, bytes, checksum]);
  };
  const header = Buffer.alloc(13); header.writeUInt32BE(1, 0); header.writeUInt32BE(1, 4); header[8] = 8; header[9] = 2;
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', header),
    chunk('IDAT', deflateSync(Buffer.from([0, ...color]))), chunk('IEND', Buffer.alloc(0))]);
}
function denied(result, label, hiddenObject = false) {
  const status = Number(result.error?.statusCode ?? result.error?.status);
  check(result.error && (hiddenObject ? [401, 403, 404] : [401, 403]).includes(status), `${label}: expected authorization rejection, received ${status || 'no authorization error'}.`);
}
async function verifyImage(storage, key, expected, label, previous) {
  // A different URL for every assertion also prevents stale reads hiding a bad write.
  const blob = okay(await storage.download(key, { cacheNonce: randomBytes(16).toString('hex') },
    { cache: 'no-store', signal: AbortSignal.timeout(30000) }), `${label}: fresh owner download`);
  const actual = Buffer.from(await blob.arrayBuffer());
  const detail = previous && actual.equals(previous)
    ? 'received the original image instead of the replacement'
    : `received different image bytes (expected ${expected.length}, received ${actual.length})`;
  check(actual.equals(expected), `${label}: ${detail} despite a fresh cache nonce. Storage verification failed; this does not establish the cause.`);
}
async function main() {
  const config = configuration();
  const saved = JSON.parse(fs.readFileSync(credentialsPath, 'utf8'));
  check(saved.projectRef === config.ref, 'Saved accounts belong to another project.');
  check(saved.users?.length === 2 && saved.users.every(u => /^[0-9a-f-]{36}$/.test(u.id) && u.email && u.password), 'Provisioning is incomplete. Inspect DEV Auth and the local credentials file.');
  check(saved.users[0].id !== saved.users[1].id, 'Two distinct users are required.');
  const a = await login(config, saved.users[0]);
  const b = await login(config, saved.users[1]);
  const anon = client(config);
  const run = randomBytes(12).toString('hex');
  const root = `${saved.users[0].id}/storage-test-${run}`;
  const keyA = `${root}/photo.png`;
  const keyB = `${saved.users[1].id}/storage-test-${run}/photo.png`;
  const attempts = [keyA, `${root}/foreign.png`, `${root}/anonymous.png`, `${root}/mime.txt`, `${root}/large.png`];
  const red = png([255, 0, 0]); const blue = png([0, 0, 255]);
  const settings = { contentType: 'image/png', cacheControl: '0' };
  const storage = api => api.storage.from(bucket);
  const upload = (api, key, bytes = red, extra = {}) => storage(api).upload(key, bytes, { ...settings, ...extra });
  async function absent(api, key) {
    const split = key.lastIndexOf('/');
    const rows = okay(await storage(api).list(key.slice(0, split), { search: key.slice(split + 1) }), 'Owner object listing');
    check(!rows.some(row => row.name === key.slice(split + 1)), 'Object still exists after deletion/rejected upload.');
  }
  console.log(`Testing ${config.ref}/${bucket} with two ordinary users.`);
  try {
    okay(await upload(a, keyA), 'Owner A upload');
    okay(await upload(b, keyB), 'Owner B upload');
    await verifyImage(storage(a), keyA, red, 'Owner A upload');
    await verifyImage(storage(b), keyB, red, 'Owner B upload');
    const url = storage(anon).getPublicUrl(keyA).data.publicUrl;
    const response = await fetch(`${url}?test=${run}`, { signal: AbortSignal.timeout(30000) });
    check(response.ok && Buffer.from(await response.arrayBuffer()).equals(red), 'Unauthenticated public image download failed.');
    console.log('PASS: both owners upload; public download returns original image');
    okay(await storage(a).update(keyA, blue, settings), 'Owner replacement');
    await verifyImage(storage(a), keyA, blue, 'Owner replacement', red);
    console.log('PASS: owner replacement');
    denied(await upload(anon, attempts[2]), 'Anonymous upload');
    denied(await upload(b, attempts[1]), 'Cross-user upload');
    denied(await storage(b).update(keyA, red, settings), 'Cross-user replacement', true);
    denied(await upload(b, keyA, red, { upsert: true }), 'Cross-user upsert');
    const deletion = await storage(b).remove([keyA]);
    // RLS may return success with zero rows. Verify persistence as the owner.
    if (deletion.error) denied(deletion, 'Cross-user deletion');
    await verifyImage(storage(a), keyA, blue, 'Image retained after cross-user attempts');
    await absent(a, attempts[1]); await absent(a, attempts[2]);
    console.log('PASS: anonymous upload and cross-user upload/replacement/upsert/deletion blocked');
    const mime = await upload(a, attempts[3], Buffer.from('test'), { contentType: 'text/plain' });
    check(mime.error && ([415].includes(Number(mime.error.statusCode)) ||
      (Number(mime.error.statusCode) === 400 && /mime|content.?type/i.test(mime.error.message))), 'Expected unsupported MIME rejection.');
    const large = await upload(a, attempts[4], Buffer.alloc(5 * 1024 * 1024 + 1));
    check(large.error && Number(large.error.statusCode) === 413, 'Expected bucket size rejection (413).');
    await absent(a, attempts[3]); await absent(a, attempts[4]);
    console.log('PASS: MIME and 5 MiB limits');
    okay(await storage(a).remove([keyA]), 'Owner deletion'); await absent(a, keyA);
    console.log('PASS: owner deletion');
  } finally {
    // Exact paths generated by this run only. Never empty a bucket.
    for (const [api, paths] of [[a, attempts], [b, [keyB]]]) {
      try {
        okay(await storage(api).remove(paths), 'Test image cleanup');
        for (const key of paths) await absent(api, key);
      } catch {
        console.error(`Cleanup incomplete. Inspect ONLY these DEV paths: ${paths.join(', ')}`);
        process.exitCode = 1;
      }
    }
  }
  if (!process.exitCode) console.log('PASS: Storage API suite and cleanup. Test accounts retained for reuse.');
}
if (require.main === module) main().catch(error => { console.error(error.message); process.exitCode = 1; });
module.exports = { png, denied, verifyImage };
