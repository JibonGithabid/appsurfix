interface AppSurfixLogoProps {
  className?: string;
  showWordmark?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_MAP = {
  sm: { box: 'h-7 w-7', text: 'text-base' },
  md: { box: 'h-8 w-8', text: 'text-lg' },
  lg: { box: 'h-10 w-10', text: 'text-2xl' },
};

export function AppSurfixLogo({
  className = '',
  showWordmark = true,
  size = 'md',
}: AppSurfixLogoProps) {
  const { box, text } = SIZE_MAP[size];

  return (
    <span className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 ${className}`}>
      <svg
        viewBox="0 0 40 40"
        fill="none"
        className={`${box} shrink-0`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="asx-tile-bg" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1D4ED8" />
            <stop offset="100%" stopColor="#0F172A" />
          </linearGradient>
          <linearGradient id="asx-chev" x1="12" y1="12" x2="28" y2="28" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#60A5FA" />
            <stop offset="100%" stopColor="#2563EB" />
          </linearGradient>
        </defs>
        <rect width="40" height="40" rx="10" fill="url(#asx-tile-bg)" />
        <rect
          x="1"
          y="1"
          width="38"
          height="38"
          rx="9"
          stroke="#60A5FA"
          strokeOpacity="0.28"
          strokeWidth="1"
        />
        <path
          d="M12.5 13.5L20 21L27.5 13.5"
          stroke="#FFFFFF"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M11 21L20 30L29 21"
          stroke="url(#asx-chev)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {showWordmark && (
        <span
          className={`font-display font-bold tracking-tight text-slate-900 dark:text-white ${text}`}
        >
          App<span className="text-blue-600 dark:text-blue-400">Surfix</span>
        </span>
      )}
    </span>
  );
}
