// Read-only hosted catalog export. Never changes schema, migration history,
// profiles, Auth users or Storage. Schema comparison remains a separate gate.
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { createClient } = require('@supabase/supabase-js');
const SOURCE = 'dbehyovkurbuvdccbige';
const TARGET = 'djuwqfggiavtxvashoil';
const baseline = 'supabase/migrations/20260928203003_cubd_v1.sql';
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
function check(value, message) { if (!value) throw new Error(message); }
async function main() {
  const args = process.argv.slice(2);
  check(args.length === 4 && args[0] === '--project-ref' && args[1] === SOURCE && args[2] === '--output',
    `Usage: node --env-file=.env scripts/freeze-v1.cjs --project-ref ${SOURCE} --output supabase/releases/v1`);
  const url = new URL(process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://invalid.invalid');
  check(url.href === `https://${SOURCE}.supabase.co/`, 'Catalog source must be the exact Cubd-dev URL');
  check(process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY, 'Public source key missing');
  const output = path.resolve(args[3]);
  const root = path.resolve('supabase/releases');
  check(output.startsWith(root + path.sep) && !fs.existsSync(output), 'Choose a new release directory under supabase/releases');
  const api = createClient(url.origin, process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  async function read(table) {
    const rows = []; let cursor;
    for (;;) {
      let query = api.from(table).select('*').order('id').limit(500);
      if (cursor) query = query.gt('id', cursor);
      const { data, error } = await query;
      check(!error, `Read-only ${table} export failed (${error?.code || 'unknown'})`);
      check(Array.isArray(data), `Invalid ${table} export`);
      rows.push(...data);
      if (data.length < 500) return rows;
      cursor = data.at(-1).id;
    }
  }
  const [manufacturers, cars] = await Promise.all([read('manufacturers'), read('cars')]);
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  check(manufacturers.every(m => uuid.test(m.id) && typeof m.name === 'string' && typeof m.slug === 'string'), 'Malformed manufacturer');
  const ids = new Set(manufacturers.map(m => m.id));
  check(cars.every(c => uuid.test(c.id) && ids.has(c.manufacturer_id) && typeof c.model === 'string' && Number.isInteger(c.year)), 'Malformed or orphaned car');
  const catalog = JSON.stringify({ manufacturers, cars }, null, 2) + '\n';
  const core = fs.readFileSync(baseline);
  // Explicit columns preserve official catalog IDs and exclude every user table.
  const quote = value => value === null ? 'null' : typeof value === 'number' ? String(value) : `'${String(value).replaceAll("'", "''")}'`;
  const insert = (table, cols, rows) => rows.length ? `insert into public.${table} (${cols.join(',')}) values\n${rows.map(r => `(${cols.map(c => quote(r[c])).join(',')})`).join(',\n')};\n` : '';
  const sql = '-- Frozen official catalog only. Apply after empty, verified V1 schema.\nbegin;\n' +
    insert('manufacturers', ['id', 'name', 'slug', 'created_at'], manufacturers) +
    insert('cars', ['id', 'manufacturer_id', 'model', 'year', 'generation', 'trim', 'created_at'], cars) + 'commit;\n';
  const manifest = { sourceProject: SOURCE, targetProject: TARGET, capturedAt: new Date().toISOString(),
    baselineSource: baseline, baselineSha256: sha256(core), catalogSha256: sha256(catalog), catalogSqlSha256: sha256(sql),
    manufacturers: manufacturers.length, cars: cars.length,
    schemaVerification: 'PENDING: compare current live DEV, including Auth trigger, grants, policies and Storage settings',
    restoreRehearsal: 'PENDING', includesUserContent: false };
  fs.mkdirSync(output, { recursive: true });
  fs.writeFileSync(path.join(output, 'catalog.json'), catalog);
  fs.writeFileSync(path.join(output, 'catalog.sql'), sql);
  fs.writeFileSync(path.join(output, 'v1-candidate.sql'), core);
  fs.writeFileSync(path.join(output, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  console.log(`Frozen DEV catalog: ${manufacturers.length} manufacturers, ${cars.length} cars. Schema verification and restore rehearsal remain pending.`);
}
if (require.main === module) main().catch(error => { console.error(error.message); process.exitCode = 1; });
