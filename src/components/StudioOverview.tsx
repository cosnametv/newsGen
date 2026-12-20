import React, { useEffect, useMemo, useState } from 'react';
import { BarChart2, Eye, ExternalLink, Flame, Layout, Video } from 'lucide-react';
import { SITE } from '../config/site';
import { Article } from '../types';
import { formatPublishedDateTime } from '../utils/date';
import { fetchSiteTodayViews } from '../utils/articlePerformance';
import { selectTrendingNow } from '../utils/trending';

function compactCount(n: number): string {
  if (n >= 1_000_000) {
    const value = n / 1_000_000;
    return `${value >= 10 ? value.toFixed(0) : value.toFixed(1).replace(/\.0$/, '')}m`;
  }
  if (n >= 1000) {
    const value = n / 1000;
    return `${value >= 10 ? value.toFixed(0) : value.toFixed(1).replace(/\.0$/, '')}k`;
  }
  return String(n);
}

interface StudioOverviewProps {
  articles: Article[];
  onOpenPerformance: (article: Article) => void;
  onOpenFeed: () => void;
  onViewArticle?: (article: Article) => void;
}

export const StudioOverview: React.FC<StudioOverviewProps> = ({
  articles,
  onOpenPerformance,
  onOpenFeed,
  onViewArticle,
}) => {
  const [todayViews, setTodayViews] = useState<number | null>(null);

  const totalViews = useMemo(
    () => articles.reduce((sum, art) => sum + (art.views || 0), 0),
    [articles]
  );

  useEffect(() => {
    let cancelled = false;
    fetchSiteTodayViews().then((value) => {
      if (!cancelled) setTodayViews(value);
    });
    return () => {
      cancelled = true;
    };
  }, [totalViews]);

  const trendingNowIds = useMemo(
    () => new Set(selectTrendingNow(articles, 5).map((art) => art.id)),
    [articles]
  );

  const stats = useMemo(() => {
    let views = 0;
    let videos = 0;
    const categoryMap = new Map<string, { count: number; views: number }>();

    for (const art of articles) {
      const articleViews = art.views || 0;
      views += articleViews;
      if (art.videoUrl) videos += 1;
      const name = art.category?.trim() || 'Uncategorized';
      const current = categoryMap.get(name) || { count: 0, views: 0 };
      current.count += 1;
      current.views += articleViews;
      categoryMap.set(name, current);
    }

    const topStories = [...articles]
      .sort(
        (a, b) =>
          (b.views || 0) - (a.views || 0) || String(b.id).localeCompare(String(a.id))
      )
      .slice(0, 5);

    const categories = [...categoryMap.entries()]
      .map(([name, value]) => ({ name, ...value }))
      .sort((a, b) => b.views - a.views || b.count - a.count)
      .slice(0, 8);

    return {
      live: articles.length,
      views,
      trending: trendingNowIds.size,
      videos,
      topStories,
      categories,
    };
  }, [articles, trendingNowIds]);

  const maxCategoryViews = Math.max(1, ...stats.categories.map((row) => row.views));

  const cards = [
    { label: 'Live stories', value: compactCount(stats.live), hint: 'Published on the site' },
    { label: 'Total views', value: compactCount(stats.views), hint: 'All-time reads' },
    {
      label: "Today's views",
      value: todayViews == null ? '…' : compactCount(todayViews),
      hint: 'Reads since midnight (EAT)',
    },
    { label: 'Trending', value: compactCount(stats.trending), hint: 'In Trending Now (7d)' },
    { label: 'Videos', value: compactCount(stats.videos), hint: 'Stories with video' },
  ];

  return (
    <div className="space-y-6 w-full">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-extrabold uppercase tracking-wide text-red-600">
            Performance
          </p>
          <h2 className="font-extrabold text-xl text-neutral-900 mt-0.5">
            {SITE.shortName} overview
          </h2>
          <p className="text-xs text-neutral-500 mt-1 max-w-xl">
            Live count, reach, and the stories driving the site right now.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onOpenFeed}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-neutral-100 hover:bg-neutral-200 text-neutral-800 border border-neutral-200"
          >
            <Layout className="w-3.5 h-3.5" />
            Open feed
          </button>
          <a
            href={SITE.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-700 text-white"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            View site
          </a>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {cards.map((card) => (
          <div
            key={card.label}
            className="rounded-2xl border border-neutral-200 bg-white p-4"
          >
            <p className="text-[10px] font-extrabold uppercase tracking-wide text-neutral-500">
              {card.label}
            </p>
            <p className="text-2xl font-extrabold tabular-nums text-neutral-900 mt-1 leading-none">
              {card.value}
            </p>
            <p className="text-[11px] text-neutral-500 mt-2">{card.hint}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        <section className="lg:col-span-3 rounded-2xl border border-neutral-200 bg-white overflow-hidden">
          <div className="px-4 py-3 border-b border-neutral-200 flex items-center gap-2">
            <BarChart2 className="w-4 h-4 text-red-600" />
            <h3 className="font-extrabold text-sm text-neutral-900">Top stories</h3>
          </div>
          {stats.topStories.length === 0 ? (
            <p className="px-4 py-8 text-sm text-neutral-500">No published stories yet.</p>
          ) : (
            <ul className="divide-y divide-neutral-100">
              {stats.topStories.map((art, index) => (
                <li key={art.id} className="px-4 py-3 flex items-start gap-3">
                  <span className="text-[11px] font-extrabold tabular-nums text-neutral-400 w-5 shrink-0 pt-0.5">
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-neutral-900 leading-snug line-clamp-2">
                      {art.title}
                    </p>
                    <p className="text-[11px] text-neutral-500 mt-1">
                      {art.category}
                      {art.publishedAt
                        ? ` · ${formatPublishedDateTime(art.publishedAt)}`
                        : ''}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 mt-2">
                      <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-neutral-800">
                        <Eye className="w-3.5 h-3.5 text-red-600" />
                        {compactCount(art.views || 0)} views
                      </span>
                      {trendingNowIds.has(art.id) && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase text-amber-700">
                          <Flame className="w-3 h-3" />
                          Hot
                        </span>
                      )}
                      {art.videoUrl && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase text-blue-700">
                          <Video className="w-3 h-3" />
                          Video
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-col gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenPerformance(art)}
                      className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-red-50 hover:bg-red-100 text-red-700"
                    >
                      Stats
                    </button>
                    {onViewArticle && (
                      <button
                        type="button"
                        onClick={() => onViewArticle(art)}
                        className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-neutral-100 hover:bg-neutral-200 text-neutral-700"
                      >
                        View
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="lg:col-span-2 rounded-2xl border border-neutral-200 bg-white overflow-hidden">
          <div className="px-4 py-3 border-b border-neutral-200">
            <h3 className="font-extrabold text-sm text-neutral-900">By category</h3>
            <p className="text-[11px] text-neutral-500 mt-0.5">Share of total views</p>
          </div>
          {stats.categories.length === 0 ? (
            <p className="px-4 py-8 text-sm text-neutral-500">No categories yet.</p>
          ) : (
            <ul className="p-4 space-y-3">
              {stats.categories.map((row) => (
                <li key={row.name}>
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-xs font-bold text-neutral-900 truncate">{row.name}</p>
                    <p className="text-[11px] font-extrabold tabular-nums text-neutral-600 shrink-0">
                      {compactCount(row.views)}
                    </p>
                  </div>
                  <div className="mt-1.5 h-1.5 rounded-full bg-neutral-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-red-600"
                      style={{
                        width: `${Math.max(6, (row.views / maxCategoryViews) * 100)}%`,
                      }}
                    />
                  </div>
                  <p className="text-[10px] font-bold uppercase tracking-wide text-neutral-400 mt-1">
                    {row.count} {row.count === 1 ? 'story' : 'stories'}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};
