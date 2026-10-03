# Production V1 reset

Source: **Cubd-dev `dbehyovkurbuvdccbige`**. Target: **existing Cubd PROD `djuwqfggiavtxvashoil`**. This runbook prepares a clean V1 installation in the existing production project; it does not authorize execution.

**Current gate: not executable.** DEV and PROD must remain unchanged until the V1 freeze is verified and this deployment is reviewed. Social SQL remains local. PROD was inactive during planning and must be resumed during the deployment window. The planning-time live DEV dump failed because Docker was stopped. Starting Docker later and replaying local SQL does not establish live DEV equivalence.

## 1. Freeze DEV before social development

The read-only [freeze script](../scripts/freeze-v1.cjs) captured DEV's official catalog, retaining its UUIDs. The [release manifest](../supabase/releases/v1/manifest.json) records counts and SHA-256 hashes. The [catalog SQL](../supabase/releases/v1/catalog.sql) imports only manufacturers and cars; [v1-candidate.sql](../supabase/releases/v1/v1-candidate.sql) is an immutable copy of [the captured V1 migration](../supabase/migrations/20260928203003_cubd_v1.sql), **not proof of the current live schema**. Do not overwrite this bundle or silently add social files to it. A subsequent approved freeze must use a new release directory.

Before proceeding:

1. Verify the dashboard name/ref is Cubd-dev / `dbehyovkurbuvdccbige`, and record the source project version, region, time and current migration-history rows. Do not rely on the CLI link alone.
2. Obtain a read-only live schema export with PostgreSQL 17-compatible tooling and an explicit source connection. Do not use a linked pull/repair/push or a command that creates/rotates a remote login role while DEV is frozen. Use the read-only [inventory SQL](../supabase/inspect-auth.sql) to compare constraints, indexes, function bodies, grants, RLS, Auth profile trigger and Storage policies against the candidate. Supplement it with migration history, bucket settings and catalog counts/IDs. Account for every difference; freeze a reviewed correction before accepting equivalence.
3. Verify `drive-photos` exists, is public for V1, has a 5 MiB limit and JPEG/PNG/WebP MIME restrictions. Confirm the Auth trigger creates a non-admin profile, username uniqueness is case-insensitive, drives permit repeats, and all six ratings enforce integer 0–10 values.
4. Record hashes of the reviewed baseline, schema export, inventory and catalog bundle in the deployment record. Have a second review of the comparison. Preserve DEV unchanged until the production V1 migration is complete.

Checkpoint A: a verified frozen V1 schema and official catalog, with no follows/friendships/privacy migrations and no DEV accounts, profiles, drives, suggestions or photo files in the import.

## 2. Inventory and back up PROD

Resume **`djuwqfggiavtxvashoil`** in the dashboard, then recheck its name/ref, API host `https://djuwqfggiavtxvashoil.supabase.co`, region, database version and readiness. Do not create a replacement project. Every administrative client/connection must use this explicit target; stop if the ref is the DEV ref or differs from the approved deployment record.

Before maintenance, inventory all Cubd tables, views, functions, triggers, indexes, dependencies, grants, policies, buckets, object paths, Auth user IDs and migration versions. Identify anything shared with other applications. Prepare an explicit `prod-cleanup.sql` from that inventory, an Auth user-ID deletion allowlist, and a Storage bucket/path deletion allowlist. These are deployment-specific reviewed artifacts; there is deliberately no generic destructive script in this repository.

Back up database and Auth records, migration history, Storage **file bytes and metadata**, and project configuration. Include Site URL/callbacks, confirmation/recovery settings, email provider/templates, keys/secrets, API exposure and any integration that might auto-deploy migrations. Store sensitive exports outside Git with restricted access. Check file counts, sizes and hashes; a database dump contains Storage metadata, not the files themselves. Record backup identifiers and the maintenance cutover time.

Rehearse recovery into a disposable environment: restore the relevant database/Auth data with Supabase's supported restore procedure, restore bytes through Storage APIs, restore configuration, and verify real login, journal reads and photo delivery. A vanilla PostgreSQL fixture replay does not prove recovery of Supabase-managed Auth/Storage. Follow the [Supabase restore guide](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore) for managed objects and roles.

Checkpoint B: inventory-specific cleanup reviewed, complete backups verified, and recovery rehearsal recorded. If any prerequisite fails, leave PROD intact.

## 3. Reviewed destructive operation

Enter maintenance and stop app writes and automatic deployments. Take a final consistent backup after writes stop. The reviewer must approve the exact PROD ref, backup/recovery record, cleanup SQL hash, selected Auth IDs and Storage paths. **Execution is a separate authorized deployment step.** Never run fixture/security suites on PROD.

Execute only the reviewed allowlists:

1. Delete selected Storage files through the Storage API and confirm the files no longer exist. Do not delete `storage.objects` rows with SQL.
2. Delete inventoried Cubd dependent content in foreign-key order, including any old relationship edges and favorite references. Review dependencies before deleting accounts.
3. Delete selected Auth users through the Auth administration API. Confirm their identities/sessions and profiles are removed as intended. Do not truncate `auth.users` or reconstruct managed Auth tables manually.
4. Remove only the inventoried Cubd schema objects, functions, Auth trigger and Storage policies needed to install the baseline. Review each dependency; do not use blanket `DROP SCHEMA public CASCADE`, broad table discovery/deletion, or remove Supabase-managed schemas, roles, extensions, API infrastructure or unrelated application objects.
5. Remove/reconfigure only the inventoried Cubd bucket as needed after file deletion. Preserve managed Storage infrastructure.

Checkpoint C: selected app content/accounts/files are gone; unrelated infrastructure is intact. If an unexpected dependency or object appears, stop and reconcile the inventory before continuing.

## 4. Install only frozen V1

Apply the reviewed frozen baseline, then frozen catalog SQL, against the exact PROD connection. Each SQL file is transactional; stop on the first error. Use an explicit file allowlist containing **only** the approved V1 baseline and catalog import. **Do not run a blanket `supabase db push` from this working tree**: it now contains pending social migrations.

Compare installed schema and policy/function/grant definitions to the frozen source. Reconcile `supabase_migrations.schema_migrations` only after equivalence is established: the baseline version is `20260928203003`. Use the supported migration-history repair operation for precisely reviewed versions, against the explicit target, with separate authorization. Retain a before/after history export; neither erase all history nor mark unapplied social versions applied. If an old version was removed with its schema, record the specific correction and reason.

Configure production Site URL, exact HTTPS web callback and `cubd://auth/callback`, email confirmation/recovery and email delivery separately. Provision the intended administrator account after baseline acceptance, through normal Auth and reviewed server-side admin assignment; never copy DEV users or allow a client to set `is_admin`. Disable automatic deployment of local social files throughout this reset.

## 5. Acceptance and recovery

Before reopening PROD, verify:

- Baseline constraints, grants, RLS, Auth trigger/function and Storage configuration match the verified freeze; no friendship/privacy/feed extension is installed.
- Manufacturer/car IDs, counts and content match the catalog manifest exactly. Favorites' referenced IDs will remain stable for later real users.
- Profiles, drives and suggestions are empty before administrator/bootstrap provisioning; selected old accounts and file paths are absent. Record bootstrap exceptions explicitly.
- Migration history describes the schema actually installed. Production client points to PROD, uses only public keys, and is the compatible V1 build from before the social upgrade.
- Auth configuration, network access, backups and monitoring are ready. Run production smoke checks with the approved deployment identity; keep disposable fixture/security writes off PROD.

If acceptance fails, keep maintenance active. Preserve failure logs and the current inventory. Restore the verified database/Auth backup through the rehearsed procedure, restore Storage bytes/configuration, and verify the compatible V1 client before reopening. Do not copy DEV data as a recovery shortcut. Record any writes after the backup; they require explicit reconciliation.

Checkpoint D: reviewed V1 acceptance and recovery readiness recorded. Only then may the separately authorized [social upgrade](Production%20Social%20Upgrade.md) begin in DEV.
