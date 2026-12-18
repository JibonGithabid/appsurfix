import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { APP_CATEGORIES, AppRecord } from '../types/app';
import { searchPublishedApps } from '../lib/api';
import { isSupabaseConfigured } from '../lib/supabase';
import { applySeoMeta } from '../lib/seo';
import { AppCard } from '../components/AppCard';
import { AppCardSkeleton } from '../components/Skeletons';
import { SupabaseNotice } from '../components/SupabaseNotice';

type SortMode = 'popular' | 'latest' | 'updated' | 'name';

const SORT_OPTIONS: { value: SortMode; label: string }[] = [
  { value: 'popular', label: 'Most Popular' },
  { value: 'latest', label: 'Latest Added' },
  { value: 'updated', label: 'Recently Updated' },
  { value: 'name', label: 'Name (A–Z)' },
];

export function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get('q') ?? '';
  const initialCategory = searchParams.get('category') ?? 'all';
  const rawSort = searchParams.get('sort');
  const initialSort: SortMode =
    rawSort === 'latest' || rawSort === 'updated' || rawSort === 'name' ? rawSort : 'popular';

  const [queryInput, setQueryInput] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery);
  const [category, setCategory] = useState(initialCategory);
  const [sort, setSort] = useState<SortMode>(initialSort);

  const [results, setResults] = useState<AppRecord[]>([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [error, setError] = useState<string | null>(null);

  // Sync local state when navigating via top nav links
  useEffect(() => {
    const q = searchParams.get('q') ?? '';
    const c = searchParams.get('category') ?? 'all';
    const s = searchParams.get('sort');
    const resolvedSort: SortMode =
      s === 'latest' || s === 'updated' || s === 'name' ? s : 'popular';
    setQueryInput(q);
    setDebouncedQuery(q);
    setCategory(c);
    setSort(resolvedSort);
  }, [searchParams]);

  // Debounce text input and update URL cleanly
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(queryInput);
      const next = new URLSearchParams();
      if (queryInput.trim()) next.set('q', queryInput.trim());
      if (category && category !== 'all') next.set('category', category);
      if (sort !== 'popular') next.set('sort', sort);
      setSearchParams(next, { replace: true });
    }, 240);
    return () => window.clearTimeout(timer);
  }, [queryInput, category, sort, setSearchParams]);

  useEffect(() => {
    const label = debouncedQuery.trim()
      ? `Search "${debouncedQuery.trim()}" – AppSurfix`
      : category !== 'all'
        ? `${category} Android APKs – AppSurfix`
        : 'Browse & Search Android APKs – AppSurfix';

    applySeoMeta({
      title: label,
      description:
        'Search published Android APK releases by name, category, developer, or keywords with instant filtering on AppSurfix.',
      canonicalPath: '/search',
    });
  }, [debouncedQuery, category]);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      setResults([]);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    searchPublishedApps({
      query: debouncedQuery,
      category,
      sort,
    })
      .then((rows) => {
        if (!cancelled) setResults(rows);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Search failed.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [debouncedQuery, category, sort]);

  const handleResetFilters = () => {
    setQueryInput('');
    setDebouncedQuery('');
    setCategory('all');
    setSort('popular');
    setSearchParams({}, { replace: true });
  };

  const hasFilters = Boolean(debouncedQuery.trim()) || category !== 'all' || sort !== 'popular';

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          Browse Applications
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Filter published Android APK listings by keyword, category, developer, or release order.
        </p>
      </div>

      {!isSupabaseConfigured && (
        <div className="mt-6">
          <SupabaseNotice />
        </div>
      )}

      {/* Search & Filter Toolbar */}
      <div className="mt-6 grid gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 dark:border-slate-800/90 dark:bg-[#0C1425] md:grid-cols-12">
        <div className="relative md:col-span-6">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={queryInput}
            onChange={(e) => setQueryInput(e.target.value)}
            placeholder="Search by app name, developer, or keyword…"
            aria-label="Search applications"
            className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-[#070D19] dark:text-white dark:placeholder:text-slate-500"
          />
          {queryInput && (
            <button
              type="button"
              onClick={() => setQueryInput('')}
              aria-label="Clear search query"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="md:col-span-3">
          <label htmlFor="category-filter" className="sr-only">
            Category
          </label>
          <select
            id="category-filter"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-[#070D19] dark:text-white"
          >
            <option value="all">All categories</option>
            {APP_CATEGORIES.map((c) => (
              <option key={c.slug} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-3">
          <label htmlFor="sort-filter" className="sr-only">
            Sort order
          </label>
          <select
            id="sort-filter"
            value={sort}
            onChange={(e) => setSort(e.target.value as SortMode)}
            className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-[#070D19] dark:text-white"
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Quick Category Buttons */}
      <div className="mt-4 flex items-center gap-2 overflow-x-auto pb-2">
        <button
          type="button"
          onClick={() => setCategory('all')}
          className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
            category === 'all'
              ? 'bg-blue-600 text-white'
              : 'bg-white text-slate-600 border border-slate-200 hover:border-slate-300 hover:text-slate-900 dark:border-slate-800 dark:bg-[#0C1425] dark:text-slate-300 dark:hover:text-white'
          }`}
        >
          All
        </button>
        {APP_CATEGORIES.map((c) => {
          const active = category.toLowerCase() === c.name.toLowerCase();
          return (
            <button
              key={c.slug}
              type="button"
              onClick={() => setCategory(c.name)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'bg-blue-600 text-white'
                  : 'bg-white text-slate-600 border border-slate-200 hover:border-slate-300 hover:text-slate-900 dark:border-slate-800 dark:bg-[#0C1425] dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              {c.name}
            </button>
          );
        })}
      </div>

      {/* Result Summary */}
      <div className="mt-6 flex items-center justify-between gap-4 border-b border-slate-200/80 pb-3 text-xs text-slate-500 dark:border-slate-800/80 dark:text-slate-400">
        <span className="tabular-nums">
          {loading
            ? 'Searching applications…'
            : `${results.length} ${results.length === 1 ? 'application' : 'applications'} found`}
        </span>
        {hasFilters && (
          <button
            type="button"
            onClick={handleResetFilters}
            className="inline-flex items-center gap-1 font-medium text-blue-600 hover:underline dark:text-blue-400"
          >
            <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
            Reset filters
          </button>
        )}
      </div>

      {error && (
        <div className="mt-6 rounded-2xl border border-rose-500/30 bg-rose-50 p-4 text-sm text-rose-900 dark:bg-rose-950/25 dark:text-rose-200">
          {error}
        </div>
      )}

      {/* Results Grid */}
      {loading ? (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <AppCardSkeleton key={i} />
          ))}
        </div>
      ) : results.length > 0 ? (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {results.map((app) => (
            <AppCard key={app.id} app={app} />
          ))}
        </div>
      ) : (
        <div className="mt-10 rounded-2xl border border-dashed border-slate-300 bg-white/70 px-6 py-14 text-center dark:border-slate-800 dark:bg-[#0C1425]/60">
          <Search className="mx-auto h-7 w-7 text-slate-400" aria-hidden="true" />
          <h2 className="mt-3 font-display text-lg font-semibold text-slate-900 dark:text-white">
            {isSupabaseConfigured ? 'No matching applications' : 'Catalog awaits Supabase connection'}
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500 dark:text-slate-400">
            {isSupabaseConfigured
              ? 'Try removing a keyword, choosing another category, or switching sort order.'
              : 'Configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to enable live catalog search across published APKs.'}
          </p>
          {hasFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="mt-5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700"
            >
              Clear filters
            </button>
          )}
        </div>
      )}
    </div>
  );
}
