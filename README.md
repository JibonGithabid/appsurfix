# AppSurfix — Premium Android APK Download Platform

**Discover. Download. Enjoy.**

AppSurfix is a full-stack Android APK distribution platform built with **React**, **TypeScript**, **Vite**, **Tailwind CSS**, **Lucide Icons**, and **Supabase** (PostgreSQL Database, Authentication, and Storage), ready for free hosting on **Cloudflare Pages**.

---

## Key Capabilities

- **Public Marketplace**: Homepage (Hero search with live dropdown, Featured, Latest, Popular, Categories, Recently Updated), real-time URL-synced Search & Category filtering, and SEO-friendly App Details pages (`/app/:slug`) with screenshot lightbox, package metadata, SHA-256 checksum copy, and honest safety notices.
- **Real APK Download System**: Streams real APK files from Supabase Storage with live progress feedback, calls an atomic deduplicated PostgreSQL RPC (`increment_app_download`) to update download counts, and displays direct storage links.
- **Protected Admin Console (`/admin`)**: Authenticated exclusively via Supabase Auth and verified server-side against `public.admins`. No public signup exists. Includes overview metrics (total apps, downloads, APK storage usage), full CRUD management, automatic unique slug generation, client-side **Web Crypto SHA-256 checksum** calculation, byte-level XHR upload progress for APKs/icons/screenshots, APK replacement, publish/feature toggles, and delete confirmation with storage cleanup.
- **SEO & Google Indexing**: Dynamic `<title>`, meta descriptions, canonical URLs, Open Graph / Twitter cards, Schema.org `SoftwareApplication` JSON-LD on every app page, `public/robots.txt`, build-time sitemap generator (`scripts/generate-sitemap.mjs`), and live Cloudflare Pages Function (`functions/sitemap.xml.ts`).
- **Dual Theme**: Complete Light and Dark mode system built with Tailwind v4 `@custom-variant dark` and zero contrast leaks.

---

## 1. Prerequisites

- Node.js 20+ and npm
- A free [Supabase](https://supabase.com/) project
- A free [Cloudflare Pages](https://pages.cloudflare.com/) account (for production hosting)

---

## 2. Environment Variables

Copy `.env.example` to `.env` and fill in your **public** Supabase values:

```env
VITE_SUPABASE_URL="https://YOUR_PROJECT_REF.supabase.co"
VITE_SUPABASE_ANON_KEY="YOUR_SUPABASE_ANON_KEY"
VITE_SITE_URL="https://your-appsurfix-domain.com"
```

> **Security rule:** Never place the Supabase `service_role` key in any `VITE_*` variable or frontend file. Only `VITE_SUPABASE_URL` and the public `VITE_SUPABASE_ANON_KEY` belong in the browser bundle.

---

## 3. Supabase Database & Security Setup

1. Create a new project in the Supabase Dashboard.
2. Open **SQL Editor → New query** and run:
   - `supabase/migrations/001_initial_schema.sql`
   This creates:
   - `public.apps` (UUID PK, unique slug constraint, SHA-256 format check, timestamps, indexes, `updated_at` trigger)
   - `public.admins` (references `auth.users(id)` — no public write policies so nobody can self-promote)
   - `public.download_events` (internal deduplication table with zero public policies)
   - `public.is_admin(uuid)` (`SECURITY DEFINER` server-side helper)
   - `public.increment_app_download(uuid, text)` (atomic download counter RPC with 10-minute per-client deduplication)
   - Strict **Row Level Security (RLS)** on all tables. Public visitors can ONLY read `apps` where `is_published = true`.
   - First-admin bootstrap RPCs (`has_any_admin()` and atomic `claim_first_admin()`), explicit schema/table grants, and `NOTIFY pgrst, 'reload schema';`.
   - If you previously saw `"Could not find the table public.apps in the schema cache"`, run `supabase/migrations/003_first_admin_and_schema_fix.sql` and follow `SUPABASE_SETUP.md`.

---

## 4. Supabase Storage Bucket Setup

Open **SQL Editor → New query** and run:
- `supabase/migrations/002_storage_policies.sql`

This provisions and secures three buckets:
| Bucket | Max File Size | Allowed Types | Public Read Policy | Write/Delete Policy |
| :--- | :--- | :--- | :--- | :--- |
| `apks` | 200 MB | `.apk` (`application/vnd.android.package-archive`, `application/octet-stream`, `application/zip`) | Only APKs belonging to `is_published = true` apps | Authorized admins only |
| `app-icons` | 2 MB | PNG, JPG, WebP | Only icons referenced by `is_published = true` apps | Authorized admins only |
| `screenshots` | 5 MB | PNG, JPG, WebP | Only screenshots referenced by `is_published = true` apps | Authorized admins only |

> If your Supabase plan restricts max upload size below 200 MB (e.g., 50 MB on the free tier), update both `file_size_limit` in `002_storage_policies.sql` and `FILE_LIMITS.apkMaxBytes` in `src/types/app.ts` to match.

---

## 5. Creating the First Administrator Account

Public registration is intentionally disabled for security:

1. In Supabase Dashboard, go to **Authentication → Providers → Email** and disable **Enable Sign Ups** (recommended so no random user can register).
2. Go to **Authentication → Users → Add user → Create new user**. Enter your administrator email and a strong password, and check **Auto Confirm User**.
3. Copy the new user's **UUID** from the Users list.
4. Open `supabase/seed_first_admin.sql`, replace `'YOUR-AUTH-USER-UUID-HERE'` with that UUID, and run it in the **SQL Editor**:
   ```sql
   INSERT INTO public.admins (user_id)
   VALUES ('YOUR-AUTH-USER-UUID-HERE')
   ON CONFLICT (user_id) DO NOTHING;
   ```
5. Navigate to `/admin` in AppSurfix and sign in with that email and password.

---

## 6. Local Development & Build

```bash
npm install
npm run dev
```

To build for production:

```bash
npm run build
# Optional: generate static sitemap.xml containing live published apps
node scripts/generate-sitemap.mjs
```

---

## 7. Cloudflare Pages Deployment

1. Push this repository to GitHub or GitLab.
2. In Cloudflare Dashboard, go to **Workers & Pages → Create → Pages → Connect to Git**.
3. Configure build settings:
   - **Framework preset**: `Vite`
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
4. Under **Settings → Environment variables**, add for **Production** (and Preview if desired):
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_SITE_URL` (e.g., `https://appsurfix.com`)
5. Deploy.
   - `public/_redirects` automatically enables SPA routing so `/app/:slug` and `/admin` resolve properly on refresh.
   - `functions/sitemap.xml.ts` automatically serves a **live dynamic `/sitemap.xml`** querying published apps from Supabase at the edge!
6. Update the `Sitemap:` URL in `public/robots.txt` to match your production domain.

---

## 8. Connecting Google Search Console

1. Visit [Google Search Console](https://search.google.com/search-console) and add your production domain (`https://your-appsurfix-domain.com`) using **Domain** (recommended via Cloudflare DNS TXT record) or **URL prefix**.
2. Once verified, open **Sitemaps** in the left menu.
3. Submit `sitemap.xml` (full URL: `https://your-appsurfix-domain.com/sitemap.xml`).
4. Confirm `/admin` is disallowed in `public/robots.txt` and tagged `noindex, nofollow`.
5. Use **URL Inspection** on a published `/app/<slug>` page to verify Google sees its unique title, meta description, canonical URL, and `SoftwareApplication` structured data.

---

## 9. Before Launching Publicly

- Replace placeholder instructions in `src/pages/StaticInfoPages.tsx` (`ContactPage`) with your real support email or contact channel.
- Review `PrivacyPage`, `TermsPage`, and `DisclaimerPage` to align with your jurisdiction.
- Ensure only trusted, authorized APKs are uploaded, and never claim an APK is virus-free unless externally scanned.
