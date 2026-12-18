import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { STORAGE_BUCKETS } from '../types/app';

const rawUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const rawAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';

function isPlaceholder(value: string): boolean {
  return (
    !value ||
    value.includes('YOUR_PROJECT_REF') ||
    value.includes('YOUR_SUPABASE_ANON_KEY') ||
    value === 'undefined'
  );
}

export const missingSupabaseVars: string[] = [];
if (isPlaceholder(rawUrl) || !/^https?:\/\//i.test(rawUrl)) {
  missingSupabaseVars.push('VITE_SUPABASE_URL');
}
if (isPlaceholder(rawAnonKey)) {
  missingSupabaseVars.push('VITE_SUPABASE_ANON_KEY');
}

export const isSupabaseConfigured = missingSupabaseVars.length === 0;
export const supabaseUrl = isSupabaseConfigured ? rawUrl.replace(/\/+$/, '') : '';
export const supabaseAnonKey = isSupabaseConfigured ? rawAnonKey : '';

let clientInstance: SupabaseClient | null = null;

if (isSupabaseConfigured) {
  clientInstance = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
}

export const supabase: SupabaseClient | null = clientInstance;

export function getPublicApkUrl(apkPath: string): string {
  if (!supabase || !apkPath) return '';
  const { data } = supabase.storage.from(STORAGE_BUCKETS.apks).getPublicUrl(apkPath);
  return data.publicUrl;
}

export function getPublicStorageUrl(bucket: string, path: string): string {
  if (!supabase || !path) return '';
  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return data.publicUrl;
}
