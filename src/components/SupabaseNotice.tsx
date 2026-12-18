import { Database } from 'lucide-react';
import { isSupabaseConfigured, missingSupabaseVars } from '../lib/supabase';

interface SupabaseNoticeProps {
  compact?: boolean;
}

export function SupabaseNotice({ compact = false }: SupabaseNoticeProps) {
  if (isSupabaseConfigured) return null;

  return (
    <div
      role="note"
      className={`rounded-2xl border border-amber-500/30 bg-amber-50/80 text-slate-900 dark:border-amber-400/25 dark:bg-amber-950/20 dark:text-slate-100 ${
        compact ? 'p-4' : 'p-5 sm:p-6'
      }`}
    >
      <div className="flex items-start gap-3.5">
        <Database
          className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400"
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            Supabase backend connection required
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
            This deployment is not yet connected to a live Supabase project. To load published APKs,
            enable administrator sign-in, and accept real APK uploads, configure{' '}
            <span className="font-mono text-[11px] font-medium text-slate-900 dark:text-amber-200">
              {missingSupabaseVars.join(', ')}
            </span>{' '}
            and run the SQL migrations inside{' '}
            <span className="font-mono text-[11px]">supabase/migrations/</span> (see{' '}
            <span className="font-mono text-[11px]">SUPABASE_SETUP.md</span> for step-by-step
            setup and schema-cache troubleshooting).
          </p>
        </div>
      </div>
    </div>
  );
}
