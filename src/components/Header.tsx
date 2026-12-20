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

      {/* Mobile Navigation Drawer — reuses the dark navbar shell, items, and social icons */}
      {!studioMode && isMenuOpen && (
        <div className="fixed inset-0 z-[60] flex justify-end lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-[#0f1115]/60 backdrop-blur-[1px]"
            aria-label="Close navigation menu"
            onClick={() => setIsMenuOpen(false)}
          />
          <div
            className={`relative w-full max-w-xs sm:max-w-sm ${SHELL_DARK_BG} text-white h-full flex flex-col border-l border-white/10 shadow-2xl`}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
              <button
                type="button"
                onClick={() => {
                  onGoHome();
                  setIsMenuOpen(false);
                }}
                className="flex items-center focus:outline-none cursor-pointer"
                aria-label="GenZ TV News home"
              >
                <GenZTVLogo size="sm" showBackgroundBox={true} />
              </button>
              <button
                type="button"
                onClick={() => setIsMenuOpen(false)}
                className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-white/20 text-white/85 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                title="Close Menu"
                aria-label="Close Menu"
              >
                <X className="w-5 h-5" strokeWidth={1.75} />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto px-4 py-4 flex flex-col gap-0.5">
              {navItems.map((item) => (
                <a
                  key={item.key}
                  href={item.href}
                  onClick={(e) => {
                    e.preventDefault();
                    item.onSelect();
                    setIsMenuOpen(false);
                  }}
                  className={`px-3 py-3 text-left font-sans font-semibold text-xs uppercase tracking-[0.14em] transition-colors cursor-pointer ${
                    item.active
                      ? 'text-white bg-white/10 border-l-2 border-red-500 rounded-r-md'
                      : 'text-white/75 hover:text-white hover:bg-white/5 rounded-md'
                  }`}
                >
                  {item.label}
                </a>
              ))}
            </nav>

            <div className="px-5 py-4 border-t border-white/10 flex items-center gap-3">
              <a
                href={SITE.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setIsMenuOpen(false)}
                aria-label="Follow GenZ TV News on Instagram"
                title="Instagram"
                className="w-10 h-10 inline-flex items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white/80 hover:text-white hover:bg-white/10 hover:border-white/30 transition-colors"
              >
                <svg className="w-4 h-4 fill-current shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881z" />
                </svg>
              </a>
              <a
                href={SITE.facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setIsMenuOpen(false)}
                aria-label="Follow GenZ TV News on Facebook"
                title="Facebook"
                className="w-10 h-10 inline-flex items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white/80 hover:text-white hover:bg-white/10 hover:border-white/30 transition-colors"
              >
                <svg className="w-4 h-4 fill-current shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M22 12.06C22 6.505 17.523 2 12 2S2 6.505 2 12.06c0 5.02 3.657 9.18 8.438 9.94v-7.03H7.898v-2.91h2.54V9.845c0-2.522 1.492-3.915 3.777-3.915 1.094 0 2.238.197 2.238.197v2.476h-1.26c-1.243 0-1.63.775-1.63 1.57v1.887h2.773l-.443 2.91h-2.33v7.03C18.343 21.24 22 17.08 22 12.06z" />
                </svg>
              </a>
              <a
                href={SITE.contact.whatsappChannel}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setIsMenuOpen(false)}
                aria-label="Join GenZ TV News on WhatsApp"
                title="WhatsApp"
                className="w-10 h-10 inline-flex items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white/80 hover:text-white hover:bg-white/10 hover:border-white/30 transition-colors"
              >
                <svg className="w-4 h-4 fill-current shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12.012 2c-5.508 0-9.989 4.478-9.99 9.984 0 1.763.459 3.483 1.332 5.001l-1.417 5.178 5.297-1.389c1.462.798 3.109 1.218 4.775 1.219h.004c5.507 0 9.988-4.479 9.989-9.985 0-2.669-1.038-5.176-2.925-7.062s-4.394-2.946-7.065-2.946zm5.827 14.129c-.244.688-1.229 1.261-1.696 1.328-.468.067-.935.152-3.125-.719-2.617-1.042-4.298-3.708-4.428-3.882-.13-.173-1.058-1.408-1.058-2.688 0-1.28.672-1.908.911-2.167.239-.258.521-.325.695-.325.173 0 .347.002.499.009.16.008.373-.061.583.443.217.521.738 1.8.803 1.93.065.13.109.282.022.456-.087.173-.13.282-.26.434-.13.152-.273.34-.391.456-.13.13-.266.271-.115.531.152.26.674 1.111 1.446 1.799.993.886 1.83 1.161 2.091 1.291.26.13.412.109.564-.065.152-.173.651-.76.825-.998.173-.238.347-.195.586-.108.239.087 1.52.716 1.78.846.26.13.434.195.499.303.065.108.065.629-.179 1.317z" />
                </svg>
              </a>
              <a
                href={SITE.twitterUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setIsMenuOpen(false)}
                aria-label="Follow GenZ TV News on X"
                title="X"
                className="w-10 h-10 inline-flex items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white/80 hover:text-white hover:bg-white/10 hover:border-white/30 transition-colors"
              >
                <svg className="w-4 h-4 fill-current shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                </svg>
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
