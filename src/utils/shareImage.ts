import { SITE } from '../config/site';

const NEWSPAPER_OG =
  /photo-1504711434969|images\.unsplash\.com\/photo-150471/i;
const LOGO_OG = /og-default\.png/i;

function originBase(origin?: string): string {
  return String(origin || SITE.url).replace(/\/+$/, '');
}

/** Company logo card used only when an article has no usable photo. */
export function defaultShareImage(origin?: string): string {
  return `${originBase(origin)}/og-default.png`;
}

export function isFallbackShareImage(url?: string | null): boolean {
  const raw = String(url || '').trim();
  return !raw || NEWSPAPER_OG.test(raw) || LOGO_OG.test(raw);
}

export function videoPosterShareUrl(origin: string, slug?: string | null): string {
  const raw = String(slug || '').trim();
  const path = raw.startsWith('/') ? raw : `/article/${raw}`;
  return `${originBase(origin)}/api/og-image?slug=${encodeURIComponent(path)}`;
}

export function isUsableShareImage(url?: string | null): boolean {
  const raw = String(url || '').trim();
  if (!raw || raw.startsWith('data:')) return false;
  if (isFallbackShareImage(raw)) return false;
  if (/\.(mp4|webm|mov|m4v|avi|mkv|ogv|ogg|3gp|3g2)(\?|$)/i.test(raw)) return false;
  if (/\.(heic|heif|svg)(\?|$)/i.test(raw)) return false;
  return /^(https?:)?\/\//i.test(raw) || raw.startsWith('/');
}

export function firstContentImage(content?: string | null): string {
  const text = String(content || '');
  const markdown = text.match(/!\[[^\]]*\]\(\s*(<?)(https?:[^)\s>]+)\1?\s*\)/i);
  if (markdown?.[2]) return markdown[2].trim();
  const html = text.match(/<img[^>]+src=["'](https?:[^"']+)["']/i);
  if (html?.[1]) return html[1].trim();
  return '';
}

/**
 * Article share image for WhatsApp/Facebook.
 * Always use /api/og-image for article links so WhatsApp gets a generated
 * 1200x630 JPEG with the story URL on the card.
 */
export function resolveShareImage(
  origin: string,
  imageUrl?: string | null,
  content?: string | null,
  options?: { videoUrl?: string | null; slug?: string | null }
): string {
  const slug = String(options?.slug || '');
  if (/article\//i.test(slug)) {
    return videoPosterShareUrl(origin, slug);
  }
  const hasMedia =
    isUsableShareImage(imageUrl) ||
    isUsableShareImage(firstContentImage(content)) ||
    Boolean(String(options?.videoUrl || '').trim());
  if (hasMedia && slug) {
    return videoPosterShareUrl(origin, slug);
  }
  return defaultShareImage(origin);
}

export function shareImageMime(url: string): string {
  if (/\/api\/og-image/i.test(url)) return 'image/jpeg';
  if (/\.png(\?|$)/i.test(url) || /og-default\.png/i.test(url)) return 'image/png';
  if (/\.gif(\?|$)/i.test(url)) return 'image/gif';
  if (/\.webp(\?|$)/i.test(url)) return 'image/webp';
  return 'image/jpeg';
}
