# Cubd

Cubd is a mobile app for logging cars driven, rating the experience, and keeping a personal driving history. Built with React Native, Expo 57, TypeScript, and Supabase (PostgreSQL, Auth, Storage). Android and iOS are the target platforms; web supports development.

## Project docs

- [V1 Development Gates](docs/V1%20Development%20Gates.md): current decisions, roadmap, acceptance criteria, and remaining work.
- [V1 Answers](docs/V1%20Answers.md): original product intent; the Gates take precedence when they differ.
- [Future Versions](docs/Future%20Versions.md): ideas to keep for later.
- [AGENTS.md](AGENTS.md): coding-agent working conventions.

Keep durable decisions in the V1 docs and setup instructions here. Do not create separate reports for individual tasks or duplicate progress logs.

## Run locally

Install dependencies with `npm install`. Create an untracked `.env`:

```dotenv
EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=YOUR_PUBLISHABLE_OR_ANON_KEY
```

Use a publishable or legacy anon key, never a secret/service-role key. Restart Expo after changing environment variables.

```sh
npm start
# Web development:
npx expo start --web --port 8082
```

Routes live in `src/app`, shared UI in `src/components`, data/domain helpers in `src/lib`, and generated database types in `src/types/database.ts`.

Authentication, Home/Profile history, and the new drive form use Supabase. Home opens real catalog search in the drive form; the form saves a drive and optionally uploads one square photo. Live app write/read-back and Android/iOS acceptance still need verification.

## Authentication setup

Keep email confirmation enabled and use standard Supabase confirmation/recovery emails. The HTML files in `supabase/templates` are inactive. The default email provider is limited to initial team testing; configure custom SMTP before general-user signup.

`supabase/config.toml` declares the development Site URL (`http://localhost:8082`) and allowed callbacks: `cubd://auth/callback` for native builds, and `/auth/callback` on localhost/127.0.0.1 ports 8081/8082 for web. Add the exact deployed HTTPS callback and Site URL before web deployment. Native callback acceptance requires development builds, not Expo Go.

## Database

App development uses Supabase Cloud without a local database. Docker Desktop is running and has already built the local shadow database for a read-only DEV schema diff. The later `db pull` capture also uses Docker.

### Dashboard-first DEV workflow

DEV is project `dbehyovkurbuvdccbige` (`https://dbehyovkurbuvdccbige.supabase.co`). The repository's Supabase CLI link was changed from the unrelated `djuwqfggiavtxvashoil` project to this DEV ref and checked in `supabase/.temp/project-ref`. Always check that ref before a linked command. Do not run `baseline.sql` against an existing project or touch production. Schema inspection and type generation read DEV; dashboard edits, `db pull` migration-history updates, test fixtures, and migration repair are remote writes and need explicit approval for the named DEV action.

The user-provided 2026-09-28 DEV inventory matched the candidate's application objects except for the then-missing `drives_photo_owner_path` check; a separate count found two drives and no photo references. After the user added it, a read-only DEV catalog query confirmed the expected definition and `convalidated = true`. The earlier inventory found no migration-history table. Current application tables have restricted grants, but DEV's `postgres` default privileges would grant maintenance/structure-related rights to client roles on future tables. Every new dashboard table needs explicit grant and RLS review; changing those defaults is a separate DEV decision.

The user reported PASS from all four DEV SQL assertion files. They execute fixture DML inside transactions and end with `rollback;`; running the entire files neither applies migrations nor leaves those fixtures. The DEV Storage API suite passed with two ordinary users, including cleanup. The first Data API run stopped at owner insert without exposing the server error, so its exact failure cause was not confirmed. The earlier grant inventory lacked `authenticated` `INSERT` on `drives.id`; the app and check supply that UUID for stable retries. A subsequent user-run Data API check passed owner insert, public reads, cross-user and anonymous protections, admin protection, owner update, and cleanup. A read-only DEV grant check then returned the expected `true, false, false, false`: signed-in users can insert `drives.id` but cannot update it, anonymous users cannot insert it, and signed-in users have no whole-table insert grant. Keep the app-generated UUID. The local candidate and revised SQL permission check require that narrow grant; the revised SQL file has not been rerun on DEV. A user then saved a GR86 drive with a photo through the web app; independent signed-out DEV reads found one drive with a valid owner-folder reference and downloaded its 148,450-byte JPEG. The user confirmed the photo still displayed after reloading the profile. Native behavior remains unverified.

For that read-only DEV check, the expected booleans are `true, false, false, false`:

```sql
select
  has_column_privilege('authenticated', 'public.drives', 'id', 'INSERT') as owner_role_can_insert_id,
  has_column_privilege('authenticated', 'public.drives', 'id', 'UPDATE') as owner_role_can_update_id,
  has_column_privilege('anon', 'public.drives', 'id', 'INSERT') as anon_can_insert_id,
  exists (
    select 1 from information_schema.table_privileges
    where table_schema = 'public' and table_name = 'drives'
      and grantee = 'authenticated' and privilege_type = 'INSERT'
  ) as authenticated_has_whole_table_insert;
```

1. In the DEV dashboard SQL Editor, run `supabase/inspect-auth.sql` as a read-only inventory. If it reports a migration-history table, run the separate read-only history query in that file. Compare tables/columns, foreign keys, checks, indexes, RLS and grants, functions/triggers, migration history, and `storage.objects` policies with the V1 Gates, `baseline.sql`, and the six old migrations. Check bucket settings in the inventory and Auth URL/email settings separately. Do not share function definitions before checking for embedded secrets. Record mismatches in the Gates; verify existing data compatibility before changing constraints.
2. Decide and review the exact DEV dashboard SQL/policy changes needed to reach the V1 target. Obtain approval for each specific DEV write, then apply in the dashboard and rerun the read-only inventory. Verify actual role behavior with anonymous access and two ordinary accounts, including cross-user edits/deletes, ownership transfer, admin escalation, and Storage API upload/replacement/delete. SQL Editor runs as `postgres` and its catalog inspection alone does not prove client RLS or Storage behavior.
3. **After** the target schema and migration history are verified, reconcile local history with that DEV state. The desired single reproducible schema record is the reviewed, versioned migration sequence captured from DEV, including Auth triggers and Storage policies. The six older migrations have been removed from the active local folder and remain recoverable in Git; `baseline.sql` remains a historical candidate outside migrations. Do not run both the old chain and `baseline.sql` as setups.
4. Docker-backed `db diff --from migrations --to linked` produced a local, ignored SQL preview of DEV after the old chain was retired. It shows the five application tables, foreign keys, checks, indexes, RLS, functions/triggers, grants, and four `storage.objects` photo policies. It also includes platform-level default privilege statements and the `ensure_rls` event trigger; review these against a fresh Supabase project's defaults before keeping them in the final migration. The diff omits the `drive-photos` bucket row. `migration list --linked` showed no remote versions and no active local versions after the six old files were retired.
5. For a separately approved capture, first verify the CLI link still names DEV, then run `npx --no-install supabase db pull --linked --project-ref dbehyovkurbuvdccbige cubd_v1`. **Migration-mode `db pull` writes local migration files and may record the generated version in DEV migration history.** Treat that history update as a DEV write requiring its own explicit authorization before running a command that can accept the prompt. Review generated SQL before accepting any history update. Confirm `migration list` is aligned. [Supabase's pull workflow](https://supabase.com/docs/guides/local-development/cli-workflows) describes this history update.
6. A schema pull may omit Storage bucket **rows**. Explicitly record and verify the `drive-photos` bucket's public flag, 5 MiB limit, and JPEG/PNG/WebP types in the versioned setup SQL; separately confirm the pulled `storage.objects` policies and the `auth.users` profile trigger are present. If the CLI reports `auth` or `storage` excluded, use the documented follow-up pull for those schemas and review it. Reproduce the sequence on a fresh disposable project before treating it as a setup. Dashboard Auth settings, secrets, and email delivery remain separate from SQL.
7. Generate `src/types/database.ts` from **that verified DEV project** with `npx --no-install supabase gen types typescript --project-id dbehyovkurbuvdccbige --schema public`. Review the generated diff and save it as UTF-8. The current DEV generation was byte-for-byte identical to the existing file; repeat the comparison after the approved migration capture or any schema change. Types reflect schema shape; they cannot prove constraints, RLS, or live app behavior. For subsequent dashboard edits, verify the change in DEV, capture/review it with `db pull`, verify migration history and bucket configuration, then regenerate types if the contract changed. Never use `db push` as the default dashboard-first deployment path.

The DEV SQL, Storage API, and Data API checks above passed by user report, and the narrow `drives.id` grant was confirmed by a read-only catalog query. The web app created a drive with a photo that signed-out DEV API calls read back and that remained visible after a profile reload. Later verify Android/iOS cropping, upload, display, and retry after network failure. These live checks remain separate from the local TypeScript and Node tests.

`supabase/baseline.sql` is the consolidated **candidate**, for an empty application schema on a disposable Supabase Cloud project. It includes all five tables, 0–10 rating constraints, an owner-folder constraint on drive photo references, Auth/timestamp triggers, history RPCs, explicit grants, RLS, and photo bucket policies. DEV's owner-folder constraint was separately confirmed present and validated; the candidate as a whole has not been applied there. This file is not deployed, is not an upgrade script, and must not run against the existing project. It deliberately fails on existing objects instead of silently accepting a different schema.

The candidate stays outside `migrations/`. The six superseded migrations are retained in Git history and no longer active locally; do not apply both the old chain and the candidate. At the separately approved cutover, capture the verified DEV state as the initial migration record and reconcile hosted migration history to that exact record. Do not mark the candidate applied to a database that still has the old permissions/schema.

### Historical candidate verification (disposable hosted project only; requires approval)

1. Create a disposable Supabase project without connecting GitHub or relinking this repository. Keep the current application's URL and keys unchanged.
2. In that project's SQL Editor, run the complete `supabase/baseline.sql` as postgres. This creates application objects and a bucket; it does not create Auth accounts or configure Auth URLs/email settings.
3. Run `supabase/tests/database-baseline.sql`, `account-auth.sql`, `profile-history.sql`, then `permissions.sql` individually. Each performs writes and rolls back. Each must report PASS without errors. If a run errors, run `rollback;` before continuing. Do not run `tests/fixtures/platform.sql` on Supabase: it only supplies stand-ins for isolated vanilla PostgreSQL tests.
4. Check actual Auth signup/confirmation with two test accounts, and actual Storage API upload, public download, replacement, cross-user rejection, deletion, MIME and 5 MiB enforcement. The SQL permission suite does not mutate Storage objects: Supabase blocks direct deletion, and object operations must use the Storage API. SQL checks cannot prove these API flows. The new form's square cropping still needs a native device check; photo cleanup on drive/account deletion still requires application implementation.
5. After signup, replace `YOUR_CUBD_USERNAME` in `sample-data.sql` for the disposable account and run it twice. Expect the same two sample drives, favorites, and one suggestion after each run. This script neither recreates accounts nor uploads photos. It is manual demo data, not an automatic migration/seed.
6. Inspect candidate schema differences; generate application types from the verified DEV schema in the dashboard-first workflow above. Never hand-edit generated types to conceal a mismatch.
7. Run the application checks below and native acceptance checks in the Development Gates. Review actual test results before cutover approval.

User-reported disposable Cloud verification of the earlier candidate: baseline creation, database-baseline, account-auth, profile-history, corrected application permissions, repeatable sample data, and the Storage API ownership/upload/replace/delete suite passed. On DEV, the photo-path constraint was confirmed validated and its SQL assertion passed; Storage and Data API suites also passed. Explicit-project type generation from DEV succeeded and exactly matched `src/types/database.ts`, so that file needed no edit. A web app save with a photo passed signed-out database and Storage read-back; native acceptance remains open. Docker is ready and a read-only diff preview completed; the migration pull remains unapproved.

### Test accounts and Storage APIs (DEV only)

These two scripts target an explicit hosted DEV project; they do not read the CLI link or Expo client variables. They read only `SUPABASE_TEST_*` variables from the env file passed to Node. No migration or database reconnection is required. Use Node 22 or newer. For a fresh setup, create the ignored `.env.supabase-test` in the repository root, using keys from that same DEV project's API settings:

```dotenv
SUPABASE_TEST_URL=https://YOUR_DEV_PROJECT_REF.supabase.co
SUPABASE_TEST_PUBLIC_KEY=YOUR_DEV_PUBLISHABLE_OR_ANON_KEY
SUPABASE_TEST_ADMIN_KEY=YOUR_DEV_SECRET_OR_SERVICE_ROLE_KEY
```

Never put the admin key in an `EXPO_PUBLIC_*` variable. Replace `YOUR_DEV_PROJECT_REF` below with the DEV reference (the URL's subdomain). The explicit reference must match the configured URL; the scripts cannot determine whether a project is production, so check the dashboard project name yourself.

```sh
node --env-file=.env.supabase-test scripts/create-storage-test-users.cjs --project-ref YOUR_DEV_PROJECT_REF
node --env-file=.env.supabase-test scripts/test-storage-live.cjs --project-ref YOUR_DEV_PROJECT_REF
```

The first command creates two confirmed, non-admin Auth users with unique `@example.invalid` emails and required username metadata, then verifies login and profiles. It sends no email and leaves global email confirmation enabled. Credentials are saved locally in ignored `supabase/.temp/storage-test-users.json`; this contains plaintext test passwords, so do not share or commit it. Accounts remain available for repeated tests. An existing credentials file is never overwritten; if creation partially fails, inspect its usernames/emails in DEV Auth before retrying. Do not delete the file until any partially created accounts are accounted for. An uncertain API response may have created a user even if no ID was returned.

The second command uses the public key and ordinary sessions only (the admin key can be removed from the env file after provisioning). It checks owner uploads, public download, replacement, cross-user upload/update/upsert/delete rejection, anonymous upload rejection, MIME/size restrictions, and owner deletion. Rejected deletion is verified by reading the unchanged file as its owner, since an empty successful response alone proves nothing. It removes only unique image paths generated by that run, including on failure; failed cleanup prints exact paths for manual inspection. It retains test accounts. Neither command changes migrations or schema, but both perform DEV writes; the second also deletes its own test objects through the Storage API.

Return the console PASS/failure output, never the env or credentials file. These scripts do not prove email delivery, app photo UI, native behavior, or automatic photo cleanup when a drive/account is deleted.

### Data API access check (DEV only)

`scripts/test-drive-access-live.cjs` uses the same saved two ordinary test accounts and public key. It requires the explicit DEV project ref, selects a registered car, creates one uniquely identified drive, checks public reads, owner edits, rejected cross-user edits/deletes, impersonation, ownership transfer, foreign photo paths, and admin escalation, then deletes only that drive and verifies cleanup. It does not use the admin key, create accounts, or read the CLI link. Run it only after approval for these DEV writes:

```sh
node --env-file=.env.supabase-test scripts/test-drive-access-live.cjs --project-ref dbehyovkurbuvdccbige
```

If the test variables are already in the local `.env`, use `--env-file=.env` instead; do not print that file or the saved credentials. A failed cleanup reports the exact test drive ID for inspection. This test does not verify real email delivery, native app session persistence, or the app's photo upload/read-back.

### Future schema changes (after cutover)

Author and verify the change in the DEV dashboard after approval, then capture the change as a reviewed migration with `db pull` as described above. Confirm whether GitHub integration deploys migrations before enabling it; a second deployment mechanism must not replay dashboard changes. Promote to any other environment only through a separate reviewed plan and authorization.

Keep applied migrations stable. Auth email settings, deployed callback URLs, and secrets are configured separately; SQL is not a full backup of a Supabase project. `inspect-auth.sql` is a read-only inventory for comparison, not a reconstruction script.

## Checks

```sh
npm run typecheck
npm test
```

ESLint is not configured. SQL regression tests are in `supabase/tests/*.sql`; run them individually in a disposable hosted project or in DEV after explicit test-write approval. They roll back their fixture records. Never run them on production.

The opt-in `node scripts/test-auth-live.cjs --linked` checks Auth/Data APIs with disposable accounts and cleans them up. It does not send emails. Real inbox delivery, native callbacks/session persistence, mobile interaction, and photo uploads still require acceptance testing in the V1 gates.
