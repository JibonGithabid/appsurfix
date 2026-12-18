import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { applySeoMeta } from '../lib/seo';

export function NotFoundPage() {
  useEffect(() => {
    applySeoMeta({
      title: 'Page Not Found – AppSurfix',
      description: 'The requested page could not be found on AppSurfix.',
      noIndex: true,
    });
  }, []);

  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center justify-center px-4 py-24 text-center sm:px-6">
      <p className="font-mono text-sm font-semibold text-blue-600 dark:text-blue-400">404</p>
      <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
        Page not found
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
        The link you followed may be outdated, unpublished, or mistyped. Explore the catalog or
        head back to the AppSurfix homepage.
      </p>
      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        <Link
          to="/"
          className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
        >
          Go to homepage
        </Link>
        <Link
          to="/search"
          className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          Search apps
        </Link>
      </div>
    </div>
  );
}
