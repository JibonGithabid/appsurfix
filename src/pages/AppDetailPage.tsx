import { useEffect, useState, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowDownToLine,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  ShieldAlert,
  X,
} from 'lucide-react';
import { AppRecord } from '../types/app';
import {
  downloadApkWithProgress,
  getPublishedAppBySlug,
  getRelatedApps,
  recordDownloadEvent,
} from '../lib/api';
import { getPublicApkUrl, isSupabaseConfigured } from '../lib/supabase';
import { applySeoMeta } from '../lib/seo';
import { formatBytes, formatCount, formatDate, isSafeUrl } from '../lib/utils';
import { AppIcon } from '../components/AppIcon';
import { AppCard } from '../components/AppCard';
import { AppDetailSkeleton } from '../components/Skeletons';
import { SupabaseNotice } from '../components/SupabaseNotice';
import { useToast } from '../context/ToastContext';

export function AppDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { showToast } = useToast();

  const [app, setApp] = useState<AppRecord | null>(null);
  const [related, setRelated] = useState<AppRecord[]>([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [error, setError] = useState<string | null>(null);

  const [downloading, setDownloading] = useState(false);
  const [downloadPercent, setDownloadPercent] = useState<number | null>(null);
  const [receivedBytes, setReceivedBytes] = useState(0);
  const [copiedHash, setCopiedHash] = useState(false);

  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured || !slug) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);
    setApp(null);

    getPublishedAppBySlug(slug)
      .then(async (found) => {
        if (cancelled) return;
        setApp(found);
        if (found) {
          applySeoMeta({
            title: `${found.name} v${found.version} APK Download – AppSurfix`,
            description: found.short_description.slice(0, 158),
            canonicalPath: `/app/${encodeURIComponent(found.slug)}`,
            ogType: 'article',
            ogImage: found.icon_url && isSafeUrl(found.icon_url) ? found.icon_url : undefined,
            jsonLd: {
              '@context': 'https://schema.org',
              '@type': 'SoftwareApplication',
              name: found.name,
              description: found.short_description,
              applicationCategory: found.category,
              operatingSystem: found.minimum_android_version,
              softwareVersion: found.version,
              fileSize: formatBytes(found.file_size),
              dateModified: found.updated_at,
              datePublished: found.created_at,
              author: {
                '@type': 'Organization',
                name: found.developer_name,
              },
              offers: {
                '@type': 'Offer',
                price: '0',
                priceCurrency: 'USD',
              },
            },
          });

          const relatedRows = await getRelatedApps(found.category, found.id);
          if (!cancelled) setRelated(relatedRows);
        } else {
          applySeoMeta({
            title: 'Application Not Found – AppSurfix',
            description: 'The requested Android APK listing could not be found on AppSurfix.',
            noIndex: true,
          });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load application details.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [slug]);

  const safeScreenshots = (app?.screenshots ?? []).filter((url) => isSafeUrl(url));

  const closeLightbox = useCallback(() => setLightboxIdx(null), []);

  useEffect(() => {
    if (lightboxIdx === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeLightbox();
      if (e.key === 'ArrowRight') {
        setLightboxIdx((prev) =>
          prev === null ? null : (prev + 1) % safeScreenshots.length
        );
      }
      if (e.key === 'ArrowLeft') {
        setLightboxIdx((prev) =>
          prev === null ? null : (prev - 1 + safeScreenshots.length) % safeScreenshots.length
        );
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxIdx, safeScreenshots.length, closeLightbox]);

  const handleDownload = async () => {
    if (!app || downloading) return;
    setDownloading(true);
    setDownloadPercent(0);
    setReceivedBytes(0);

    try {
      await downloadApkWithProgress(app, (pct, received) => {
        setDownloadPercent(pct);
        setReceivedBytes(received);
      });
      const result = await recordDownloadEvent(app.id);
      if (result && typeof result.downloads === 'number') {
        setApp((prev) => (prev ? { ...prev, downloads: result.downloads } : prev));
      }
      showToast('success', 'Download started', `${app.name} v${app.version} APK saved.`);
    } catch (err) {
      showToast(
        'error',
        'Stream download interrupted',
        err instanceof Error
          ? `${err.message} Try the direct storage link below.`
          : 'Try the direct storage link below.'
      );
    } finally {
      window.setTimeout(() => {
        setDownloading(false);
        setDownloadPercent(null);
      }, 900);
    }
  };

  const handleCopySha = async () => {
    if (!app?.sha256) return;
    try {
      await navigator.clipboard.writeText(app.sha256);
      setCopiedHash(true);
      showToast('info', 'SHA-256 copied', 'Checksum copied to clipboard.');
      window.setTimeout(() => setCopiedHash(false), 2000);
    } catch {
      showToast('error', 'Copy failed', 'Select and copy the SHA-256 checksum manually.');
    }
  };

  if (loading) return <AppDetailSkeleton />;

  if (!isSupabaseConfigured) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
        <SupabaseNotice />
        <Link
          to="/"
          className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 hover:underline dark:text-blue-400"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          Back to homepage
        </Link>
      </div>
    );
  }

  if (error || !app) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center sm:px-6 lg:px-8">
        <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">
          {error ? 'Could not load application' : 'Application not found'}
        </h1>
        <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
          {error ||
            'This app listing may have been removed or is not currently published on AppSurfix.'}
        </p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <Link
            to="/search"
            className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
          >
            Browse apps
          </Link>
          <Link
            to="/"
            className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Go home
          </Link>
        </div>
      </div>
    );
  }

  const directStorageUrl = getPublicApkUrl(app.apk_path);
  const paragraphs = app.full_description
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="text-xs text-slate-500 dark:text-slate-400">
        <ol className="flex flex-wrap items-center gap-2">
          <li>
            <Link to="/" className="hover:text-blue-600 dark:hover:text-blue-400">
              Home
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <Link
              to={`/search?category=${encodeURIComponent(app.category)}`}
              className="hover:text-blue-600 dark:hover:text-blue-400"
            >
              {app.category}
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li className="truncate text-slate-900 dark:text-slate-200">{app.name}</li>
        </ol>
      </nav>

      <div className="mt-7 grid items-start gap-8 lg:grid-cols-12">
        {/* Main Content */}
        <article className="space-y-8 lg:col-span-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <AppIcon src={app.icon_url} name={app.name} size="xl" />
            <div className="min-w-0 flex-1">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                <span>{app.category}</span>
                {app.is_featured && (
                  <>
                    <span aria-hidden="true"> · </span>
                    <span className="font-medium text-blue-600 dark:text-blue-400">Featured</span>
                  </>
                )}
              </div>
              <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
                {app.name}
              </h1>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
                By <span className="font-medium text-slate-900 dark:text-white">{app.developer_name}</span>
                <span aria-hidden="true"> · </span>
                <span className="font-mono tabular-nums">v{app.version}</span>
                <span aria-hidden="true"> · </span>
                <span>Updated {formatDate(app.updated_at)}</span>
              </p>
            </div>
          </div>

          <p className="text-base leading-relaxed text-slate-700 dark:text-slate-300">
            {app.short_description}
          </p>

          {/* Screenshots Gallery */}
          {safeScreenshots.length > 0 && (
            <section aria-labelledby="screenshots-heading">
              <h2
                id="screenshots-heading"
                className="font-display text-lg font-semibold text-slate-900 dark:text-white"
              >
                Screenshots
              </h2>
              <div className="mt-4 flex gap-4 overflow-x-auto pb-2">
                {safeScreenshots.map((src, idx) => (
                  <button
                    key={`${src}-${idx}`}
                    type="button"
                    onClick={() => setLightboxIdx(idx)}
                    className="group relative h-64 shrink-0 overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 transition-transform duration-150 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-slate-800 dark:bg-slate-900 sm:h-72"
                    aria-label={`View screenshot ${idx + 1} for ${app.name}`}
                  >
                    <img
                      src={src}
                      alt={`${app.name} screenshot ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      className="h-full w-auto max-w-[320px] object-cover"
                    />
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Description */}
          <section
            aria-labelledby="description-heading"
            className="border-t border-slate-200/80 pt-7 dark:border-slate-800/80"
          >
            <h2
              id="description-heading"
              className="font-display text-lg font-semibold text-slate-900 dark:text-white"
            >
              About {app.name}
            </h2>
            <div className="mt-3.5 max-w-[68ch] space-y-4 text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">
              {paragraphs.map((para, idx) => (
                <p key={idx} className="whitespace-pre-line">
                  {para}
                </p>
              ))}
            </div>
          </section>

          {/* Features */}
          {app.features && app.features.length > 0 && (
            <section
              aria-labelledby="features-heading"
              className="border-t border-slate-200/80 pt-7 dark:border-slate-800/80"
            >
              <h2
                id="features-heading"
                className="font-display text-lg font-semibold text-slate-900 dark:text-white"
              >
                Key Features
              </h2>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {app.features.map((feat, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300"
                  >
                    <Check
                      className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400"
                      aria-hidden="true"
                    />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Safety Information */}
          <section
            aria-labelledby="safety-heading"
            className="rounded-2xl border border-amber-500/30 bg-amber-50/70 p-5 dark:border-amber-400/20 dark:bg-amber-950/20"
          >
            <div className="flex items-start gap-3">
              <ShieldAlert
                className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400"
                aria-hidden="true"
              />
              <div>
                <h2
                  id="safety-heading"
                  className="font-display text-sm font-semibold text-slate-900 dark:text-white"
                >
                  Installation safety notice
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                  Install Android APK files only from developers you trust. AppSurfix provides the
                  recorded SHA-256 checksum so you can confirm download integrity, but does not
                  certify that an APK is free of malware unless it has been independently scanned.
                  Always review Android app permissions before completing installation.
                </p>
              </div>
            </div>
          </section>
        </article>

        {/* Contiguous Download & Package Spec Sidebar */}
        <aside className="space-y-6 lg:sticky lg:top-24 lg:col-span-4">
          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 dark:border-slate-800/90 dark:bg-[#0C1425]">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Total Downloads
              </span>
              <span className="font-mono text-lg font-semibold tabular-nums text-slate-900 dark:text-white">
                {formatCount(app.downloads)}
              </span>
            </div>

            <button
              type="button"
              onClick={handleDownload}
              disabled={downloading}
              className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:cursor-wait disabled:opacity-80"
            >
              <ArrowDownToLine className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="whitespace-nowrap">
                {downloading
                  ? downloadPercent !== null
                    ? `Downloading… ${downloadPercent}%`
                    : 'Downloading…'
                  : `Download APK (${formatBytes(app.file_size)})`}
              </span>
            </button>

            {downloading && (
              <div className="mt-3">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-blue-600 transition-[width] duration-150 dark:bg-blue-400"
                    style={{ width: `${downloadPercent ?? 35}%` }}
                  />
                </div>
                <p className="mt-1.5 text-center font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                  {formatBytes(receivedBytes)} / {formatBytes(app.file_size)}
                </p>
              </div>
            )}

            {directStorageUrl && isSafeUrl(directStorageUrl) && (
              <a
                href={directStorageUrl}
                download
                rel="noopener noreferrer"
                className="mt-3 flex items-center justify-center gap-1.5 text-xs font-medium text-slate-500 transition-colors hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400"
              >
                <span>Direct storage link</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            )}

            <dl className="mt-6 divide-y divide-slate-100 border-t border-slate-100 text-xs dark:divide-slate-800/80 dark:border-slate-800/80">
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="text-slate-500 dark:text-slate-400">Version</dt>
                <dd className="font-mono font-medium tabular-nums text-slate-900 dark:text-slate-100">
                  {app.version}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="text-slate-500 dark:text-slate-400">File size</dt>
                <dd className="font-mono font-medium tabular-nums text-slate-900 dark:text-slate-100">
                  {formatBytes(app.file_size)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="text-slate-500 dark:text-slate-400">Requires</dt>
                <dd className="text-right font-medium text-slate-900 dark:text-slate-100">
                  {app.minimum_android_version}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="text-slate-500 dark:text-slate-400">Category</dt>
                <dd className="font-medium text-slate-900 dark:text-slate-100">{app.category}</dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="text-slate-500 dark:text-slate-400">Developer</dt>
                <dd className="truncate text-right font-medium text-slate-900 dark:text-slate-100">
                  {app.developer_name}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="text-slate-500 dark:text-slate-400">Last updated</dt>
                <dd className="tabular-nums font-medium text-slate-900 dark:text-slate-100">
                  {formatDate(app.updated_at)}
                </dd>
              </div>
            </dl>
          </div>

          {app.sha256 && (
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-slate-800/90 dark:bg-[#0C1425]">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  SHA-256 Checksum
                </h3>
                <button
                  type="button"
                  onClick={handleCopySha}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-blue-600 transition-colors hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-500/10"
                >
                  {copiedHash ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Copy
                    </>
                  )}
                </button>
              </div>
              <p className="mt-2.5 break-all rounded-xl bg-slate-50 p-3 font-mono text-[11px] leading-relaxed text-slate-700 dark:bg-[#070D19] dark:text-slate-300">
                {app.sha256}
              </p>
              <p className="mt-2.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                Verify locally with <span className="font-mono">sha256sum</span> (Linux/macOS) or{' '}
                <span className="font-mono">Get-FileHash</span> (PowerShell).
              </p>
            </div>
          )}
        </aside>
      </div>

      {/* Related Apps */}
      {related.length > 0 && (
        <section className="mt-16 border-t border-slate-200/80 pt-10 dark:border-slate-800/80">
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            More in {app.category}
          </h2>
          <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((item) => (
              <AppCard key={item.id} app={item} />
            ))}
          </div>
        </section>
      )}

      {/* Screenshot Lightbox */}
      {lightboxIdx !== null && safeScreenshots[lightboxIdx] && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Screenshot viewer"
          onClick={closeLightbox}
        >
          <button
            type="button"
            onClick={closeLightbox}
            aria-label="Close screenshot viewer"
            className="absolute right-4 top-4 rounded-xl bg-white/10 p-2.5 text-white transition-colors hover:bg-white/20"
          >
            <X className="h-5 w-5" />
          </button>

          {safeScreenshots.length > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setLightboxIdx((lightboxIdx - 1 + safeScreenshots.length) % safeScreenshots.length);
              }}
              aria-label="Previous screenshot"
              className="absolute left-4 rounded-xl bg-white/10 p-2.5 text-white transition-colors hover:bg-white/20"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
          )}

          <img
            src={safeScreenshots[lightboxIdx]}
            alt={`${app.name} screenshot ${lightboxIdx + 1}`}
            referrerPolicy="no-referrer"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[85vh] max-w-[90vw] rounded-2xl object-contain shadow-2xl"
          />

          {safeScreenshots.length > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setLightboxIdx((lightboxIdx + 1) % safeScreenshots.length);
              }}
              aria-label="Next screenshot"
              className="absolute right-4 rounded-xl bg-white/10 p-2.5 text-white transition-colors hover:bg-white/20"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
