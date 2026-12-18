import { useEffect, useState, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Check,
  Database,
  ExternalLink,
  Eye,
  EyeOff,
  HardDrive,
  LayoutDashboard,
  LogOut,
  Moon,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Star,
  Sun,
  Trash2,
  UploadCloud,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { AppRecord } from '../types/app';
import {
  DiagnosticCheck,
  deleteAppRecord,
  getAllAppsAdmin,
  isSchemaCacheError,
  runBackendDiagnostics,
  updateAppRecord,
} from '../lib/api';
import { applySeoMeta } from '../lib/seo';
import { formatBytes, formatCount, formatDate } from '../lib/utils';
import { AppSurfixLogo } from '../components/AppSurfixLogo';
import { AppIcon } from '../components/AppIcon';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { TableRowSkeleton } from '../components/Skeletons';
import { AdminLoginView } from '../components/admin/AdminLoginView';
import { AppEditorModal } from '../components/admin/AppEditorModal';

type AdminTab = 'overview' | 'apps' | 'setup';
type StatusFilter = 'all' | 'published' | 'draft' | 'featured';

const RELOAD_SCHEMA_SQL = "NOTIFY pgrst, 'reload schema';";

export function AdminDashboardPage() {
  const { user, isAdmin, loading: authLoading, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [apps, setApps] = useState<AppRecord[]>([]);
  const [loadingApps, setLoadingApps] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [copiedReload, setCopiedReload] = useState(false);

  const [diagnostics, setDiagnostics] = useState<DiagnosticCheck[]>([]);
  const [runningChecks, setRunningChecks] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const [editorOpen, setEditorOpen] = useState(false);
  const [editorMode, setEditorMode] = useState<'create' | 'edit' | 'replace-apk'>('create');
  const [editingApp, setEditingApp] = useState<AppRecord | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<AppRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    applySeoMeta({
      title: 'Admin Console – AppSurfix',
      description: 'AppSurfix protected administrator dashboard.',
      canonicalPath: '/admin',
      noIndex: true,
    });
  }, []);

  const loadApps = useCallback(async () => {
    setLoadingApps(true);
    setLoadError(null);
    try {
      const data = await getAllAppsAdmin();
      setApps(data);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load applications.');
    } finally {
      setLoadingApps(false);
    }
  }, []);

  const runChecks = useCallback(async () => {
    setRunningChecks(true);
    try {
      const results = await runBackendDiagnostics();
      setDiagnostics(results);
    } catch (err) {
      showToast(
        'error',
        'Diagnostic error',
        err instanceof Error ? err.message : 'Could not run Supabase checks.'
      );
    } finally {
      setRunningChecks(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (user && isAdmin) {
      loadApps();
    }
  }, [user, isAdmin, loadApps]);

  useEffect(() => {
    if (user && isAdmin && activeTab === 'setup' && diagnostics.length === 0) {
      runChecks();
    }
  }, [user, isAdmin, activeTab, diagnostics.length, runChecks]);

  const stats = useMemo(() => {
    const totalDownloads = apps.reduce((acc, a) => acc + Number(a.downloads || 0), 0);
    const totalStorageBytes = apps.reduce((acc, a) => acc + Number(a.file_size || 0), 0);
    const publishedCount = apps.filter((a) => a.is_published).length;
    const featuredCount = apps.filter((a) => a.is_featured).length;
    const latestUploaded = [...apps]
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, 5);
    const recentlyUpdated = [...apps]
      .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime())
      .slice(0, 5);
    const topDownloaded = [...apps]
      .sort((a, b) => Number(b.downloads || 0) - Number(a.downloads || 0))
      .slice(0, 5);

    const catMap = new Map<string, number>();
    apps.forEach((app) => {
      catMap.set(app.category, (catMap.get(app.category) ?? 0) + 1);
    });
    const categoryBreakdown = Array.from(catMap.entries())
      .map(([name, count]) => ({
        name,
        count,
        share: apps.length > 0 ? Math.round((count / apps.length) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count);

    return {
      totalApps: apps.length,
      publishedCount,
      draftCount: apps.length - publishedCount,
      featuredCount,
      totalDownloads,
      totalStorageBytes,
      latestUploaded,
      recentlyUpdated,
      topDownloaded,
      categoryBreakdown,
    };
  }, [apps]);

  const filteredApps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return apps.filter((app) => {
      if (statusFilter === 'published' && !app.is_published) return false;
      if (statusFilter === 'draft' && app.is_published) return false;
      if (statusFilter === 'featured' && !app.is_featured) return false;
      if (!q) return true;
      return (
        app.name.toLowerCase().includes(q) ||
        app.category.toLowerCase().includes(q) ||
        app.developer_name.toLowerCase().includes(q) ||
        app.slug.toLowerCase().includes(q)
      );
    });
  }, [apps, searchQuery, statusFilter]);

  const openCreate = () => {
    setEditingApp(null);
    setEditorMode('create');
    setEditorOpen(true);
  };

  const openEdit = (app: AppRecord) => {
    setEditingApp(app);
    setEditorMode('edit');
    setEditorOpen(true);
  };

  const openReplaceApk = (app: AppRecord) => {
    setEditingApp(app);
    setEditorMode('replace-apk');
    setEditorOpen(true);
  };

  const handleTogglePublished = async (app: AppRecord) => {
    try {
      const updated = await updateAppRecord(app.id, { is_published: !app.is_published });
      setApps((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      showToast(
        'success',
        updated.is_published ? 'App published' : 'App unpublished',
        updated.is_published
          ? `${updated.name} is now visible to the public.`
          : `${updated.name} is now hidden from public pages.`
      );
    } catch (err) {
      showToast('error', 'Update failed', err instanceof Error ? err.message : 'Unable to update visibility.');
    }
  };

  const handleToggleFeatured = async (app: AppRecord) => {
    try {
      const updated = await updateAppRecord(app.id, { is_featured: !app.is_featured });
      setApps((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      showToast(
        'info',
        updated.is_featured ? 'Added to Featured' : 'Removed from Featured',
        updated.name
      );
    } catch (err) {
      showToast('error', 'Update failed', err instanceof Error ? err.message : 'Unable to update featured status.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteAppRecord(deleteTarget);
      setApps((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      showToast('success', 'Application deleted', `${deleteTarget.name} and its storage files were removed.`);
      setDeleteTarget(null);
    } catch (err) {
      showToast('error', 'Delete failed', err instanceof Error ? err.message : 'Unable to delete application.');
    } finally {
      setDeleting(false);
    }
  };

  const handleEditorSaved = (saved: AppRecord) => {
    setApps((prev) => {
      const exists = prev.some((item) => item.id === saved.id);
      return exists ? prev.map((item) => (item.id === saved.id ? saved : item)) : [saved, ...prev];
    });
    setEditorOpen(false);
    setEditingApp(null);
  };

  const handleCopyReload = async () => {
    try {
      await navigator.clipboard.writeText(RELOAD_SCHEMA_SQL);
      setCopiedReload(true);
      window.setTimeout(() => setCopiedReload(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-[#070D19]">
        <p className="text-sm text-slate-500 dark:text-slate-400">Verifying administrator session…</p>
      </div>
    );
  }

  if (!user || !isAdmin) {
    return <AdminLoginView />;
  }

  const maxDownloads = Math.max(1, ...stats.topDownloaded.map((a) => Number(a.downloads || 0)));

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#070D19] dark:text-slate-100 lg:flex">
      {/* Sidebar */}
      <aside className="border-b border-slate-200/80 bg-white dark:border-slate-800/80 dark:bg-[#050A14] lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-64 lg:flex-col lg:border-b-0 lg:border-r">
        <div className="flex h-16 items-center justify-between px-5 lg:justify-start">
          <Link to="/" className="inline-flex items-center">
            <AppSurfixLogo size="md" />
          </Link>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white lg:hidden"
          >
            <Plus className="h-3.5 w-3.5" />
            New App
          </button>
        </div>

        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-1 lg:flex-col lg:space-y-1 lg:px-3 lg:pt-4">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium whitespace-nowrap transition-colors ${
              activeTab === 'overview'
                ? 'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-white'
            }`}
          >
            <LayoutDashboard className="h-4 w-4 shrink-0" aria-hidden="true" />
            Overview
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('apps')}
            className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium whitespace-nowrap transition-colors ${
              activeTab === 'apps'
                ? 'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-white'
            }`}
          >
            <Package className="h-4 w-4 shrink-0" aria-hidden="true" />
            Manage Apps
            <span className="ml-auto font-mono text-xs tabular-nums text-slate-400">
              {apps.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('setup')}
            className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium whitespace-nowrap transition-colors ${
              activeTab === 'setup'
                ? 'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-white'
            }`}
          >
            <Database className="h-4 w-4 shrink-0" aria-hidden="true" />
            System &amp; Setup
          </button>
          <Link
            to="/"
            className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 whitespace-nowrap transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-white"
          >
            <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
            View Public Site
          </Link>
        </nav>

        <div className="hidden border-t border-slate-200/80 p-4 dark:border-slate-800/80 lg:block">
          <p className="truncate text-xs font-medium text-slate-900 dark:text-slate-100">
            {user.email}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Authorized Administrator
          </p>
          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => signOut()}
              className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Sign out
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 lg:pl-64">
        <header className="flex h-16 items-center justify-between gap-4 border-b border-slate-200/80 bg-white px-4 dark:border-slate-800/80 dark:bg-[#081020] sm:px-6 lg:px-8">
          <div className="min-w-0">
            <h1 className="truncate font-display text-lg font-bold text-slate-900 dark:text-white">
              {activeTab === 'overview'
                ? 'Dashboard Overview'
                : activeTab === 'apps'
                  ? 'App Management'
                  : 'System & Setup Diagnostics'}
            </h1>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={activeTab === 'setup' ? runChecks : loadApps}
              disabled={activeTab === 'setup' ? runningChecks : loadingApps}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-[#0C1425] dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${
                  (activeTab === 'setup' ? runningChecks : loadingApps) ? 'animate-spin' : ''
                }`}
              />
              <span className="hidden sm:inline">
                {activeTab === 'setup' ? 'Run live checks' : 'Refresh'}
              </span>
            </button>
            <button
              type="button"
              onClick={openCreate}
              className="hidden h-9 items-center gap-1.5 rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap lg:inline-flex"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Upload New App
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-700 lg:hidden dark:border-slate-700 dark:text-slate-200"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => signOut()}
              aria-label="Sign out"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-xs font-medium text-slate-700 lg:hidden dark:border-slate-700 dark:text-slate-200"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </header>

        <main className="p-4 sm:p-6 lg:p-8">
          {loadError && (
            <div className="mb-6 space-y-3 rounded-2xl border border-rose-500/30 bg-rose-50 p-4 text-sm text-rose-900 dark:border-rose-500/25 dark:bg-rose-950/30 dark:text-rose-200">
              <p className="leading-relaxed">{loadError}</p>
              {isSchemaCacheError(loadError) && (
                <div className="flex flex-wrap items-center gap-3">
                  <div className="inline-flex items-center gap-2 rounded-lg bg-white px-3 py-1.5 font-mono text-xs text-slate-800 dark:bg-[#070D19] dark:text-slate-200">
                    <span>{RELOAD_SCHEMA_SQL}</span>
                    <button
                      type="button"
                      onClick={handleCopyReload}
                      className="inline-flex items-center gap-1 font-sans font-medium text-blue-600 hover:underline dark:text-blue-400"
                    >
                      {copiedReload ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      {copiedReload ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('setup')}
                    className="text-xs font-semibold text-blue-700 hover:underline dark:text-blue-300"
                  >
                    Open System &amp; Setup Diagnostics
                  </button>
                </div>
              )}
            </div>
          )}

          {activeTab === 'overview' && (
            <div className="space-y-8">
              {/* Metrics Row */}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-slate-800/90 dark:bg-[#0C1425]">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Total Applications
                  </p>
                  <p className="mt-2 font-display text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
                    {stats.totalApps}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {stats.publishedCount} published · {stats.draftCount} draft
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-slate-800/90 dark:bg-[#0C1425]">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Featured Listings
                  </p>
                  <p className="mt-2 font-display text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
                    {stats.featuredCount}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Shown in homepage spotlight
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-slate-800/90 dark:bg-[#0C1425]">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Total Downloads
                  </p>
                  <p className="mt-2 font-display text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
                    {formatCount(stats.totalDownloads)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {stats.totalDownloads.toLocaleString('en-US')} recorded events
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-slate-800/90 dark:bg-[#0C1425]">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      APK Storage Used
                    </p>
                    <HardDrive className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  </div>
                  <p className="mt-2 font-display text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
                    {formatBytes(stats.totalStorageBytes)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Across Supabase <span className="font-mono">apks</span> bucket
                  </p>
                </div>
              </div>

              {/* Real-Data Distribution Row */}
              <div className="grid gap-6 lg:grid-cols-2">
                <section className="rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-slate-800/90 dark:bg-[#0C1425]">
                  <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                    Top Downloaded Apps
                  </h2>
                  {stats.topDownloaded.length > 0 ? (
                    <ul className="mt-4 space-y-3.5">
                      {stats.topDownloaded.map((app) => {
                        const pct = Math.max(
                          4,
                          Math.round((Number(app.downloads || 0) / maxDownloads) * 100)
                        );
                        return (
                          <li key={app.id} className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="truncate font-medium text-slate-900 dark:text-slate-100">
                                {app.name}
                              </span>
                              <span className="shrink-0 font-mono tabular-nums text-slate-500 dark:text-slate-400">
                                {formatCount(app.downloads)}
                              </span>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                              <div
                                className="h-full rounded-full bg-blue-600 dark:bg-blue-500"
                                style={{ width: `${app.downloads > 0 ? pct : 0}%` }}
                              />
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <div className="mt-4 rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                      Download rankings will populate automatically once apps are published.
                    </div>
                  )}
                </section>

                <section className="rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-slate-800/90 dark:bg-[#0C1425]">
                  <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                    Catalog by Category
                  </h2>
                  {stats.categoryBreakdown.length > 0 ? (
                    <ul className="mt-4 space-y-3">
                      {stats.categoryBreakdown.slice(0, 6).map((cat) => (
                        <li key={cat.name} className="flex items-center gap-3 text-xs">
                          <span className="w-32 shrink-0 truncate font-medium text-slate-700 dark:text-slate-300">
                            {cat.name}
                          </span>
                          <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                            <div
                              className="h-full rounded-full bg-slate-700 dark:bg-slate-300"
                              style={{ width: `${Math.max(4, cat.share)}%` }}
                            />
                          </div>
                          <span className="w-12 shrink-0 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            {cat.count} ({cat.share}%)
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="mt-4 rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                      Category breakdown will appear after you upload your first APK.
                    </div>
                  )}
                </section>
              </div>

              {/* Activity Split */}
              <div className="grid gap-6 lg:grid-cols-2">
                <section className="rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-slate-800/90 dark:bg-[#0C1425]">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                      Latest Uploaded Apps
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('apps')}
                      className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
                    >
                      Manage all
                    </button>
                  </div>
                  {stats.latestUploaded.length > 0 ? (
                    <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800/70">
                      {stats.latestUploaded.map((app) => (
                        <li key={app.id} className="flex items-center justify-between gap-3 py-3">
                          <div className="flex min-w-0 items-center gap-3">
                            <AppIcon src={app.icon_url} name={app.name} size="sm" />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                                {app.name}
                              </p>
                              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                                v{app.version} · {formatBytes(app.file_size)} ·{' '}
                                {app.is_published ? 'Published' : 'Draft'}
                              </p>
                            </div>
                          </div>
                          <span className="shrink-0 text-xs tabular-nums text-slate-500 dark:text-slate-400">
                            {formatDate(app.created_at)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="mt-4 rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                      No applications uploaded yet.
                    </div>
                  )}
                </section>

                <section className="rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-slate-800/90 dark:bg-[#0C1425]">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                      Recently Updated Apps
                    </h2>
                    <button
                      type="button"
                      onClick={openCreate}
                      className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
                    >
                      + Upload new
                    </button>
                  </div>
                  {stats.recentlyUpdated.length > 0 ? (
                    <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800/70">
                      {stats.recentlyUpdated.map((app) => (
                        <li key={app.id} className="flex items-center justify-between gap-3 py-3">
                          <div className="flex min-w-0 items-center gap-3">
                            <AppIcon src={app.icon_url} name={app.name} size="sm" />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                                {app.name}
                              </p>
                              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                                {app.category} · {formatCount(app.downloads)} downloads
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => openEdit(app)}
                            className="shrink-0 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                          >
                            Edit
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="mt-4 rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                      Updates will appear here after you modify listings or replace APKs.
                    </div>
                  )}
                </section>
              </div>
            </div>
          )}

          {activeTab === 'apps' && (
            <div className="space-y-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative flex-1 sm:max-w-sm">
                  <Search
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter by name, slug, developer…"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-[#0C1425] dark:text-white"
                  />
                </div>

                <div className="flex items-center gap-1 rounded-xl bg-slate-200/70 p-1 dark:bg-slate-800/80">
                  {(['all', 'published', 'draft', 'featured'] as StatusFilter[]).map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setStatusFilter(key)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                        statusFilter === key
                          ? 'bg-white text-slate-900 shadow-xs dark:bg-[#0C1425] dark:text-white'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                      }`}
                    >
                      {key}
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-slate-200/90 bg-white dark:border-slate-800/90 dark:bg-[#0C1425]">
                <table className="w-full min-w-[760px] text-left text-sm">
                  <thead className="border-b border-slate-200/80 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <tr>
                      <th className="py-3 pl-4 pr-3 font-medium">Application</th>
                      <th className="px-3 py-3 font-medium">Category</th>
                      <th className="px-3 py-3 font-medium">Version</th>
                      <th className="px-3 py-3 text-right font-medium">Downloads</th>
                      <th className="px-3 py-3 font-medium">Status</th>
                      <th className="py-3 pl-3 pr-4 text-right font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                    {loadingApps ? (
                      <TableRowSkeleton rows={5} />
                    ) : filteredApps.length > 0 ? (
                      filteredApps.map((app) => (
                        <tr
                          key={app.id}
                          className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40"
                        >
                          <td className="py-3 pl-4 pr-3">
                            <div className="flex items-center gap-3">
                              <AppIcon src={app.icon_url} name={app.name} size="sm" />
                              <div className="min-w-0">
                                <p className="truncate font-medium text-slate-900 dark:text-white">
                                  {app.name}
                                </p>
                                <p className="truncate font-mono text-[11px] text-slate-500 dark:text-slate-400">
                                  /app/{app.slug}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-3 text-xs text-slate-600 dark:text-slate-400">
                            {app.category}
                          </td>
                          <td className="px-3 py-3 font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                            v{app.version}
                            <div className="text-[11px] text-slate-400">
                              {formatBytes(app.file_size)}
                            </div>
                          </td>
                          <td className="px-3 py-3 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                            {formatCount(app.downloads)}
                          </td>
                          <td className="px-3 py-3 text-xs">
                            <span
                              className={
                                app.is_published
                                  ? 'font-medium text-emerald-700 dark:text-emerald-400'
                                  : 'font-medium text-slate-500 dark:text-slate-400'
                              }
                            >
                              {app.is_published ? 'Published' : 'Draft'}
                            </span>
                            {app.is_featured && (
                              <span className="text-blue-600 dark:text-blue-400"> · Featured</span>
                            )}
                          </td>
                          <td className="py-3 pl-3 pr-4">
                            <div className="flex items-center justify-end gap-1">
                              {app.is_published && (
                                <Link
                                  to={`/app/${encodeURIComponent(app.slug)}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="View public page"
                                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-blue-400"
                                >
                                  <ExternalLink className="h-4 w-4" />
                                </Link>
                              )}
                              <button
                                type="button"
                                onClick={() => handleToggleFeatured(app)}
                                title={app.is_featured ? 'Remove from featured' : 'Mark as featured'}
                                className={`rounded-lg p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 ${
                                  app.is_featured
                                    ? 'text-amber-500'
                                    : 'text-slate-400 hover:text-amber-500'
                                }`}
                              >
                                <Star
                                  className="h-4 w-4"
                                  fill={app.is_featured ? 'currentColor' : 'none'}
                                />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleTogglePublished(app)}
                                title={app.is_published ? 'Unpublish app' : 'Publish app'}
                                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                              >
                                {app.is_published ? (
                                  <EyeOff className="h-4 w-4" />
                                ) : (
                                  <Eye className="h-4 w-4" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => openReplaceApk(app)}
                                title="Replace APK with newer version"
                                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-blue-400"
                              >
                                <UploadCloud className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => openEdit(app)}
                                title="Edit app"
                                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-blue-400"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(app)}
                                title="Delete app"
                                className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={6} className="py-12 text-center">
                          <p className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                            {apps.length === 0
                              ? 'No applications yet'
                              : 'No apps match your current filter'}
                          </p>
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            {apps.length === 0
                              ? 'Upload your first Android APK package to get started.'
                              : 'Adjust your search keyword or status tab.'}
                          </p>
                          {apps.length === 0 && (
                            <button
                              type="button"
                              onClick={openCreate}
                              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              Upload New App
                            </button>
                          )}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'setup' && (
            <div className="max-w-3xl space-y-6">
              <section className="rounded-2xl border border-slate-200/90 bg-white p-6 dark:border-slate-800/90 dark:bg-[#0C1425]">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                      Live Supabase Verification
                    </h2>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Each row executes a live read-only probe against your connected Supabase
                      project.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={runChecks}
                    disabled={runningChecks}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${runningChecks ? 'animate-spin' : ''}`} />
                    {runningChecks ? 'Checking…' : 'Run live checks'}
                  </button>
                </div>

                <ul className="mt-5 divide-y divide-slate-100 border-t border-slate-100 dark:divide-slate-800/80 dark:border-slate-800/80">
                  {diagnostics.map((check) => (
                    <li key={check.id} className="flex items-start gap-3 py-3.5">
                      {check.status === 'ok' && (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      )}
                      {check.status === 'warning' && (
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                      )}
                      {check.status === 'error' && (
                        <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-slate-900 dark:text-white">
                          {check.label}
                        </p>
                        <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                          {check.detail}
                        </p>
                      </div>
                    </li>
                  ))}
                  {diagnostics.length === 0 && !runningChecks && (
                    <li className="py-5 text-center text-xs text-slate-500 dark:text-slate-400">
                      Click “Run live checks” to verify tables, RPCs, and storage buckets.
                    </li>
                  )}
                </ul>
              </section>

              <section className="rounded-2xl border border-slate-200/90 bg-white p-6 dark:border-slate-800/90 dark:bg-[#0C1425]">
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Manual Supabase Checklist
                </h2>
                <ol className="mt-4 list-decimal space-y-2.5 pl-5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                  <li>
                    Run <span className="font-mono">supabase/migrations/001_initial_schema.sql</span>{' '}
                    in the Supabase SQL Editor.
                  </li>
                  <li>
                    Run{' '}
                    <span className="font-mono">supabase/migrations/002_storage_policies.sql</span>{' '}
                    to create <span className="font-mono">apks</span>,{' '}
                    <span className="font-mono">app-icons</span>, and{' '}
                    <span className="font-mono">screenshots</span>.
                  </li>
                  <li>
                    If you ever see a schema-cache error, run{' '}
                    <span className="font-mono">
                      supabase/migrations/003_first_admin_and_schema_fix.sql
                    </span>
                    .
                  </li>
                  <li>
                    Disable public sign-ups under{' '}
                    <span className="font-medium">
                      Authentication → Providers → Email
                    </span>{' '}
                    now that your administrator account is authorized.
                  </li>
                  <li>
                    Remember: the Supabase Free tier limits individual storage uploads to 50 MB.
                    See <span className="font-mono">SUPABASE_SETUP.md</span> for full instructions.
                  </li>
                </ol>
              </section>
            </div>
          )}
        </main>
      </div>

      <AppEditorModal
        open={editorOpen}
        editingApp={editingApp}
        mode={editorMode}
        onClose={() => {
          setEditorOpen(false);
          setEditingApp(null);
        }}
        onSaved={handleEditorSaved}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete application?"
        description={
          deleteTarget
            ? `This permanently deletes "${deleteTarget.name}" from the database and removes its APK, icon, and screenshots from Supabase Storage.`
            : ''
        }
        confirmLabel="Delete permanently"
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          if (!deleting) setDeleteTarget(null);
        }}
      />
    </div>
  );
}
