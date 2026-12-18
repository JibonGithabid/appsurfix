// Build-time sitemap generator for static hosting (Cloudflare Pages / CI).
// Run via: node scripts/generate-sitemap.mjs
import fs from 'node:fs';
import path from 'node:path';

const supabaseUrl = (process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY || '';
const siteUrl = (process.env.VITE_SITE_URL || 'https://your-appsurfix-domain.com').replace(/\/+$/, '');

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

const staticRoutes = [
  { path: '/', changefreq: 'daily', priority: '1.0' },
  { path: '/search', changefreq: 'daily', priority: '0.8' },
  { path: '/about', changefreq: 'monthly', priority: '0.5' },
  { path: '/contact', changefreq: 'monthly', priority: '0.5' },
  { path: '/privacy', changefreq: 'yearly', priority: '0.3' },
  { path: '/terms', changefreq: 'yearly', priority: '0.3' },
  { path: '/disclaimer', changefreq: 'yearly', priority: '0.3' },
];

async function run() {
  let apps = [];
  if (supabaseUrl && supabaseAnonKey && !supabaseUrl.includes('YOUR_PROJECT_REF')) {
    try {
      const endpoint = `${supabaseUrl}/rest/v1/apps?select=slug,updated_at&is_published=eq.true&order=updated_at.desc&limit=5000`;
      const res = await fetch(endpoint, {
        headers: {
          apikey: supabaseAnonKey,
          Authorization: `Bearer ${supabaseAnonKey}`,
          Accept: 'application/json',
        },
      });
      if (res.ok) {
        apps = await res.json();
      } else {
        console.warn(`[sitemap] Supabase returned ${res.status}; emitting static routes only.`);
      }
    } catch (err) {
      console.warn('[sitemap] Could not reach Supabase; emitting static routes only.', err.message);
    }
  }

  const lines = [
    ...staticRoutes.map(
      (r) =>
        `  <url>\n    <loc>${escapeXml(siteUrl + r.path)}</loc>\n    <changefreq>${r.changefreq}</changefreq>\n    <priority>${r.priority}</priority>\n  </url>`
    ),
    ...apps.map((app) => {
      const lastmod = app.updated_at ? new Date(app.updated_at).toISOString().split('T')[0] : null;
      return `  <url>\n    <loc>${escapeXml(`${siteUrl}/app/${encodeURIComponent(app.slug)}`)}</loc>${lastmod ? `\n    <lastmod>${lastmod}</lastmod>` : ''}\n    <changefreq>weekly</changefreq>\n    <priority>0.9</priority>\n  </url>`;
    }),
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${lines.join('\n')}\n</urlset>\n`;
  const targetDir = fs.existsSync(path.resolve('dist')) ? path.resolve('dist') : path.resolve('public');
  fs.writeFileSync(path.join(targetDir, 'sitemap.xml'), xml, 'utf-8');
  console.log(`[sitemap] Generated ${path.join(targetDir, 'sitemap.xml')} with ${staticRoutes.length + apps.length} URLs.`);
}

run();
