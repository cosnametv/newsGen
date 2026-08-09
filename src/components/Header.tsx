import React, { useState, useEffect } from 'react';
import {
  Search,
  Tv,
  Radio,
  Sun,
  Moon,
  Clock,
  CloudSun,
  ShieldCheck,
  Menu,
  X,
  LogIn,
  UserCheck,
  Sparkles,
  ChevronRight,
  Flame,
  Volume2,
  Bookmark,
  Share2,
  Check,
} from 'lucide-react';
import { CategoryType } from '../types';
import { GenZTVLogo } from './GenZTVLogo';

interface HeaderProps {
  activeCategory: CategoryType;
  categories: string[];
  onSelectCategory: (cat: CategoryType) => void;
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
  onSelectCategory,
  searchQuery,
  onSearchChange,
  onOpenAdmin,
  onGoHome,
  isDarkMode,
  onToggleDarkMode,
}) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 w-full shadow-lg transition-colors">
      {/* Main Navbar Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-amber-900/90 text-white border-b border-slate-800/90 shadow-xl">
        <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
          {/* Logo Badge */}
          <div className="flex items-center gap-3">
            <button
              onClick={onGoHome}
              className="group flex items-center gap-2.5 text-left focus:outline-none"
              aria-label="GenZ TV News home"
            >
              <GenZTVLogo size="md" showBackgroundBox={true} />
            </button>
          </div>

          {/* Center Category Navigation (Desktop) */}
          <nav className="hidden lg:flex items-center gap-1 xl:gap-2 font-bold text-xs uppercase tracking-wider">
            <button
              onClick={onGoHome}
              className={`px-3 py-2 transition-all relative ${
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
            {/* Publish Studio Button */}
            <button
              onClick={onOpenAdmin}
              className="hidden sm:flex items-center gap-1 px-3 py-1.5 rounded-full bg-red-600 hover:bg-red-700 text-white font-bold text-xs transition-all shadow-sm"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Publish Studio</span>
            </button>

            {/* Pill Search Button */}
            <button
              onClick={() => setIsSearchOpen(!isSearchOpen)}
              className="px-3 py-1.5 rounded-full border border-slate-400/50 bg-slate-800/80 hover:bg-slate-700/80 text-white font-extrabold text-xs uppercase tracking-wider transition-all flex items-center gap-1.5 shadow-sm"
            >
              <Search className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">SEARCH</span>
            </button>

            {/* Hamburger MENU Drawer Button */}
            <button
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="p-1.5 px-2.5 rounded-full bg-slate-800 border border-slate-700 hover:bg-slate-700 text-white font-bold text-xs uppercase tracking-wider transition-all flex items-center gap-1.5"
              title="Open Navigation Menu"
            >
              {isMenuOpen ? <X className="w-4 h-4 text-amber-400" /> : <Menu className="w-4 h-4 text-amber-400" />}
              <span className="hidden md:inline text-[11px]">MENU</span>
            </button>
          </div>
        </div>

        {/* Expandable Search Overlay Bar */}
        {isSearchOpen && (
          <div className="bg-slate-900 border-t border-slate-800 p-3 px-4 animate-in slide-in-from-top-2 duration-200">
            <div className="max-w-4xl mx-auto flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-amber-400" />
                <input
                  type="text"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="Search articles or keywords..."
                  className="w-full pl-9 pr-8 py-2 text-xs sm:text-sm bg-slate-950 border border-slate-700 rounded-full focus:outline-none focus:ring-2 focus:ring-amber-500 text-white placeholder-slate-400"
                />
                {searchQuery && (
                  <button
                    onClick={() => onSearchChange('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-white"
                  >
                    Clear
                  </button>
                )}
              </div>
              <button
                onClick={() => setIsSearchOpen(false)}
                className="px-3 py-2 rounded-full bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 font-bold"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Side Drawer Menu */}
      {isMenuOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex justify-start animate-in fade-in duration-200">
          <div className="w-full max-w-xs sm:max-w-sm bg-slate-50 border-r border-slate-200 text-slate-900 p-6 h-full overflow-y-auto flex flex-col justify-between shadow-2xl">
            <div className="space-y-6">
              {/* Drawer Header */}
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

              {/* Clean Vertical Navigation List */}
              <div className="flex flex-col space-y-1">
                <button
                  onClick={() => {
                    onSelectCategory('All');
                    setIsMenuOpen(false);
                  }}
                  className={`py-2.5 px-3 text-left font-bold text-base transition-colors rounded-lg flex items-center justify-between ${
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

            {/* Bottom Actions */}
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

