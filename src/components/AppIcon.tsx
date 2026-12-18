import { useState } from 'react';
import { isSafeUrl } from '../lib/utils';

interface AppIconProps {
  src: string | null | undefined;
  name: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES = {
  sm: 'h-10 w-10 rounded-xl text-sm',
  md: 'h-14 w-14 rounded-2xl text-lg',
  lg: 'h-20 w-20 rounded-2xl text-2xl',
  xl: 'h-24 w-24 rounded-3xl text-3xl',
};

const PALETTES = [
  'from-blue-600 to-indigo-700',
  'from-sky-600 to-blue-800',
  'from-slate-700 to-slate-900',
  'from-cyan-700 to-blue-800',
  'from-indigo-600 to-slate-800',
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'A';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function getPaletteIndex(name: string): number {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) % 997;
  }
  return hash % PALETTES.length;
}

export function AppIcon({ src, name, size = 'md', className = '' }: AppIconProps) {
  const [failed, setFailed] = useState(false);
  const canRenderImg = Boolean(src) && isSafeUrl(src) && !failed;
  const gradient = PALETTES[getPaletteIndex(name)];

  if (canRenderImg) {
    return (
      <img
        src={src!}
        alt={`${name} icon`}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setFailed(true)}
        className={`${SIZE_CLASSES[size]} shrink-0 bg-slate-100 object-cover ring-1 ring-slate-200/80 dark:bg-slate-800 dark:ring-slate-700/70 ${className}`}
      />
    );
  }

  return (
    <div
      aria-label={`${name} icon placeholder`}
      className={`${SIZE_CLASSES[size]} shrink-0 bg-gradient-to-br ${gradient} flex items-center justify-center font-display font-bold tracking-tight text-white shadow-inner ${className}`}
    >
      {getInitials(name)}
    </div>
  );
}
