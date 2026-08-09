import { useEffect } from 'react';
import { SITE, absoluteUrl, buildPageTitle } from '../config/site';

export interface SeoProps {
  title?: string | null;
  description?: string | null;
  path?: string;
  image?: string | null;
  type?: 'website' | 'article';
  noIndex?: boolean;
  keywords?: string[];
  publishedTime?: string | null;
  author?: string | null;
  section?: string | null;
}

function upsertMeta(
  selector: string,
  attributes: Record<string, string>,
  content?: string | null
) {
  let el = document.head.querySelector(selector) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    Object.entries(attributes).forEach(([key, value]) => el!.setAttribute(key, value));
    document.head.appendChild(el);
  }
  if (content != null) el.setAttribute('content', content);
}

function upsertLink(rel: string, href: string) {
  let el = document.head.querySelector(`link[rel="${rel}"]`) as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

function upsertJsonLd(id: string, data: Record<string, unknown>) {
  let el = document.getElementById(id) as HTMLScriptElement | null;
  if (!el) {
    el = document.createElement('script');
    el.id = id;
    el.type = 'application/ld+json';
    document.head.appendChild(el);
  }
  el.textContent = JSON.stringify(data);
}

/** Keeps document title + social/SEO meta tags in sync with the current view. */
export function useSeo({
  title,
  description,
  path = '/',
  image,
  type = 'website',
  noIndex = false,
  keywords,
  publishedTime,
  author,
  section,
}: SeoProps) {
  useEffect(() => {
    const pageTitle = buildPageTitle(title);
    const pageDescription = (description || SITE.description).trim();
    const pageUrl = absoluteUrl(path);
    const pageImage = image || SITE.defaultOgImage;
    const keywordList = (keywords && keywords.length > 0 ? keywords : [...SITE.keywords]).join(
      ', '
    );

    document.title = pageTitle;
    document.documentElement.lang = SITE.language;

    upsertMeta('meta[name="description"]', { name: 'description' }, pageDescription);
    upsertMeta('meta[name="keywords"]', { name: 'keywords' }, keywordList);
    upsertMeta('meta[name="author"]', { name: 'author' }, author || SITE.name);
    upsertMeta(
      'meta[name="robots"]',
      { name: 'robots' },
      noIndex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large'
    );
    upsertMeta('meta[name="theme-color"]', { name: 'theme-color' }, SITE.themeColor);
    upsertMeta(
      'meta[name="application-name"]',
      { name: 'application-name' },
      SITE.name
    );

    upsertLink('canonical', pageUrl);

    // Open Graph
    upsertMeta('meta[property="og:site_name"]', { property: 'og:site_name' }, SITE.name);
    upsertMeta('meta[property="og:locale"]', { property: 'og:locale' }, SITE.locale);
    upsertMeta('meta[property="og:type"]', { property: 'og:type' }, type);
    upsertMeta('meta[property="og:title"]', { property: 'og:title' }, pageTitle);
    upsertMeta(
      'meta[property="og:description"]',
      { property: 'og:description' },
      pageDescription
    );
    upsertMeta('meta[property="og:url"]', { property: 'og:url' }, pageUrl);
    upsertMeta('meta[property="og:image"]', { property: 'og:image' }, pageImage);

    // Twitter
    upsertMeta('meta[name="twitter:card"]', { name: 'twitter:card' }, 'summary_large_image');
    upsertMeta('meta[name="twitter:site"]', { name: 'twitter:site' }, SITE.twitterHandle);
    upsertMeta('meta[name="twitter:title"]', { name: 'twitter:title' }, pageTitle);
    upsertMeta(
      'meta[name="twitter:description"]',
      { name: 'twitter:description' },
      pageDescription
    );
    upsertMeta('meta[name="twitter:image"]', { name: 'twitter:image' }, pageImage);

    if (type === 'article') {
      if (publishedTime) {
        upsertMeta(
          'meta[property="article:published_time"]',
          { property: 'article:published_time' },
          publishedTime
        );
      }
      if (author) {
        upsertMeta('meta[property="article:author"]', { property: 'article:author' }, author);
      }
      if (section) {
        upsertMeta(
          'meta[property="article:section"]',
          { property: 'article:section' },
          section
        );
      }
    }

    upsertJsonLd('seo-jsonld-org', {
      '@context': 'https://schema.org',
      '@type': 'NewsMediaOrganization',
      name: SITE.name,
      alternateName: SITE.shortName,
      url: absoluteUrl('/'),
      description: SITE.description,
      slogan: SITE.tagline,
      logo: absoluteUrl('/'),
      sameAs: [],
    });

    if (type === 'article' && title) {
      upsertJsonLd('seo-jsonld-article', {
        '@context': 'https://schema.org',
        '@type': 'NewsArticle',
        headline: title,
        description: pageDescription,
        image: [pageImage],
        mainEntityOfPage: pageUrl,
        author: {
          '@type': 'Person',
          name: author || SITE.name,
        },
        publisher: {
          '@type': 'NewsMediaOrganization',
          name: SITE.name,
        },
        articleSection: section || undefined,
        datePublished: publishedTime || undefined,
      });
    } else {
      const existing = document.getElementById('seo-jsonld-article');
      if (existing) existing.remove();
      upsertJsonLd('seo-jsonld-website', {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: SITE.name,
        url: absoluteUrl('/'),
        description: SITE.description,
        potentialAction: {
          '@type': 'SearchAction',
          target: `${absoluteUrl('/')}?q={search_term_string}`,
          'query-input': 'required name=search_term_string',
        },
      });
    }
  }, [
    title,
    description,
    path,
    image,
    type,
    noIndex,
    keywords,
    publishedTime,
    author,
    section,
  ]);
}
