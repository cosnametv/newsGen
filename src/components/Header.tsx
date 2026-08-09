import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, ShieldCheck, Menu, X, BookOpen } from 'lucide-react';
import { Article, CategoryType } from '../types';
import { GenZTVLogo } from './GenZTVLogo';

interface HeaderProps {
  activeCategory: CategoryType;
  categories: string[];
  articles: Article[];
  onSelectCategory: (cat: CategoryType) => void;
  onSelectArticle: (article: Article) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onOpenAdmin: () => void;
  onGoHome: () => void;
  isDarkMode?: boolean;
  onToggleDarkMode?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeCategory,
  categories,
  articles,
  onSelectCategory,
  onSelectArticle,
  searchQuery,
  onSearchChange,
  onOpenAdmin,
  onGoHome,
}) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [headerBottom, setHeaderBottom] = useState(64);
  const navBarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const updateHeaderBottom = () => {
      if (!navBarRef.current) return;
      setHeaderBottom(navBarRef.current.getBoundingClientRect().bottom);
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
    if (!q) {
      return articles.slice(0, 6);
    }
    return articles
      .filter((a) => {
        return (
          a.title.toLowerCase().includes(q) ||
          a.subtitle.toLowerCase().includes(q) ||
          a.category.toLowerCase().includes(q) ||
          a.tags.some((t) => t.toLowerCase().includes(q)) ||
          a.author?.name?.toLowerCase().includes(q)
        );
      })
      .slice(0, 8);
  }, [articles, searchQuery]);

  const handlePickArticle = (article: Article) => {
    onSelectArticle(article);
    onSearchChange('');
    closeSearch();
  };

  return (
    <header className="sticky top-0 z-50 w-full shadow-lg transition-colors">
      {/* Main Navbar Banner */}
      <div
        ref={navBarRef}
        className="bg-gradient-to-r from-slate-900 via-slate-800 to-amber-900/90 text-white border-b border-slate-800/90 shadow-xl"
      >
        <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
          {/* Logo Badge */}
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

          {/* Center Category Navigation (Desktop) */}
          <nav className="hidden lg:flex items-center gap-1 xl:gap-2 font-bold text-xs uppercase tracking-wider">
            <button
              onClick={onGoHome}
              type="button"
              className={`px-3 py-2 transition-all relative cursor-pointer ${
                activeCategory === 'All'
                  ? 'text-amber-400 font-extrabold'
                  : 'text-slate-200 hover:text-amber-300'
              }`}
            >
              Home
              {activeCategory === 'All' && (
                <span className="absolute bottom-0 left-0 right-0 h-1 bg-amber-400 rounded-t-full shadow-sm shadow-amber-400/50" />
              )}
            </button>

            {categories.map((cat) => {
              const isActive = activeCategory === cat;
              return (
                <button
                  key={cat}
                  onClick={() => onSelectCategory(cat)}
                  className={`px-2.5 py-2 transition-all relative ${
                    isActive
                      ? 'text-amber-400 font-extrabold'
                      : 'text-slate-200 hover:text-amber-300'
                  }`}
                >
                  {cat}
                  {isActive && (
                    <span className="absolute bottom-0 left-0 right-0 h-1 bg-amber-400 rounded-t-full shadow-sm shadow-amber-400/50" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Action Bar */}
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={onOpenAdmin}
              className="hidden sm:flex items-center gap-1 px-3 py-1.5 rounded-full bg-red-600 hover:bg-red-700 text-white font-bold text-xs transition-all shadow-sm"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Publish Studio</span>
            </button>

            <button
              onClick={() => (isSearchOpen ? closeSearch() : openSearch())}
              className="p-1.5 text-amber-400 hover:text-amber-300 transition-colors"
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
              className="p-1.5 text-amber-400 hover:text-amber-300 transition-colors"
              title="Open navigation menu"
              aria-label="Open navigation menu"
              type="button"
            >
              {isMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Search panel: attached below navbar, right 50%, not floating */}
      {isSearchOpen && (
        <div
          className="fixed inset-x-0 bottom-0 z-[60] flex justify-end"
          style={{ top: headerBottom }}
        >
          <button
            type="button"
            className="absolute inset-0 bg-slate-950/35"
            aria-label="Close search"
            onClick={closeSearch}
          />
          <div className="relative w-full md:w-1/2 h-full flex flex-col overflow-hidden border-l border-neutral-200/80 bg-white/85 backdrop-blur-xl text-neutral-900">
            {/* Search field */}
            <div className="px-4 sm:px-5 pt-4 pb-3 border-b border-neutral-200/80">
              <div className="relative flex items-center">
                <Search className="absolute left-3.5 w-5 h-5 text-red-600 pointer-events-none" />
                <input
                  type="text"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="Search articles, topics..."
                  className="w-full pl-11 pr-11 py-3 text-sm sm:text-base rounded-full bg-white border border-neutral-200 text-neutral-900 placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-red-500/25 focus:border-red-400"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (searchQuery) onSearchChange('');
                    else closeSearch();
                  }}
                  className="absolute right-2.5 p-1.5 rounded-full text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 transition-colors"
                  aria-label={searchQuery ? 'Clear search' : 'Close search'}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Recommended list */}
            <div className="flex-1 overflow-y-auto px-2 sm:px-3 py-3">
              <p className="px-3 mb-2 text-[11px] font-extrabold uppercase tracking-wider text-red-600">
                Recommended
              </p>

              {recommendations.length === 0 ? (
                <p className="px-3 py-10 text-sm text-neutral-500 text-center">
                  No matching stories. Try another keyword.
                </p>
              ) : (
                <ul className="pb-2">
                  {recommendations.map((article) => (
                    <li key={article.id}>
                      <button
                        type="button"
                        onClick={() => handlePickArticle(article)}
                        className="w-full text-left flex items-start gap-3 px-3 py-3 rounded-xl hover:bg-neutral-100/80 transition-colors group"
                      >
                        <BookOpen className="w-5 h-5 text-red-600 shrink-0 mt-0.5" strokeWidth={1.75} />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm sm:text-[15px] font-bold text-neutral-900 leading-snug group-hover:text-red-700 transition-colors">
                            {article.title}
                          </p>
                          <p className="mt-0.5 text-xs sm:text-[13px] text-neutral-500">
                            {article.category}
                            {article.readTime ? ` · ${article.readTime}` : ''}
                            {article.author?.name ? ` · ${article.author.name}` : ''}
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

      {/* Side Drawer Menu */}
      {isMenuOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex justify-end animate-in fade-in duration-200">
          <div className="w-full max-w-xs sm:max-w-sm bg-slate-50 border-l border-slate-200 text-slate-900 p-6 h-full overflow-y-auto flex flex-col justify-between shadow-2xl">
            <div className="space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-slate-200">
                <GenZTVLogo size="sm" showBackgroundBox={true} />
                <button
                  onClick={() => setIsMenuOpen(false)}
                  className="p-2 rounded-full bg-slate-800 hover:bg-slate-700 text-white transition-colors"
                  title="Close Menu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex flex-col space-y-1">
                <button
                  onClick={() => {
                    onGoHome();
                    setIsMenuOpen(false);
                  }}
                  type="button"
                  className={`py-2.5 px-3 text-left font-bold text-base transition-colors rounded-lg flex items-center justify-between cursor-pointer ${
                    activeCategory === 'All'
                      ? 'text-red-600 bg-red-50/80 font-black'
                      : 'text-slate-800 hover:text-red-600 hover:bg-slate-200/50'
                  }`}
                >
                  <span>Home</span>
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => {
                      onSelectCategory(cat);
                      setIsMenuOpen(false);
                    }}
                    className={`py-2.5 px-3 text-left font-bold text-base transition-colors rounded-lg flex items-center justify-between ${
                      activeCategory === cat
                        ? 'text-red-600 bg-red-50/80 font-black'
                        : 'text-slate-800 hover:text-red-600 hover:bg-slate-200/50'
                    }`}
                  >
                    <span>{cat}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-6 border-t border-slate-200 space-y-3">
              <button
                onClick={() => {
                  onOpenAdmin();
                  setIsMenuOpen(false);
                }}
                className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-extrabold text-xs transition-all flex items-center justify-center gap-2 shadow-sm"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Publish Studio</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
