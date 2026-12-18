import { Link } from 'react-router-dom';
import { Moon, Sun } from 'lucide-react';
import { AppSurfixLogo } from './AppSurfixLogo';
import { useTheme } from '../context/ThemeContext';

export function Footer() {
  const { theme, toggleTheme } = useTheme();
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-slate-200/80 bg-white dark:border-slate-800/80 dark:bg-[#050A14]">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <Link to="/" className="inline-flex items-center">
              <AppSurfixLogo size="md" />
            </Link>
            <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-300">
              Discover. Download. Enjoy.
            </p>
            <p className="mt-2 max-w-sm text-sm leading-relaxed text-slate-500 dark:text-slate-400">
              An independent Android APK distribution platform presenting clean release metadata,
              SHA-256 file checksums, and transparent developer details.
            </p>
            <div className="mt-5">
              <button
                type="button"
                onClick={toggleTheme}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100 dark:border-slate-800 dark:bg-[#0C1425] dark:text-slate-200 dark:hover:border-slate-700 dark:hover:bg-slate-800/80"
                aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              >
                {theme === 'dark' ? (
                  <>
                    <Sun className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                    <span>Light mode</span>
                  </>
                ) : (
                  <>
                    <Moon className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                    <span>Dark mode</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-7">
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Explore
              </h3>
              <ul className="mt-3.5 space-y-2.5 text-sm text-slate-600 dark:text-slate-400">
                <li>
                  <Link to="/" className="transition-colors hover:text-blue-600 dark:hover:text-blue-400">
                    Home
                  </Link>
                </li>
                <li>
                  <Link to="/search" className="transition-colors hover:text-blue-600 dark:hover:text-blue-400">
                    All Apps
                  </Link>
                </li>
                <li>
                  <Link
                    to="/search?sort=popular"
                    className="transition-colors hover:text-blue-600 dark:hover:text-blue-400"
                  >
                    Popular
                  </Link>
                </li>
                <li>
                  <Link
                    to="/search?sort=updated"
                    className="transition-colors hover:text-blue-600 dark:hover:text-blue-400"
                  >
                    Recently Updated
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Platform
              </h3>
              <ul className="mt-3.5 space-y-2.5 text-sm text-slate-600 dark:text-slate-400">
                <li>
                  <Link to="/about" className="transition-colors hover:text-blue-600 dark:hover:text-blue-400">
                    About Us
                  </Link>
                </li>
                <li>
                  <Link to="/contact" className="transition-colors hover:text-blue-600 dark:hover:text-blue-400">
                    Contact
                  </Link>
                </li>
                <li>
                  <Link to="/admin" className="transition-colors hover:text-blue-600 dark:hover:text-blue-400">
                    Admin Console
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Legal
              </h3>
              <ul className="mt-3.5 space-y-2.5 text-sm text-slate-600 dark:text-slate-400">
                <li>
                  <Link to="/privacy" className="transition-colors hover:text-blue-600 dark:hover:text-blue-400">
                    Privacy Policy
                  </Link>
                </li>
                <li>
                  <Link to="/terms" className="transition-colors hover:text-blue-600 dark:hover:text-blue-400">
                    Terms &amp; Conditions
                  </Link>
                </li>
                <li>
                  <Link to="/disclaimer" className="transition-colors hover:text-blue-600 dark:hover:text-blue-400">
                    Disclaimer
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-slate-200/80 pt-6 text-xs text-slate-500 dark:border-slate-800/80 dark:text-slate-400 sm:flex-row sm:items-center sm:justify-between">
          <p>&copy; {year} AppSurfix. All rights reserved.</p>
          <p>Always verify APK SHA-256 checksums and install only from developers you trust.</p>
        </div>
      </div>
    </footer>
  );
}
