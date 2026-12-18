-- AppSurfix Safe Upgrade & Schema-Cache Fix (Idempotent)
-- Paste and run this in the Supabase SQL Editor if you see:
--   "Could not find the table 'public.apps' in the schema cache"
-- OR if you already ran an earlier version of 001_initial_schema.sql and want
-- the atomic first-admin bootstrap RPCs + literal storage policy matching.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Guarantee core tables exist
CREATE TABLE IF NOT EXISTS public.admins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.apps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 2 AND 100),
  slug TEXT NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  short_description TEXT NOT NULL CHECK (char_length(trim(short_description)) BETWEEN 10 AND 240),
  full_description TEXT NOT NULL CHECK (char_length(trim(full_description)) >= 10),
  icon_url TEXT,
  screenshots TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
  features TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
  category TEXT NOT NULL CHECK (char_length(trim(category)) BETWEEN 2 AND 60),
  version TEXT NOT NULL CHECK (char_length(trim(version)) BETWEEN 1 AND 40),
  file_size BIGINT NOT NULL DEFAULT 0 CHECK (file_size >= 0),
  minimum_android_version TEXT NOT NULL CHECK (char_length(trim(minimum_android_version)) BETWEEN 1 AND 40),
  developer_name TEXT NOT NULL CHECK (char_length(trim(developer_name)) BETWEEN 2 AND 100),
  apk_path TEXT NOT NULL CHECK (char_length(trim(apk_path)) > 0),
  sha256 TEXT CHECK (sha256 IS NULL OR sha256 ~ '^[a-fA-F0-9]{64}$'),
  downloads BIGINT NOT NULL DEFAULT 0 CHECK (downloads >= 0),
  is_featured BOOLEAN NOT NULL DEFAULT false,
  is_published BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.download_events (
  id BIGSERIAL PRIMARY KEY,
  app_id UUID NOT NULL REFERENCES public.apps(id) ON DELETE CASCADE,
  client_key TEXT NOT NULL CHECK (char_length(client_key) BETWEEN 8 AND 128),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 2. Explicit schema & table grants for PostgREST
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON TABLE public.apps TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.apps TO authenticated;
GRANT SELECT ON TABLE public.admins TO authenticated;
REVOKE ALL ON TABLE public.download_events FROM anon, authenticated;

-- 3. Authoritative admin check + one-time first-admin bootstrap RPCs
CREATE OR REPLACE FUNCTION public.is_admin(check_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.admins a WHERE a.user_id = check_user_id
  );
$$;

REVOKE ALL ON FUNCTION public.is_admin(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin(UUID) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.has_any_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.admins);
$$;

REVOKE ALL ON FUNCTION public.has_any_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_any_admin() TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.claim_first_admin()
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required to claim administrator access';
  END IF;

  LOCK TABLE public.admins IN SHARE ROW EXCLUSIVE MODE;

  IF EXISTS (SELECT 1 FROM public.admins) THEN
    RETURN false;
  END IF;

  INSERT INTO public.admins (user_id)
  VALUES (v_uid);

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_first_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.claim_first_admin() TO authenticated;

-- 4. Tighten RLS policies (idempotent)
ALTER TABLE public.admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.apps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.download_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can read own record" ON public.admins;
CREATE POLICY "Admins can read own record"
  ON public.admins FOR SELECT TO authenticated USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Public can read published apps" ON public.apps;
CREATE POLICY "Public can read published apps"
  ON public.apps FOR SELECT TO anon, authenticated USING (is_published = true);

DROP POLICY IF EXISTS "Admins can read all apps" ON public.apps;
CREATE POLICY "Admins can read all apps"
  ON public.apps FOR SELECT TO authenticated USING (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Admins can insert apps" ON public.apps;
CREATE POLICY "Admins can insert apps"
  ON public.apps FOR INSERT TO authenticated WITH CHECK (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Admins can update apps" ON public.apps;
CREATE POLICY "Admins can update apps"
  ON public.apps FOR UPDATE TO authenticated
  USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Admins can delete apps" ON public.apps;
CREATE POLICY "Admins can delete apps"
  ON public.apps FOR DELETE TO authenticated USING (public.is_admin(auth.uid()));

-- 5. Tighten image storage read policy to literal position() matching
DROP POLICY IF EXISTS "Public read published app images" ON storage.objects;
CREATE POLICY "Public read published app images"
  ON storage.objects FOR SELECT TO anon, authenticated
  USING (
    bucket_id IN ('app-icons', 'screenshots')
    AND (
      public.is_admin(auth.uid())
      OR EXISTS (
        SELECT 1
        FROM public.apps a
        WHERE a.is_published = true
          AND (
            position(name IN coalesce(a.icon_url, '')) > 0
            OR EXISTS (
              SELECT 1 FROM unnest(a.screenshots) s WHERE position(name IN s) > 0
            )
          )
      )
    )
  );

-- 6. Force PostgREST schema cache reload (fixes PGRST205 immediately)
NOTIFY pgrst, 'reload schema';

-- Quick verification query (uncomment to check):
-- SELECT table_name FROM information_schema.tables
-- WHERE table_schema = 'public' AND table_name IN ('apps', 'admins', 'download_events');
