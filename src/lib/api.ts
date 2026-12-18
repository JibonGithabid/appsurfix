import {
  APP_CATEGORIES,
  AdminOverviewStats,
  AppFormInput,
  AppRecord,
  CategoryCount,
  HomeCatalogData,
  STORAGE_BUCKETS,
} from '../types/app';
import {
  getPublicApkUrl,
  getPublicStorageUrl,
  isSupabaseConfigured,
  missingSupabaseVars,
  supabase,
  supabaseAnonKey,
  supabaseUrl,
} from './supabase';
import {
  buildUniqueStoragePath,
  extractStoragePathFromPublicUrl,
  getOrCreateClientDownloadKey,
  sanitizeSearchTerm,
  slugify,
} from './utils';

export interface DiagnosticCheck {
  id: string;
  label: string;
  status: 'ok' | 'warning' | 'error';
  detail: string;
}

export function isSchemaCacheError(err: unknown): boolean {
  if (!err) return false;
  const code = typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code ?? '') : '';
  const msg =
    typeof err === 'string'
      ? err
      : err instanceof Error
        ? err.message
        : typeof err === 'object' && 'message' in err
          ? String((err as { message?: unknown }).message ?? '')
          : '';
  const lower = msg.toLowerCase();
  return (
    code === 'PGRST205' ||
    code === 'PGRST202' ||
    code === '42P01' ||
    lower.includes('schema cache') ||
    lower.includes('could not find the table') ||
    lower.includes('could not find the function') ||
    (lower.includes('relation') && lower.includes('does not exist'))
  );
}

export function formatSupabaseError(err: unknown, fallback = 'Database request failed.'): string {
  const raw =
    typeof err === 'string'
      ? err
      : err instanceof Error
        ? err.message
        : typeof err === 'object' && err && 'message' in err
          ? String((err as { message?: unknown }).message ?? '')
          : '';

  if (isSchemaCacheError(err)) {
    return `${raw || 'Table not found in schema cache.'} Run supabase/migrations/001_initial_schema.sql and 003_first_admin_and_schema_fix.sql in your Supabase SQL Editor, verify VITE_SUPABASE_URL points to the same project, and execute: NOTIFY pgrst, 'reload schema';`;
  }
  return raw || fallback;
}

function ensureClient() {
  if (!supabase) {
    throw new Error('Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
  }
  return supabase;
}

// ---------------------------------------------------------------------------
// Public Catalog Queries (RLS guarantees only is_published = true rows)
// ---------------------------------------------------------------------------

export async function getHomeCatalog(): Promise<HomeCatalogData> {
  if (!supabase) {
    return {
      featured: [],
      latest: [],
      popular: [],
      recentlyUpdated: [],
      categories: APP_CATEGORIES.map((c) => ({ name: c.name, slug: c.slug, count: 0 })),
    };
  }

  const [featuredRes, latestRes, popularRes, updatedRes, allCatsRes] = await Promise.all([
    supabase
      .from('apps')
      .select('*')
      .eq('is_published', true)
      .eq('is_featured', true)
      .order('updated_at', { ascending: false })
      .limit(6),
    supabase
      .from('apps')
      .select('*')
      .eq('is_published', true)
      .order('created_at', { ascending: false })
      .limit(8),
    supabase
      .from('apps')
      .select('*')
      .eq('is_published', true)
      .order('downloads', { ascending: false })
      .limit(8),
    supabase
      .from('apps')
      .select('*')
      .eq('is_published', true)
      .order('updated_at', { ascending: false })
      .limit(8),
    supabase.from('apps').select('category').eq('is_published', true),
  ]);

  if (featuredRes.error) throw new Error(formatSupabaseError(featuredRes.error));
  if (latestRes.error) throw new Error(formatSupabaseError(latestRes.error));
  if (popularRes.error) throw new Error(formatSupabaseError(popularRes.error));
  if (updatedRes.error) throw new Error(formatSupabaseError(updatedRes.error));
  if (allCatsRes.error) throw new Error(formatSupabaseError(allCatsRes.error));

  const countMap = new Map<string, number>();
  (allCatsRes.data ?? []).forEach((row: { category: string }) => {
    const key = row.category.toLowerCase();
    countMap.set(key, (countMap.get(key) ?? 0) + 1);
  });

  const categories: CategoryCount[] = APP_CATEGORIES.map((cat) => ({
    name: cat.name,
    slug: cat.slug,
    count: countMap.get(cat.name.toLowerCase()) ?? 0,
  }));

  return {
    featured: (featuredRes.data ?? []) as AppRecord[],
    latest: (latestRes.data ?? []) as AppRecord[],
    popular: (popularRes.data ?? []) as AppRecord[],
    recentlyUpdated: (updatedRes.data ?? []) as AppRecord[],
    categories,
  };
}

export async function searchPublishedApps(params: {
  query?: string;
  category?: string;
  sort?: 'popular' | 'latest' | 'updated' | 'name';
}): Promise<AppRecord[]> {
  if (!supabase) return [];

  let q = supabase.from('apps').select('*').eq('is_published', true);

  if (params.category && params.category !== 'all') {
    q = q.ilike('category', params.category);
  }

  const cleaned = sanitizeSearchTerm(params.query ?? '');
  if (cleaned) {
    const pattern = `%${cleaned}%`;
    q = q.or(
      `name.ilike.${pattern},short_description.ilike.${pattern},full_description.ilike.${pattern},category.ilike.${pattern},developer_name.ilike.${pattern}`
    );
  }

  switch (params.sort) {
    case 'latest':
      q = q.order('created_at', { ascending: false });
      break;
    case 'updated':
      q = q.order('updated_at', { ascending: false });
      break;
    case 'name':
      q = q.order('name', { ascending: true });
      break;
    case 'popular':
    default:
      q = q.order('downloads', { ascending: false });
      break;
  }

  const { data, error } = await q.limit(60);
  if (error) throw new Error(formatSupabaseError(error));
  return (data ?? []) as AppRecord[];
}

export async function getPublishedAppBySlug(slug: string): Promise<AppRecord | null> {
  if (!supabase) return null;
  const safeSlug = slug.trim().toLowerCase();
  if (!safeSlug) return null;

  const { data, error } = await supabase
    .from('apps')
    .select('*')
    .eq('slug', safeSlug)
    .eq('is_published', true)
    .maybeSingle();

  if (error) throw new Error(formatSupabaseError(error));
  return (data as AppRecord | null) ?? null;
}

export async function getRelatedApps(category: string, excludeId: string): Promise<AppRecord[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('apps')
    .select('*')
    .eq('is_published', true)
    .eq('category', category)
    .neq('id', excludeId)
    .order('downloads', { ascending: false })
    .limit(4);
  if (error) return [];
  return (data ?? []) as AppRecord[];
}

export async function recordDownloadEvent(appId: string): Promise<{ counted: boolean; downloads: number } | null> {
  const client = ensureClient();
  const clientKey = getOrCreateClientDownloadKey();
  const { data, error } = await client.rpc('increment_app_download', {
    p_app_id: appId,
    p_client_key: clientKey,
  });
  if (error) {
    console.warn('Could not record download count:', error.message);
    return null;
  }
  return data as { counted: boolean; downloads: number };
}

/**
 * Downloads the actual APK stored in Supabase Storage with live progress when CORS allows
 * ReadableStream inspection, falling back cleanly to a direct anchor download attribute.
 */
export async function downloadApkWithProgress(
  app: AppRecord,
  onProgress: (percent: number | null, receivedBytes: number, totalBytes: number) => void
): Promise<string> {
  const downloadUrl = getPublicApkUrl(app.apk_path);
  if (!downloadUrl) {
    throw new Error('Download URL is unavailable because Supabase Storage is not configured.');
  }

  const filename = `${slugify(app.name) || 'app'}-v${slugify(app.version) || '1'}.apk`;

  const response = await fetch(downloadUrl, { method: 'GET' });
  if (!response.ok) {
    throw new Error(`Storage returned HTTP ${response.status}. Ensure the APK exists and is published.`);
  }

  const contentLengthHeader = response.headers.get('content-length');
  const totalBytes = contentLengthHeader ? Number(contentLengthHeader) : app.file_size || 0;

  if (!response.body) {
    const blob = await response.blob();
    triggerBlobSave(blob, filename);
    onProgress(100, blob.size, blob.size);
    return downloadUrl;
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      received += value.byteLength;
      const pct = totalBytes > 0 ? Math.min(99, Math.round((received / totalBytes) * 100)) : null;
      onProgress(pct, received, totalBytes);
    }
  }

  const blob = new Blob(chunks as BlobPart[], { type: 'application/vnd.android.package-archive' });
  triggerBlobSave(blob, filename);
  onProgress(100, received, totalBytes || received);
  return downloadUrl;
}

function triggerBlobSave(blob: Blob, filename: string): void {
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  anchor.rel = 'noopener noreferrer';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 15_000);
}

// ---------------------------------------------------------------------------
// Admin Authentication Verification (never relies on client-side flags)
// ---------------------------------------------------------------------------

export async function verifyAdminMembership(userId: string): Promise<boolean> {
  if (!supabase || !userId) return false;
  const { data, error } = await supabase
    .from('admins')
    .select('id')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    console.warn('Admin verification check failed:', error.message);
    return false;
  }
  return Boolean(data?.id);
}

/**
 * Checks whether at least one row exists in public.admins via SECURITY DEFINER RPC.
 * Returns null if the RPC/table is missing so the UI can show setup diagnostics instead of guessing.
 */
export async function checkHasAnyAdmin(): Promise<{
  exists: boolean | null;
  error?: string;
  schemaMissing?: boolean;
}> {
  if (!supabase) {
    return { exists: null, error: 'Supabase environment variables are not configured.' };
  }
  const { data, error } = await supabase.rpc('has_any_admin');
  if (error) {
    return {
      exists: null,
      error: formatSupabaseError(error),
      schemaMissing: isSchemaCacheError(error),
    };
  }
  return { exists: Boolean(data) };
}

/**
 * Atomically claims the first administrator role for the currently signed-in Supabase user.
 * Permanently returns false once public.admins contains any row.
 */
export async function claimFirstAdmin(): Promise<boolean> {
  const client = ensureClient();
  const { data, error } = await client.rpc('claim_first_admin');
  if (error) {
    throw new Error(formatSupabaseError(error, 'Could not claim first administrator role.'));
  }
  return Boolean(data);
}

/**
 * Runs real, read-only probes against the connected Supabase project so the Admin
 * Setup & Diagnostics tab reports strictly verified status (never assumed success).
 */
export async function runBackendDiagnostics(): Promise<DiagnosticCheck[]> {
  const checks: DiagnosticCheck[] = [];

  if (!isSupabaseConfigured || !supabase) {
    checks.push({
      id: 'env',
      label: 'Supabase environment variables',
      status: 'error',
      detail: `Missing: ${missingSupabaseVars.join(', ')}`,
    });
    return checks;
  }

  checks.push({
    id: 'env',
    label: 'Supabase environment variables',
    status: 'ok',
    detail: 'VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are present (no service role key exposed).',
  });

  // 1. public.apps table & schema cache check
  const appsProbe = await supabase.from('apps').select('id', { head: true, count: 'exact' }).limit(1);
  if (appsProbe.error) {
    checks.push({
      id: 'apps_table',
      label: 'public.apps table & schema cache',
      status: 'error',
      detail: formatSupabaseError(appsProbe.error),
    });
  } else {
    checks.push({
      id: 'apps_table',
      label: 'public.apps table & schema cache',
      status: 'ok',
      detail: `Verified reachable (${appsProbe.count ?? 0} visible row(s) under current RLS scope).`,
    });
  }

  // 2. public.admins table check
  const adminsProbe = await supabase.from('admins').select('id').limit(1);
  if (adminsProbe.error) {
    checks.push({
      id: 'admins_table',
      label: 'public.admins table & RLS',
      status: 'error',
      detail: formatSupabaseError(adminsProbe.error),
    });
  } else {
    checks.push({
      id: 'admins_table',
      label: 'public.admins table & RLS',
      status: 'ok',
      detail: 'Reachable and protected by row-level security.',
    });
  }

  // 3. First-admin bootstrap lock check
  const bootstrapProbe = await supabase.rpc('has_any_admin');
  if (bootstrapProbe.error) {
    checks.push({
      id: 'bootstrap_rpc',
      label: 'First-admin setup RPC (has_any_admin)',
      status: 'warning',
      detail: formatSupabaseError(bootstrapProbe.error),
    });
  } else {
    checks.push({
      id: 'bootstrap_rpc',
      label: 'First-admin setup RPC (has_any_admin)',
      status: bootstrapProbe.data ? 'ok' : 'warning',
      detail: bootstrapProbe.data
        ? 'At least one administrator exists; first-admin claim is permanently locked.'
        : 'No administrator claimed yet. Run claim_first_admin() or seed_first_admin.sql.',
    });
  }

  // 4. Storage buckets reachability (using list with limit 1 — no writes)
  for (const bucket of [STORAGE_BUCKETS.apks, STORAGE_BUCKETS.icons, STORAGE_BUCKETS.screenshots]) {
    const listProbe = await supabase.storage.from(bucket).list('', { limit: 1 });
    if (listProbe.error) {
      checks.push({
        id: `bucket_${bucket}`,
        label: `Storage bucket "${bucket}"`,
        status: 'error',
        detail: `${listProbe.error.message}. Run supabase/migrations/002_storage_policies.sql.`,
      });
    } else {
      checks.push({
        id: `bucket_${bucket}`,
        label: `Storage bucket "${bucket}"`,
        status: 'ok',
        detail: 'Accessible under current session policies.',
      });
    }
  }

  return checks;
}

// ---------------------------------------------------------------------------
// Admin App Management
// ---------------------------------------------------------------------------

export async function getAllAppsAdmin(): Promise<AppRecord[]> {
  const client = ensureClient();
  const { data, error } = await client
    .from('apps')
    .select('*')
    .order('updated_at', { ascending: false });
  if (error) throw new Error(formatSupabaseError(error));
  return (data ?? []) as AppRecord[];
}

export async function getAdminOverviewStats(): Promise<AdminOverviewStats> {
  const apps = await getAllAppsAdmin();
  const totalDownloads = apps.reduce((sum, a) => sum + Number(a.downloads || 0), 0);
  const totalStorageBytes = apps.reduce((sum, a) => sum + Number(a.file_size || 0), 0);
  const publishedApps = apps.filter((a) => a.is_published).length;
  const latestUploaded = [...apps]
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 5);
  const recentlyUpdated = [...apps]
    .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime())
    .slice(0, 5);

  return {
    totalApps: apps.length,
    publishedApps,
    draftApps: apps.length - publishedApps,
    totalDownloads,
    totalStorageBytes,
    latestUploaded,
    recentlyUpdated,
  };
}

/**
 * Uploads a file directly to Supabase Storage using XMLHttpRequest with the
 * authenticated admin's JWT token to report genuine byte-level upload progress.
 */
export async function uploadAssetWithProgress(params: {
  bucket: string;
  file: File;
  slug: string;
  extensionFallback: string;
  contentType?: string;
  onProgress?: (percent: number) => void;
}): Promise<{ path: string; publicUrl: string }> {
  const client = ensureClient();
  const {
    data: { session },
    error: sessionError,
  } = await client.auth.getSession();

  if (sessionError || !session?.access_token) {
    throw new Error('Your administrator session has expired. Please sign in again.');
  }

  const objectPath = buildUniqueStoragePath(params.slug, params.file.name, params.extensionFallback);
  const encodedPath = objectPath
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  const uploadEndpoint = `${supabaseUrl}/storage/v1/object/${encodeURIComponent(params.bucket)}/${encodedPath}`;
  const mimeType = params.contentType || params.file.type || 'application/octet-stream';

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', uploadEndpoint, true);
    xhr.setRequestHeader('Authorization', `Bearer ${session.access_token}`);
    xhr.setRequestHeader('apikey', supabaseAnonKey);
    xhr.setRequestHeader('Content-Type', mimeType);
    xhr.setRequestHeader('x-upsert', 'false');

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && params.onProgress) {
        const pct = Math.min(99, Math.round((event.loaded / event.total) * 100));
        params.onProgress(pct);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        params.onProgress?.(100);
        resolve();
      } else {
        let message = `Upload failed (HTTP ${xhr.status}).`;
        try {
          const parsed = JSON.parse(xhr.responseText) as { message?: string; error?: string };
          if (parsed.message || parsed.error) {
            message = parsed.message || parsed.error || message;
          }
        } catch {
          // keep default HTTP message
        }
        reject(new Error(message));
      }
    };

    xhr.onerror = () => {
      reject(new Error('Network error during file upload. Check your connection and storage policies.'));
    };

    xhr.send(params.file);
  });

  return {
    path: objectPath,
    publicUrl: getPublicStorageUrl(params.bucket, objectPath),
  };
}

export async function ensureUniqueSlug(desiredSlug: string, excludeId?: string): Promise<string> {
  const client = ensureClient();
  const base = slugify(desiredSlug) || 'app';

  const { data, error } = await client.from('apps').select('id, slug').ilike('slug', `${base}%`);
  if (error) throw new Error(formatSupabaseError(error));
  const existing = (data ?? []).filter((r: { id: string; slug: string }) => r.id !== excludeId);
  const taken = new Set(existing.map((r: { slug: string }) => r.slug));

  if (!taken.has(base)) return base;

  let suffix = 2;
  while (taken.has(`${base}-${suffix}`)) {
    suffix += 1;
  }
  return `${base}-${suffix}`;
}

export async function createAppRecord(payload: {
  form: AppFormInput;
  apk_path: string;
  file_size: number;
  sha256: string;
  icon_url: string | null;
  screenshots: string[];
}): Promise<AppRecord> {
  const client = ensureClient();
  const uniqueSlug = await ensureUniqueSlug(payload.form.slug || payload.form.name);

  const { data, error } = await client
    .from('apps')
    .insert({
      name: payload.form.name.trim(),
      slug: uniqueSlug,
      short_description: payload.form.short_description.trim(),
      full_description: payload.form.full_description.trim(),
      category: payload.form.category.trim(),
      version: payload.form.version.trim(),
      minimum_android_version: payload.form.minimum_android_version.trim(),
      developer_name: payload.form.developer_name.trim(),
      features: payload.form.features.map((f) => f.trim()).filter(Boolean),
      is_featured: payload.form.is_featured,
      is_published: payload.form.is_published,
      apk_path: payload.apk_path,
      file_size: payload.file_size,
      sha256: payload.sha256,
      icon_url: payload.icon_url,
      screenshots: payload.screenshots,
    })
    .select('*')
    .single();

  if (error) throw new Error(formatSupabaseError(error));
  return data as AppRecord;
}

export async function updateAppRecord(
  id: string,
  updates: Partial<{
    name: string;
    slug: string;
    short_description: string;
    full_description: string;
    category: string;
    version: string;
    minimum_android_version: string;
    developer_name: string;
    features: string[];
    is_featured: boolean;
    is_published: boolean;
    icon_url: string | null;
    screenshots: string[];
    apk_path: string;
    file_size: number;
    sha256: string;
  }>
): Promise<AppRecord> {
  const client = ensureClient();
  const cleanUpdates = { ...updates };

  if (cleanUpdates.slug) {
    cleanUpdates.slug = await ensureUniqueSlug(cleanUpdates.slug, id);
  }

  const { data, error } = await client
    .from('apps')
    .update(cleanUpdates)
    .eq('id', id)
    .select('*')
    .single();

  if (error) throw new Error(formatSupabaseError(error));
  return data as AppRecord;
}

export async function removeStorageObjectsQuietly(bucket: string, paths: string[]): Promise<void> {
  if (!supabase) return;
  const clean = paths.filter(Boolean);
  if (clean.length === 0) return;
  const { error } = await supabase.storage.from(bucket).remove(clean);
  if (error) {
    console.warn(`Could not clean up storage objects in ${bucket}:`, error.message);
  }
}

export async function deleteAppRecord(app: AppRecord): Promise<void> {
  const client = ensureClient();

  const { error } = await client.from('apps').delete().eq('id', app.id);
  if (error) throw new Error(formatSupabaseError(error));

  // Clean up associated storage objects after database row deletion succeeds.
  const iconPath = app.icon_url ? extractStoragePathFromPublicUrl(app.icon_url, STORAGE_BUCKETS.icons) : null;
  const screenshotPaths = (app.screenshots ?? [])
    .map((url) => extractStoragePathFromPublicUrl(url, STORAGE_BUCKETS.screenshots))
    .filter((p): p is string => Boolean(p));

  await Promise.all([
    app.apk_path ? removeStorageObjectsQuietly(STORAGE_BUCKETS.apks, [app.apk_path]) : Promise.resolve(),
    iconPath ? removeStorageObjectsQuietly(STORAGE_BUCKETS.icons, [iconPath]) : Promise.resolve(),
    screenshotPaths.length > 0
      ? removeStorageObjectsQuietly(STORAGE_BUCKETS.screenshots, screenshotPaths)
      : Promise.resolve(),
  ]);
}
