# Auth Testing Checklist — Clerk + Supabase

> Before running these tests, make sure `.env.local` is filled in and `pnpm dev` is running.

---

## Architecture

```
Browser → proxy.ts (Clerk guard) → App Router → Supabase (RLS via Clerk JWT)
```

- **Clerk** handles identity: sign-up, sign-in, session management, OAuth social logins.
- **Supabase** handles data: RLS policies use `auth.jwt()->>'sub'` to match Clerk's `userId`.
- The Supabase **anon key** is used everywhere; the Clerk session token acts as the bearer token via the native Third-Party Auth integration (no JWT template needed).

## Files Created / Modified

| File | Purpose |
|---|---|
| `proxy.ts` | Next.js 16 proxy (replaces deprecated `middleware.ts`). Guards protected routes via `clerkMiddleware`. |
| `app/layout.tsx` | Wraps the app in `<ClerkProvider>` with sign-in/sign-up URLs. |
| `lib/supabase/server.ts` | `createServerSupabaseClient()` — server-side Supabase client authenticated via Clerk session. |
| `lib/supabase/client.ts` | `useSupabaseClient()` — client-side Supabase hook authenticated via Clerk session. |
| `app/(auth)/layout.tsx` | Centered layout for auth pages with VEYRO logo. |
| `app/(auth)/sign-in/[[...sign-in]]/page.tsx` | Clerk `<SignIn />` with dark VEYRO theme. |
| `app/(auth)/sign-up/[[...sign-up]]/page.tsx` | Clerk `<SignUp />` with dark VEYRO theme. |
| `app/onboarding/page.tsx` | Server Component: checks auth + profile, redirects if complete. |
| `app/onboarding/OnboardingForm.tsx` | Client Component: username/display name/channel/handle form with availability checks. |
| `app/onboarding/actions.ts` | Server Actions: `submitOnboarding`, `checkUsernameAvailable`, `checkHandleAvailable`. |
| `components/layout/ProfileMenu.tsx` | Updated to use `useUser`, `useClerk`, `SignedIn`, `SignedOut`, `SignInButton`. |
| `.env.example` | Template for required environment variables (no actual secrets). |

## Supabase Dashboard Setup (Required before testing)

1. Supabase Dashboard → **Authentication** → **Sign In / Sign Up** → **Third-party Auth** → **Add provider** → **Clerk**
2. Paste your Clerk **Publishable Key** (from Clerk Dashboard → API Keys)
3. Save.

This enables Supabase to trust JWTs issued by your Clerk instance. RLS policies use `auth.jwt()->>'sub'` (= Clerk `userId`).

### Example RLS policies

```sql
create policy "Users can view own profile"
  on profiles for select
  using (clerk_user_id = auth.jwt()->>'sub');

create policy "Users can create own profile"
  on profiles for insert
  with check (clerk_user_id = auth.jwt()->>'sub');
```

---

## Prerequisites

- `.env.local` is filled in (copy from `.env.example`).
- Clerk configured as a third-party auth provider in the Supabase dashboard (see above).
- `pnpm dev` is running.

---

## Test A — First Account (Account A)

### 1. Sign Up
- [ ] Open `http://localhost:3000/sign-up` at **390 px** viewport
- [ ] Create account with email + password (or social login)
- [ ] Verify Clerk sends a verification email; confirm it
- [ ] After confirmation, confirm you are redirected to `/onboarding`

### 2. Onboarding
- [ ] Try submitting an empty form — see required-field errors on all four fields
- [ ] Enter an invalid username (e.g. `Abc!`) — see format error
- [ ] Enter a valid username (e.g. `alice_creator`) — blur → see availability check pass
- [ ] Enter an invalid handle (e.g. `a` — too short) — see format error
- [ ] Enter a valid handle (e.g. `alice.creator`) — blur → see availability check pass
- [ ] Fill in display name and channel name, then submit
- [ ] Confirm redirect to `/` (home page)
- [ ] Revisiting `/onboarding` redirects to `/` (profile already exists)

### 3. Profile Menu (signed in)
- [ ] Header shows your avatar (or initials) + chevron
- [ ] Click it — menu shows your display name, "Your channel", "Creator Studio", "Settings", "Sign out"
- [ ] Click "Sign out" — menu changes to "Sign in" button

### 4. Protected Routes
- [ ] While signed out, navigate to `/studio` — confirm redirect to `/sign-in`
- [ ] While signed out, navigate to `/library` — confirm redirect to `/sign-in`
- [ ] While signed out, navigate to `/subscriptions` — confirm redirect to `/sign-in`
- [ ] Sign back in and navigate to the same routes — confirm they render (even if empty)

---

## Test B — Second Account (Account B)

### 1. Sign Up
- [ ] Open an **incognito/private** window
- [ ] Go to `http://localhost:3000/sign-up` at **1280 px** viewport
- [ ] Create a second account with a different email

### 2. Onboarding — duplicate username check
- [ ] Try the same **username** as Account A (e.g. `alice_creator`)
- [ ] Blur out of the field — confirm: _"Already taken."_
- [ ] Enter a different unique username (e.g. `bob_studio`)

### 3. Onboarding — duplicate handle check
- [ ] Try the same **channel handle** as Account A (e.g. `alice.creator`)
- [ ] Blur out of the field — confirm: _"Already taken."_
- [ ] Enter a different unique handle (e.g. `bob-studio`)
- [ ] Complete onboarding successfully

### 4. Data isolation
- [ ] Open **Supabase Table Editor** → `profiles`
  - Confirm two rows exist, each with its own `clerk_user_id`
- [ ] Open **Supabase Table Editor** → `channels`
  - Confirm two rows exist, linked to the correct profiles

---

## Test C — Cross-viewport checks

| Step | 390 px (mobile) | 1280 px (desktop) |
|------|----------------|-------------------|
| Sign-in page renders cleanly | ☐ | ☐ |
| Sign-up page renders cleanly | ☐ | ☐ |
| Onboarding form is usable | ☐ | ☐ |
| Profile menu opens correctly | ☐ | ☐ |
| Sign out works | ☐ | ☐ |

---

## Notes
- The `public_profiles` view is safe to query without auth (no PII columns exposed).
- Never query `date_of_birth`, `gender`, `country`, `first_name`, or `last_name` from client code — those are server-only columns in the `profiles` table.
- The service role key is never used in any application code — only anon key.
- Clerk's Supabase JWT template is **deprecated** since April 2025. This project uses native Third-Party Auth (`accessToken` option in `createClient`).
