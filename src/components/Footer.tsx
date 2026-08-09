import React from 'react';
import { Tv, Radio, Send, ShieldCheck, Heart } from 'lucide-react';
import { CategoryType } from '../types';
import { GenZTVLogo } from './GenZTVLogo';

interface FooterProps {
  onSelectCategory: (cat: CategoryType) => void;
  onOpenAdmin: () => void;
}

export const Footer: React.FC<FooterProps> = ({ onSelectCategory, onOpenAdmin }) => {
  return (
    <footer className="mt-16 bg-neutral-950 text-neutral-300 border-t border-neutral-800">
      <div className="max-w-7xl mx-auto px-4 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-12">
          {/* Brand Info */}
          <div className="space-y-4">
            <GenZTVLogo size="md" showBackgroundBox={true} />

            <p className="text-xs text-neutral-400 leading-relaxed">
              East Africa’s premier youth digital news network. Independent journalism, technology analysis, and authentic GenZ storytelling.
            </p>

            <div className="flex items-center gap-3 text-xs">
              <button
                onClick={onOpenAdmin}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-neutral-900 border border-neutral-800 hover:border-red-500 text-neutral-300 font-bold transition-all"
              >
                <ShieldCheck className="w-4 h-4 text-red-500" />
                <span>Admin Studio</span>
              </button>
            </div>
          </div>

          {/* Quick Categories */}
          <div>
            <h4 className="font-extrabold text-xs uppercase tracking-wider text-white mb-4 border-b border-neutral-800 pb-2">
              News Categories
            </h4>
            <ul className="space-y-2 text-xs font-medium text-neutral-400">
              {['Politics', 'Tech & AI', 'Business', 'Entertainment', 'Sports'].map(
                (cat) => (
                  <li key={cat}>
                    <button
                      onClick={() => onSelectCategory(cat as CategoryType)}
                      className="hover:text-red-400 transition-colors"
                    >
                      {cat}
                    </button>
                  </li>
                )
              )}
            </ul>
          </div>

          {/* Trending Topics */}
          <div>
            <h4 className="font-extrabold text-xs uppercase tracking-wider text-white mb-4 border-b border-neutral-800 pb-2">
              Top Auto Slugs
            </h4>
            <ul className="space-y-2 text-xs font-mono text-emerald-400">
              <li className="truncate hover:underline cursor-pointer">
                /Explore-Google-models-12HFJF
              </li>
              <li className="truncate hover:underline cursor-pointer">
                /Kenyan-GenZ-Tech-Leaders-98X2P4
              </li>
              <li className="truncate hover:underline cursor-pointer">
                /National-Youth-Dialogue-77A09K
              </li>
              <li className="truncate hover:underline cursor-pointer">
                /Harambee-Stars-Qualify-11K990
              </li>
            </ul>
          </div>

          {/* Newsletter Signup */}
          <div>
            <h4 className="font-extrabold text-xs uppercase tracking-wider text-white mb-4 border-b border-neutral-800 pb-2">
              Daily GenZ Bulletin
            </h4>
            <p className="text-xs text-neutral-400 mb-3">
              Get top morning stories and breaking tech alerts sent directly to your inbox.
            </p>
            <form onSubmit={(e) => e.preventDefault()} className="space-y-2">
              <input
                type="email"
                placeholder="Enter your email address..."
                className="w-full px-3 py-2 text-xs bg-neutral-900 border border-neutral-800 rounded-xl focus:outline-none focus:ring-1 focus:ring-red-500 text-white"
              />
              <button
                type="submit"
                className="w-full py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs transition-all flex items-center justify-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Subscribe Free</span>
              </button>
            </form>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-8 border-t border-neutral-900 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-neutral-500">
          <p>© {new Date().getFullYear()} GenZ TV News Network. Inspired by NTV Kenya & Citizen Digital.</p>
          <div className="flex items-center gap-4">
            <span className="hover:text-neutral-400 cursor-pointer">Privacy Policy</span>
            <span className="hover:text-neutral-400 cursor-pointer">Terms of Service</span>
            <span className="hover:text-neutral-400 cursor-pointer">Editorial Guidelines</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
