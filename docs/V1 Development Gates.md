# Car Review App — V1 Development Gates

The gates below are the implementation roadmap for V1.

Each gate should be completed and tested before moving to the next one.

---

# Gate 1 — Product Definition

**Where:** Planning / documentation

### Goal

Lock down the V1 experience before development begins.

### V1 core purpose

> Log cars I’ve driven, rate the driving experience, and keep a personal history of them.

### What is a drive?

A drive represents the user's **overall feeling with a car model**.

It is not intended to be detailed telemetry or a specific driving-session tracker.

The same car can be logged again if the user's experience changes or they want to record another experience.

### A V1 drive contains

- Car
- Date driven
- Six category ratings
- Written review (optional)
- One photo (optional)
- Ownership/usage status
- Derived RPM

### Rating categories

Ratings use whole numbers from **0 through 10**, in increments of 1. Zero is valid; fractional ratings are invalid. Review and photo are optional. Without a photo, omit the large image; a small manufacturer logo is desired only when usage rights are established, with a neutral fallback otherwise.

Every car uses the same six categories:

- Handling
- Power
- Sound
- Comfort
- Looks
- Fuel economy

### RPM

RPM is the derived overall experience score.

The user never manually enters an overall score.

The six ratings are averaged equally and multiplied by 1,000, rounded to the nearest integer. Valid drive scores range from 0–10,000 RPM; the gauge still displays 0–10,000 RPM.

```text
0 ───────────────────────── 10,000 RPM
                         ↑
                    9,000 redline
```

### Car identity

A car is represented as:

```text
Manufacturer
    ↓
Model
    ↓
Generation / Year
    ↓
Trim
```

Example:

```text
BMW
 └── M3
      └── 2024
           └── Competition
```

Notes can be added later to differentiate modifications/tuning.

### Car database

- Admins create car entries.
- Users can suggest cars that are missing.

### Profile

V1 profiles are public.

A profile contains:

- Cars driven
- Favorite daily car
- Favorite fun car
- Average RPM
- Recent drives

### Privacy

The following are public in V1:

- Profile
- Reviews
- Ratings
- Dates

### Social

Social/community features are **not part of V1**.

Move to V2:

- Follow users
- Likes
- Comments
- Activity feed
- Public social interactions
- Friends

### Platform

V1 targets:

- Android
- iOS

Using:

```text
React Native
Expo
TypeScript
```

### Backend

The initial architecture is:

```text
React Native / Expo
        ↓
     Supabase
        ↓
PostgreSQL + Auth + Storage
```

No custom FastAPI backend is required for V1.

### Offline

Offline drive logging is **not required for the V1 critical path**.

It may be considered for V2 if implementation is not too difficult.

### Gate passes when

The V1 feature set is fixed and the core experience is clearly defined.

Anything outside the core loop is explicitly postponed.

---

# Gate 2 — Database Design

**Where:** Supabase Dashboard → SQL Editor

Implementation: `supabase/baseline.sql` is a consolidated candidate for an empty Supabase application schema. It preserves the five-table/application contracts, enforces integer 0–10 ratings and allowed statuses, and adds explicit permissions and server-managed timestamps. The user verified an earlier candidate's creation, database constraints, authentication rules, and profile history on a disposable Supabase Cloud project. The candidate has not been run as a whole on DEV. The six older migrations are historical in Git and have been retired from the active local migration folder. A reviewed migration capture from the verified DEV dashboard schema will become the single reproducible V1 schema record; see [README](../README.md#database). Gates 2–3 remain open pending schema capture and remaining native acceptance.

User-provided read-only DEV inventory (project `dbehyovkurbuvdccbige`, 2026-09-28) matched the then-current candidate's five tables, foreign keys, rating/status/username checks, indexes, RLS policies, client column grants, Auth/profile-history/timestamp functions and triggers, and public `drive-photos` bucket with its four owner-folder policies, except for `drives_photo_owner_path`. A separate read-only count found two drives, no photo references, and no incompatible paths. After the user added the constraint in the DEV SQL Editor, a read-only catalog query returned its expected definition with `convalidated = true`. The earlier inventory reported no `supabase_migrations.schema_migrations` table, so the six local migrations were not a recorded DEV deployment history. The candidate now also includes an ID insert grant missing from that earlier inventory; a later read-only DEV check confirmed it is effective without granting ID updates, anonymous ID inserts, or whole-table insert access.

The user reported PASS from the four transactional DEV SQL assertion files (`database-baseline.sql`, `account-auth.sql`, `profile-history.sql`, and `permissions.sql`). Each file ends with `rollback;`; these results check database rules under fixture roles, not real Auth/Data API sessions. The DEV Storage API suite passed with two ordinary users: owner upload/replacement/deletion, public download, cross-user and anonymous rejection, MIME/size limits, and cleanup. The first Data API check stopped at owner insert without reporting the server error, so its cause was not confirmed. A subsequent run passed explicit-ID owner insert, public reads, cross-user update/delete rejection, impersonation, ownership transfer, foreign photo path and admin escalation rejection, owner update, and cleanup. The later read-only grant check returned the expected `true, false, false, false` for authenticated ID insert, authenticated ID update, anonymous ID insert, and authenticated whole-table insert. The local candidate and revised SQL permission check cover explicit-ID insertion; the revised SQL file has not yet been rerun on DEV. Explicit-project TypeScript generation from DEV was byte-for-byte identical to `src/types/database.ts`. A user saved a GR86 drive with a photo through the web app; an independent signed-out API read found that row and downloaded the referenced JPEG from the owner's Storage folder. The user confirmed the photo still displayed after a profile reload. Docker-backed read-only diff captured the five app tables, constraints, Auth trigger, RLS, grants, and Storage object policies locally; it omits the bucket row and includes Supabase platform default privileges and an event trigger that need review. No DEV migration versions are recorded. Native acceptance and migration capture remain unverified.

### Initial structure

```text
auth.users
    │
    └── profiles

manufacturers
    │
    └── cars
          │
          └── drives
```

Likely initial application tables:

```text
profiles
manufacturers
cars
drives
```

### Car structure

The V1 car hierarchy is:

```text
Manufacturer
    ↓
Model
    ↓
Generation / Year
    ↓
Trim
```

A car entry represents a stock model/year/trim.

Users may add notes to differentiate tuning or modifications.

### Drive structure

A drive should contain:

```text
drives
--------------------------------
id
user_id
car_id
date_driven

handling
power
sound
comfort
looks
fuel_economy

review
photo
ownership_status

created_at
```

RPM is derived from the six category ratings.

Drive RPM is calculated from ratings in the application and profile queries, not stored. Car-page aggregate semantics remain a separate decision.

### IDs

Use UUID primary keys:

```sql
id uuid primary key default gen_random_uuid()
```

The user's ID comes from Supabase Auth.

### Car suggestions

Users need a way to suggest missing cars.

The exact implementation can be decided during database/UI development.

Possible structure:

```text
car_suggestions
----------------
id
user_id
suggestion
created_at
status
```

This should only be added if needed for the simplest V1 implementation.

### Gate passes when

You can create:

> User → Manufacturer → Model/Year/Trim → Drive

and all relationships work correctly.

A drive can contain the complete V1 review information.

---

# Gate 3 — Security / RLS

**Where:** Supabase Dashboard → Database → Policies
or SQL Editor

RLS must be enabled.

Approved baseline permissions:

| Resource | Logged out | Signed-in user | Catalog admin |
| --- | --- | --- | --- |
| Profiles | Read | Read all; edit own username, display name, favorites | Same |
| Drives | Read | Create/edit/delete own; read all | Same |
| Manufacturers/cars | Read | Read | Create/edit/delete unreferenced entries |
| Suggestions | No access | Submit pending; read own; no edit/delete | Read all; approve/reject |
| Photos | Public download | Upload/read metadata/replace/delete own | Same |

Only trusted administration assigns admin status. Clients cannot change ownership IDs, creation/update timestamps, or database structure/maintenance settings. The app supplies a random drive UUID for retry and photo-reference safety; the UUID is an identifier, not an authorization token. Its insert grant is limited to that column, owner-only RLS checks the new row, the primary key rejects collisions, and clients have no `UPDATE` grant on `drives.id`. Approval changes suggestion status only; catalog creation is explicit. Catalog foreign keys block deletion while cars/manufacturers are referenced, including favorites. Favorites may use the same car in both slots. Account deletion is a trusted cleanup process: remove photos through Storage, remove dependent application records, then delete the Auth account; it is not implemented by cascading database deletes. Drive deletion also needs application photo cleanup. The service role has application CRUD access and never ships in the client.

The candidate has SQL tests for grants, owner isolation, catalog administration, moderation, and timestamps. On DEV, the user reported PASS from the earlier SQL permission suite, Storage API ownership/upload/replace/delete suite, and live Data API owner-isolation suite. The `drives.photo_path` owner-folder constraint was confirmed present and validated, and its SQL test passed. A web app save was independently read back with a downloadable photo object, and the user confirmed the photo remained visible after reload. The revised SQL grant assertion and native acceptance remain unverified. Full Gate 3 acceptance remains open.

### Intended V1 visibility

Profiles are public.

Reviews, ratings, and dates are public.

### Intended rules

```text
profiles
    Public → read

cars
    Public → read

drives
    Public → read

drives
    Authenticated user → create own drive

drives
    User → update own drive

drives
    User → delete own drive
```

Ownership checks should use:

```sql
auth.uid() = user_id
```

### Important

Public visibility does not mean users can modify other users' content.

A user can only create, update, or delete their own drives.

### Gate passes when

Two test accounts exist and:

> User A can see User B's public profile/reviews but cannot modify or delete User B's drive.

---

# Gate 4 — Mobile Application Skeleton

**Where:** Computer → VS Code / terminal

### Stack

```text
React Native
Expo
TypeScript
```

### Initial screens

```text
Login
Home
Search
Car
Log Drive
Profile
```

Initially use fake data.

### Gate passes when

The complete V1 flow can be navigated on Android and iOS using fake data.

---

# Gate 5 — Supabase Connection

**Where:** React Native code

Install and configure:

```text
@supabase/supabase-js
```

Architecture:

```text
React Native
      ↓
supabase-js
      ↓
Supabase Data API
      ↓
PostgreSQL
```

No custom FastAPI backend is required.

### Gate passes when

The app can:

- Read manufacturers/cars from Supabase
- Create a drive
- Read the drive back
- Read profile/history information

---

# Gate 6 — Authentication

V1 requires login before browsing, confirmed email/password accounts, password recovery, persistent sessions, and logout. Usernames preserve case, accept 3–30 ASCII letters/digits/underscores, and are unique case-insensitively. Passwords require at least eight characters; signup includes password confirmation. Keep standard Supabase emails and mandatory confirmation. Resend has a persisted 60-second cooldown. Recovery stays active across reloads until completion or logout, then returns to Login. New accounts have empty history, no average, and unset favorites. See [README](../README.md#authentication-setup) for email/callback configuration.

Still verify real inbox delivery and Android/iOS development builds: confirmation/recovery while closed and running, reopen persistence, logout/Back protection, expired links, keyboards, and network retry. Existing API/browser checks do not establish native acceptance.

**Where:** Supabase + React Native

### Supabase

Use Supabase Auth.

### React Native

Build:

```text
Sign up
Login
Logout
Session handling
```

For V1:

> Email/password is sufficient.

The authenticated user ID is:

```text
auth.users.id
```

and becomes:

```text
drives.user_id
```

### Gate passes when

A user can:

> Create account → log in → close the app → reopen → remain logged in → create a drive associated with their account.

---

# Gate 7 — Car Database + Search

**Where:** Supabase + React Native

### Supabase

Create the V1 car hierarchy:

```text
Manufacturer
    ↓
Model
    ↓
Generation / Year
    ↓
Trim
```

Example:

```text
BMW
 └── M3
      └── 2024
           └── Competition
```

### Car creation

For V1:

- Admins create official car entries.
- Users can suggest missing cars.

### React Native

Build the search interface.

Example:

```text
[ Search cars... ]

BMW M3
BMW M4
BMW 330i
```

The user should be able to identify the correct model/year/trim quickly.

Implementation: Home now opens a real catalog search in the new drive form. Results come from the `cars` and `manufacturers` tables, and a drive can only be saved with a selected catalog car. Search behavior on a populated native build and the missing-car suggestion interface still need acceptance testing.

### Gate passes when

A user can quickly search for and select the exact car they drove.

---

# Gate 8 — Drive Logging + Rating + RPM

**Where:** React Native for the user experience and RPM calculation
**Where:** Supabase for storing the drive

### Rating interface

The user rates:

```text
Handling
Power
Sound
Comfort
Looks
Fuel economy
```

The user does **not** enter an overall score.

### RPM calculation

All six categories have equal weighting:

```text
Handling      1/6
Power         1/6
Sound         1/6
Comfort       1/6
Looks         1/6
Fuel economy  1/6
```

Conceptually:

```text
Average =
(Handling + Power + Sound + Comfort + Looks + Fuel Economy) / 6
```

The result is mapped to:

```text
0–10,000 RPM
```

with:

```text
9,000 RPM = redline
10,000 RPM = maximum display
```

The user does not manually enter RPM.

### Example

```text
Handling      8
Power         9
Sound         10
Comfort       7
Looks         9
Fuel economy  6
```

The average produces the RPM score.

Implementation: the new drive form collects all six 0–10 ratings, date, usage, optional review and photo, previews derived RPM, and writes to Supabase. Local validation tests and a web bundle pass. A user saved a GR86 drive with a photo through the web form, independent signed-out reads confirmed its database row and Storage image, and the photo remained visible after a profile reload. Android/iOS interactions still need verification.

### Gate passes when

A user can:

> Select car → rate six categories → see derived RPM → write review → add photo → select ownership/usage status → save drive.

---

# Gate 9 — Car Page

**Where:** React Native + Supabase

The car page should show useful information about experiences recorded with that car.

Example:

```text
BMW M3

8,400 RPM

Recent experiences

User A
8,900 RPM
review...

User B
7,800 RPM
review...
```

Because V1 reviews and ratings are public, users can view other users' experiences.

Social interactions are not included yet.

### Gate passes when

Opening a car shows useful public information about the experiences people have recorded with it.

---

# Gate 10 — User Profile

**Where:** React Native + Supabase

V1 profiles are public.

### Profile information

```text
User

Cars driven: 24
Average RPM: 8,100

Favorite daily:
BMW M3

Favorite fun:
Toyota GR86

Recent drives
BMW M3
GT86
911
```

### History presentation and loading

- Drive entries are compact by default: thumbnail (or missing-photo fallback), exact car identity, driven date, and RPM. Each entry expands independently to reveal the six ratings, review, usage status, and square photo, when available.
- Initially load the ten newest drives. **Show more** appends up to twenty older drives without resetting scroll position or expanded entries. Use a virtualized list, not numbered pages.
- Offer car search (manufacturer/model/generation/year/trim) and a **year driven** filter. Filters apply to the full history on the server, not just entries already loaded.
- Calculate profile counts and average RPM separately on the server across the full history. Cars driven counts distinct cars; average RPM averages the rounded RPM of each car's latest drive. Empty history has no average.
- Order by driven date descending, creation timestamp descending, then ID ascending. Use those fields as the pagination cursor; repeat drives remain separate entries.
- Keep loaded entries on a load-more failure and offer retry. Indicate empty history, no filter matches, and the end of the list. Logout remains reachable above the history.

Implementation: history uses a one-row lookahead and preserves the original timestamp precision in its cursor. Statistics/history queries use caller RLS. Search is a literal, case-insensitive substring; filters do not change full-history totals. Refresh to see new drives; date edits can change pagination order. Public HTTPS URLs and bucket/object-path photo references are supported.

Verified on web: expansion, 10 → 30 → 35 loading, combined car/year filters, and SQL/API reads. Still verify Android/iOS layouts/accessibility, real photo rendering, and failed-load/reconnect retry with existing entries retained.

### Gate passes when

A user's profile automatically reflects their driving history and displays their two favorite cars.

---

# Gate 11 — Photos

**Where:** React Native + Supabase Storage

Photos are part of V1.

### V1 decision

The intended V1 model is:

> Up to 1 optional photo per review, square, public.

### Flow

```text
Camera / Gallery
      ↓
React Native
      ↓
Supabase Storage
      ↓
Photo reference
      ↓
Drive
```

Do not store the actual image binary inside PostgreSQL.

The DEV public drive-photos bucket allows JPEG/PNG/WebP up to 5 MiB. Upload, metadata read, replacement, and delete policies scope objects to the user ID in the first path segment, checking both old and new paths on replacement. The user reported PASS from the DEV Storage API suite for these rules and cleanup. The new drive form prepares a square JPEG and uploads it before inserting the drive. It reuses a stable drive ID on retries, uploads each attempt to a fresh object path without overwriting, and checks for a committed row before cleaning up after an insert error. If that check also fails, it retains the uploaded file rather than risk deleting a referenced photo. For a future photo replacement, upload the new file, save and read back its reference on the drive, then delete the old file; the current create form has no replacement flow. A web form save produced a drive referencing a publicly downloadable owner-folder JPEG, and the photo remained visible after reloading the profile. Native cropping/upload/display and cleanup when an existing drive or account is deleted remain unverified. Without a photo, omit the large image and use a neutral thumbnail unless manufacturer-logo usage rights have been established.

### Gate passes when

A user can attach one photo to a drive, save it, and see the public photo afterward.

---

# Gate 12 — Offline Behavior

**Where:** React Native

Offline support is **not part of the V1 critical path**.

The desired future behavior is:

```text
No internet
    ↓
User logs drive
    ↓
App stores locally
    ↓
Connection returns
    ↓
Sync to Supabase
```

However, this should only be implemented in V1 if it is simple enough that it does not delay the core product.

Otherwise:

> V1 requires an internet connection.

Offline support can be revisited in V2.

### Gate passes when

The team makes the final implementation decision:

> Implement simple offline support now

or:

> Defer offline support to V2.

---

# Gate 13 — Polish the Core Loop

**Where:** React Native

Focus almost entirely on the primary experience:

```text
Open app
    ↓
Search car
    ↓
Select car
    ↓
Log drive
    ↓
Rate six categories
    ↓
RPM animation/result
    ↓
Write review
    ↓
Add photo
    ↓
Save
    ↓
View history/profile
```

The RPM/tachometer should be a distinctive part of the experience.

The user should understand what RPM represents:

> RPM is the overall experience score derived from the six category ratings.

### Gate passes when

A new user can complete the core flow without needing an explanation.

---

# Gate 14 — Real-World Beta

**Where:** Physical phones + real users

Give the app to a small group.

Observe:

- What cars people search for
- Whether the six categories make sense
- Whether the RPM system feels intuitive
- Whether people understand what a drive represents
- Whether people want to review the same car more than once
- What information people actually enter
- Whether one photo is enough
- Whether public reviews feel appropriate
- Whether users want social features
- Whether users want offline support

### Gate passes when

People understand the product and naturally want to:

> Search for another car → log it → rate it → review it.

---

# Gate 15 — Decide V2

Only after V1 is being used should the next major feature set be decided.

Potential V2 areas include:

```text
Social
Lists
Favorites expansion
Offline support
Advanced RPM
Recommendations
AI
Advanced car specifications
Driving sessions
Automatic driving detection
Ownership
Events
```

The actual V2 scope should be based on real user behavior rather than assumptions.

At this point, decide whether Supabase remains sufficient or whether custom backend logic is justified.

Potential future architecture:

```text
React Native
      │
      ├── Supabase
      │     ├── Auth
      │     ├── PostgreSQL
      │     └── Storage
      │
      └── FastAPI
             ├── AI
             ├── recommendations
             ├── external APIs
             └── complex business logic
```

---

# The V1 Critical Path

The most important path is:

```text
Product definition
        ↓
Database
        ↓
RLS
        ↓
Expo app
        ↓
Supabase connection
        ↓
Authentication
        ↓
Car database
        ↓
Car search
        ↓
Rating system
        ↓
RPM
        ↓
Drive/review
        ↓
Profile/history
        ↓
Photos
        ↓
Beta
```

The **first real milestone** is:

> **Create account → search for a car → select the correct model/year/trim → rate Handling/Power/Sound/Comfort/Looks/Fuel Economy → calculate RPM → write review → add one photo → save it → see the drive on the public car page and the user's profile.**

Everything else is secondary until this works.
