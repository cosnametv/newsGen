import React, { useMemo, useEffect } from 'react';
import { ChevronRight } from 'lucide-react';
import { Article } from '../types';
import { authorPath, authorSlug, buildAuthorBio } from '../utils/authorPath';
import { buildAuthorFromName } from '../utils/author';
import { formatPublishedDate } from '../utils/date';
import { SITE } from '../config/site';

interface AuthorsDirectoryProps {
  articles: Article[];
  knownAuthors: string[];
  onGoHome: () => void;
  onSelectAuthor: (authorName: string) => void;
}

type PublisherSummary = {
  slug: string;
  name: string;
  role: string;
  avatar: string;
  count: number;
  categories: string[];
  latestAt: string | null;
};

export const AuthorsDirectory: React.FC<AuthorsDirectoryProps> = ({
  articles,
  knownAuthors,
  onGoHome,
  onSelectAuthor,
}) => {
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const publishers = useMemo(() => {
    const map = new Map<string, PublisherSummary>();

    const ensure = (name: string, role?: string, avatar?: string) => {
      const cleanName = String(name || '').trim() || 'GenZ TV Editorial';
      const slug = authorSlug(cleanName) || 'genz-tv-editorial';
      const existing = map.get(slug);
      if (existing) return existing;
      const built = buildAuthorFromName(cleanName, role || 'Staff Writer');
      const entry: PublisherSummary = {
        slug,
        name: cleanName,
        role: role || built.role,
        avatar: avatar || built.avatar,
        count: 0,
        categories: [],
        latestAt: null,
      };
      map.set(slug, entry);
      return entry;
    };

    for (const art of articles) {
      const entry = ensure(art.author?.name, art.author?.role, art.author?.avatar);
      entry.count += 1;
      if (art.category && !entry.categories.includes(art.category)) {
        entry.categories.push(art.category);
      }
      if (
        !entry.latestAt ||
        new Date(art.publishedAt).getTime() > new Date(entry.latestAt).getTime()
      ) {
        entry.latestAt = art.publishedAt;
      }
    }

    for (const name of knownAuthors) {
      ensure(name);
    }

    return [...map.values()].sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return a.name.localeCompare(b.name);
    });
  }, [articles, knownAuthors]);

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
        <span aria-current="page" className="font-medium text-[#2f3338]">
          Authors
        </span>
      </nav>

      <header className="mb-8 space-y-2 max-w-2xl">
        <p className="text-xs font-semibold text-[#b91c1c]">
          Editorial Team · {SITE.name}
        </p>
        <h1 className="font-news text-3xl sm:text-4xl font-semibold text-[#2f3338] tracking-tight">
          Publishers &amp; Authors
        </h1>
        <p className="text-sm sm:text-[15px] text-[#5f656d] leading-relaxed">
          Every report published on {SITE.name} is credited to an identifiable writer or
          editorial desk. Select any author below to view their complete published archive.
        </p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {publishers.map((pub) => (
          <a
            key={pub.slug}
            href={authorPath(pub.name)}
            onClick={(e) => {
              e.preventDefault();
              onSelectAuthor(pub.name);
            }}
            className="group flex items-start gap-4 bg-[#fcfbf8] border border-[#e3dfd6] rounded-2xl p-5 hover:border-[#c9c3b6] transition-colors"
          >
            <img
              src={pub.avatar}
              alt={pub.name}
              className="w-14 h-14 rounded-full object-cover border border-[#e3dfd6] shrink-0 bg-[#edeae2]"
              referrerPolicy="no-referrer"
            />
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-news text-lg font-semibold text-[#2f3338] group-hover:text-[#b91c1c] transition-colors truncate">
                  {pub.name}
                </h2>
                <ChevronRight className="w-4 h-4 text-[#9aa0a6] group-hover:text-[#b91c1c] group-hover:translate-x-0.5 transition-all shrink-0" />
              </div>
              <p className="text-xs text-[#737982]">
                {pub.role} ·{' '}
                <span className="tabular-nums">
                  {pub.count} {pub.count === 1 ? 'article' : 'articles'}
                </span>
                {pub.latestAt ? ` · Updated ${formatPublishedDate(pub.latestAt)}` : ''}
              </p>
              <p className="text-xs sm:text-sm text-[#5f656d] leading-relaxed line-clamp-2">
                {buildAuthorBio(pub.name, pub.role, pub.categories)}
              </p>
            </div>
          </a>
        ))}
      </div>
    </div>
  );
};
