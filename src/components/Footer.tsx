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
    <footer className="mt-auto bg-neutral-50 text-neutral-700 border-t border-neutral-200">
      <div className="max-w-7xl mx-auto px-4 py-12">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-8 mb-12">
          {/* Brand Info - Spans full width (2 cols) on phone, 1 col on tablet/PC */}
          <div className="space-y-4 col-span-2 sm:col-span-1">
            <GenZTVLogo size="md" showBackgroundBox={true} />

            <p className="text-xs text-neutral-600 leading-relaxed max-w-md">
              East Africa’s premier youth digital news network. Independent journalism, technology analysis, and authentic GenZ storytelling.
            </p>

            <div className="flex items-center gap-3 text-xs">
              <button
                onClick={onOpenAdmin}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-neutral-200 hover:border-red-500 text-neutral-800 font-bold transition-all shadow-2xs"
              >
                <ShieldCheck className="w-4 h-4 text-red-600" />
                <span>Admin Studio</span>
              </button>
            </div>
          </div>

          {/* Quick Categories / News - 1 col on phone (left), 1 col on tablet/PC */}
          <div className="col-span-1">
            <h4 className="font-extrabold text-xs uppercase tracking-wider text-neutral-900 mb-4 border-b border-neutral-200 pb-2">
              NEWS
            </h4>
            <ul className="space-y-2 text-xs font-semibold text-neutral-600">
              {['Politics', 'Tech & AI', 'Business', 'Entertainment', 'Sports'].map(
                (cat) => (
                  <li key={cat}>
                    <button
                      onClick={() => onSelectCategory(cat as CategoryType)}
                      className="hover:text-red-600 transition-colors"
                    >
                      {cat}
                    </button>
                  </li>
                )
              )}
            </ul>
          </div>

          {/* Legal - 1 col on phone (right), 1 col on tablet/PC */}
          <div className="col-span-1">
            <h4 className="font-extrabold text-xs uppercase tracking-wider text-neutral-900 mb-4 border-b border-neutral-200 pb-2">
              Legal
            </h4>
            <ul className="space-y-2 text-xs font-semibold text-neutral-600">
              <li>
                <span className="hover:text-red-600 cursor-pointer transition-colors">
                  Privacy Policy
                </span>
              </li>
              <li>
                <span className="hover:text-red-600 cursor-pointer transition-colors">
                  Terms of Service
                </span>
              </li>
              <li>
                <span className="hover:text-red-600 cursor-pointer transition-colors">
                  Editorial Guidelines
                </span>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-8 border-t border-neutral-200 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-neutral-500">
          <p>© 2026 GenZ TV News. All rights reserved.</p>
          <p>
            Powered by{' '}
            <a
              href="https://cosnametech.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-neutral-800 hover:text-red-600 transition-colors"
            >
              Cosname Technologies
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
};
