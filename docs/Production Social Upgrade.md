# Production social upgrade

Source development project: **Cubd-dev `dbehyovkurbuvdccbige`**. Target: **existing Cubd PROD `djuwqfggiavtxvashoil`**. Upgrade PROD **in place**, preserving all content created after the [V1 reset](Production%20V1%20Reset.md). Never replace PROD with another DEV data copy.

**Current gate: local preparation only.** No social migration has been deployed to DEV or PROD. The user requires the frozen V1 production migration to finish before any hosted database change. Initial local migration replay and generated types are implementation evidence, not hosted deployment acceptance. Final index/grant refinements await full replay in the later testing phase. Local Auth/Data/Storage API tests were deferred at the user's request.

## Exact migration allowlist

Apply these files once, in this order, after confirming `20260928203003` is installed and verified:

1. [20260930180000_follow_feed.sql](../supabase/migrations/20260930180000_follow_feed.sql) — existing independent follow edges and the prepared feed interface.
2. [20261001110000_friendships.sql](../supabase/migrations/20261001110000_friendships.sql) — unordered unique pair, participant reads, explicit request/accept/decline/cancel/remove RPCs.
3. [20261001111000_journal_privacy.sql](../supabase/migrations/20261001111000_journal_privacy.sql) — Public defaults, owner privacy setting, authenticated owner/public/Family access and public-only new follows.
4. [20261001112000_social_interfaces.sql](../supabase/migrations/20261001112000_social_interfaces.sql) — minimal directory, bounded Family/Community feeds, paged connections and incoming-request counts.
5. [20261001113000_public_car_queries.sql](../supabase/migrations/20261001113000_public_car_queries.sql) — public-only review pagination and per-driver latest-drive aggregate.
6. [20261001114000_protected_drive_photos.sql](../supabase/migrations/20261001114000_protected_drive_photos.sql) — private bucket and authorized reads of referenced photos, retaining bucket/object IDs and owner management policies. Enable owner visibility updates in this same transaction so an intermediate schema cannot make journals Family-only while photos remain public.

Do not rewrite applied migration files or recapture them under new versions. Verify file hashes and installed definitions before marking a version applied. The old Following RPC remains bounded and subject to the new RLS; the compatible app uses the new Family/Community RPCs.

## 1. Readiness and DEV verification

After V1 PROD acceptance and specific authorization, verify the DEV name/ref before any dashboard write. Follow the [README workflow](../README.md#dashboard-first-dev-workflow). Apply only the allowlisted migration content, and preserve/reconcile the precise applied versions rather than replaying already installed dashboard changes.

Use a disposable Supabase environment first, then specifically authorized DEV fixtures. Run the core SQL suites before the upgrade and after it, plus [social-privacy.sql](../supabase/tests/social-privacy.sql). Run the prepared follow suite after follows and after privacy. The core baseline checks still cover rating/date/ownership/username/history/admin contracts; their anonymous-access expectations explicitly differ once journal privacy is installed.

The [local API harness](../scripts/test-social-local.cjs) rejects hosted URLs. It covers real Auth/Data/Storage requests with disposable owner, friend, follower, unrelated and anonymous sessions, and deletes its own records/files through supported APIs. A separately reviewed DEV harness must use an explicit DEV target and approved fixtures; do not relax the local guard to point it at PROD.

Required evidence includes:

- Duplicate/crossed requests, sender/recipient permissions, forged acceptance, direct state-write rejection, cancel/decline/remove, participant-only graph reads and independent follows.
- Pending requests and follows never grant private access. Locked directory returns only identity, visibility and access status, with no favorites/statistics.
- Public ↔ Family-only affects existing drives/photos/favorites/stats; removal revokes access. Community excludes accepted Family and private follows. Family includes both public and private accepted friends.
- Public car reviews/counts/RPM exclude private journals even for owners/friends. Latest-drive ordering and rounded RPM match the core contracts; 10/20 paging and tied timestamps remain stable.
- Private bucket denies old public URLs and anonymous downloads. Current-session image requests work on web with the deployed origin's CORS headers and on Android/iOS. Owner upload-before-save, replacement/deletion, failed/uncertain save cleanup and duplicate-save protection still work.
- Logout/account switch, focus/foreground permission revalidation, retries and lost responses clear stale private content. No persistent image cache, signed/public fallback or private photo prefetch.

Regenerate [database.ts](../src/types/database.ts) from the verified upgraded schema, using the installed CLI; review the diff and record source ref, migration list, CLI/PostgreSQL version and generation time/hash. The current contracts were generated from the local replay; they are not evidence that DEV is upgraded.

Run TypeScript, regression tests and Android/iOS/web exports. Check photo/no-photo posts, long car identities, 320px layouts, large text, screen readers, keyboard/safe areas, and RPM 0/9,000/10,000 on devices. Bundles alone do not establish native interaction acceptance. Record tooling/device limits rather than marking those checks passed.

Checkpoint A: DEV/disposable API and device evidence accepted; exact migrations and compatible app build reviewed.

## 2. PROD inventory and controlled deployment

Confirm dashboard target **`djuwqfggiavtxvashoil`**, API host `https://djuwqfggiavtxvashoil.supabase.co`, and completed V1 acceptance. Check the explicit administrative URL/ref and CLI link before each target-sensitive operation. Inventory migration history and current definitions; stop on drift, a partial prior upgrade, or an unexpected installed version.

Record catalog IDs/counts and user/content counts, drive IDs and photo references, current relationships if any, bucket/object counts and configuration. Back up database/Auth, Storage file bytes, settings and migration history, and verify the rehearsed recovery procedure. Preserve all real post-reset content. Review migration locks/index builds against expected traffic and available deployment time; replay alone is not a large-database load test.

Enter maintenance and stop app writes/automatic deployments. Apply exactly the six allowlisted migrations through the reviewed target-specific process; stop on any error and record which transactions committed. Keep maintenance active until the bucket is private and all access restrictions are installed. Do not release Family-only controls against an intermediate schema. Refresh the Data API schema cache and compare actual function signatures/grants/policies and migration records with the allowlist.

Verify on PROD through read-only schema/configuration and approved smoke checks, with fixture/security tests kept off PROD:

- All existing profiles default Public; existing catalog/content IDs, relationships, drive dates/ratings/photo references and counts are preserved.
- `friendships` has RLS and no authenticated direct mutation grants. Journal reads/functions require authenticated authorized access; helpers have fixed search paths and narrow grants.
- Directory and feed signatures match generated contracts, queries are bounded, indexes exist, and public-car queries explicitly filter public journals.
- `drive-photos` is private; MIME/size limits and existing object references are intact. Authenticated image delivery/CORS works and old public URLs fail. Review any external cache/CDN behavior; already downloaded files cannot be recalled.
- Production Auth callbacks/email confirmation/recovery/SMTP, public client keys, web origin and native permission copy are correct. Server secrets remain server-side.
- History records list exactly the installed versions. If dashboard SQL was already applied, repair only those verified version records; do not push the same schema twice.

Only after these checks release the reviewed compatible social client. Observe failures through the deployment monitoring process and complete approved smoke checks before ending maintenance.

Checkpoint B: compatible client and protected backend accepted with content-integrity evidence.

## 3. Privacy-preserving rollback

If privacy or photo verification fails, keep maintenance active or disable affected social functionality and distribution. Use the compatible client/build with affected features disabled while fixing forward. A legacy V1 client using public photo URLs is not a safe fallback.

**Keep the bucket private, authenticated journal policies and anonymous restrictions active.** Do not revert privacy migrations, switch the bucket back to public, expose full profiles to solve directory errors, or delete friendship/visibility data. Preserve independent follow edges and all new content. Reconcile partially applied migration history against real schema, then apply reviewed forward repairs. Revalidate owner/friend/follower/anonymous access before reenabling features.

If restoring data is unavoidable, use the rehearsed backup and explicitly reconcile post-backup content while retaining the stricter access rules. Schema rollback alone must never make Family-only journals public.

Checkpoint C: forward repair and privacy acceptance recorded. Hosted deployment, live API verification, native interaction checks and full backup/Auth/Storage recovery rehearsal remain separate acceptance work.
