export interface AppRecord {
  id: string;
  name: string;
  slug: string;
  short_description: string;
  full_description: string;
  icon_url: string | null;
  screenshots: string[];
  features: string[];
  category: string;
  version: string;
  file_size: number;
  minimum_android_version: string;
  developer_name: string;
  apk_path: string;
  sha256: string | null;
  downloads: number;
  is_featured: boolean;
  is_published: boolean;
  created_at: string;
  updated_at: string;
}

export interface AppFormInput {
  name: string;
  slug: string;
  short_description: string;
  full_description: string;
  category: string;
  version: string;
  minimum_android_version: string;
  developer_name: string;
  features: string[];
  is_featured: boolean;
  is_published: boolean;
}

export interface HomeCatalogData {
  featured: AppRecord[];
  latest: AppRecord[];
  popular: AppRecord[];
  recentlyUpdated: AppRecord[];
  categories: CategoryCount[];
}

export interface CategoryCount {
  name: string;
  slug: string;
  count: number;
}

export interface AdminOverviewStats {
  totalApps: number;
  publishedApps: number;
  draftApps: number;
  totalDownloads: number;
  totalStorageBytes: number;
  latestUploaded: AppRecord[];
  recentlyUpdated: AppRecord[];
}

export const APP_CATEGORIES = [
  { name: 'Utilities', slug: 'utilities', description: 'System tools, scanners, file managers, and everyday essentials.' },
  { name: 'Productivity', slug: 'productivity', description: 'Notes, calendars, document workflows, and focus software.' },
  { name: 'Audio & Music', slug: 'audio-music', description: 'Players, tuners, recorders, radio, and sound engineering apps.' },
  { name: 'Media & Video', slug: 'media-video', description: 'Video players, casting tools, editors, and streaming utilities.' },
  { name: 'Communication', slug: 'communication', description: 'Messaging, voice calls, email clients, and collaboration.' },
  { name: 'Photography', slug: 'photography', description: 'Cameras, RAW editors, galleries, and color grading suites.' },
  { name: 'Navigation', slug: 'navigation', description: 'Offline maps, GPS trackers, compasses, and transit guides.' },
  { name: 'Developer Tools', slug: 'developer-tools', description: 'Terminals, network diagnostics, API clients, and editors.' },
  { name: 'Education', slug: 'education', description: 'Reference libraries, study planners, languages, and readers.' },
  { name: 'Finance', slug: 'finance', description: 'Budget trackers, expense logs, converters, and calculators.' },
  { name: 'Personalization', slug: 'personalization', description: 'Launchers, icon packs, widgets, and wallpaper engines.' },
  { name: 'Health & Fitness', slug: 'health-fitness', description: 'Workout logs, sleep timers, step counters, and wellness.' },
] as const;

export const ANDROID_VERSIONS = [
  'Android 6.0 (Marshmallow)',
  'Android 7.0 (Nougat)',
  'Android 8.0 (Oreo)',
  'Android 9.0 (Pie)',
  'Android 10',
  'Android 11',
  'Android 12',
  'Android 13',
  'Android 14',
  'Android 15',
] as const;

export const STORAGE_BUCKETS = {
  apks: 'apks',
  icons: 'app-icons',
  screenshots: 'screenshots',
} as const;

export const FILE_LIMITS = {
  apkMaxBytes: 200 * 1024 * 1024, // 200 MB
  iconMaxBytes: 2 * 1024 * 1024, // 2 MB
  screenshotMaxBytes: 5 * 1024 * 1024, // 5 MB
  maxScreenshots: 8,
} as const;
