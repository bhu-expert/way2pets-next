# Way2Pets Auth Setup

## SQL migration execution order

Run migrations in filename order and include:

1. `supabase/migrations/202605140005_user_accounts_and_ownership.sql`

The migration is safe to run multiple times: it uses `CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`, policy existence checks, and `notify pgrst, 'reload schema';`.

## Environment variables

Existing variables continue to be used:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (server only; never expose to the browser)
- `ADMIN_EMAIL`
- `EMAIL_USER`
- `EMAIL_PASS`
- `NOTIFICATION_EMAIL` (optional fallback after `site_settings.notification_email`)

No Google client secret is needed in the Next.js app. Store Google OAuth credentials only in Supabase Auth provider settings.

## Supabase Auth settings

1. Enable email/password signups if customer self-registration should be public.
2. Set Site URL to the production domain, for example `https://way2pets.com`.
3. Add Redirect URLs for local, Vercel, and production callback/reset pages:
   - `http://localhost:3000/auth/callback`
   - `http://localhost:3000/reset-password`
   - `https://way2pets-next.vercel.app/auth/callback`
   - `https://way2pets-next.vercel.app/reset-password`
   - `https://way2pets.com/auth/callback`
   - `https://way2pets.com/reset-password`

## Google OAuth setup

1. Supabase Dashboard → Authentication → Providers → Google.
2. Enable Google provider.
3. Add the Google Client ID and Client Secret from Google Cloud Console.
4. In Google Cloud Console, configure the OAuth consent screen.
5. Add the authorized redirect URL shown by Supabase for Google provider callbacks.
6. Confirm Supabase Auth Site URL and Redirect URLs include the Way2Pets site URLs above.
7. Test `/login` → Continue with Google → `/auth/callback` → `/account`.

If Google OAuth is not configured, email/password login and signup still work; Google will show a graceful setup error from Supabase or the login page.

## Forgot password setup

1. Keep Supabase email templates enabled.
2. Ensure redirect allow-list includes `/reset-password` URLs.
3. User opens `/forgot-password`, enters email, receives Supabase reset email, opens link, sets a new password on `/reset-password`, then logs in again.

### Admin recovery

1. Set `ADMIN_EMAIL` to the existing Supabase Auth admin account and `NEXT_PUBLIC_SITE_URL` to the deployment origin (for example, `https://way2pets.com`). Add the exact URL `https://way2pets.com/admin/reset-password` to the Supabase Auth redirect allowlist. Use the corresponding origin in staging or local development.
2. In Supabase **Authentication → Email Templates → Reset Password**, use the following link markup. Replace the example URL in the condition with the exact allowlisted admin reset URL. If several deployments share a project, include their exact URLs in the condition using Go template `or`. Keep the customer confirmation link in the fallback branch.

   ```html
   {{ if eq .RedirectTo "https://way2pets.com/admin/reset-password" }}
     <a href="{{ .RedirectTo }}#token_hash={{ .TokenHash }}">Reset your admin password</a>
   {{ else }}
     <a href="{{ .ConfirmationURL }}">Reset your password</a>
   {{ end }}
   ```

3. Configure a production SMTP sender in **Supabase Auth → SMTP Settings** that can deliver to the admin mailbox. Disable email click tracking so the provider preserves the recovery link. The application's `EMAIL_USER` and `EMAIL_PASS` are for application notifications. [Supabase email templates](https://supabase.com/docs/guides/auth/auth-email-templates)
4. Set the Auth email OTP expiry (for example, 15 minutes), the per-user recovery cooldown (60 seconds by default), and the project email rate limit. These settings also affect customer recovery. Supabase enforces them across app instances. [Supabase Auth rate limits](https://supabase.com/docs/guides/auth/rate-limits)

The admin can open the email on another device. Submitting the new password consumes the one-time recovery token. The app checks the verified user's email, updates the password, requests global sign-out, clears the browser's admin cookies, and returns to `/admin/login`. Global sign-out revokes refresh tokens on every device. An already-issued access JWT can remain valid until its configured expiry. [Supabase sign-out](https://supabase.com/docs/guides/auth/signout)

## Access control summary

- Admin access is still based on Supabase Auth plus `ADMIN_EMAIL`.
- Customer account access uses separate user session cookies.
- Account pages call `requireUser()` server-side.
- Admin pages continue to call `requireAdmin()` server-side.
- Public forms insert server-side and attach `user_id` when a customer is logged in.
- Existing guest submissions are linked after signup/login/OAuth by matching email/mobile server-side.
- RLS lets users select/update only their own account rows while service-role admin operations continue server-side.
