-- AppSurfix Storage Buckets & Access Policies
-- Run AFTER 001_initial_schema.sql in the Supabase SQL Editor.

-- ---------------------------------------------------------------------------
-- 1. Buckets
-- ---------------------------------------------------------------------------

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'apks',
    'apks',
    true,
    209715200, -- 200 MB limit (note: Supabase Free tier caps uploads at 50 MB)
    ARRAY['application/vnd.android.package-archive', 'application/octet-stream', 'application/zip']
  ),
  (
    'app-icons',
    'app-icons',
    true,
    2097152, -- 2 MB
    ARRAY['image/png', 'image/jpeg', 'image/webp']
  ),
  (
    'screenshots',
    'screenshots',
    true,
    5242880, -- 5 MB
    ARRAY['image/png', 'image/jpeg', 'image/webp']
  )
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- ---------------------------------------------------------------------------
-- 2. Storage Object RLS Policies
-- ---------------------------------------------------------------------------

-- apks: allow public download ONLY for APK paths belonging to published apps.
-- Administrators can always read any APK object.
DROP POLICY IF EXISTS "Public read published APKs" ON storage.objects;
CREATE POLICY "Public read published APKs"
  ON storage.objects
  FOR SELECT
  TO anon, authenticated
  USING (
    bucket_id = 'apks'
    AND (
      public.is_admin(auth.uid())
      OR EXISTS (
        SELECT 1
        FROM public.apps a
        WHERE a.apk_path = name
          AND a.is_published = true
      )
    )
  );

-- app-icons & screenshots: allow public read for published app imagery (admins read all).
-- Uses exact substring matching via position() so underscores/percent signs are treated literally.
DROP POLICY IF EXISTS "Public read published app images" ON storage.objects;
CREATE POLICY "Public read published app images"
  ON storage.objects
  FOR SELECT
  TO anon, authenticated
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

-- Upload / Replace / Delete restricted exclusively to authorized administrators.
DROP POLICY IF EXISTS "Admins upload app assets" ON storage.objects;
CREATE POLICY "Admins upload app assets"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id IN ('apks', 'app-icons', 'screenshots')
    AND public.is_admin(auth.uid())
  );

DROP POLICY IF EXISTS "Admins update app assets" ON storage.objects;
CREATE POLICY "Admins update app assets"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id IN ('apks', 'app-icons', 'screenshots')
    AND public.is_admin(auth.uid())
  )
  WITH CHECK (
    bucket_id IN ('apks', 'app-icons', 'screenshots')
    AND public.is_admin(auth.uid())
  );

DROP POLICY IF EXISTS "Admins delete app assets" ON storage.objects;
CREATE POLICY "Admins delete app assets"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id IN ('apks', 'app-icons', 'screenshots')
    AND public.is_admin(auth.uid())
  );

-- Ensure API schema cache reflects any policy/bucket changes immediately.
NOTIFY pgrst, 'reload schema';
