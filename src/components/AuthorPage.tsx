import React, { useMemo, useState, useEffect } from 'react';
import { Article } from '../types';
import { ArticleCard } from './ArticleCard';
import { buildAuthorBio, authorPath, AUTHORS_DIRECTORY_PATH } from '../utils/authorPath';
import { buildAuthorFromName } from '../utils/author';
import { selectTopNews } from '../utils/topNews';
import { formatPublishedDate } from '../utils/date';
import type { LegalDocId } from '../content/legal';

interface AuthorPageProps {
  authorName: string;
  authorSlug: string;
  articles: Article[];
  allArticles: Article[];
  onGoHome: () => void;
  onOpenAuthors: () => void;
  onSelectArticle: (article: Article) => void;
  onSelectAuthor: (authorName: string) => void;
  onOpenLegal: (doc: LegalDocId) => void;
}

export const AuthorPage: React.FC<AuthorPageProps> = ({
  authorName,
  articles,
  allArticles,
  onGoHome,
  onOpenAuthors,
  onSelectArticle,
  onSelectAuthor,
  onOpenLegal,
}) => {
  const [selectedBeat, setSelectedBeat] = useState<string>('All');

  useEffect(() => {
    setSelectedBeat('All');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [authorName]);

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

  const primaryAuthor = sorted[0]?.author?.name
    ? sorted[0].author
    : buildAuthorFromName(authorName);
  const displayName = primaryAuthor.name || authorName;
  const role = primaryAuthor.role || 'Staff Writer';
  const avatar = primaryAuthor.avatar || buildAuthorFromName(displayName).avatar;
  const bio = buildAuthorBio(displayName, role, beats);
  const latestDate = sorted[0]?.publishedAt ? formatPublishedDate(sorted[0].publishedAt) : null;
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
        <a
          href={AUTHORS_DIRECTORY_PATH}
          onClick={(e) => {
            e.preventDefault();
            onOpenAuthors();
          }}
          className="font-medium text-[#5f656d] hover:text-[#b91c1c] transition-colors"
        >
          Authors
        </a>
        <span aria-hidden="true" className="text-[#b8b3a8]">/</span>
        <span aria-current="page" className="font-medium text-[#2f3338] truncate">
          {displayName}
        </span>
      </nav>

      {/* Publisher / Author Profile Header */}
      <header className="bg-[#fcfbf8] border border-[#e3dfd6] rounded-2xl p-6 sm:p-8 mb-8">
        <div className="flex flex-col sm:flex-row items-start gap-5 sm:gap-6">
          <img
            src={avatar}
            alt={displayName}
            className="w-20 h-20 sm:w-24 sm:h-24 rounded-full object-cover border border-[#e3dfd6] shrink-0 bg-[#edeae2]"
            referrerPolicy="no-referrer"
          />
          <div className="min-w-0 flex-1 space-y-2.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-[#b91c1c]">
              <span>{role}</span>
              <span aria-hidden="true" className="text-[#c5c0b5]">·</span>
              <span className="text-[#737982]">GenZ TV News</span>
            </div>
            <h1 className="font-news text-2xl sm:text-4xl font-semibold text-[#2f3338] tracking-tight leading-tight">
              {displayName}
            </h1>
            <p className="text-sm sm:text-[15px] text-[#525860] leading-relaxed max-w-2xl">
              {bio}
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#737982]">
              <span className="tabular-nums font-medium text-[#464b52]">
                {sorted.length} published {sorted.length === 1 ? 'article' : 'articles'}
              </span>
              {latestDate && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Latest story {latestDate}</span>
                </>
              )}
              {beats.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Covers {beats.join(', ')}</span>
                </>
              )}
            </div>
            <div className="pt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
              <a
                href={authorPath(displayName)}
                className="text-[#737982] hover:text-[#2f3338] transition-colors"
              >
                {authorPath(displayName)}
              </a>
              <span aria-hidden="true" className="text-[#c5c0b5]">·</span>
              <button
                type="button"
                onClick={() => onOpenLegal('editorial')}
                className="font-medium text-[#5f656d] hover:text-[#b91c1c] underline underline-offset-2 transition-colors"
              >
                Editorial standards
              </button>
              <button
                type="button"
                onClick={() => onOpenLegal('contact')}
                className="font-medium text-[#5f656d] hover:text-[#b91c1c] underline underline-offset-2 transition-colors"
              >
                Contact / Corrections
              </button>
            </div>
          </div>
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
      <section aria-labelledby="author-archive-heading">
        <div className="flex items-center justify-between gap-3 mb-5">
          <h2
            id="author-archive-heading"
            className="font-news text-xl sm:text-2xl font-semibold text-[#2f3338] tracking-tight"
          >
            Published Articles
          </h2>
          <span className="text-xs text-[#737982] tabular-nums">
            Showing {filtered.length} of {sorted.length}
          </span>
        </div>

        {filtered.length === 0 ? (
          <div className="bg-[#fcfbf8] border border-[#e3dfd6] rounded-2xl p-8 text-center space-y-3">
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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((article) => (
              <ArticleCard
                key={article.id}
                article={article}
                showTopNews={topNewsIds.has(article.id)}
                onSelectArticle={onSelectArticle}
                onSelectAuthor={onSelectAuthor}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
