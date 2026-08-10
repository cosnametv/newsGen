import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { CategoryType } from '../types';
import { GenZTVLogo } from './GenZTVLogo';
import { SITE } from '../config/site';
import { LEGAL_TITLES, type LegalDocId } from '../content/legal';

interface FooterProps {
  categories: string[];
  onSelectCategory: (cat: CategoryType) => void;
  onOpenAdmin: () => void;
  onOpenLegal: (doc: LegalDocId) => void;
}

const LEGAL_ORDER: LegalDocId[] = ['privacy', 'terms', 'editorial'];

export const Footer: React.FC<FooterProps> = ({
  categories,
  onSelectCategory,
  onOpenAdmin,
  onOpenLegal,
}) => {
  return (
    <footer className="mt-auto bg-neutral-50 text-neutral-700 border-t border-neutral-200">
      <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 py-10">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-8 mb-12">
          <div className="space-y-4 col-span-2 sm:col-span-1">
            <GenZTVLogo size="md" showBackgroundBox={true} />

            <p className="text-xs text-neutral-600 leading-relaxed max-w-md">
              {SITE.tagline}. Independent journalism, technology analysis, and authentic GenZ storytelling from Kenya and East Africa.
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

          <div className="col-span-1">
            <h4 className="font-extrabold text-xs uppercase tracking-wider text-neutral-900 mb-4 border-b border-neutral-200 pb-2">
              NEWS
            </h4>
            <ul className="space-y-2 text-xs font-semibold text-neutral-600">
              {categories.map((cat) => (
                <li key={cat}>
                  <button
                    onClick={() => onSelectCategory(cat)}
                    className="hover:text-red-600 transition-colors"
                  >
                    {cat}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="col-span-1">
            <h4 className="font-extrabold text-xs uppercase tracking-wider text-neutral-900 mb-4 border-b border-neutral-200 pb-2">
              Legal
            </h4>
            <ul className="space-y-2 text-xs font-semibold text-neutral-600">
              {LEGAL_ORDER.map((id) => (
                <li key={id}>
                  <button
                    type="button"
                    onClick={() => onOpenLegal(id)}
                    className="hover:text-red-600 transition-colors text-left"
                  >
                    {LEGAL_TITLES[id]}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="pt-8 border-t border-neutral-200 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-neutral-500">
          <p>
            © {SITE.copyrightYear} {SITE.legalName}. All rights reserved.
          </p>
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
