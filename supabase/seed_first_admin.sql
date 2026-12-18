-- Promote an existing Supabase Auth user to AppSurfix Administrator.
--
-- Option A (Recommended — lookup directly by email):
-- 1. In your Supabase Dashboard, go to Authentication -> Users -> Add user -> Create new user.
-- 2. Check "Auto Confirm User" when creating the account.
-- 3. Replace 'admin@yourdomain.com' below with that user's email and run in SQL Editor.

INSERT INTO public.admins (user_id)
SELECT id
FROM auth.users
WHERE email = 'admin@yourdomain.com'
LIMIT 1
ON CONFLICT (user_id) DO NOTHING;

-- Option B (Direct UUID insert):
-- Replace 'YOUR-AUTH-USER-UUID-HERE' with the UUID from Authentication -> Users:
--
-- INSERT INTO public.admins (user_id)
-- VALUES ('YOUR-AUTH-USER-UUID-HERE')
-- ON CONFLICT (user_id) DO NOTHING;

-- Verify who is authorized:
SELECT a.id, a.user_id, u.email, a.created_at
FROM public.admins a
JOIN auth.users u ON u.id = a.user_id
ORDER BY a.created_at ASC;
