import { Link } from 'react-router-dom';
import { ArrowDownToLine } from 'lucide-react';
import { AppRecord } from '../types/app';
import { formatBytes, formatCount } from '../lib/utils';
import { AppIcon } from './AppIcon';

interface AppCardProps {
  app: AppRecord;
  variant?: 'default' | 'compact' | 'featured';
}

export function AppCard({ app, variant = 'default' }: AppCardProps) {
  if (variant === 'compact') {
    return (
      <Link
        to={`/app/${encodeURIComponent(app.slug)}`}
        className="group flex items-center gap-3.5 rounded-2xl border border-slate-200/90 bg-white p-3.5 transition-[transform,border-color,box-shadow] duration-150 hover:-translate-y-0.5 hover:border-blue-500/40 hover:shadow-md hover:shadow-slate-900/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-slate-800/90 dark:bg-[#0C1425] dark:hover:border-blue-500/50 dark:hover:shadow-black/30"
      >
        <AppIcon src={app.icon_url} name={app.name} size="md" />
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-display text-[15px] font-semibold text-slate-900 transition-colors group-hover:text-blue-600 dark:text-slate-100 dark:group-hover:text-blue-400">
            {app.name}
          </h3>
          <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
            {app.category}
            <span aria-hidden="true"> · </span>
            <span className="font-mono tabular-nums">v{app.version}</span>
            <span aria-hidden="true"> · </span>
            <span className="tabular-nums">{formatBytes(app.file_size)}</span>
          </p>
          <p className="mt-1 truncate text-xs text-slate-600 dark:text-slate-400">
            {app.short_description}
          </p>
        </div>
        <ArrowDownToLine
          className="h-4 w-4 shrink-0 text-slate-400 transition-colors group-hover:text-blue-600 dark:group-hover:text-blue-400"
          aria-hidden="true"
        />
      </Link>
    );
  }

  return (
    <Link
      to={`/app/${encodeURIComponent(app.slug)}`}
      className="group flex h-full flex-col rounded-2xl border border-slate-200/90 bg-white p-5 transition-[transform,border-color,box-shadow] duration-150 hover:-translate-y-0.5 hover:border-blue-500/40 hover:shadow-lg hover:shadow-slate-900/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-slate-800/90 dark:bg-[#0C1425] dark:hover:border-blue-500/50 dark:hover:shadow-black/35"
    >
      <div className="flex items-start gap-4">
        <AppIcon
          src={app.icon_url}
          name={app.name}
          size={variant === 'featured' ? 'lg' : 'md'}
        />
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
          <h3 className="mt-1 truncate font-display text-base font-semibold text-slate-900 transition-colors group-hover:text-blue-600 dark:text-white dark:group-hover:text-blue-400">
            {app.name}
          </h3>
          <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
            {app.developer_name}
          </p>
        </div>
      </div>

      <p className="mt-3.5 line-clamp-2 flex-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        {app.short_description}
      </p>

      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3.5 text-xs text-slate-500 dark:border-slate-800/80 dark:text-slate-400">
        <span className="font-mono tabular-nums">
          v{app.version}
          <span aria-hidden="true" className="font-sans"> · </span>
          {formatBytes(app.file_size)}
        </span>
        <span className="inline-flex items-center gap-1.5 font-medium tabular-nums text-slate-700 transition-colors group-hover:text-blue-600 dark:text-slate-300 dark:group-hover:text-blue-400">
          <ArrowDownToLine className="h-3.5 w-3.5" aria-hidden="true" />
          {formatCount(app.downloads)}
        </span>
      </div>
    </Link>
  );
}
