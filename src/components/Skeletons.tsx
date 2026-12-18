export function AppCardSkeleton() {
  return (
    <div
      className="animate-pulse rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800/80 dark:bg-[#0C1425]"
      aria-hidden="true"
    >
      <div className="flex items-start gap-4">
        <div className="h-14 w-14 shrink-0 rounded-2xl bg-slate-200 dark:bg-slate-800" />
        <div className="flex-1 space-y-2 pt-1">
          <div className="h-3 w-20 rounded bg-slate-200 dark:bg-slate-800" />
          <div className="h-4 w-3/4 rounded bg-slate-200 dark:bg-slate-800" />
          <div className="h-3 w-1/2 rounded bg-slate-200 dark:bg-slate-800" />
        </div>
      </div>
      <div className="mt-4 space-y-2">
        <div className="h-3 w-full rounded bg-slate-200 dark:bg-slate-800" />
        <div className="h-3 w-5/6 rounded bg-slate-200 dark:bg-slate-800" />
      </div>
      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3.5 dark:border-slate-800/80">
        <div className="h-3 w-24 rounded bg-slate-200 dark:bg-slate-800" />
        <div className="h-3 w-14 rounded bg-slate-200 dark:bg-slate-800" />
      </div>
    </div>
  );
}

export function AppDetailSkeleton() {
  return (
    <div className="mx-auto max-w-6xl animate-pulse px-4 py-10 sm:px-6 lg:px-8" aria-hidden="true">
      <div className="h-4 w-48 rounded bg-slate-200 dark:bg-slate-800" />
      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <div className="flex items-center gap-5">
            <div className="h-24 w-24 shrink-0 rounded-3xl bg-slate-200 dark:bg-slate-800" />
            <div className="flex-1 space-y-3">
              <div className="h-8 w-2/3 rounded bg-slate-200 dark:bg-slate-800" />
              <div className="h-4 w-1/3 rounded bg-slate-200 dark:bg-slate-800" />
            </div>
          </div>
          <div className="h-64 rounded-2xl bg-slate-200 dark:bg-slate-800" />
          <div className="space-y-3">
            <div className="h-4 w-full rounded bg-slate-200 dark:bg-slate-800" />
            <div className="h-4 w-full rounded bg-slate-200 dark:bg-slate-800" />
            <div className="h-4 w-3/4 rounded bg-slate-200 dark:bg-slate-800" />
          </div>
        </div>
        <div className="h-96 rounded-2xl bg-slate-200 dark:bg-slate-800 lg:col-span-4" />
      </div>
    </div>
  );
}

export function TableRowSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, i) => (
        <tr key={i} className="animate-pulse border-b border-slate-100 dark:border-slate-800/70">
          <td className="py-3.5 pl-4 pr-3">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-slate-200 dark:bg-slate-800" />
              <div className="space-y-1.5">
                <div className="h-3.5 w-32 rounded bg-slate-200 dark:bg-slate-800" />
                <div className="h-3 w-20 rounded bg-slate-200 dark:bg-slate-800" />
              </div>
            </div>
          </td>
          <td className="px-3 py-3.5"><div className="h-3.5 w-20 rounded bg-slate-200 dark:bg-slate-800" /></td>
          <td className="px-3 py-3.5"><div className="h-3.5 w-14 rounded bg-slate-200 dark:bg-slate-800" /></td>
          <td className="px-3 py-3.5"><div className="h-3.5 w-16 rounded bg-slate-200 dark:bg-slate-800" /></td>
          <td className="px-3 py-3.5"><div className="h-3.5 w-20 rounded bg-slate-200 dark:bg-slate-800" /></td>
          <td className="py-3.5 pl-3 pr-4 text-right"><div className="ml-auto h-7 w-24 rounded bg-slate-200 dark:bg-slate-800" /></td>
        </tr>
      ))}
    </>
  );
}
