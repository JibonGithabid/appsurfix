interface SeoMetaInput {
  title: string;
  description: string;
  canonicalPath?: string;
  ogType?: 'website' | 'article';
  ogImage?: string | null;
  noIndex?: boolean;
  jsonLd?: Record<string, unknown> | null;
}

const DEFAULT_SITE_URL = (import.meta.env.VITE_SITE_URL as string | undefined)?.trim() || '';

function setMetaTag(selector: string, attrs: Record<string, string>, content: string): void {
  let el = document.head.querySelector(selector) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    Object.entries(attrs).forEach(([k, v]) => el!.setAttribute(k, v));
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setCanonical(url: string): void {
  let link = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', url);
}

export function applySeoMeta({
  title,
  description,
  canonicalPath,
  ogType = 'website',
  ogImage,
  noIndex = false,
  jsonLd = null,
}: SeoMetaInput): void {
  document.title = title;

  const baseOrigin =
    DEFAULT_SITE_URL && !DEFAULT_SITE_URL.includes('your-appsurfix-domain.com')
      ? DEFAULT_SITE_URL.replace(/\/+$/, '')
      : window.location.origin;

  const path = canonicalPath ?? window.location.pathname;
  const canonicalUrl = `${baseOrigin}${path.startsWith('/') ? path : `/${path}`}`;

  setMetaTag('meta[name="description"]', { name: 'description' }, description);
  setMetaTag('meta[property="og:title"]', { property: 'og:title' }, title);
  setMetaTag('meta[property="og:description"]', { property: 'og:description' }, description);
  setMetaTag('meta[property="og:type"]', { property: 'og:type' }, ogType);
  setMetaTag('meta[property="og:url"]', { property: 'og:url' }, canonicalUrl);
  setMetaTag('meta[name="twitter:title"]', { name: 'twitter:title' }, title);
  setMetaTag('meta[name="twitter:description"]', { name: 'twitter:description' }, description);
  setMetaTag(
    'meta[name="robots"]',
    { name: 'robots' },
    noIndex ? 'noindex, nofollow' : 'index, follow'
  );

  if (ogImage) {
    setMetaTag('meta[property="og:image"]', { property: 'og:image' }, ogImage);
    setMetaTag('meta[name="twitter:image"]', { name: 'twitter:image' }, ogImage);
  }

  setCanonical(canonicalUrl);

  const dynamicJsonId = 'appsurfix-page-jsonld';
  const existing = document.getElementById(dynamicJsonId);
  if (jsonLd) {
    const script = (existing as HTMLScriptElement | null) || document.createElement('script');
    script.id = dynamicJsonId;
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify(jsonLd);
    if (!existing) {
      document.head.appendChild(script);
    }
  } else if (existing) {
    existing.remove();
  }
}
