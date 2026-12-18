import { useState, useEffect } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { AppSurfixLogo } from './AppSurfixLogo';

const NAV_LINKS = [
  { to: '/', label: 'Discover', end: true },
  { to: '/search', label: 'Search' },
  { to: '/search?sort=popular', label: 'Popular' },
  { to: '/search?sort=latest', label: 'Latest' },
  { to: '/about', label: 'About' },
];

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname, location.search]);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800/80 dark:bg-[#070D19]/90">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Brand title (single line) */}
        <Link
          to="/"
          aria-label="AppSurfix Home"
          className="whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-lg"
        >
          <AppSurfixLogo size="md" />
        </Link>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300 md:flex"
        >
          {NAV_LINKS.map((item) => {
            const isQueryLink = item.to.includes('?');
            const targetSort = isQueryLink ? item.to.split('sort=')[1] : null;
            const currentSort = new URLSearchParams(location.search).get('sort');
            const isActive = isQueryLink
              ? location.pathname === '/search' && currentSort === targetSort
              : item.to === '/search'
                ? location.pathname === '/search' && !currentSort
                : undefined;

            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive: routerActive }) => {
                  const active = isActive !== undefined ? isActive : routerActive;
                  return `relative py-1 whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 dark:hover:text-white ${
                    active ? 'text-slate-900 dark:text-white' : ''
                  }`;
                }}
              >
                {({ isActive: routerActive }) => {
                  const active = isActive !== undefined ? isActive : routerActive;
                  return (
                    <>
                      {item.label}
                      <span
                        className={`absolute inset-x-0 -bottom-0.5 h-px bg-blue-600 transition-opacity duration-150 dark:bg-blue-400 ${
                          active ? 'opacity-100' : 'opacity-0'
                        }`}
                      />
                    </>
                  );
                }}
              </NavLink>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action + mobile menu trigger */}
        <div className="flex items-center gap-2 shrink-0">
          <Link
            to="/admin"
            className="hidden rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 whitespace-nowrap shrink-0 md:inline-flex"
          >
            Admin
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 md:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile slide-down drawer */}
      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-slate-200/80 bg-white px-4 pb-5 pt-3 dark:border-slate-800/80 dark:bg-[#070D19] md:hidden"
        >
          <div className="flex flex-col gap-1">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="flex min-h-11 items-center rounded-xl px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-white"
              >
                {item.label}
              </Link>
            ))}
            <div className="mt-2 border-t border-slate-100 pt-3 dark:border-slate-800">
              <Link
                to="/admin"
                className="flex min-h-11 items-center justify-center rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
              >
                Admin Console
              </Link>
            </div>
          </div>
        </nav>
      )}
    </header>
  );
}
