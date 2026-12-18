# AppSurfix — Manual Supabase Setup & Troubleshooting Guide

Because Supabase database migrations, authentication provider settings, and environment variables live in your private Supabase account, follow these exact steps once to connect AppSurfix to a real backend.

> **Security rule:** Never paste your `service_role` secret key into `.env`, `VITE_*` variables, or frontend code. AppSurfix only requires your **Project URL** (`VITE_SUPABASE_URL`) and **public anon/publishable key** (`VITE_SUPABASE_ANON_KEY`).

---

## Step 1: Configure Environment Variables

In your local `.env` file (or in your hosting platform's Environment Variables panel such as Cloudflare Pages):

```env
VITE_SUPABASE_URL="https://YOUR_PROJECT_REF.supabase.co"
VITE_SUPABASE_ANON_KEY="YOUR_SUPABASE_ANON_KEY"
VITE_SITE_URL="https://your-appsurfix-domain.com"
```

Find both Supabase values in **Supabase Dashboard → Project Settings → API** (or **Data API**).

Restart the dev server or redeploy after saving environment variables so Vite picks them up.

---

## Step 2: Run Database Migrations (In Order)

Open **Supabase Dashboard → SQL Editor → New query**, paste the contents of each file, and click **Run**:

1. **`supabase/migrations/001_initial_schema.sql`**
   - Creates `public.admins`, `public.apps`, `public.download_events`
   - Adds indexes, `updated_at` trigger, `is_admin()`, `has_any_admin()`, `claim_first_admin()`, and `increment_app_download()`
   - Grants `public` schema usage & table privileges to `anon` / `authenticated`
   - Enables Row Level Security (RLS) on every table
   - Reloads the PostgREST schema cache (`NOTIFY pgrst, 'reload schema';`)

2. **`supabase/migrations/002_storage_policies.sql`**
   - Creates `apks`, `app-icons`, and `screenshots` storage buckets
   - Configures strict RLS on `storage.objects`: public visitors can read/download **only** assets tied to `is_published = true` apps; only verified admins can upload, replace, or delete files.

> **Supabase Free Tier note:** The `apks` bucket limit is set to 200 MB in SQL, but Supabase Free tier enforces a 50 MB maximum per file at the API layer. For APKs larger than 50 MB, either upgrade your Supabase plan or adjust `FILE_LIMITS.apkMaxBytes` in `src/types/app.ts` to match your plan.

---

## Step 3: Fix `"Could not find the table 'public.apps' in the schema cache"`

If you see this error (`PGRST205` / `42P01`), run these checks in order:

1. **Run `supabase/migrations/003_first_admin_and_schema_fix.sql`** in the Supabase SQL Editor. It is idempotent (safe to re-run): it ensures `public.apps`, `public.admins`, and `public.download_events` exist, applies explicit grants, enables RLS, adds the first-admin bootstrap RPCs, and executes:
   ```sql
   NOTIFY pgrst, 'reload schema';
   ```
2. **Verify your `VITE_SUPABASE_URL` matches the exact project** where you ran the SQL Editor query (a common mistake is running SQL in one Supabase project while pointing `.env` at a different project ref).
3. **Verify the `public` schema is exposed**:
   In **Supabase Dashboard → Project Settings → Data API (or API Settings)**, ensure `public` is listed under **Exposed schemas**.
4. **Confirm the tables exist** in SQL Editor:
   ```sql
   SELECT table_name
   FROM information_schema.tables
   WHERE table_schema = 'public'
     AND table_name IN ('apps', 'admins', 'download_events');
   ```
   You should see all 3 rows returned.

---

## Step 4: Set Up Your First Administrator Account

You have **two secure options** (no `service_role` key needed in the frontend):

### Option A: One-Time First-Admin Claim in `/admin` (Fastest)
1. Ensure migrations `001`–`003` have been executed so `public.has_any_admin()` and `public.claim_first_admin()` exist.
2. In **Supabase Dashboard → Authentication → Users → Add user → Create new user**, create your email/password account and check **Auto Confirm User**.
3. Open `/admin` in AppSurfix. While `public.admins` is completely empty, `/admin` shows the **First-Admin Setup** banner.
4. Sign in with that new Supabase Auth account and click **Claim First Administrator Role**.
   - PostgreSQL locks `public.admins` atomically during the insert so **only the very first authenticated user** can ever claim admin access.
   - Once claimed, `claim_first_admin()` permanently locks itself and the setup screen disappears forever.
5. In **Supabase Dashboard → Authentication → Sign In / Providers → Email**, disable **Allow new users to sign up** so strangers cannot register accounts.

### Option B: Manual SQL Insert (`supabase/seed_first_admin.sql`)
1. Create your user in **Authentication → Users → Add user** (check **Auto Confirm User**).
2. Run `supabase/seed_first_admin.sql` in the SQL Editor after replacing `'admin@yourdomain.com'` with your email (or using your user UUID).
3. Disable public sign-ups in **Authentication → Providers → Email**.

---

## Step 5: Verify Everything Live Inside `/admin`

After signing in to `/admin`, open the **System & Setup** tab and click **Run live checks**. AppSurfix will probe your actual Supabase project and report verified pass/fail status for:
- Frontend environment variables
- `public.apps` table & PostgREST schema cache
- `public.admins` table & `is_admin()` RPC
- First-admin bootstrap lock (`has_any_admin()` RPC)
- Storage buckets (`apks`, `app-icons`, `screenshots`)

Nothing is marked green unless the live response succeeds.
