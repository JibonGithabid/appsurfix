// Cloudflare Pages Function: dynamic /sitemap.xml
// Reads published apps directly from Supabase REST API at request time.

interface Env {
  VITE_SUPABASE_URL?: string;
  VITE_SUPABASE_ANON_KEY?: string;
  VITE_SITE_URL?: string;
}

interface SitemapAppRow {
  slug: string;
  updated_at: string;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function onRequestGet(context: { request: Request; env: Env }): Promise<Response> {
  const origin = (context.env.VITE_SITE_URL || new URL(context.request.url).origin).replace(/\/+$/, '');
  const supabaseUrl = context.env.VITE_SUPABASE_URL?.replace(/\/+$/, '');
  const supabaseAnonKey = context.env.VITE_SUPABASE_ANON_KEY;

  const staticPaths = [
    { path: '/', changefreq: 'daily', priority: '1.0' },
    { path: '/search', changefreq: 'daily', priority: '0.8' },
    { path: '/about', changefreq: 'monthly', priority: '0.5' },
    { path: '/contact', changefreq: 'monthly', priority: '0.5' },
    { path: '/privacy', changefreq: 'yearly', priority: '0.3' },
    { path: '/terms', changefreq: 'yearly', priority: '0.3' },
    { path: '/disclaimer', changefreq: 'yearly', priority: '0.3' },
  ];

  let appEntries: SitemapAppRow[] = [];

  if (supabaseUrl && supabaseAnonKey) {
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
        appEntries = (await res.json()) as SitemapAppRow[];
      }
    } catch {
      // Fall back to static routes if Supabase is temporarily unreachable.
    }
  }

  const urls = [
    ...staticPaths.map(
      (entry) =>
        `  <url>\n    <loc>${escapeXml(origin + entry.path)}</loc>\n    <changefreq>${entry.changefreq}</changefreq>\n    <priority>${entry.priority}</priority>\n  </url>`
    ),
    ...appEntries.map((app) => {
      const lastmod = new Date(app.updated_at).toISOString().split('T')[0];
      return `  <url>\n    <loc>${escapeXml(`${origin}/app/${encodeURIComponent(app.slug)}`)}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.9</priority>\n  </url>`;
    }),
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=900, s-maxage=3600',
    },
  });
}
