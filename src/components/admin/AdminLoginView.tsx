import { useState, FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  Copy,
  Database,
  Eye,
  EyeOff,
  Lock,
  LogOut,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { isSupabaseConfigured } from '../../lib/supabase';
import { AppSurfixLogo } from '../AppSurfixLogo';
import { SupabaseNotice } from '../SupabaseNotice';

type AuthMode = 'signin' | 'bootstrap-signup';

const RELOAD_SQL = "NOTIFY pgrst, 'reload schema';";

export function AdminLoginView() {
  const {
    user,
    isAdmin,
    hasAnyAdmin,
    bootstrapError,
    bootstrapSchemaMissing,
    signIn,
    signUpForBootstrap,
    claimFirstAdminRole,
    signOut,
    refreshAdminStatus,
  } = useAuth();

  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [copiedSql, setCopiedSql] = useState(false);

  const bootstrapOpen = isSupabaseConfigured && hasAnyAdmin === false;
  const awaitingClaim = Boolean(user && !isAdmin && bootstrapOpen);

  const handleCopyReloadSql = async () => {
    try {
      await navigator.clipboard.writeText(RELOAD_SQL);
      setCopiedSql(true);
      window.setTimeout(() => setCopiedSql(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!isSupabaseConfigured) {
      setError('Configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY before signing in.');
      return;
    }
    if (!email.trim() || !password) {
      setError('Enter both email address and password.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'bootstrap-signup' && bootstrapOpen) {
        if (password.length < 8) {
          throw new Error('Choose a strong password of at least 8 characters.');
        }
        const res = await signUpForBootstrap(email, password);
        if (res.needsEmailConfirm) {
          setNotice(
            'Account created. Confirm the verification email (or enable Auto Confirm in Supabase Auth), then sign in to claim administrator access.'
          );
          setMode('signin');
        } else {
          setNotice('Account created and signed in. Click "Claim First Administrator Role" below.');
        }
      } else {
        await signIn(email, password, { allowUnclaimedSession: bootstrapOpen });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to authenticate.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClaim = async () => {
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      await claimFirstAdminRole();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not claim administrator access.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-12 dark:bg-[#070D19]">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <Link to="/" className="inline-flex items-center justify-center">
            <AppSurfixLogo size="lg" />
          </Link>
          <h1 className="mt-5 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {bootstrapOpen ? 'First-Admin Setup' : 'Administrator Sign In'}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            {bootstrapOpen
              ? 'No administrator exists yet. Authorize the first Supabase Auth account below.'
              : 'Access is restricted to manually authorized Supabase accounts.'}
          </p>
        </div>

        {!isSupabaseConfigured && <SupabaseNotice compact />}

        {/* Schema-cache / missing migrations banner */}
        {isSupabaseConfigured && bootstrapSchemaMissing && (
          <div
            role="alert"
            className="rounded-2xl border border-amber-500/35 bg-amber-50/90 p-4 text-xs text-slate-800 dark:border-amber-400/25 dark:bg-amber-950/25 dark:text-slate-200"
          >
            <div className="flex items-start gap-2.5">
              <Database className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <div className="min-w-0 flex-1 space-y-2">
                <p className="font-display font-semibold text-slate-900 dark:text-white">
                  Supabase schema setup required
                </p>
                <p className="leading-relaxed text-slate-700 dark:text-slate-300">
                  {bootstrapError ||
                    'Could not locate required tables or RPC functions in the schema cache.'}
                </p>
                <p className="leading-relaxed text-slate-600 dark:text-slate-400">
                  Run <span className="font-mono">001_initial_schema.sql</span>,{' '}
                  <span className="font-mono">002_storage_policies.sql</span>, and{' '}
                  <span className="font-mono">003_first_admin_and_schema_fix.sql</span> in your
                  Supabase SQL Editor.
                </p>
                <div className="flex items-center justify-between gap-2 rounded-lg bg-white/80 px-2.5 py-1.5 font-mono text-[11px] text-slate-800 dark:bg-[#070D19] dark:text-slate-200">
                  <span className="truncate">{RELOAD_SQL}</span>
                  <button
                    type="button"
                    onClick={handleCopyReloadSql}
                    className="inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-sans font-medium text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-500/10"
                  >
                    {copiedSql ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    {copiedSql ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => refreshAdminStatus()}
                  className="text-[11px] font-semibold text-blue-600 hover:underline dark:text-blue-400"
                >
                  Re-check database connection
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Step 2 of Bootstrap: Authenticated user claims the first admin row atomically */}
        {awaitingClaim ? (
          <div className="space-y-4 rounded-2xl border border-blue-500/30 bg-white p-6 shadow-sm dark:border-blue-500/25 dark:bg-[#0C1425] sm:p-7">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-blue-600 dark:text-blue-400" />
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Claim first administrator role
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  Signed in as{' '}
                  <span className="font-medium text-slate-900 dark:text-white">{user?.email}</span>.
                  Claiming locks the bootstrap function permanently so no other account can promote
                  itself later.
                </p>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-rose-500/30 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800 dark:border-rose-500/25 dark:bg-rose-950/30 dark:text-rose-200"
              >
                {error}
              </div>
            )}

            <button
              type="button"
              onClick={handleClaim}
              disabled={submitting}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-60"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>{submitting ? 'Claiming access…' : 'Claim First Administrator Role'}</span>
            </button>

            <button
              type="button"
              onClick={() => signOut()}
              disabled={submitting}
              className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Sign out and use a different account
            </button>

            <p className="text-center text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
              After claiming, disable public sign-ups under Supabase Dashboard → Authentication →
              Providers → Email.
            </p>
          </div>
        ) : (
          <form
            onSubmit={handleAuthSubmit}
            className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-slate-800/90 dark:bg-[#0C1425] sm:p-7"
          >
            {/* Segmented mode selector shown ONLY while zero admins exist */}
            {bootstrapOpen && (
              <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800/80">
                <button
                  type="button"
                  onClick={() => {
                    setMode('signin');
                    setError(null);
                    setNotice(null);
                  }}
                  className={`rounded-lg py-1.5 text-xs font-medium transition-colors ${
                    mode === 'signin'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-[#0C1425] dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  Sign in existing
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('bootstrap-signup');
                    setError(null);
                    setNotice(null);
                  }}
                  className={`rounded-lg py-1.5 text-xs font-medium transition-colors ${
                    mode === 'bootstrap-signup'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-[#0C1425] dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  Create first admin
                </button>
              </div>
            )}

            {notice && (
              <div
                role="status"
                className="mb-4 rounded-xl border border-blue-500/30 bg-blue-50 px-3.5 py-2.5 text-xs font-medium leading-relaxed text-blue-900 dark:border-blue-500/25 dark:bg-blue-950/30 dark:text-blue-200"
              >
                {notice}
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="mb-4 rounded-xl border border-rose-500/30 bg-rose-50 px-3.5 py-2.5 text-xs font-medium leading-relaxed text-rose-800 dark:border-rose-500/25 dark:bg-rose-950/30 dark:text-rose-200"
              >
                {error}
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label
                  htmlFor="admin-email"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Email address
                </label>
                <input
                  id="admin-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={submitting || !isSupabaseConfigured}
                  placeholder="admin@yourdomain.com"
                  className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:opacity-60 dark:border-slate-700 dark:bg-[#070D19] dark:text-white dark:placeholder:text-slate-500"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-password"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Password
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="admin-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'bootstrap-signup' ? 'new-password' : 'current-password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={submitting || !isSupabaseConfigured}
                    placeholder={mode === 'bootstrap-signup' ? 'At least 8 characters' : 'Enter password'}
                    className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50 pl-3.5 pr-11 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:opacity-60 dark:border-slate-700 dark:bg-[#070D19] dark:text-white dark:placeholder:text-slate-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || !isSupabaseConfigured}
              className="mt-6 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {mode === 'bootstrap-signup' && bootstrapOpen ? (
                <>
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  <span>{submitting ? 'Creating account…' : 'Create First Admin Account'}</span>
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  <span>{submitting ? 'Verifying account…' : 'Sign in'}</span>
                </>
              )}
            </button>

            <p className="mt-4 text-center text-xs text-slate-500 dark:text-slate-400">
              {bootstrapOpen
                ? 'This one-time setup closes permanently once the first administrator is saved in public.admins.'
                : 'Public registration is disabled. Additional administrators must be added directly in Supabase SQL.'}
            </p>
          </form>
        )}

        <div className="text-center">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition-colors hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Return to AppSurfix
          </Link>
        </div>
      </div>
    </div>
  );
}
