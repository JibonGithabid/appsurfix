-- AppSurfix Initial Database Schema & Row Level Security (RLS)
-- Run this migration in the Supabase SQL Editor or via Supabase CLI.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------------------------------------------------------------------------
-- 1. Tables
-- ---------------------------------------------------------------------------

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

-- Tracks recent download triggers to deduplicate accidental double-clicks.
CREATE TABLE IF NOT EXISTS public.download_events (
  id BIGSERIAL PRIMARY KEY,
  app_id UUID NOT NULL REFERENCES public.apps(id) ON DELETE CASCADE,
  client_key TEXT NOT NULL CHECK (char_length(client_key) BETWEEN 8 AND 128),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- ---------------------------------------------------------------------------
-- 2. Indexes
-- ---------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_apps_slug ON public.apps (slug);
CREATE INDEX IF NOT EXISTS idx_apps_published_featured
  ON public.apps (is_published, is_featured, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_apps_published_downloads
  ON public.apps (is_published, downloads DESC);
CREATE INDEX IF NOT EXISTS idx_apps_published_created
  ON public.apps (is_published, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_apps_published_updated
  ON public.apps (is_published, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_apps_published_category
  ON public.apps (is_published, category);
CREATE INDEX IF NOT EXISTS idx_download_events_dedupe
  ON public.download_events (app_id, client_key, created_at DESC);

-- ---------------------------------------------------------------------------
-- 3. Triggers & Helper Functions
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = timezone('utc', now());
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_apps_updated_at ON public.apps;
CREATE TRIGGER trg_apps_updated_at
  BEFORE UPDATE ON public.apps
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Authoritative server-side admin check used by RLS policies.
CREATE OR REPLACE FUNCTION public.is_admin(check_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admins a
    WHERE a.user_id = check_user_id
  );
$$;

REVOKE ALL ON FUNCTION public.is_admin(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin(UUID) TO anon, authenticated;

-- Read-only helper so the /admin page knows whether first-admin bootstrap is open.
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

-- Atomic one-time first-admin bootstrap.
-- Uses a table lock so two concurrent callers can never both claim admin.
-- Permanently returns false once at least one admin row exists.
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

-- Secure atomic download counter with 10-minute per-client deduplication.
CREATE OR REPLACE FUNCTION public.increment_app_download(
  p_app_id UUID,
  p_client_key TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clean_key TEXT;
  v_recently_counted BOOLEAN;
  v_new_downloads BIGINT;
  v_is_published BOOLEAN;
BEGIN
  v_clean_key := left(regexp_replace(coalesce(p_client_key, ''), '[^a-zA-Z0-9_-]', '', 'g'), 128);
  IF char_length(v_clean_key) < 8 THEN
    v_clean_key := encode(gen_random_bytes(16), 'hex');
  END IF;

  SELECT is_published, downloads
  INTO v_is_published, v_new_downloads
  FROM public.apps
  WHERE id = p_app_id;

  IF NOT FOUND OR NOT v_is_published THEN
    RAISE EXCEPTION 'App not found or not published';
  END IF;

  -- Prune expired events for this app lazily to keep the table lean.
  DELETE FROM public.download_events
  WHERE app_id = p_app_id
    AND created_at < timezone('utc', now()) - INTERVAL '1 hour';

  SELECT EXISTS (
    SELECT 1
    FROM public.download_events de
    WHERE de.app_id = p_app_id
      AND de.client_key = v_clean_key
      AND de.created_at >= timezone('utc', now()) - INTERVAL '10 minutes'
  ) INTO v_recently_counted;

  IF v_recently_counted THEN
    RETURN jsonb_build_object(
      'counted', false,
      'downloads', v_new_downloads
    );
  END IF;

  INSERT INTO public.download_events (app_id, client_key)
  VALUES (p_app_id, v_clean_key);

  UPDATE public.apps
  SET downloads = downloads + 1
  WHERE id = p_app_id
  RETURNING downloads INTO v_new_downloads;

  RETURN jsonb_build_object(
    'counted', true,
    'downloads', v_new_downloads
  );
END;
$$;

REVOKE ALL ON FUNCTION public.increment_app_download(UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.increment_app_download(UUID, TEXT) TO anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. Schema & Table Grants (required for PostgREST exposure)
-- ---------------------------------------------------------------------------

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON TABLE public.apps TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.apps TO authenticated;
GRANT SELECT ON TABLE public.admins TO authenticated;

-- ---------------------------------------------------------------------------
-- 5. Row Level Security (RLS)
-- ---------------------------------------------------------------------------

ALTER TABLE public.admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.apps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.download_events ENABLE ROW LEVEL SECURITY;

-- admins: users may only check whether their own UID is authorized.
-- No INSERT/UPDATE/DELETE policies exist so nobody can self-promote via API.
DROP POLICY IF EXISTS "Admins can read own record" ON public.admins;
CREATE POLICY "Admins can read own record"
  ON public.admins
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

-- apps: public visitors can ONLY read published applications.
DROP POLICY IF EXISTS "Public can read published apps" ON public.apps;
CREATE POLICY "Public can read published apps"
  ON public.apps
  FOR SELECT
  TO anon, authenticated
  USING (is_published = true);

-- apps: authorized administrators have full read access (including drafts).
DROP POLICY IF EXISTS "Admins can read all apps" ON public.apps;
CREATE POLICY "Admins can read all apps"
  ON public.apps
  FOR SELECT
  TO authenticated
  USING (public.is_admin(auth.uid()));

-- apps: only authorized administrators can insert, update, or delete.
DROP POLICY IF EXISTS "Admins can insert apps" ON public.apps;
CREATE POLICY "Admins can insert apps"
  ON public.apps
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Admins can update apps" ON public.apps;
CREATE POLICY "Admins can update apps"
  ON public.apps
  FOR UPDATE
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Admins can delete apps" ON public.apps;
CREATE POLICY "Admins can delete apps"
  ON public.apps
  FOR DELETE
  TO authenticated
  USING (public.is_admin(auth.uid()));

-- download_events: locked down completely (written only by SECURITY DEFINER RPC).
REVOKE ALL ON TABLE public.download_events FROM anon, authenticated;

-- ---------------------------------------------------------------------------
-- 6. Reload PostgREST schema cache immediately
-- ---------------------------------------------------------------------------
NOTIFY pgrst, 'reload schema';
