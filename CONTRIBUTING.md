# Contributing to VEYRO Web

Follow these conventions to keep the codebase predictable, accessible, and easy to maintain over time.

---

## 1. Quick Verification Commands

Before opening a PR or committing work, run:

```bash
pnpm lint          # ESLint (strict TypeScript + Next.js rules, no console.log, no any)
pnpm typecheck     # TypeScript compiler check (tsc --noEmit)
pnpm format:check  # Prettier formatting check
pnpm test          # Vitest unit tests
pnpm build         # Full Next.js production build
```

CI (`.github/workflows/ci.yml`) automatically runs `lint`, `typecheck`, `test`, and `build` on every push and pull request.

---

## 2. Coding Standards

### Naming Conventions
* **React Components:** `PascalCase.tsx` (e.g., `VideoCard.tsx`, `IconButton.tsx`).
* **Feature Modules:** lowercase folder names under `features/` (`videos`, `channels`, `upload`, `auth`) with standardized files (`types.ts`, `service.ts`, `utils.ts`, `index.ts`).
* **Functions, Variables & Hooks:** `camelCase` (`getPublicVideos`, `useSupabaseClient`, `formatViews`).
* **Constants & Regexes:** `UPPER_SNAKE_CASE` (`MAX_VIDEO_SIZE`, `USERNAME_PATTERN`).
* **Unit Tests:** `*.test.ts` or `*.test.tsx` colocated with the module being tested (e.g., `features/videos/utils.test.ts`).

### File Size Limits
* **Keep components under ~200 lines.** If a component grows past ~200 lines, split it into focused subcomponents (e.g., `ProfileMenu` + `ProfileMenuPanel`) or extract pure helpers into `features/<domain>/utils.ts`.
* Keep functions small and single-purpose with shallow nesting and early returns.

### Data & Security Rules
* **No direct DB calls in components or pages.** Never import `@/lib/supabase/*` inside `app/` pages or `components/`. Always call a function from `features/<domain>/service.ts` (or a Server Action / API Route Handler).
* **No mock data in production code.** UI components must render real data or explicit loading/empty/error states (`Skeleton`, `EmptyState`, `ErrorState`).
* **Never use `any`.** Define explicit types in `features/*/types.ts` or `components/ui/`.
* **Never expose private PII columns.** Public queries must only read from `public_profiles` or public projections of `channels` and `videos`. Never select `date_of_birth`, `gender`, `country`, `first_name`, or `last_name` in client code.
* **Never commit secrets or `.env.local`.** Keep environment keys in `.env.local` and document variable names only in `.env.example`.

### UI, Accessibility & Performance
* **Use `components/ui/` primitives** (`Button`, `IconButton`, `Avatar`, `Modal`, `Skeleton`, `EmptyState`, `ErrorState`) instead of duplicating button/card/modal markup.
* **Use Tailwind v4 theme tokens** from `app/globals.css` (`bg-veyro-bg`, `bg-veyro-surface`, `text-veyro-coral`, `text-veyro-gold`, `text-veyro-muted`) instead of raw hex values.
* **Accessibility:** Every icon button must provide `aria-label`; every image must provide descriptive `alt` text (or `alt=""` if decorative); interactive elements must keep visible `focus-visible` outlines.
* **Images:** Prefer `next/image` over raw `<img>`.
* **No `console.log`:** Only `console.warn` / `console.error` are allowed in application code.

---

## 3. How to Add a New Feature

1. **Create a feature folder** at `features/<feature-name>/`:
   * `types.ts` — Request/response interfaces and domain types.
   * `utils.ts` — Pure formatting, validation, or filtering functions.
   * `service.ts` — Data fetching and mutation functions calling `lib/supabase/*` (use `'use cache'` + `cacheLife` for public reads). Import directly from `@/features/<feature-name>/service` in Server Components / Route Handlers.
   * `index.ts` — Export the client-safe surface (`types.ts` and `utils.ts`).
2. **Add unit tests** in `features/<feature-name>/*.test.ts` covering `utils.ts` and `service.ts` (mocking `@/lib/supabase/*` and `next/cache`).
3. **Build UI components** under `components/<feature-name>/` using `components/ui/` primitives and theme tokens.
4. **Wire routes** under `app/<route>/` with `page.tsx`, `loading.tsx`, and `error.tsx` (if route-specific error handling is needed).
5. **Verify everything** by running `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build`.
