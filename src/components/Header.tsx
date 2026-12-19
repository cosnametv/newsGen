import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, Menu, X } from 'lucide-react';
import { Article, CategoryType } from '../types';
import { GenZTVLogo } from './GenZTVLogo';
import { SHELL_DARK_BG, SITE } from '../config/site';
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

interface NavItem {
  key: string;
  label: string;
  href: string;
  active: boolean;
  onSelect: () => void;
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

  const navItems: NavItem[] = useMemo(
    () => [
      {
        key: 'All',
        label: 'Home',
        href: '/',
        active: activeCategory === 'All',
        onSelect: onGoHome,
      },
      ...categories.map((cat) => ({
        key: cat,
        label: cat,
        href: categoryPath(cat),
        active: activeCategory === cat,
        onSelect: () => onSelectCategory(cat),
      })),
    ],
    [activeCategory, categories, onGoHome, onSelectCategory]
  );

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
      return byBest(articles).slice(0, 20);
    }

    // Category search: "Sports", "tech", "Tech & AI" → prioritize that category's stories
    const matchedCategory = findCategoryByQuery(searchQuery, categories);
    if (matchedCategory) {
      const inCategory = articles.filter(
        (a) => a.category.toLowerCase() === matchedCategory.toLowerCase()
      );
      if (inCategory.length > 0) {
        return byBest(inCategory).slice(0, 20);
      }
    }

    return rankSearchArticles(articles, searchQuery).slice(0, 20);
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
            <div className="flex items-center gap-3 shrink-0">
              <button
                onClick={onGoHome}
                type="button"
                className="group flex items-center gap-2.5 text-left focus:outline-none cursor-pointer"
                aria-label="GenZ TV News home"
              >
                <GenZTVLogo size="md" showBackgroundBox={true} />
              </button>
            </div>

            <nav className="hidden lg:flex items-center gap-1 xl:gap-2 font-semibold text-[11px] xl:text-xs uppercase tracking-[0.14em]">
              {navItems.map((item) => (
                <a
                  key={item.key}
                  href={item.href}
                  onClick={(e) => {
                    e.preventDefault();
                    item.onSelect();
                  }}
                  className={`px-2.5 py-2 transition-colors relative cursor-pointer whitespace-nowrap ${
                    item.active
                      ? 'text-white'
                      : 'text-white/80 hover:text-white'
                  }`}
                >
                  {item.label}
                  {item.active && (
                    <span className="absolute bottom-0 left-1 right-1 h-[2px] bg-red-500 rounded-full shadow-[0_0_8px_rgba(239,68,68,0.75)]" />
                  )}
                </a>
              ))}
            </nav>

            <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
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
                    className="p-2 rounded-lg text-red-400 hover:text-red-300 hover:bg-white/5 transition-colors cursor-pointer"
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
                    className="lg:hidden p-2 rounded-lg text-red-400 hover:text-red-300 hover:bg-white/5 transition-colors cursor-pointer"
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

      {/* Search Overlay — available on all devices with compact headline-only list */}
      {!studioMode && isSearchOpen && (
        <div
          className="fixed inset-x-0 bottom-0 z-[60] flex justify-end"
          style={{ top: headerBottom }}
        >
          <button
            type="button"
            className="absolute inset-0 bg-[#161a20]/45"
            aria-label="Close search"
            onClick={closeSearch}
          />
          <div className="relative w-full sm:max-w-md h-full flex flex-col overflow-hidden border-l border-[#e3dfd6] bg-[#fcfbf8] text-[#2f3338] shadow-2xl">
            <div className="px-3.5 pt-3.5 pb-3 border-b border-[#e3dfd6]">
              <div className="relative flex items-center">
                <Search className="absolute left-3 w-4 h-4 text-[#b91c1c] pointer-events-none" />
                <input
                  type="text"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="Search articles, topics..."
                  className="w-full pl-9 pr-9 py-2 text-sm rounded-lg bg-[#f6f4ef] border border-[#e3dfd6] text-[#2f3338] placeholder-[#787e86] focus:outline-none focus:ring-2 focus:ring-[#b91c1c]/20 focus:border-[#b91c1c]"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (searchQuery) onSearchChange('');
                    else closeSearch();
                  }}
                  className="absolute right-1.5 p-1.5 rounded-md text-[#787e86] hover:text-[#2f3338] hover:bg-[#e9e5dc] transition-colors"
                  aria-label={searchQuery ? 'Clear search' : 'Close search'}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-2 py-2">
              <div className="px-2.5 py-1.5">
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
                <p className="px-3 py-8 text-xs text-[#787e86] text-center">
                  No matching stories. Try another keyword.
                </p>
              ) : (
                <ul className="divide-y divide-[#edeae2] pb-2">
                  {recommendations.map((article) => (
                    <li key={article.id}>
                      <button
                        type="button"
                        onClick={() => handlePickArticle(article)}
                        className="w-full text-left px-2.5 py-2 hover:bg-[#f2efe8] transition-colors group rounded-md cursor-pointer"
                      >
                        <p className="font-sans text-[13px] font-medium text-[#2f3338] leading-snug group-hover:text-[#b91c1c] transition-colors line-clamp-2">
                          {article.title}
                        </p>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Navigation Drawer — clean white layout reusing navbar items */}
      {!studioMode && isMenuOpen && (
        <div className="fixed inset-0 z-[60] flex justify-end lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-[#161a20]/45 backdrop-blur-[1px]"
            aria-label="Close navigation menu"
            onClick={() => setIsMenuOpen(false)}
          />
          <div className="relative w-full max-w-xs sm:max-w-sm bg-white text-[#1f2937] h-full flex flex-col shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-200">
              <button
                type="button"
                onClick={() => {
                  onGoHome();
                  setIsMenuOpen(false);
                }}
                className="flex items-center focus:outline-none cursor-pointer"
                aria-label="GenZ TV News home"
              >
                <GenZTVLogo size="sm" showBackgroundBox={false} />
              </button>
              <button
                type="button"
                onClick={() => setIsMenuOpen(false)}
                className="w-10 h-10 inline-flex items-center justify-center rounded-lg border border-neutral-300 text-neutral-700 hover:bg-neutral-100 hover:text-neutral-900 transition-colors cursor-pointer"
                title="Close Menu"
                aria-label="Close Menu"
              >
                <X className="w-5 h-5" strokeWidth={1.75} />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto px-5 py-4 flex flex-col">
              {navItems.map((item) => (
                <a
                  key={item.key}
                  href={item.href}
                  onClick={(e) => {
                    e.preventDefault();
                    item.onSelect();
                    setIsMenuOpen(false);
                  }}
                  className={`py-3 text-left font-sans text-[15px] leading-normal transition-colors cursor-pointer ${
                    item.active
                      ? 'text-[#b91c1c] font-semibold'
                      : 'text-[#334155] font-medium hover:text-[#b91c1c]'
                  }`}
                >
                  {item.label}
                </a>
              ))}

              <div className="pt-5 mt-2">
                <a
                  href={SITE.contact.whatsappChannel}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setIsMenuOpen(false)}
                  className="flex items-center justify-center w-full py-3 px-4 rounded-lg bg-[#059669] hover:bg-[#047857] text-white font-sans font-semibold text-sm transition-colors shadow-xs"
                >
                  Follow on WhatsApp
                </a>
              </div>
            </nav>
          </div>
        </div>
      )}
    </>
  );
};
