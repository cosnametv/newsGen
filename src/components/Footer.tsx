import React from 'react';
import { ShieldCheck } from 'lucide-react';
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
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12">
          {/* Brand Info */}
          <div className="space-y-4">
            <GenZTVLogo size="md" showBackgroundBox={true} />

            <p className="text-xs text-neutral-400 leading-relaxed max-w-md">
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
        </div>

        {/* Bottom Bar */}
        <div className="pt-8 border-t border-neutral-900 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-neutral-500">
          <p>© 2026 GenZ TV News. All rights reserved.</p>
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
