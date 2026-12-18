import { APP_CATEGORIES, FILE_LIMITS } from '../types/app';

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let idx = 0;
  let value = bytes;
  while (value >= 1024 && idx < units.length - 1) {
    value /= 1024;
    idx += 1;
  }
  const precision = idx === 0 ? 0 : value >= 100 ? 0 : value >= 10 ? 1 : 2;
  return `${value.toFixed(precision)} ${units[idx]}`;
}

export function formatCount(value: number): string {
  if (!Number.isFinite(value) || value < 0) return '0';
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return value.toLocaleString('en-US');
}

export function formatDate(isoString: string): string {
  try {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return '—';
    return new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(date);
  } catch {
    return '—';
  }
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
}

/**
 * Strips characters that carry syntactic meaning in PostgREST filter strings
 * so search terms remain pure literal substrings.
 */
export function sanitizeSearchTerm(input: string): string {
  return input
    .trim()
    .replace(/[,()*%"'\\;]/g, ' ')
    .replace(/\s+/g, ' ')
    .slice(0, 80);
}

/**
 * Blocks javascript:, vbscript:, data: (except optional raster image data urls when disallowed)
 * so external href and src values are strictly safe.
 */
export function isSafeUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function getCategorySlugByName(name: string): string {
  const found = APP_CATEGORIES.find((c) => c.name.toLowerCase() === name.toLowerCase());
  return found ? found.slug : slugify(name);
}

export function getCategoryNameBySlug(slug: string): string | null {
  const found = APP_CATEGORIES.find((c) => c.slug === slug.toLowerCase());
  return found ? found.name : null;
}

export function sanitizeFilenameSegment(name: string): string {
  const cleaned = name
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return cleaned || 'file';
}

export function buildUniqueStoragePath(slug: string, originalName: string, extensionFallback: string): string {
  const safeSlug = slugify(slug) || 'app';
  const dotIdx = originalName.lastIndexOf('.');
  const rawExt = dotIdx >= 0 ? originalName.slice(dotIdx + 1).toLowerCase() : extensionFallback;
  const safeExt = /^[a-z0-9]{1,8}$/.test(rawExt) ? rawExt : extensionFallback;
  const uniquePart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${safeSlug}/${Date.now()}-${uniquePart}.${safeExt}`;
}

export async function computeSha256(
  file: File,
  onProgress?: (percent: number) => void
): Promise<string> {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('SHA-256 hashing requires a modern browser with Web Crypto support over HTTPS.');
  }
  onProgress?.(15);
  const buffer = await file.arrayBuffer();
  onProgress?.(60);
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  onProgress?.(95);
  const bytes = new Uint8Array(digest);
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  onProgress?.(100);
  return hex;
}

export function validateApkFile(file: File): string | null {
  const lower = file.name.toLowerCase();
  if (!lower.endsWith('.apk')) {
    return 'Only .apk Android package files are allowed.';
  }
  if (file.size <= 0) {
    return 'The selected APK file appears to be empty.';
  }
  if (file.size > FILE_LIMITS.apkMaxBytes) {
    return `APK file exceeds the ${formatBytes(FILE_LIMITS.apkMaxBytes)} upload limit.`;
  }
  return null;
}

export function validateImageFile(file: File, kind: 'icon' | 'screenshot'): string | null {
  const allowedTypes = ['image/png', 'image/jpeg', 'image/webp'];
  if (!allowedTypes.includes(file.type)) {
    return `Only PNG, JPG, and WebP images are accepted for ${kind === 'icon' ? 'app icons' : 'screenshots'}.`;
  }
  const limit = kind === 'icon' ? FILE_LIMITS.iconMaxBytes : FILE_LIMITS.screenshotMaxBytes;
  if (file.size <= 0) {
    return 'Selected image file is empty.';
  }
  if (file.size > limit) {
    return `Image exceeds the ${formatBytes(limit)} limit.`;
  }
  return null;
}

const CLIENT_KEY_STORAGE = 'appsurfix-client-id';

export function getOrCreateClientDownloadKey(): string {
  try {
    const existing = sessionStorage.getItem(CLIENT_KEY_STORAGE);
    if (existing && /^[a-zA-Z0-9_-]{8,128}$/.test(existing)) {
      return existing;
    }
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().replace(/-/g, '')
        : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 14)}`;
    sessionStorage.setItem(CLIENT_KEY_STORAGE, generated);
    return generated;
  } catch {
    return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 14)}`;
  }
}

export function extractStoragePathFromPublicUrl(url: string, bucket: string): string | null {
  if (!url) return null;
  const marker = `/storage/v1/object/public/${bucket}/`;
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  const rawPath = url.slice(idx + marker.length).split('?')[0];
  try {
    return decodeURIComponent(rawPath);
  } catch {
    return rawPath;
  }
}
