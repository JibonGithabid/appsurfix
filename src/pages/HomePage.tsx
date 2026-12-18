import { useEffect, useState, FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Search, ShieldAlert, FileCheck2, RefreshCw } from 'lucide-react';
import { APP_CATEGORIES, AppRecord, HomeCatalogData } from '../types/app';
import { getHomeCatalog, searchPublishedApps } from '../lib/api';
import { isSupabaseConfigured } from '../lib/supabase';
import { applySeoMeta } from '../lib/seo';
import { AppCard } from '../components/AppCard';
import { AppCardSkeleton } from '../components/Skeletons';
import { AppIcon } from '../components/AppIcon';
import { SupabaseNotice } from '../components/SupabaseNotice';
import { formatBytes, formatDate } from '../lib/utils';

const HERO_IMAGE = '/src/assets/images/hero_android_showcase_1797609583262.jpg';
const INTEGRITY_IMAGE = '/src/assets/images/integrity_checksum_visual_1797609582334.jpg';

const INITIAL_CATALOG: HomeCatalogData = {
  featured: [],
  latest: [],
  popular: [],
  recentlyUpdated: [],
  categories: APP_CATEGORIES.map((c) => ({ name: c.name, slug: c.slug, count: 0 })),
};

export function HomePage() {
  const navigate = useNavigate();
  const [catalog, setCatalog] = useState<HomeCatalogData>(INITIAL_CATALOG);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [error, setError] = useState<string | null>(null);

  const [query, setQuery] = useState('');
  const [liveResults, setLiveResults] = useState<AppRecord[]>([]);
  const [liveSearching, setLiveSearching] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);

  useEffect(() => {
    applySeoMeta({
      title: 'AppSurfix – Discover. Download. Enjoy. Android APK Platform',
      description:
        'Discover, verify, and download Android APK releases with SHA-256 checksums, clean version history, and clear developer details on AppSurfix.',
      canonicalPath: '/',
      ogImage: `${window.location.origin}${HERO_IMAGE}`,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: 'AppSurfix',
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: 'Android, Web',
        description:
          'Android APK download platform with SHA-256 file checksums and developer transparency.',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      },
    });
  }, []);

  const loadCatalog = async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await getHomeCatalog();
      setCatalog(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load applications right now.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCatalog();
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed || !isSupabaseConfigured) {
      setLiveResults([]);
      setLiveSearching(false);
      return;
    }

    let cancelled = false;
    setLiveSearching(true);
    const timer = window.setTimeout(async () => {
      try {
        const matches = await searchPublishedApps({ query: trimmed, sort: 'popular' });
        if (!cancelled) {
          setLiveResults(matches.slice(0, 5));
        }
      } catch {
        if (!cancelled) setLiveResults([]);
      } finally {
        if (!cancelled) setLiveSearching(false);
      }
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query]);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    setSearchFocused(false);
    navigate(trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : '/search');
  };

  const hasAnyApps =
    catalog.featured.length > 0 ||
    catalog.latest.length > 0 ||
    catalog.popular.length > 0 ||
    catalog.recentlyUpdated.length > 0;

  return (
    <div className="bg-slate-50 dark:bg-[#070D19]">
      {/* Hero Section */}
      <section className="relative border-b border-slate-200/80 bg-white dark:border-slate-800/80 dark:bg-[#081020]">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="flex flex-col justify-center lg:col-span-6">
              <p className="text-sm font-medium text-blue-600 dark:text-blue-400">
                Discover. Download. Enjoy.
              </p>
              <h1 className="mt-3 font-display text-[clamp(2.15rem,4vw,3.35rem)] font-bold leading-[1.08] tracking-tight text-slate-900 dark:text-white">
                Android APK releases, verified by checksum.
              </h1>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-300">
                Browse curated Android packages with transparent version details, direct storage
                downloads, and cryptographic SHA-256 hashes before you install.
              </p>

              {/* Hero real-time search */}
              <div className="relative mt-7 max-w-xl">
                <form onSubmit={handleSearchSubmit} role="search" className="relative flex items-center">
                  <Search
                    className="pointer-events-none absolute left-4 h-4 w-4 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onFocus={() => setSearchFocused(true)}
                    onBlur={() => window.setTimeout(() => setSearchFocused(false), 180)}
                    placeholder="Search apps, categories, or developers…"
                    aria-label="Search Android APKs"
                    className="h-12 w-full rounded-xl border border-slate-300 bg-slate-50 pl-11 pr-28 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-[#0C1425] dark:text-white dark:placeholder:text-slate-500 dark:focus:border-blue-400 dark:focus:bg-[#0F182C]"
                  />
                  <button
                    type="submit"
                    className="absolute right-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap"
                  >
                    Search
                  </button>
                </form>

                {searchFocused && query.trim().length > 0 && isSupabaseConfigured && (
                  <div className="animate-fade-up absolute left-0 right-0 top-14 z-30 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-[#0C1425]">
                    {liveSearching ? (
                      <div className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                        Searching catalog…
                      </div>
                    ) : liveResults.length > 0 ? (
                      <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
                        {liveResults.map((app) => (
                          <li key={app.id}>
                            <Link
                              to={`/app/${encodeURIComponent(app.slug)}`}
                              className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/70"
                            >
                              <AppIcon src={app.icon_url} name={app.name} size="sm" />
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                                  {app.name}
                                </p>
                                <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                                  {app.category} · v{app.version} · {formatBytes(app.file_size)}
                                </p>
                              </div>
                            </Link>
                          </li>
                        ))}
                        <li>
                          <Link
                            to={`/search?q=${encodeURIComponent(query.trim())}`}
                            className="flex items-center justify-between bg-slate-50 px-4 py-2.5 text-xs font-medium text-blue-600 transition-colors hover:bg-slate-100 dark:bg-slate-900/60 dark:text-blue-400 dark:hover:bg-slate-800/80"
                          >
                            <span>View all results for “{query.trim()}”</span>
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        </li>
                      </ul>
                    ) : (
                      <div className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                        No matching published apps found for “{query.trim()}”.
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
                <span>Browse:</span>
                {APP_CATEGORIES.slice(0, 4).map((cat) => (
                  <Link
                    key={cat.slug}
                    to={`/search?category=${encodeURIComponent(cat.name)}`}
                    className="font-medium text-slate-700 underline-offset-4 transition-colors hover:text-blue-600 hover:underline dark:text-slate-300 dark:hover:text-blue-400"
                  >
                    {cat.name}
                  </Link>
                ))}
              </div>
            </div>

            {/* Editorial Studio Visual */}
            <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-[#0A1324] lg:col-span-6">
              <img
                src={HERO_IMAGE}
                alt="Android smartphones displaying minimalist geometric app tiles"
                referrerPolicy="no-referrer"
                className="h-64 w-full object-cover sm:h-80 lg:h-full"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070D19]/75 via-[#070D19]/10 to-transparent"
              />
              <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-4 text-white">
                <div>
                  <p className="font-display text-sm font-semibold">Direct APK Distribution</p>
                  <p className="mt-0.5 text-xs text-slate-200/90">
                    Original packages served from isolated cloud storage with SHA-256 hashes.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-16 px-4 py-12 sm:px-6 lg:space-y-20 lg:px-8 lg:py-16">
        {!isSupabaseConfigured && <SupabaseNotice />}

        {error && (
          <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-rose-500/30 bg-rose-50 p-5 text-sm text-rose-900 dark:border-rose-500/25 dark:bg-rose-950/25 dark:text-rose-200 sm:flex-row sm:items-center">
            <p>{error}</p>
            <button
              type="button"
              onClick={loadCatalog}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </button>
          </div>
        )}

        {/* Featured Apps */}
        <section aria-labelledby="featured-heading">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2
                id="featured-heading"
                className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white"
              >
                Featured Apps
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Highlighted releases selected by AppSurfix administrators.
              </p>
            </div>
            <Link
              to="/search"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 transition-colors hover:text-blue-700 whitespace-nowrap shrink-0 dark:text-blue-400 dark:hover:text-blue-300"
            >
              View catalog
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          {loading ? (
            <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <AppCardSkeleton key={i} />
              ))}
            </div>
          ) : catalog.featured.length > 0 ? (
            <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {catalog.featured.map((app) => (
                <AppCard key={app.id} app={app} variant="featured" />
              ))}
            </div>
          ) : (
            <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white/70 p-8 text-center dark:border-slate-800 dark:bg-[#0C1425]/60">
              <p className="font-display text-base font-semibold text-slate-900 dark:text-white">
                {isSupabaseConfigured
                  ? 'No featured applications published yet'
                  : 'Connect Supabase to publish featured applications'}
              </p>
              <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500 dark:text-slate-400">
                {isSupabaseConfigured
                  ? 'Sign in to the Admin Console to upload an APK and mark it as Featured.'
                  : 'Once your Supabase credentials and SQL migrations are active, published APKs marked as Featured will appear here automatically.'}
              </p>
              <Link
                to="/admin"
                className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700"
              >
                Open Admin Console
              </Link>
            </div>
          )}
        </section>

        {/* Latest & Popular Split Grid (only expands richly when apps exist, stays compact when empty) */}
        {(loading || hasAnyApps) && (
          <section className="grid gap-12 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <div className="flex items-end justify-between gap-4">
                <h2 className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Latest Apps
                </h2>
                <Link
                  to="/search?sort=latest"
                  className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
                >
                  See all
                </Link>
              </div>
              <div className="mt-5 space-y-3">
                {loading
                  ? Array.from({ length: 4 }).map((_, i) => <AppCardSkeleton key={i} />)
                  : catalog.latest.slice(0, 5).map((app) => (
                      <AppCard key={app.id} app={app} variant="compact" />
                    ))}
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="flex items-end justify-between gap-4">
                <h2 className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Popular Apps
                </h2>
                <Link
                  to="/search?sort=popular"
                  className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
                >
                  See all
                </Link>
              </div>
              <div className="mt-5 space-y-3">
                {loading
                  ? Array.from({ length: 4 }).map((_, i) => <AppCardSkeleton key={i} />)
                  : catalog.popular.slice(0, 5).map((app) => (
                      <AppCard key={app.id} app={app} variant="compact" />
                    ))}
              </div>
            </div>
          </section>
        )}

        {/* Categories Directory */}
        <section aria-labelledby="categories-heading">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2
                id="categories-heading"
                className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white"
              >
                Categories
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Explore Android applications organized by purpose.
              </p>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {APP_CATEGORIES.map((cat) => {
              const live = catalog.categories.find((c) => c.slug === cat.slug);
              return (
                <Link
                  key={cat.slug}
                  to={`/search?category=${encodeURIComponent(cat.name)}`}
                  className="group flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-4 transition-[transform,border-color,box-shadow] duration-150 hover:-translate-y-0.5 hover:border-blue-500/40 hover:shadow-md hover:shadow-slate-900/5 dark:border-slate-800/90 dark:bg-[#0C1425] dark:hover:border-blue-500/50"
                >
                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="font-display text-[15px] font-semibold text-slate-900 transition-colors group-hover:text-blue-600 dark:text-white dark:group-hover:text-blue-400">
                        {cat.name}
                      </h3>
                      {isSupabaseConfigured && (
                        <span className="font-mono text-xs tabular-nums text-slate-400">
                          {live?.count ?? 0}
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                      {cat.description}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Recently Updated Table */}
        {!loading && catalog.recentlyUpdated.length > 0 && (
          <section aria-labelledby="updated-heading">
            <div className="flex items-end justify-between gap-4">
              <div>
                <h2
                  id="updated-heading"
                  className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white"
                >
                  Recently Updated
                </h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                  Freshly uploaded APK versions and updated release listings.
                </p>
              </div>
              <Link
                to="/search?sort=updated"
                className="text-sm font-medium text-blue-600 hover:underline dark:text-blue-400"
              >
                All updates
              </Link>
            </div>

            <div className="mt-5 overflow-x-auto rounded-2xl border border-slate-200/90 bg-white dark:border-slate-800/90 dark:bg-[#0C1425]">
              <table className="w-full min-w-[600px] text-left text-sm">
                <thead className="border-b border-slate-200/80 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <tr>
                    <th className="py-3 pl-5 pr-3 font-medium">Application</th>
                    <th className="px-3 py-3 font-medium">Category</th>
                    <th className="px-3 py-3 font-medium">Version</th>
                    <th className="px-3 py-3 text-right font-medium">Size</th>
                    <th className="py-3 pl-3 pr-5 text-right font-medium">Updated</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {catalog.recentlyUpdated.slice(0, 6).map((app) => (
                    <tr
                      key={app.id}
                      className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40"
                    >
                      <td className="py-3 pl-5 pr-3">
                        <Link
                          to={`/app/${encodeURIComponent(app.slug)}`}
                          className="flex items-center gap-3 font-medium text-slate-900 hover:text-blue-600 dark:text-slate-100 dark:hover:text-blue-400"
                        >
                          <AppIcon src={app.icon_url} name={app.name} size="sm" />
                          <span className="truncate">{app.name}</span>
                        </Link>
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-600 dark:text-slate-400">
                        {app.category}
                      </td>
                      <td className="px-3 py-3 font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                        v{app.version}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
                        {formatBytes(app.file_size)}
                      </td>
                      <td className="py-3 pl-3 pr-5 text-right text-xs tabular-nums text-slate-500 dark:text-slate-400">
                        {formatDate(app.updated_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Integrity & Safety Section */}
        <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white dark:border-slate-800/90 dark:bg-[#0C1425]">
          <div className="grid items-stretch lg:grid-cols-12">
            <div className="relative min-h-[220px] lg:col-span-5">
              <img
                src={INTEGRITY_IMAGE}
                alt="Smoked glass and brushed aluminum representing file checksum integrity"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="flex flex-col justify-center p-6 sm:p-8 lg:col-span-7 lg:p-10">
              <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                Transparent file integrity, honest safety guidance.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Every APK uploaded to AppSurfix has its SHA-256 cryptographic digest calculated
                before storage so you can confirm that the file you download matches the published
                listing bit-for-bit.
              </p>
              <div className="mt-6 grid gap-5 sm:grid-cols-2">
                <div className="flex items-start gap-3">
                  <FileCheck2
                    className="mt-0.5 h-5 w-5 shrink-0 text-blue-600 dark:text-blue-400"
                    aria-hidden="true"
                  />
                  <div>
                    <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                      SHA-256 Verification
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                      Compare your downloaded APK hash locally using standard system checksum tools.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <ShieldAlert
                    className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400"
                    aria-hidden="true"
                  />
                  <div>
                    <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                      No Unverified Claims
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                      Install packages only from developers you trust. Scan downloaded files with
                      your preferred security software prior to installation.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
