# V1 codebase review

> Authentication update: this review's original findings below predate the login implementation. Home/Profile now read real account data, and signup, confirmation, recovery, logout, and session handling have been added. See [Authentication](Authentication.md) for migrations, configuration, verification, and remaining device/email checks. The complete drive-logging milestone remains unfinished.

## Summary

The repository now has Home and Profile screens backed by shared adapted fake data, validated RPM, and profile summaries, plus a Supabase client foundation. It does not yet meet Gate 4's complete fake-data navigation milestone, or the first end-to-end V1 milestone. Prioritize the database/security evidence and functional core flow before further visual polish.

Scope: local working tree, including the existing uncommitted Home-screen changes. The five app revisions below have been implemented. No hosted database or physical Android/iOS verification was performed. Missing repository evidence does not prove a hosted feature is absent.

## What already aligns

- Expo, React Native, TypeScript, and Supabase match the chosen architecture; no custom backend or premature social/AI implementation was found.
- `src/types/database.ts` describes manufacturers, cars, drives, profiles, and car suggestions. Cars include model, generation, year, and trim; drives include the six ratings, date, review, photo reference, and usage status; profiles include daily/fun favorites.
- `src/lib/rpm.ts:3` correctly averages six valid 0–10 scores equally and rounds to integer RPM. The documented example produces 8,167 RPM. The Home gauge uses 10,000 maximum and 9,000 redline.
- Home searches fake manufacturer/model/year/trim/generation data and displays recent drives, average RPM, and two favorites.
- `src/lib/supabase.ts:20` creates a typed client with AsyncStorage session persistence configured. This is groundwork, not evidence of successful authentication or data access.
- The declared Expo 57, React Native 0.86, and React 19.2.3 versions match the major version pairing in the [required Expo 57 reference](https://docs.expo.dev/versions/v57.0.0/). Full dependency compatibility was not checked.

## Five revisions — implemented

1. **Starter navigation:** removed unused Explore tabs. Added the root Stack and `/profile/[userId]`, with Back (Home fallback for direct links). Home's profile button and See all open the current user's profile.
2. **Calendar dates:** strictly validate YYYY-MM-DD, format in UTC, and show “Unknown date” for invalid calendar values. Dates no longer shift with device timezone.
3. **RPM:** one shared calculator derives fixture/model scores from six finite integer ratings in 0–10. Validation identifies invalid categories and calculation rejects them. Constants are shared. PostgreSQL constraints remain deferred until schema capture.
4. **Home/Profile:** favorites resolve from IDs, with unset/missing-car fallbacks. Both screens share per-user history/statistics. Count distinct cars and average each car's latest drive; order by date driven descending, actual creation time descending, then ID ascending. Home shows three recent drives; Profile uses a virtualized list for all history, including repeats, and handles empty/unknown profiles.
5. **Contracts:** database-shaped fixtures pass through explicit adapters into camelCase models. Generated Supabase types are unchanged. Ownership is owned/borrowed/rented/test_drive/other; suggestions are pending/approved/rejected. Adapters reject unknown statuses. Review and photo remain optional nullable fields.

The current app is still a fake-data prototype; these revisions do not complete the entire Gate 4 flow or prove any live backend gate.
## Missing work and evidence by gate

| Gate | Assessment | Required next evidence/work |
| --- | --- | --- |
| 1 — Product definition | Substantially documented; wording conflicts remain | Reconcile public reviews/photo wording; clarify score increments and required fields. |
| 2 — Database | Types exist; implementation cannot be verified | Add versioned schema/migrations and seed data; verify UUID defaults, Auth user relationships, rating constraints, car identity, and repeat drives. |
| 3 — RLS | Unverified | Check in policies and prove two-account public-read/owner-write behavior. |
| 4 — App skeleton | Home and Profile navigable in code | Add Login, Search, Car, and Log Drive routes and verify the complete fake-data flow on Android/iOS. |
| 5 — Supabase connection | Client configuration only | App reads cars, inserts and reads back a drive, and reads profile/history. |
| 6 — Authentication | Persistence configured only | Sign-up, login, logout, session state handling, reopen persistence, and authenticated drive ownership. |
| 7 — Car search | Fake substring search only | Exact-car selection, real catalog queries, admin-only catalog creation, and missing-car suggestions. |
| 8 — Logging/rating/RPM | Validated calculator and adapted fixtures | Date, six ratings, live derived RPM, review, photo, usage status, validation, and save. |
| 9 — Car page | Absent | Public experiences for the selected car; define aggregate score semantics if displayed. |
| 10 — Profile | Read-only fake-data screen implemented | Connect public profiles/history to Supabase and add favorite selection. |
| 11 — Photos | Nullable path field only | Camera/gallery selection, square image processing, Storage upload, authorized writes, and public display. |
| 12 — Offline | Decision not recorded | Recommend explicitly deferring sync to V2 and giving clear network-error/retry behavior in V1. |
| 13 — Polish | Visual Home/gauge work underway | Finish the functional loop first, then validate RPM explanation, animation, accessibility, loading/error/empty states. |
| 14 — Beta | No evidence available | Test the complete loop with real users on physical Android/iOS phones. |
| 15 — V2 | Correctly deferred | Decide from V1 usage; future-version ideas are not missing V1 deliverables. |

Home search selection, Log a drive, and drive-card detail navigation remain placeholders. Profile and See all now navigate to Profile.

### Database/security evidence to capture first

The local `supabase` folder contains only ignored CLI metadata, with no migrations, policies, seed SQL, or database tests. Generated TypeScript cannot demonstrate RLS, constraints, grants, triggers, or Storage policies.

Export/reconstruct the actual schema into version control and inspect it before assuming Gates 2–3 pass. In particular, prove that users cannot change another user's drive or transfer ownership, that ordinary users cannot create official catalog entries, and that a profile edit cannot set `is_admin` (`src/types/database.ts:203` exposes that field in the generated Update shape). Its presence in TypeScript is not proof of an exploitable policy.

Also verify profile creation after sign-up, favorite foreign keys, allowed suggestion submissions/status changes, and photo ownership on upload/update/delete. Preserve public reads required by V1. Do not add a uniqueness rule that prevents a user reviewing the same car more than once.

## Recommended implementation order

1. Manually verify Home → Profile → Back, See all, long-history scrolling, and unknown-profile handling. The original TypeScript/date bugs are fixed.
2. Capture and verify schema/RLS, including the two-account acceptance check, so Gates 2–3 are reproducible.
3. Complete every Gate 4 screen using consistent fake models and working navigation; prove a fake save appears in car/profile history.
4. Replace fake access with Supabase, then complete authentication and persistent ownership.
5. Finish exact-car search, validated drive creation, public car/profile history, and one-photo Storage flow.
6. Record offline deferral, polish the completed core loop, and run the real-device beta.

## Validation performed after implementation

- `npm test`: all 10 domain tests pass. Covers Toronto/UTC/Tokyo dates, leap/invalid dates, valid and invalid RPM, fixture mapping/status rejection, latest-per-car summaries, timestamp/ID ties, user isolation, missing favorites, empty history, and 150-drive history retention.
- `npm run typecheck`: passes after Expo regenerates the local route declarations. Run Expo once when adding routes so its ignored `.expo/types` cache is current.
- Metro successfully bundled the web client and server renderer. Browser navigation verification did not complete; the user will perform interactive checks.
- No Android device was connected (`adb devices`); iOS simulation is unavailable on this Windows host. Native navigation, Back, See all, long-history scrolling, and unknown-profile UI still need manual verification.
- No live database/RLS, authentication, persistence, or photo-upload verification was performed. Generated types remain unchanged; backend gates remain unverified.
