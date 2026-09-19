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

Authentication and Home/Profile history use Supabase. Catalog search still uses marked demo data; the complete search → log → save flow is unfinished.

## Authentication setup

Keep email confirmation enabled and use standard Supabase confirmation/recovery emails. The HTML files in `supabase/templates` are inactive. The default email provider is limited to initial team testing; configure custom SMTP before general-user signup.

`supabase/config.toml` declares the development Site URL (`http://localhost:8082`) and allowed callbacks: `cubd://auth/callback` for native builds, and `/auth/callback` on localhost/127.0.0.1 ports 8081/8082 for web. Add the exact deployed HTTPS callback and Site URL before web deployment. Native callback acceptance requires development builds, not Expo Go.

## Database

`supabase/migrations` is the ordered source for rebuilding the application schema on a new Supabase database. Supabase supplies Auth/Storage infrastructure. Apply the complete chain; `sample-data.sql` is optional demo data.

The initial baseline reconstructs the pre-existing schema. Auth and history changes have been applied to the linked project; the new baseline and drive-contract migration have not been reconciled/deployed there. Do not execute the initial CREATE statements against existing tables or reset the hosted database. Compare the actual schema and migration history first, record the matching baseline as applied, then preview pending changes.

Keep applied migrations stable. Merge unpublished changes before deployment where practical. A deliberate squash of applied history also requires reconciling the linked migration history and retaining bucket inserts and other data statements. See [Supabase migration squash](https://supabase.com/docs/reference/cli/supabase-migration-squash).

For a disposable local Supabase stack with Docker:

```sh
npx --no-install supabase start
npx --no-install supabase db reset --local --no-seed
```

Reset removes that local stack's data. The SQL chain has been replayed on isolated PostgreSQL with minimal platform fixtures; a full Supabase reset and Storage API verification remain outstanding. `supabase/tests/fixtures/platform.sql` is only for a new disposable vanilla PostgreSQL cluster, never an existing Supabase database. Remove disposable databases after verification.

The schema JSON files record inspected definitions used to reconstruct the baseline, not application data. Keep them until hosted-baseline reconciliation is complete.

## Checks

```sh
npm run typecheck
npm test
```

ESLint is not configured. SQL regression tests are in `supabase/tests/*.sql`; run them with `psql -X -v ON_ERROR_STOP=1 -f <test-file>` against the test database. They roll back their fixture records. Apply all migrations first.

The opt-in `node scripts/test-auth-live.cjs --linked` checks Auth/Data APIs with disposable accounts and cleans them up. It does not send emails. Real inbox delivery, native callbacks/session persistence, mobile interaction, and photo uploads still require acceptance testing in the V1 gates.
