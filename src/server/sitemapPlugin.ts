import type { Plugin } from 'vite';

/** Sitemaps are served live from /api/sitemap. Static XML would go stale after deletes. */
export function sitemapBuildPlugin(): Plugin {
  return {
    name: 'genztv-sitemaps',
    apply: 'build',
    async closeBundle() {
      console.log('[sitemaps] live API only; skipped static snapshot');
    },
  };
}
