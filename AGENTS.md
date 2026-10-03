# Cubd — shared project instructions

This file is the shared baseline for agent work throughout this repository. Keep it concise, accurate, and aligned with the product docs; keep one source of guidance.

## Start every task

1. Read this file and any more specific `AGENTS.md` in the directories being changed.
2. Read the relevant product docs before making product, architecture, or design changes:
   - [V1 Development Gates](docs/V1%20Development%20Gates.md): implementation roadmap, decisions, and acceptance criteria.
   - [V1 Answers](docs/V1%20Answers.md): original product intent and questions.
   - [Future Versions](docs/Future%20Versions.md): deferred ideas, not V1 requirements.
3. Inspect the relevant implementation, tests, package scripts, and working-tree changes. Preserve unrelated work.
4. **Expo HAS CHANGED:** read the exact [Expo SDK 57 documentation](https://docs.expo.dev/versions/v57.0.0/) before writing any code, including the relevant API pages. Do not rely on remembered APIs from older SDKs.

Explicit user decisions take precedence over this baseline. Use the Development Gates for the consolidated V1 plan where the older Answers document conflicts with it. If a consequential decision remains unresolved, identify it and clarify before implementing behavior that depends on it; continue independent work.

## Product and design decisions from the docs

- **Purpose:** log cars driven, rate the experience, and retain a personal history.
- **Core loop:** create account → search → select exact car → rate → calculate RPM → write review → attach photo → save → see the drive on the public car page and profile.
- A drive represents the user's overall feeling about a car. Allow repeated drives for the same user/car; do not impose a uniqueness rule that prevents them.
- Car identity is **manufacturer → model → generation/year → trim**, representing a stock car. Modifications belong in notes rather than silently changing catalog identity.
- Admins create official catalog entries; users can suggest missing cars.
- Every car uses six equally weighted categories: **Handling, Power, Sound, Comfort, Looks, Fuel economy**.
- RPM is derived, never entered manually. The scale ends at **10,000 RPM**, with **9,000 RPM redline**. Vehicle-specific and personalized weighting are deferred.
- A drive supports car, date driven, six ratings, written review, one photo, ownership/usage status, and derived RPM.
- Public profiles contain cars driven, average RPM, recent drives, and two favorite slots: **one daily, one fun**.
- The frozen V1 baseline has public journals. The requested social release adds account-wide Public/Family-only visibility for drives, photos, favorites and statistics. Require authenticated owner/public/accepted-Family access; discover locked journals through the minimal directory. Public car reviews/counts/RPM include public journals only. Reading never grants editing rights.
- Use one optional square photo, stored as a bucket/object reference. The social release makes the bucket private, uses current-session image requests without persistent caching/public fallback, and clears/revalidates content on account changes and screen focus.
- V1 requires login before browsing, using email/password and mandatory email confirmation. Include password recovery, persistent sessions, and logout. Use standard Supabase emails with native/web callback handling; do not disable confirmation to work around delivery limits.
- Usernames preserve uppercase/lowercase spelling and accept 3–30 letters, digits, or underscores. Uniqueness is case-insensitive, so `Jules` and `jules` cannot belong to different accounts.
- Android and iOS are the target platforms. Web is useful for development, but does not establish native acceptance.
- Offline logging/sync is outside the V1 critical path. Gate 12 still requires an explicit implementation decision; do not silently add a sync system. Give users clear network failures and retry behavior.
- Family is the default feed of accepted friends; Community contains public journals followed independently, excluding accepted Family. Friendship requires explicit request/acceptance; pending requests and follows never grant private access. Preserve follows through privacy changes/removal. Likes, comments, blocking, push/realtime, per-drive visibility, AI, recommendations, telemetry, advanced weighting, expanded ownership and events remain deferred.

## Visual and interaction baseline

- Make the RPM/tachometer a distinctive part of the experience. Explain that RPM summarizes the six ratings, and display the numeric result as well as the gauge.
- Prioritize fast exact-car selection, straightforward logging, and readable history. Complete the functional flow before extensive visual polish.
- The accepted social design uses charcoal surfaces, off-white text, coral accents, open separators, and bundled licensed Barlow Condensed Bold for car headings/RPM. Keep manufacturer/model dominant, with generation/year/trim below and a smaller author row.
- When extending existing screens, reuse the established components, theme hooks, and tokens in `src/constants/theme.ts`. Centralize new reusable visual values instead of scattering competing styles.
- Follow mobile accessibility practice: meaningful labels and roles, readable contrast, comfortable touch targets, scalable text, and understandable focus order. Do not convey ratings/errors through color alone. Respect reduced-motion preferences.
- Handle safe areas, keyboards, small screens, and platform navigation. Provide loading, empty, error, success, and unavailable-data states for affected flows. Preserve form input on recoverable failures and prevent duplicate submissions.
- Use virtualized lists for growing history/results; keep animations and image handling responsive on phones.

## Engineering standards

These are project engineering conventions, distinct from product choices above.

- Keep the chosen architecture: **React Native + Expo + TypeScript → Supabase → PostgreSQL, Auth, Storage**. V1 does not need a custom FastAPI backend.
- Treat `package.json` and the lockfile as the installed-version authority. Use SDK-compatible dependencies and `npx expo install` for Expo/native packages. Avoid unsolicited framework upgrades or new libraries when the existing stack suffices.
- Keep TypeScript strict. Avoid `any`, unchecked casts, and suppressed errors as shortcuts. Validate external inputs at runtime; static types alone do not validate network data.
- Keep route screens in `src/app`, reusable UI in `src/components`, hooks in `src/hooks`, domain/data helpers in `src/lib`, contracts in `src/types`, and fixtures in `src/data`.
- Keep calculations and data transformations separate from rendering. Reuse shared helpers rather than duplicating RPM, date, or profile logic across screens.
- Use explicit adapters between database snake_case records and application camelCase models. Regenerate `src/types/database.ts` from the verified schema rather than hand-editing generated contracts.
- Prefer small, focused changes and clear names. Match surrounding style. Introduce abstractions when they serve real reuse; avoid speculative layers and unrelated rewrites.
- Handle asynchronous failures explicitly and clean up subscriptions/effects. Do not report successful saves before persistence succeeds.
- Keep fake data clearly identified. A working fixture screen or typed Supabase client is not evidence of a functioning backend.

## Existing implementation contracts to preserve

The following are current code/review conventions, not proof that all product questions are settled. Change them deliberately with matching docs and tests when required.

- Ratings are finite integers from 0 through 10; the gauge still spans 0–10,000 RPM and the minimum valid drive score is 0 RPM. `src/lib/rpm.ts` derives `Math.round((sum / 6) * 1000)`; the documented 8/9/10/7/9/6 example yields **8,167 RPM**. Reuse shared validation and scale constants.
- Treat `date_driven` as a calendar date (`YYYY-MM-DD`), validate actual calendar values, and avoid timezone shifts. Keep it distinct from creation timestamps.
- Profile history includes repeated drives, sorted by driven date descending, creation time descending, then ID ascending. Cars driven counts distinct cars; average RPM uses each car's latest drive. Empty history has no average, rather than an invented score.
- Home shows Family and Community feeds, initially ten posts and twenty more per page, ordered by creation timestamp descending then ID ascending. Profile/Journal initially loads ten compact, expandable entries and appends twenty via Show more. Keep all history accessible with stable cursors and server-side car/year-driven filters. Full-profile statistics come from separate server queries, never the loaded page. Resolve favorites by ID and handle unset or missing cars.
- Ownership values are `owned`, `borrowed`, `rented`, `test_drive`, and `other`. Suggestion states are `pending`, `approved`, and `rejected`; reject unknown values at boundaries.
- Review and photo are optional nullable fields. Without a photo, omit the large image; a small manufacturer-logo fallback is desired only once usage rights are established. Use a neutral fallback until then.
- Car-page aggregate RPM averages the rounded RPM from each public-journal driver's latest drive of that car, using driven date, creation time, then ID to break ties. Empty cars have no aggregate. Use server queries with an explicit public-journal filter; RPM remains query-derived rather than stored.

## Database and security standards

- Version schema changes, constraints, policies, and seed data in migrations. Generated TypeScript does not prove that the live database matches them.
- Use UUID primary keys and Supabase Auth user identities. Enforce relationships and rating/status constraints in PostgreSQL as well as validating user input.
- Enable Row Level Security on exposed application tables. Preserve the frozen V1 baseline separately; the social release restricts journal reads to authenticated authorized viewers and drive writes to the owner (`auth.uid() = user_id`). Check existing and resulting ownership on updates; friendship state changes require narrow server mutation functions.
- Enforce catalog administration and suggestion moderation on the server. Profile edits must not allow users to assign themselves `is_admin`; hiding controls in the app is insufficient.
- Apply Storage owner policies for upload, replacement and deletion, and authorized reads of referenced journal photos in the private social bucket. Store references rather than image binaries in PostgreSQL.
- Never commit credentials or expose service-role/secret keys in the client. Treat `EXPO_PUBLIC_*` values as public. Avoid logging passwords, session tokens, or sensitive user content.
- Prove access rules with unauthenticated access and two test accounts, including attempts to edit/delete another user's drive, transfer ownership, or gain admin permissions.

## Delivery and verification

- Follow the Development Gates and their acceptance criteria. Prioritize reproducible database/security evidence and the complete functional loop. Do not claim a later gate passes when prerequisites remain unverified.
- For code changes, run `npm run typecheck` and `npm test`; add meaningful regression tests for changed calculations, validation, ordering, authorization, or persistence behavior.
- Use `npm run lint` when lint tooling is configured. The starter script may require setup; report missing tooling rather than claiming lint passed or silently expanding the task to configure it.
- When adding routes, let Expo regenerate its ignored route declarations if needed; do not hand-edit generated `.expo` files to hide errors.
- Verify changed interactions on the affected platforms. A web bundle is not proof of Android/iOS behavior; explicitly report device checks that could not be performed.
- For backend work, verify migrations and actual reads/writes, ownership, authentication persistence, and uploads as applicable. Do not infer these from mocks.
- For documentation-only changes, check accuracy, links, and the diff; application tests are unnecessary unless runtime behavior also changed.
- Summarize what changed, relevant checks and outcomes, and remaining limitations. Never claim a check ran when it did not.
- Keep documentation lean: durable decisions and remaining acceptance work belong in V1 Development Gates, original intent in V1 Answers, deferred ideas in Future Versions, and setup/testing in README. Do not create per-task reports, standalone implementation docs, or duplicate progress logs. Keep this file focused on agent conventions; update existing guidance rather than adding another source.

## Official technical references

- [Expo SDK 57](https://docs.expo.dev/versions/v57.0.0/)
- [React Native accessibility](https://reactnative.dev/docs/accessibility)
- [Supabase Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)
