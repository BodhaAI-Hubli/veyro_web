# Project Inventory & Rule Alignment Audit

**Generated on:** October 20, 2026  
**Project:** VEYRO Web (`e:\veyro_web`)  
**Target Stack:** Next.js App Router, TypeScript, Tailwind CSS, pnpm, Clerk (Auth), Supabase (Database only), Backblaze B2 (Media storage & streaming)

---

## 1. File Inventory & Summaries

### Root Configuration & Documentation
| File | Size | Status | Summary |
| :--- | :--- | :--- | :--- |
| `.gitignore` | 480 B | Populated | Standard git ignore configuration covering node_modules, .next, environment files, and build artifacts. |
| `AGENTS.md` | 679 B | Populated | Auto-generated Next.js rules warning against deprecated APIs and instructing agent documentation reference. |
| `eslint.config.mjs` | 465 B | Populated | ESLint flat config file extending Next.js core web vitals and TypeScript rules. |
| `next-env.d.ts` | 296 B | Populated | Next.js TypeScript declaration file referencing Next.js types and route declarations. |
| `next.config.ts` | 318 B | Populated | Next.js configuration enabling component caching, partial prefetching, and Tailwind Turbopack CSS rules. |
| `package.json` | 600 B | Populated | Project manifest defining dependencies (`next@16.4.2`, `react@19.3.0`, `lucide-react`), dev dependencies (`tailwindcss@^4`), and pnpm package manager (`pnpm@11.20.0`). |
| `pnpm-lock.yaml` | 141 KB | Populated | pnpm dependency lockfile resolving exact package versions and integrity hashes. |
| `pnpm-workspace.yaml` | 54 B | Populated | pnpm configuration setting build permissions (`sharp: false`, `unrs-resolver: false`). |
| `README.md` | 1.45 KB | Populated | Default Next.js boilerplate readme template from `create-next-app`. |
| `tsconfig.json` | 666 B | Populated | TypeScript compiler configuration targeting ES2017 with `@/*` path aliases and bundler module resolution. |

### Application Shell (`app/`)
| File | Size | Status | Summary |
| :--- | :--- | :--- | :--- |
| `app/favicon.ico` | 15.1 KB | Populated | Default application favicon. |
| `app/globals.css` | 488 B | Populated | Global stylesheet importing Tailwind CSS v4 and defining dark/light CSS variables. |
| `app/layout.tsx` | 690 B | Populated | Root layout component setting up Geist fonts, metadata, and HTML structure. |
| `app/page.tsx` | 493 B | Populated | Primary landing page layout rendering the Header, Sidebar, and main content area container. |

### Layout Components (`components/layout/`)
| File | Size | Status | Summary |
| :--- | :--- | :--- | :--- |
| `components/layout/CreateMenu.tsx` | 1.79 KB | Populated | Dropdown menu allowing creators to navigate to `/studio/upload` or `/studio/shorts/create`. |
| `components/layout/Footer.tsx` | 0 B | **Empty** | Placeholder stub for the application footer component. |
| `components/layout/Header.tsx` | 3.06 KB | Populated | Top navigation bar containing the VEYRO logo, sidebar toggle, search bar, and action menus. |
| `components/layout/HeaderSearch.tsx` | 5.23 KB | Populated | Desktop search bar supporting query input, sort/duration filter popover, and voice search activation. |
| `components/layout/MobileBottomNav.tsx` | 0 B | **Empty** | Placeholder stub for mobile bottom navigation bar. |
| `components/layout/MobileSearchBar.tsx` | 1.79 KB | Populated | Full-width expandable search bar designed for mobile viewports. |
| `components/layout/NotificationsMenu.tsx` | 5.23 KB | Populated | Bell notification dropdown UI with unread badges, mock items, and mark-as-read state. |
| `components/layout/ProfileMenu.tsx` | 2.70 KB | Populated | User profile dropdown offering links to Profile, Creator Studio, Settings, and Sign In. |
| `components/layout/Sidebar.tsx` | 1.82 KB | Populated | Left navigation sidebar with links to Home, Shorts, Subscriptions, Explore, and Library. |
| `components/layout/VoiceSearchButton.tsx` | 2.28 KB | Populated | Web Speech API speech recognition button feeding voice transcripts directly into search. |

### Home & Feed Components (`components/home/`)
| File | Size | Status | Summary |
| :--- | :--- | :--- | :--- |
| `components/home/CategoryFilter.tsx` | 0 B | **Empty** | Placeholder stub for home feed category chip filters. |
| `components/home/EmptyState.tsx` | 0 B | **Empty** | Placeholder stub for empty query/feed state display. |
| `components/home/FeatureHighlights.tsx` | 0 B | **Empty** | Placeholder stub for hero/featured banner highlights. |
| `components/home/HeroSection.tsx` | 0 B | **Empty** | Placeholder stub for homepage hero section. |
| `components/home/VideoCard.tsx` | 0 B | **Empty** | Placeholder stub for individual video thumbnail card. |
| `components/home/VideoGrid.tsx` | 0 B | **Empty** | Placeholder stub for responsive grid layout rendering video cards. |

### Creator Components (`components/creator/`)
| File | Size | Status | Summary |
| :--- | :--- | :--- | :--- |
| `components/creator/CreatorSupportCard.tsx` | 0 B | **Empty** | Placeholder stub for creator support / tipping / sponsorship widget. |

### Mock Data & Types (`data/`)
| File | Size | Status | Summary |
| :--- | :--- | :--- | :--- |
| `data/categories.ts` | 0 B | **Empty** | Placeholder stub for category definitions / list. |
| `data/videos.ts` | 0 B | **Empty** | Placeholder stub for mock video items / test data. |

### Static Assets (`public/`)
| File | Size | Status | Summary |
| :--- | :--- | :--- | :--- |
| `public/file.svg` | 391 B | Populated | Default Next.js starter icon. |
| `public/globe.svg` | 1.04 KB | Populated | Default Next.js starter icon. |
| `public/images/logo.png` | 262 KB | Populated | VEYRO official branding logo graphic. |
| `public/next.svg` | 1.38 KB | Populated | Default Next.js starter SVG logo. |
| `public/vercel.svg` | 128 B | Populated | Default Vercel starter SVG triangle mark. |
| `public/window.svg` | 385 B | Populated | Default Next.js starter icon. |

---

## 2. Rule & Stack Conflict Analysis

Your declared architecture rules:
- **Framework:** Next.js App Router (`next@16.4.2` present)
- **Language:** TypeScript (`typescript@^5` present)
- **Styling:** Tailwind CSS (`tailwindcss@^4` present)
- **Package Manager:** pnpm (`pnpm@11.20.0` present)
- **Authentication:** Clerk
- **Database:** Supabase for database only (no Supabase Auth, no Supabase Storage)
- **Media:** Backblaze B2 for media (uploading, storage, streaming)

### Conflicts & Gaps Identified:

1. **Authentication Rule Conflict (`components/layout/ProfileMenu.tsx`)**:
   - **Current State:** Hardcodes static guest/mock state with a fallback avatar initial `"V"` and links to `/auth/login`.
   - **Conflict:** Does not integrate Clerk SDK (`@clerk/nextjs`). It lacks Clerk's `<SignedIn>`, `<SignedOut>`, `<UserButton />`, and `<SignInButton />` components, and references `/auth/login` instead of Clerk's sign-in route or modal.

2. **Missing Core SDK Packages (`package.json`)**:
   - Neither Clerk (`@clerk/nextjs`), Supabase (`@supabase/supabase-js`), nor Backblaze B2 client (e.g. `@aws-sdk/client-s3`) are currently listed in `package.json`.
   - These packages need to be installed via `pnpm add`.

3. **Search Navigation Implementation (`components/layout/HeaderSearch.tsx` & `MobileSearchBar.tsx`)**:
   - **Current State:** Both search bars use direct browser manipulation (`window.location.href = ...`) rather than Next.js App Router navigation (`useRouter` from `next/navigation`).
   - **Impact:** Triggers a full page reload rather than a fast client-side transition.

4. **11 Zero-Byte Placeholder Files**:
   - The files under `components/home/`, `components/creator/`, `components/layout/Footer.tsx`, `components/layout/MobileBottomNav.tsx`, and `data/` exist on disk but contain 0 bytes.
   - Any imports attempting to reference them without populating them will cause compile/build failures.

5. **Secrets & Security Audit**:
   - **Status:** **Clean.** No API keys, tokens, Supabase URLs, Clerk secrets, or B2 credentials were found in any files. No `.env` or `.env.local` files are present.

---

## 3. Build Usage Plan (By Page & Prompt)

| File | Build Action | Target Route / Feature | Implementation Role |
| :--- | :---: | :--- | :--- |
| `app/layout.tsx` | **USE** | Global Shell (`/`) | Root layout; wrap with Clerk's `<ClerkProvider>` and theme styles. |
| `app/globals.css` | **USE** | Global Styles | Master CSS with Tailwind v4 setup. |
| `app/page.tsx` | **USE** | Homepage (`/`) | Main landing page combining Header, Sidebar, Categories, Hero, and VideoGrid. |
| `public/images/logo.png` | **USE** | Global Branding | Main brand logo for Header and Mobile views. |
| `components/layout/Header.tsx` | **USE** | Global Shell | Main top navigation bar. |
| `components/layout/Sidebar.tsx` | **USE** | Global Shell (Desktop) | Left collapsible navigation. |
| `components/layout/HeaderSearch.tsx` | **USE** | Search / Global | Desktop search bar (update navigation to `useRouter`). |
| `components/layout/MobileSearchBar.tsx` | **USE** | Search (Mobile) | Mobile search drawer. |
| `components/layout/VoiceSearchButton.tsx`| **USE** | Search | Web Speech API speech-to-text integration. |
| `components/layout/CreateMenu.tsx` | **USE** | Creator Actions | Dropdown linking to `/studio/upload` and `/studio/shorts/create`. |
| `components/layout/NotificationsMenu.tsx`| **USE** | Header Actions | Notification center (eventually connect to Supabase DB for user notifications). |
| `components/layout/ProfileMenu.tsx` | **USE (REFACTOR)**| Auth / Header | Refactor to use Clerk auth components (`UserButton`, `SignInButton`, `SignedIn`, `SignedOut`). |
| `components/layout/MobileBottomNav.tsx` | **USE (POPULATE)**| Global Shell (Mobile) | Bottom navigation for mobile screen sizes (Home, Shorts, Subscriptions, Library). |
| `components/layout/Footer.tsx` | **USE (POPULATE)**| Footer / Static Info | Footer links, copyright, and platform info. |
| `components/home/HeroSection.tsx` | **USE (POPULATE)**| Homepage (`/`) | Featured video/channel banner on top of the home feed. |
| `components/home/CategoryFilter.tsx` | **USE (POPULATE)**| Homepage (`/`) | Filter chips (e.g. "All", "Gaming", "Music", "Tech", "Podcasts"). |
| `components/home/VideoGrid.tsx` | **USE (POPULATE)**| Homepage (`/`) | Responsive grid container rendering video cards. |
| `components/home/VideoCard.tsx` | **USE (POPULATE)**| Homepage / Feeds | Video item card (thumbnail from B2, creator avatar, title, views, timestamp). |
| `components/home/EmptyState.tsx` | **USE (POPULATE)**| Search / Feed | Fallback when search returns 0 results or feeds are empty. |
| `components/home/FeatureHighlights.tsx` | **USE (POPULATE)**| Landing / Explore | Feature promotional cards or highlights section. |
| `components/creator/CreatorSupportCard.tsx`| **USE (POPULATE)**| Video / Creator Page | Creator tip / support card for monetization. |
| `data/categories.ts` | **USE (POPULATE)**| Feed Filtering | Static category list definitions. |
| `data/videos.ts` | **USE (POPULATE)**| Feed Mocking / Seeds | Initial seed video objects linking to Supabase schema format. |
| `public/file.svg`, `globe.svg`, `next.svg`, `vercel.svg`, `window.svg` | **IGNORE** | Unused starter SVGs | Unused default assets from template generation. |

---

## 4. Questions & Decisions Needed Before Proceeding

1. **Clerk Authentication Setup & Routes**:
   - Should we use Clerk's prebuilt hosted/modal authentication or dedicated custom pages (e.g., `/sign-in/[[...sign-in]]` and `/sign-up/[[...sign-up]]`)?
   - Should `ProfileMenu.tsx` use Clerk's turnkey `<UserButton />` (with custom menu items added via `<UserButton.MenuItems>`), or maintain the current custom styling while plugging in Clerk's user state?

2. **Supabase Schema & Client**:
   - Since Supabase is strictly for database (no auth), will user profiles in Supabase link to Clerk via Clerk's `userId` (as `user_id text primary key` or foreign key in Postgres)?
   - Are there already existing SQL migration files, tables, or schema definitions you have designed, or should we define the Supabase schema from scratch?

3. **Backblaze B2 Architecture**:
   - How will videos and thumbnails be served from Backblaze B2: directly via B2 public bucket URLs, through a Cloudflare CDN / custom domain CNAME pointing to B2, or via signed URLs for private content?
   - For uploads, will we use S3-compatible presigned upload URLs generated on a Next.js Server Route/Action?

4. **Empty Files Implementation Order**:
   - Would you like us to proceed with building out the Homepage first (`CategoryFilter`, `VideoGrid`, `VideoCard`, `HeroSection`, `categories.ts`, `videos.ts`), or should we begin by setting up the foundational infrastructure (Clerk auth wrapper, Supabase DB client, B2 media upload utility)?
