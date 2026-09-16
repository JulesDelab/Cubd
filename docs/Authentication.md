# Cubd authentication

## Product decisions

- Signed-out users start on Login; Home and Profile require a confirmed session.
- Create account collects username, email, password, and password confirmation. Usernames keep the user's capitalization and allow 3–30 ASCII letters, digits, or underscores. Names are unique without regard to case.
- Passwords require at least eight characters. Email addresses are trimmed and normalized; passwords are never trimmed.
- Confirmation is required once at signup. Subsequent login uses email/password. Resend confirmation has a persisted 60-second cooldown in the app; server limits still apply.
- Recovery sends a reset email. Its link opens Reset password, and recovery remains active across reloads until the user updates the password or cancels/logs out. Successful reset returns to Login.
- Home/Profile load the real account and driving history through existing adapters. New users have empty history, no average score, and unset favorites. Remaining catalog search data is visibly marked as demo content.
- Navigation protection is a UX rule. Supabase RLS continues to enforce data access independently, including public reads of the V1 public data.

## Email and callback configuration

The app's `EXPO_PUBLIC_SUPABASE_ANON_KEY` must contain the project's publishable (`sb_publishable_...`) or legacy `anon` key. Expo public variables are included in the client bundle. Never use an `sb_secret_...` or legacy `service_role` key here. Client initialization rejects non-public key types without printing their values. After changing `.env`, restart Expo and fully reload the app. If a secret was bundled, revoke it in Supabase; replacing the local value does not revoke the exposed key. See [Supabase API keys](https://supabase.com/docs/guides/api/api-keys).

The project uses **standard Supabase confirmation and reset emails**, as explicitly selected during implementation. Custom templates were rejected by the hosted free/default email provider; no custom SMTP credentials were added.

The native callback is `cubd://auth/callback`. Web uses the current browser origin plus `/auth/callback`. The checked-in configuration allows localhost/127.0.0.1 on ports 8081 and 8082, with `http://localhost:8082` as the development Site URL. Add the exact deployed HTTPS callback and update Site URL before deploying web. Do not use unrestricted redirect wildcards.

Standard emails verify through Supabase, then redirect with access/refresh tokens in the URL fragment. The callback captures and removes credentials from the web URL, validates their shape, and calls `setSession`; confirmed-user/session checks precede app access. Recovery is identified before session events can open Home. Token-hash callbacks through `verifyOtp` are also supported for a future custom email configuration. Nothing uses a callback-provided arbitrary return URL.

The optional HTML files in `supabase/templates` are **inactive**. Enabling them requires a provider that permits custom templates and explicit configuration under `auth.email.template`. Current emails keep Supabase's default appearance.

**Delivery limitation:** the default provider only sends to addresses belonging to the Supabase project's team and currently allows two emails per hour. This is suitable for initial testing; sending to general users requires custom SMTP. See [Supabase SMTP documentation](https://supabase.com/docs/guides/auth/auth-smtp). Keep Confirm email enabled.

## Database changes

The linked schema, functions, policies, and grants were inspected before migration. `supabase/schema-before-auth.json` records that baseline without account records or secrets. The schema had no profile trigger and no existing profiles.

The incremental migrations:

1. Create profiles from Auth signup metadata using a security-definer trigger with a fixed search path. Validate username and set admin status server-side to false, ignoring metadata admin flags. Add username constraints and a unique index on `lower(username)`.
2. Preserve public reads; restrict profile writes to the owner and allowed columns. Clients cannot set `is_admin`, transfer profile ownership, or use `TRUNCATE`. Restore the authenticated drive grants needed by the existing owner policies.
3. Give the trusted service role profile administration access, needed for account cleanup.
4. Permit mixed-case usernames without changing the case-insensitive unique index or rewriting existing data.

The missing-profile screen lets an authenticated user insert only their own ID and a valid username. It handles uniqueness errors and allows retry/logout. Generated database type contracts were compared against the live schema and are unchanged.

These migrations extend the existing schema captured in the snapshot; they are not a complete empty-database bootstrap. Do not assume `supabase db reset` can reconstruct the original catalog schema from these incremental migrations alone.

## Automated checks

```powershell
npm run typecheck
npm test
npx --no-install supabase db query --linked --file supabase/tests/account-auth.sql --output json
node scripts/test-auth-live.cjs --linked
```

- The SQL check wraps all changes in a rollback transaction. It verifies automatic profiles, preserved username case, case-insensitive duplicate rejection, public reads, owner writes, protected admin/ownership fields, and drive isolation.
- The opt-in live script obtains linked-project keys through the authenticated CLI and keeps them in memory. It creates disposable users through Admin `generateLink` (no email sending), exercises actual public Auth/Data APIs and standard redirects, and deletes only its test profiles/users afterward. A local ignored ID manifest supports investigation if cleanup fails.
- Live coverage includes unconfirmed login rejection, invalid/reused links, profile creation, empty history, owner isolation, admin escalation denial, password login/logout, persistent storage restoration/refresh, and password recovery.
- Unit tests cover validation, both callback formats, malformed/duplicate callback values, confirmation/recovery access rules, cooldowns, and sanitized errors, alongside existing domain tests.
- Browser inspection checks login/signup rendering and validation, expired-link guidance, and navigation to password recovery with a clean URL. Native callbacks clear Expo's cached initial link after capture to avoid replaying a used link.
- The latest unit run passed all 18 tests, including preservation of the resend cooldown when email capitalization or whitespace changes. Typechecking passed. No ESLint configuration is installed, so lint setup is a separate task.

## Manual acceptance

Use the Supabase team email address during default-provider testing. Avoid repeated resends because signup and password recovery can consume the hourly allowance.

1. Start the web preview: `npx expo start --web --port 8082`.
2. Create an account with a mixed-case username. Try logging in before confirming: it must direct you to Check your email.
3. Open the confirmation email on the same computer. Home must show the chosen username, zero cars, and no ratings/drives. Profile must show the real account.
4. Log out and log back in. Reload/reopen the browser to verify persistence; after logout, Back or a direct profile link must not bypass Login.
5. Request a password reset, open the email, and set a new password. Confirm the old password fails and the new password works. Refresh Reset password before submission to check that recovery stays active.
6. Check empty/invalid fields, mismatched passwords, wrong login credentials, an expired/used link, the resend countdown, keyboard navigation, small-screen scrolling, and connection-error retry.
7. On **Android and iOS development builds**, repeat confirmation and recovery with the app closed and with it already running. The `cubd` scheme requires a native build; Expo Go is not sufficient to validate it. Verify safe areas, keyboard handling, system Back, and reopen persistence.

Physical-device verification and real inbox delivery require manual testing. API checks do not establish those outcomes.
