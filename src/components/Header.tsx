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
  onSelectCategory: (cat: CategoryType) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onOpenAdmin: () => void;
  onGoHome: () => void;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
}

const CATEGORIES: CategoryType[] = [
  'All',
  'Politics',
  'Tech & AI',
  'Business',
  'Entertainment',
  'Sports',
];

export const Header: React.FC<HeaderProps> = ({
  activeCategory,
  onSelectCategory,
  searchQuery,
  onSearchChange,
  onOpenAdmin,
  onGoHome,
  isDarkMode,
  onToggleDarkMode,
}) => {
  const [currentDate, setCurrentDate] = useState('');
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isSignInOpen, setIsSignInOpen] = useState(false);
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [userName, setUserName] = useState('Kevine O.');

  useEffect(() => {
    const now = new Date();
    const options: Intl.DateTimeFormatOptions = {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    };
    setCurrentDate(now.toLocaleDateString('en-US', options));
  }, []);

  const handleSignIn = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSignedIn(true);
    setIsSignInOpen(false);
  };

  return (
    <header className="sticky top-0 z-50 w-full shadow-lg transition-colors">
      {/* Top BBC-Style Purple / Gradient Accent Line */}
      <div className="h-1 bg-gradient-to-r from-purple-600 via-red-600 via-amber-500 to-emerald-500" />

      {/* Top Meta & Utility Bar (NTV & BBC style) */}
      <div className="bg-slate-950 text-slate-300 text-xs border-b border-slate-800/80 px-4 py-1.5">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          {/* Left Date & Location (NTV Style) */}
          <div className="flex items-center gap-3 sm:gap-4 text-[11px] font-medium text-slate-400">
            <span className="flex items-center gap-1 text-slate-200 font-semibold">
              <Clock className="w-3.5 h-3.5 text-amber-400" />
              {currentDate || 'Sunday - August 09, 2026'}
            </span>
            <span className="hidden sm:inline text-slate-700">|</span>
            <span className="hidden sm:flex items-center gap-1 text-slate-400">
              <CloudSun className="w-3.5 h-3.5 text-amber-400" />
              Nairobi 24°C
            </span>
          </div>

          {/* Right Utilities (BBC & Citizen Digital Style) */}
          <div className="flex items-center gap-3 text-[11px]">
            <div className="hidden md:flex items-center gap-2 text-slate-400">
              <span className="text-amber-400 font-bold uppercase tracking-wider text-[10px]">
                Topics:
              </span>
              <span
                onClick={() => onSearchChange('GoogleModels')}
                className="hover:text-amber-300 cursor-pointer font-mono"
              >
                #GoogleModels
              </span>
              <span
                onClick={() => onSearchChange('GenZ')}
                className="hover:text-amber-300 cursor-pointer font-mono"
              >
                #GenZVoice
              </span>
            </div>

            <span className="text-slate-700 hidden md:inline">|</span>

            <button
              onClick={onOpenAdmin}
              className="flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-red-600/90 hover:bg-red-600 text-white font-bold transition-all shadow-sm"
            >
              <ShieldCheck className="w-3 h-3" />
              <span>Publish Studio</span>
            </button>

            <button
              onClick={onToggleDarkMode}
              className="p-1 rounded-full text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
              title="Toggle theme"
            >
              {isDarkMode ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Main Navbar Banner (Citizen Digital + NTV + BBC Hybrid) */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-amber-900/90 text-white border-b border-slate-800/90 shadow-xl">
        <div className="max-w-7xl mx-auto px-4 py-2.5 flex items-center justify-between gap-4">
          {/* Logo Badge (Gen Z TV News Uploaded Brand Logo) */}
          <div className="flex items-center gap-3">
            <button
              onClick={onGoHome}
              className="group flex items-center gap-2.5 text-left focus:outline-none"
            >
              <GenZTVLogo size="md" showBackgroundBox={true} />
            </button>
          </div>

          {/* Center BBC & NTV Horizontal Category Navigation (Desktop) */}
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

            {['Politics', 'Tech & AI', 'Business', 'Entertainment', 'Sports'].map(
              (cat) => {
                const isActive = activeCategory === cat;
                return (
                  <button
                    key={cat}
                    onClick={() => onSelectCategory(cat as CategoryType)}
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
              }
            )}
          </nav>

          {/* Right Action Bar (Citizen Digital Pill Search + NTV Hamburger Menu) */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Citizen Digital / NTV Pill SEARCH Button */}
            <button
              onClick={() => setIsSearchOpen(!isSearchOpen)}
              className="px-3 py-1.5 rounded-full border border-slate-400/50 bg-slate-800/80 hover:bg-slate-700/80 text-white font-extrabold text-xs uppercase tracking-wider transition-all flex items-center gap-1.5 shadow-sm"
            >
              <Search className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">SEARCH</span>
            </button>

            {/* NTV / BBC Style Hamburger MENU Drawer Button */}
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
                  placeholder="Search articles, keywords, or auto link slugs (e.g., /Explore-Google-models)..."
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

      {/* Full-Screen / Side Drawer Menu (NTV & BBC Style) */}
      {isMenuOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex justify-end animate-in fade-in duration-200">
          <div className="w-full max-w-md bg-slate-900 border-l border-slate-800 text-white p-6 h-full overflow-y-auto space-y-6 shadow-2xl">
            {/* Drawer Header */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <GenZTVLogo size="sm" showBackgroundBox={true} />
              <button
                onClick={() => setIsMenuOpen(false)}
                className="p-2 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Category Navigation List */}
            <div>
              <h4 className="font-black text-xs uppercase tracking-wider text-amber-400 mb-3">
                All News Sections
              </h4>
              <div className="grid grid-cols-2 gap-2 text-xs font-bold">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => {
                      onSelectCategory(cat);
                      setIsMenuOpen(false);
                    }}
                    className={`p-3 rounded-xl text-left border transition-all ${
                      activeCategory === cat
                        ? 'bg-amber-500 text-slate-950 border-amber-500 font-extrabold'
                        : 'bg-slate-800/60 border-slate-800 hover:bg-slate-800 text-slate-200'
                    }`}
                  >
                    {cat === 'All' ? 'Home' : cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Top Auto Slugs Section */}
            <div>
              <h4 className="font-black text-xs uppercase tracking-wider text-amber-400 mb-3">
                Popular News Slugs
              </h4>
              <div className="space-y-2 text-xs font-mono text-emerald-400">
                <div
                  onClick={() => {
                    onSearchChange('Explore-Google-models');
                    setIsMenuOpen(false);
                  }}
                  className="p-2 rounded-xl bg-slate-950/80 border border-slate-800 cursor-pointer hover:border-emerald-500/50 truncate"
                >
                  /Explore-Google-models-12HFJF
                </div>
                <div
                  onClick={() => {
                    onSearchChange('Kenyan-GenZ-Tech');
                    setIsMenuOpen(false);
                  }}
                  className="p-2 rounded-xl bg-slate-950/80 border border-slate-800 cursor-pointer hover:border-emerald-500/50 truncate"
                >
                  /Kenyan-GenZ-Tech-Leaders-98X2P4
                </div>
              </div>
            </div>

            {/* Admin Studio Trigger */}
            <div className="pt-4 border-t border-slate-800">
              <button
                onClick={() => {
                  onOpenAdmin();
                  setIsMenuOpen(false);
                }}
                className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-extrabold text-xs transition-all flex items-center justify-center gap-2 shadow-lg"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Open Admin Publishing Studio</span>
              </button>
            </div>
          </div>
        </div>
      )}

    </header>
  );
};

