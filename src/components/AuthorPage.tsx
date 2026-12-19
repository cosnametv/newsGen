import React, { useMemo, useState, useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Article } from '../types';
import { ArticleCard } from './ArticleCard';
import { buildAuthorFromName } from '../utils/author';
import { selectTopNews } from '../utils/topNews';
import { formatPublishedDateTime } from '../utils/date';
import type { LegalDocId } from '../content/legal';

const ARTICLES_PER_PAGE = 30;

interface AuthorPageProps {
  authorName: string;
  authorSlug: string;
  articles: Article[];
  allArticles: Article[];
  loading?: boolean;
  onGoHome: () => void;
  onSelectArticle: (article: Article) => void;
  onOpenLegal?: (doc: LegalDocId) => void;
}

export const AuthorPage: React.FC<AuthorPageProps> = ({
  authorName,
  articles,
  allArticles,
  loading = false,
  onGoHome,
  onSelectArticle,
}) => {
  const [selectedBeat, setSelectedBeat] = useState<string>('All');
  const [currentPage, setCurrentPage] = useState(1);
  const archiveRef = useRef<HTMLElement>(null);

  useEffect(() => {
    setSelectedBeat('All');
    setCurrentPage(1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [authorName]);

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedBeat]);

  const sorted = useMemo(
    () =>
      [...articles].sort(
        (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
      ),
    [articles]
  );

  const beats = useMemo(() => {
    const counts = new Map<string, number>();
    for (const art of sorted) {
      const cat = String(art.category || '').trim();
      if (!cat) continue;
      counts.set(cat, (counts.get(cat) || 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([cat]) => cat);
  }, [sorted]);

  const filtered = useMemo(
    () =>
      selectedBeat === 'All'
        ? sorted
        : sorted.filter((a) => a.category.toLowerCase() === selectedBeat.toLowerCase()),
    [sorted, selectedBeat]
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / ARTICLES_PER_PAGE));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const pagedArticles = filtered.slice(
    (safePage - 1) * ARTICLES_PER_PAGE,
    safePage * ARTICLES_PER_PAGE
  );

  const goToPage = (page: number) => {
    const next = Math.min(Math.max(1, page), totalPages);
    setCurrentPage(next);
    if (archiveRef.current) {
      archiveRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const primaryAuthor = sorted[0]?.author?.name
    ? sorted[0].author
    : buildAuthorFromName(authorName);
  const displayName = primaryAuthor.name || authorName;
  const latestDate = sorted[0]?.publishedAt
    ? formatPublishedDateTime(sorted[0].publishedAt)
    : null;
  const topNewsIds = useMemo(
    () => new Set(selectTopNews(allArticles).map((item) => item.id)),
    [allArticles]
  );

  return (
    <div className="py-2 px-1 sm:px-4 lg:px-8 max-w-6xl mx-auto">
      <nav
        aria-label="Breadcrumb"
        className="flex items-center flex-wrap gap-1.5 text-xs sm:text-sm text-[#737982] mb-6 pb-4 border-b border-[#e3dfd6]"
      >
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onGoHome();
          }}
          className="font-medium text-[#5f656d] hover:text-[#b91c1c] transition-colors"
        >
          Home
        </a>
        <span aria-hidden="true" className="text-[#b8b3a8]">/</span>
        <span className="font-medium text-[#5f656d]">Author</span>
        <span aria-hidden="true" className="text-[#b8b3a8]">/</span>
        <span aria-current="page" className="font-medium text-[#2f3338] truncate">
          {displayName}
        </span>
      </nav>

      {/* Author summary — unboxed, minimal editorial header */}
      <header className="mb-8 pb-6 border-b border-[#e3dfd6] space-y-2">
        <h1 className="font-news text-2xl sm:text-4xl font-semibold text-[#2f3338] tracking-tight leading-tight">
          {displayName}
        </h1>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-[#656b73]">
          <span className="tabular-nums font-medium text-[#464b52]">
            {sorted.length} published {sorted.length === 1 ? 'article' : 'articles'}
          </span>
          {latestDate && (
            <>
              <span aria-hidden="true" className="text-[#c5c0b5]">·</span>
              <span>Latest story {latestDate}</span>
            </>
          )}
          {beats.length > 0 && (
            <>
              <span aria-hidden="true" className="text-[#c5c0b5]">·</span>
              <span>Covers {beats.join(', ')}</span>
            </>
          )}
        </div>
      </header>

      {/* Filter Bar when author publishes in multiple categories */}
      {beats.length > 1 && (
        <div className="flex items-center flex-wrap gap-2 mb-6 pb-3 border-b border-[#e3dfd6]">
          <button
            type="button"
            onClick={() => setSelectedBeat('All')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              selectedBeat === 'All'
                ? 'bg-[#2f3338] text-[#fcfbf8]'
                : 'text-[#5f656d] hover:text-[#2f3338] hover:bg-[#ebe8e0]'
            }`}
          >
            All ({sorted.length})
          </button>
          {beats.map((beat) => {
            const count = sorted.filter(
              (a) => a.category.toLowerCase() === beat.toLowerCase()
            ).length;
            return (
              <button
                key={beat}
                type="button"
                onClick={() => setSelectedBeat(beat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  selectedBeat === beat
                    ? 'bg-[#2f3338] text-[#fcfbf8]'
                    : 'text-[#5f656d] hover:text-[#2f3338] hover:bg-[#ebe8e0]'
                }`}
              >
                {beat} ({count})
              </button>
            );
          })}
        </div>
      )}

      {/* Published Articles Archive */}
      <section
        ref={archiveRef}
        aria-labelledby="author-archive-heading"
        className="scroll-mt-24 space-y-5"
      >
        <div className="flex items-baseline justify-between gap-3">
          <h2
            id="author-archive-heading"
            className="font-news text-xl sm:text-2xl font-semibold text-[#2f3338] tracking-tight"
          >
            Published Articles
          </h2>
          {filtered.length > 0 && (
            <span className="text-xs text-[#737982] tabular-nums">
              Page {safePage} / {totalPages}
            </span>
          )}
        </div>

        {loading && sorted.length === 0 ? (
          <div className="py-10 text-center">
            <p className="text-sm text-[#656b73]">
              Loading published articles by {displayName}...
            </p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-10 text-center space-y-3">
            <p className="font-news text-lg font-semibold text-[#2f3338]">
              No published stories yet
            </p>
            <p className="text-sm text-[#656b73] max-w-md mx-auto">
              Articles published by {displayName} will appear here once live.
            </p>
            <button
              type="button"
              onClick={onGoHome}
              className="px-4 py-2 rounded-lg bg-[#b91c1c] text-white text-xs font-medium hover:bg-[#991b1b] transition-colors"
            >
              Browse latest news
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {pagedArticles.map((article) => (
                <ArticleCard
                  key={article.id}
                  article={article}
                  showTopNews={topNewsIds.has(article.id)}
                  onSelectArticle={onSelectArticle}
                />
              ))}
            </div>

            {totalPages > 1 && (
              <nav
                aria-label="Pagination"
                className="flex items-center justify-center gap-4 pt-6 border-t border-[#e3dfd6]"
              >
                <button
                  type="button"
                  onClick={() => goToPage(safePage - 1)}
                  disabled={safePage <= 1}
                  className="inline-flex items-center gap-1 px-4 py-2 rounded-lg border border-[#e3dfd6] bg-[#fcfbf8] text-xs font-medium text-[#2f3338] hover:bg-[#efece5] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Prev</span>
                </button>
                <span className="text-xs sm:text-sm font-medium text-[#5f656d] tabular-nums">
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => goToPage(safePage + 1)}
                  disabled={safePage >= totalPages}
                  className="inline-flex items-center gap-1 px-4 py-2 rounded-lg border border-[#e3dfd6] bg-[#fcfbf8] text-xs font-medium text-[#2f3338] hover:bg-[#efece5] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  <span>Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </nav>
            )}
          </>
        )}
      </section>
    </div>
  );
};
