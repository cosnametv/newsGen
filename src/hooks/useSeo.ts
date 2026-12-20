import { useEffect } from 'react';
import { SITE, absoluteUrl, buildPageTitle, mergeKeywords, siteOrigin } from '../config/site';
import { categoryPath } from '../utils/categoryPath';
import { authorPath } from '../utils/authorPath';
import { isFallbackShareImage, resolveShareImage, shareImageMime } from '../utils/shareImage';

export interface SeoProps {
  title?: string | null;
  description?: string | null;
  path?: string;
  image?: string | null;
  videoUrl?: string | null;
  content?: string | null;
  type?: 'website' | 'article' | 'profile';
  noIndex?: boolean;
  keywords?: string[];
  publishedTime?: string | null;
  modifiedTime?: string | null;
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

function upsertLink(rel: string, href: string, extra?: Record<string, string>) {
  let el = document.head.querySelector(`link[rel="${rel}"]`) as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
  if (extra) {
    Object.entries(extra).forEach(([key, value]) => el!.setAttribute(key, value));
  }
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

function setRepeatedMeta(property: string, values: string[]) {
  document.head
    .querySelectorAll(`meta[property="${property}"]`)
    .forEach((el) => el.remove());
  for (const value of values) {
    if (!value.trim()) continue;
    const el = document.createElement('meta');
    el.setAttribute('property', property);
    el.setAttribute('content', value.trim());
    document.head.appendChild(el);
  }
}

function removeMeta(selector: string) {
  document.head.querySelectorAll(selector).forEach((el) => el.remove());
}

/** Keeps document title + social/SEO meta tags in sync with the current view. */
export function useSeo({
  title,
  description,
  path = '/',
  image,
  videoUrl,
  content,
  type = 'website',
  noIndex = false,
  keywords,
  publishedTime,
  modifiedTime,
  author,
  section,
}: SeoProps) {
  useEffect(() => {
    const pageTitle = buildPageTitle(title);
    const pageDescription = (description || SITE.description).trim();
    const pageUrl = absoluteUrl(path);
    const pageImage = resolveShareImage(siteOrigin(), image, content, {
      videoUrl,
      slug: path,
    });
    const imageType = shareImageMime(pageImage);
    const keywordList = mergeKeywords(keywords, SITE.keywords);
    const robots = noIndex
      ? 'noindex, nofollow'
      : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';

    document.title = pageTitle;
    document.documentElement.lang = SITE.language;

    upsertMeta('meta[name="description"]', { name: 'description' }, pageDescription);
    upsertMeta('meta[name="keywords"]', { name: 'keywords' }, keywordList.join(', '));
    upsertMeta('meta[name="author"]', { name: 'author' }, author || SITE.name);
    upsertMeta('meta[name="robots"]', { name: 'robots' }, robots);
    upsertMeta('meta[name="googlebot"]', { name: 'googlebot' }, robots);
    upsertMeta('meta[name="theme-color"]', { name: 'theme-color' }, SITE.themeColor);
    upsertMeta('meta[name="application-name"]', { name: 'application-name' }, SITE.name);
    upsertMeta('meta[name="geo.region"]', { name: 'geo.region' }, SITE.geo.region);
    upsertMeta('meta[name="geo.placename"]', { name: 'geo.placename' }, SITE.geo.placename);
    upsertMeta(
      'meta[name="geo.position"]',
      { name: 'geo.position' },
      `${SITE.geo.latitude};${SITE.geo.longitude}`
    );
    upsertMeta(
      'meta[name="ICBM"]',
      { name: 'ICBM' },
      `${SITE.geo.latitude}, ${SITE.geo.longitude}`
    );

    upsertLink('canonical', pageUrl);
    upsertLink('sitemap', absoluteUrl('/sitemap.xml'), {
      type: 'application/xml',
    });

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
    upsertMeta(
      'meta[property="og:image:url"]',
      { property: 'og:image:url' },
      pageImage
    );
    upsertMeta(
      'meta[property="og:image:secure_url"]',
      { property: 'og:image:secure_url' },
      pageImage
    );
    upsertMeta(
      'meta[property="og:image:type"]',
      { property: 'og:image:type' },
      imageType
    );
    upsertMeta('meta[property="og:image:alt"]', { property: 'og:image:alt' }, pageTitle);
    if (isFallbackShareImage(pageImage)) {
      upsertMeta(
        'meta[property="og:image:width"]',
        { property: 'og:image:width' },
        String(SITE.ogImageWidth)
      );
      upsertMeta(
        'meta[property="og:image:height"]',
        { property: 'og:image:height' },
        String(SITE.ogImageHeight)
      );
    } else {
      removeMeta('meta[property="og:image:width"]');
      removeMeta('meta[property="og:image:height"]');
    }

    upsertMeta('meta[name="twitter:card"]', { name: 'twitter:card' }, 'summary_large_image');
    upsertMeta('meta[name="twitter:site"]', { name: 'twitter:site' }, SITE.twitterHandle);
    upsertMeta('meta[name="twitter:creator"]', { name: 'twitter:creator' }, SITE.twitterHandle);
    upsertMeta('meta[name="twitter:title"]', { name: 'twitter:title' }, pageTitle);
    upsertMeta(
      'meta[name="twitter:description"]',
      { name: 'twitter:description' },
      pageDescription
    );
    upsertMeta('meta[name="twitter:image"]', { name: 'twitter:image' }, pageImage);
    upsertMeta('meta[name="twitter:image:alt"]', { name: 'twitter:image:alt' }, pageTitle);

    if (type === 'article') {
      upsertMeta(
        'meta[name="news_keywords"]',
        { name: 'news_keywords' },
        keywordList.slice(0, 10).join(', ')
      );
      if (publishedTime) {
        upsertMeta(
          'meta[property="article:published_time"]',
          { property: 'article:published_time' },
          publishedTime
        );
      }
      if (modifiedTime || publishedTime) {
        upsertMeta(
          'meta[property="article:modified_time"]',
          { property: 'article:modified_time' },
          modifiedTime || publishedTime || ''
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
      setRepeatedMeta('article:tag', keywords || []);
    } else {
      removeMeta('meta[name="news_keywords"]');
      removeMeta('meta[property="article:published_time"]');
      removeMeta('meta[property="article:modified_time"]');
      removeMeta('meta[property="article:author"]');
      removeMeta('meta[property="article:section"]');
      removeMeta('meta[property="article:tag"]');
    }

    const logoUrl = absoluteUrl('/og-default.png');
    upsertJsonLd('seo-jsonld-org', {
      '@context': 'https://schema.org',
      '@type': 'NewsMediaOrganization',
      name: SITE.name,
      alternateName: SITE.shortName,
      url: absoluteUrl('/'),
      description: SITE.description,
      slogan: SITE.tagline,
      inLanguage: SITE.language,
      logo: {
        '@type': 'ImageObject',
        url: logoUrl,
      },
      image: pageImage,
      email: SITE.contact.email,
      address: {
        '@type': 'PostalAddress',
        addressLocality: SITE.contact.location,
        addressCountry: SITE.contact.country,
      },
      sameAs: [
        SITE.twitterUrl,
        SITE.instagramUrl,
        SITE.facebookUrl,
        SITE.contact.whatsappChannel,
      ].filter(Boolean),
    });

    if (type === 'article' && title) {
      const existingWebsite = document.getElementById('seo-jsonld-website');
      if (existingWebsite) existingWebsite.remove();
      upsertJsonLd('seo-jsonld-article', {
        '@context': 'https://schema.org',
        '@type': 'NewsArticle',
        headline: title,
        description: pageDescription,
        image: [pageImage],
        mainEntityOfPage: {
          '@type': 'WebPage',
          '@id': pageUrl,
        },
        url: pageUrl,
        inLanguage: SITE.language,
        isAccessibleForFree: true,
        author: {
          '@type': 'Person',
          name: author || SITE.name,
          url: absoluteUrl(authorPath(author || SITE.name)),
        },
        publisher: {
          '@type': 'NewsMediaOrganization',
          name: SITE.name,
          logo: {
            '@type': 'ImageObject',
            url: logoUrl,
          },
        },
        articleSection: section || undefined,
        keywords: keywordList.join(', '),
        datePublished: publishedTime || undefined,
        dateModified: modifiedTime || publishedTime || undefined,
      });
      upsertJsonLd('seo-jsonld-breadcrumb', {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Home',
            item: absoluteUrl('/'),
          },
          ...(section
            ? [
                {
                  '@type': 'ListItem',
                  position: 2,
                  name: section,
                  item: absoluteUrl(categoryPath(section)),
                },
              ]
            : []),
          {
            '@type': 'ListItem',
            position: section ? 3 : 2,
            name: title,
            item: pageUrl,
          },
        ],
      });
    } else if (type === 'profile' && title) {
      const existingArticle = document.getElementById('seo-jsonld-article');
      if (existingArticle) existingArticle.remove();
      const existingWebsite = document.getElementById('seo-jsonld-website');
      if (existingWebsite) existingWebsite.remove();
      upsertJsonLd('seo-jsonld-breadcrumb', {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Home',
            item: absoluteUrl('/'),
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'Author',
            item: absoluteUrl('/'),
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: title,
            item: pageUrl,
          },
        ],
      });
      upsertJsonLd('seo-jsonld-profile', {
        '@context': 'https://schema.org',
        '@type': 'ProfilePage',
        url: pageUrl,
        mainEntity: {
          '@type': 'Person',
          name: title,
          description: pageDescription,
          url: pageUrl,
          worksFor: {
            '@type': 'NewsMediaOrganization',
            name: SITE.name,
            url: absoluteUrl('/'),
          },
        },
      });
    } else {
      const existingArticle = document.getElementById('seo-jsonld-article');
      if (existingArticle) existingArticle.remove();
      const existingBreadcrumb = document.getElementById('seo-jsonld-breadcrumb');
      if (existingBreadcrumb) existingBreadcrumb.remove();
      const existingProfile = document.getElementById('seo-jsonld-profile');
      if (existingProfile) existingProfile.remove();
      upsertJsonLd('seo-jsonld-website', {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: SITE.name,
        alternateName: [SITE.shortName, 'genztvnews.co.ke'],
        url: absoluteUrl('/'),
        description: SITE.description,
        inLanguage: SITE.language,
        publisher: {
          '@type': 'NewsMediaOrganization',
          name: SITE.name,
        },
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
    videoUrl,
    content,
    type,
    noIndex,
    keywords,
    publishedTime,
    modifiedTime,
    author,
    section,
  ]);
}
