import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, Menu, X, BookOpen } from 'lucide-react';
import { Article, CategoryType } from '../types';
import { GenZTVLogo } from './GenZTVLogo';
import { SHELL_DARK_BG } from '../config/site';
import { categoryPath, findCategoryByQuery } from '../utils/categoryPath';
import { rankSearchArticles } from '../utils/fuzzySearch';

interface HeaderProps {
  activeCategory: CategoryType;
  categories: string[];
  articles: Article[];
  onSelectCategory: (cat: CategoryType) => void;
  onSelectArticle: (article: Article) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onGoHome: () => void;
  isDarkMode?: boolean;
  onToggleDarkMode?: () => void;
  studioMode?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  activeCategory,
  categories,
  articles,
  onSelectCategory,
  onSelectArticle,
  searchQuery,
  onSearchChange,
  onGoHome,
  studioMode = false,
}) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [headerBottom, setHeaderBottom] = useState(64);
  const navBarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const updateHeaderBottom = () => {
      if (!navBarRef.current) return;
      setHeaderBottom(Math.max(navBarRef.current.getBoundingClientRect().bottom, 0));
    };
    updateHeaderBottom();
    window.addEventListener('resize', updateHeaderBottom);
    window.addEventListener('scroll', updateHeaderBottom, { passive: true });
    return () => {
      window.removeEventListener('resize', updateHeaderBottom);
      window.removeEventListener('scroll', updateHeaderBottom);
    };
  }, [isSearchOpen]);

  const closeSearch = () => {
    setIsSearchOpen(false);
  };

  const openSearch = () => {
    setIsMenuOpen(false);
    setIsSearchOpen(true);
  };

  const recommendations = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();

    const rank = (art: Article) =>
      (art.isTrending ? 1_000_000 : 0) +
      (art.isBreaking ? 100_000 : 0) +
      (art.isFeatured ? 50_000 : 0) +
      (art.views || 0) * 10 +
      (art.likes || 0) * 5;

    const byBest = (list: Article[]) =>
      [...list].sort((a, b) => {
        const byScore = rank(b) - rank(a);
        if (byScore !== 0) return byScore;
        return (
          new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
        );
      });

    if (!q) {
      return byBest(articles).slice(0, 5);
    }

    // Category search: "Sports", "tech", "Tech & AI" → prioritize that category's stories
    const matchedCategory = findCategoryByQuery(searchQuery, categories);
    if (matchedCategory) {
      const inCategory = articles.filter(
        (a) => a.category.toLowerCase() === matchedCategory.toLowerCase()
      );
      if (inCategory.length > 0) {
        return byBest(inCategory).slice(0, 8);
      }
    }

    return rankSearchArticles(articles, searchQuery).slice(0, 8);
  }, [articles, searchQuery, categories]);

  const handlePickArticle = (article: Article) => {
    onSelectArticle(article);
    onSearchChange('');
    closeSearch();
  };

  return (
    <>
      <header className="sticky top-0 z-50 w-full">
        <div
          ref={navBarRef}
          className={`${SHELL_DARK_BG} text-white border-b border-white/5 shadow-xl`}
        >
          <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button
                onClick={onGoHome}
                type="button"
                className="group flex items-center gap-2.5 text-left focus:outline-none cursor-pointer"
                aria-label="GenZ TV News home"
              >
                <GenZTVLogo size="md" showBackgroundBox={true} />
              </button>
            </div>

            <nav className="hidden lg:flex items-center gap-1 xl:gap-2.5 font-semibold text-[11px] xl:text-xs uppercase tracking-[0.14em]">
              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  onGoHome();
                }}
                className={`px-2.5 py-2 transition-colors relative cursor-pointer ${
                  activeCategory === 'All'
                    ? 'text-white'
                    : 'text-white/80 hover:text-white'
                }`}
              >
                Home
                {activeCategory === 'All' && (
                  <span className="absolute bottom-0 left-1 right-1 h-[2px] bg-red-500 rounded-full shadow-[0_0_8px_rgba(239,68,68,0.75)]" />
                )}
              </a>

              {categories.map((cat) => {
                const isActive = activeCategory === cat;
                const href = categoryPath(cat);
                return (
                  <a
                    key={cat}
                    href={href}
                    onClick={(e) => {
                      e.preventDefault();
                      onSelectCategory(cat);
                    }}
                    className={`px-2.5 py-2 transition-colors relative ${
                      isActive
                        ? 'text-white'
                        : 'text-white/80 hover:text-white'
                    }`}
                  >
                    {cat}
                    {isActive && (
                      <span className="absolute bottom-0 left-1 right-1 h-[2px] bg-red-500 rounded-full shadow-[0_0_8px_rgba(239,68,68,0.75)]" />
                    )}
                  </a>
                );
              })}
            </nav>

            <div className={`flex items-center gap-2 sm:gap-3 ${studioMode ? '' : 'lg:hidden'}`}>
              {studioMode ? (
                <button
                  type="button"
                  onClick={onGoHome}
                  className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/15 text-white font-bold text-xs transition-colors"
                >
                  View site
                </button>
              ) : (
                <>
                  <button
                    onClick={() => (isSearchOpen ? closeSearch() : openSearch())}
                    className="p-1.5 text-red-400 hover:text-red-300 transition-colors"
                    title="Search"
                    aria-label="Search"
                    type="button"
                  >
                    <Search className="w-5 h-5" />
                  </button>

                  <button
                    onClick={() => {
                      setIsSearchOpen(false);
                      setIsMenuOpen(!isMenuOpen);
                    }}
                    className="p-1.5 text-red-400 hover:text-red-300 transition-colors"
                    title="Open navigation menu"
                    aria-label="Open navigation menu"
                    type="button"
                  >
                    {isMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Overlays outside transformed header so fixed positioning uses the viewport */}
      {!studioMode && isSearchOpen && (
        <div
          className="fixed inset-x-0 bottom-0 z-[60] flex justify-end lg:hidden"
          style={{ top: headerBottom }}
        >
          <button
            type="button"
            className="absolute inset-0 bg-[#161a20]/45"
            aria-label="Close search"
            onClick={closeSearch}
          />
          <div className="relative w-full sm:max-w-md h-full flex flex-col overflow-hidden border-l border-[#e3dfd6] bg-[#fcfbf8] text-[#2f3338] shadow-2xl">
            <div className="px-4 pt-4 pb-3 border-b border-[#e3dfd6]">
              <div className="relative flex items-center">
                <Search className="absolute left-3.5 w-4 h-4 text-[#b91c1c] pointer-events-none" />
                <input
                  type="text"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="Search articles, topics..."
                  className="w-full pl-10 pr-10 py-2.5 text-sm rounded-lg bg-[#f6f4ef] border border-[#e3dfd6] text-[#2f3338] placeholder-[#787e86] focus:outline-none focus:ring-2 focus:ring-[#b91c1c]/20 focus:border-[#b91c1c]"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (searchQuery) onSearchChange('');
                    else closeSearch();
                  }}
                  className="absolute right-2 p-1.5 rounded-md text-[#787e86] hover:text-[#2f3338] hover:bg-[#e9e5dc] transition-colors"
                  aria-label={searchQuery ? 'Clear search' : 'Close search'}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-2 py-3">
              <div className="px-3 mb-2">
                {searchQuery.trim() ? (
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#b91c1c]">
                    Results for{' '}
                    <span className="normal-case tracking-normal text-[#2f3338]">
                      “{searchQuery.trim()}”
                    </span>
                  </p>
                ) : (
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#b91c1c]">
                    Recommended
                  </p>
                )}
              </div>

              {recommendations.length === 0 ? (
                <p className="px-3 py-10 text-sm text-[#787e86] text-center">
                  No matching stories. Try another keyword.
                </p>
              ) : (
                <ul className="pb-2">
                  {recommendations.map((article) => (
                    <li key={article.id}>
                      <button
                        type="button"
                        onClick={() => handlePickArticle(article)}
                        className="w-full text-left flex items-start gap-3 px-3 py-3 rounded-lg hover:bg-[#f2efe8] transition-colors group"
                      >
                        <BookOpen
                          className="w-4 h-4 text-[#b91c1c] shrink-0 mt-1"
                          strokeWidth={1.75}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#b91c1c] mb-0.5">
                            {article.category}
                          </p>
                          <p className="font-news text-[15px] font-semibold text-[#2f3338] leading-snug group-hover:text-[#b91c1c] transition-colors">
                            {article.title}
                          </p>
                          <p className="mt-0.5 text-xs text-[#787e86]">
                            {[article.readTime, article.author?.name]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {!studioMode && isMenuOpen && (
        <div className="fixed inset-0 z-[60] bg-[#161a20]/55 backdrop-blur-xs flex justify-end lg:hidden animate-in fade-in duration-200">
          <div className="w-full max-w-xs sm:max-w-sm bg-[#fcfbf8] border-l border-[#e3dfd6] text-[#2f3338] p-6 h-full overflow-y-auto shadow-2xl">
            <div className="space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-[#e3dfd6]">
                <GenZTVLogo size="sm" showBackgroundBox={true} />
                <button
                  onClick={() => setIsMenuOpen(false)}
                  className="p-2 rounded-lg bg-[#b91c1c] hover:bg-[#991b1b] text-white transition-colors"
                  title="Close Menu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex flex-col space-y-1">
                <a
                  href="/"
                  onClick={(e) => {
                    e.preventDefault();
                    onGoHome();
                    setIsMenuOpen(false);
                  }}
                  className={`py-2.5 px-3 text-left font-news font-semibold text-base transition-colors rounded-lg flex items-center justify-between cursor-pointer ${
                    activeCategory === 'All'
                      ? 'text-[#b91c1c] bg-[#f2efe8]'
                      : 'text-[#2f3338] hover:text-[#b91c1c] hover:bg-[#f2efe8]'
                  }`}
                >
                  <span>Home</span>
                </a>
                {categories.map((cat) => (
                  <a
                    key={cat}
                    href={categoryPath(cat)}
                    onClick={(e) => {
                      e.preventDefault();
                      onSelectCategory(cat);
                      setIsMenuOpen(false);
                    }}
                    className={`py-2.5 px-3 text-left font-news font-semibold text-base transition-colors rounded-lg flex items-center justify-between ${
                      activeCategory === cat
                        ? 'text-[#b91c1c] bg-[#f2efe8]'
                        : 'text-[#2f3338] hover:text-[#b91c1c] hover:bg-[#f2efe8]'
                    }`}
                  >
                    <span>{cat}</span>
                  </a>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
