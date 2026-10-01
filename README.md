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

Authentication, Home/Profile history, and the new drive form use Supabase. Home opens real catalog search in the drive form; the form saves a drive and optionally uploads one square photo. Web save and photo read-back passed on DEV; Android/iOS acceptance remains open.

## Authentication setup

Keep email confirmation enabled and use standard Supabase confirmation/recovery emails. The default email provider is limited to initial team testing; configure custom SMTP before general-user signup.

`supabase/config.toml` declares the development Site URL (`http://localhost:8082`) and allowed callbacks: `cubd://auth/callback` for native builds, and `/auth/callback` on localhost/127.0.0.1 ports 8081/8082 for web. Add the exact deployed HTTPS callback and Site URL before web deployment. Native callback acceptance requires development builds, not Expo Go.

## Database

The single active V1 schema record is [20260928203003_cubd_v1.sql](supabase/migrations/20260928203003_cubd_v1.sql). It includes the application tables, constraints, functions, grants, RLS, Auth profile trigger, and `drive-photos` Storage bucket and policies. Earlier migration files, the baseline candidate, and inspection snapshots are available in Git history. Do not apply those historical setups or run `db reset --linked` against DEV.

### Dashboard-first DEV workflow

DEV is project `dbehyovkurbuvdccbige`. The CLI link is local and ignored by Git, so check `supabase/.temp/project-ref` before using a linked command. A dashboard change, migration-history update, or live test write needs authorization for that specific DEV action. Never use these commands on production.

1. Make the approved schema change in the DEV dashboard. Check affected columns, foreign keys, constraints, grants, RLS, functions, and Storage policies there. Use `supabase/inspect-auth.sql` for a read-only catalog inventory when needed. SQL Editor catalog results alone do not prove client access; use the relevant two-user API test for security changes.
2. After the target schema is verified, capture it with `npx --no-install supabase db pull --linked --project-ref dbehyovkurbuvdccbige descriptive_name`. Docker builds a local shadow; migration-mode pull writes local SQL and may mark its version applied in DEV history. Review that effect before running it, then review the generated SQL. In particular, check Auth triggers and `storage.objects` policies, and add any omitted Storage bucket row/settings to the versioned migration.
3. Keep the reviewed migration as the only new schema record for that change. Replay it in a fresh local or disposable Supabase project when the change warrants it. Dashboard edits are already live in DEV, so do not use `db push` to deploy the same change.
4. Regenerate `src/types/database.ts` from the verified DEV project with `npx --no-install supabase gen types typescript --project-id dbehyovkurbuvdccbige --schema public`; save the output as UTF-8 and review the diff. Types do not prove constraints or RLS.

The V1 migration was captured from DEV, curated, and replayed in Docker. DEV SQL, two-user Storage and Data API checks, and a web app save with photo read-back passed. Generated types match DEV. Android/iOS photo and session acceptance remains open in the [V1 Development Gates](docs/V1%20Development%20Gates.md). Dashboard Auth settings, callbacks, secrets, and email delivery are configured separately from SQL.

`supabase/tests/*.sql` contain transactional assertions ending in `rollback;`. They write temporary fixture rows while running, so use only in a disposable project or after specific DEV test authorization. `supabase/sample-data.sql` is optional manual demo data for a disposable project, never an automatic migration or production seed.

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

For the missing-car flow, run `node --env-file=.env scripts/test-suggestion-live.cjs --project-ref dbehyovkurbuvdccbige` against the same DEV test accounts. It submits a unique suggestion with a normal user session, checks pending status and access isolation, then removes only its test rows with the test admin key. This verifies the Data API, not the app screen on a device.

For favorites, run `node --env-file=.env scripts/test-favorites-live.cjs --project-ref dbehyovkurbuvdccbige` after approval for DEV test writes. It uses the same two ordinary accounts and public key, checks each slot, same-car selection, clearing, fresh-session/public reads and rejected anonymous/cross-user/admin/invalid-car writes, then restores the original favorite IDs. It needs no admin key, creates no records, and leaves profile update timestamps changed. Run it without simultaneous edits to these test accounts. Native picker and Home refresh still need device acceptance.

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
