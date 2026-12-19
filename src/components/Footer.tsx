import React from 'react';
import { SITE, SHELL_DARK_BG } from '../config/site';
import { LEGAL_TITLES, type LegalDocId } from '../content/legal';

interface FooterProps {
  onOpenLegal: (doc: LegalDocId) => void;
  onOpenAuthors?: () => void;
}

const LEGAL_ORDER: LegalDocId[] = [
  'about',
  'contact',
  'privacy',
  'terms',
  'editorial',
  'disclaimer',
];

export const Footer: React.FC<FooterProps> = ({ onOpenLegal, onOpenAuthors }) => {
  return (
    <footer
      id="site-footer"
      className={`mt-auto ${SHELL_DARK_BG} text-white border-t border-white/5`}
    >
      <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 py-4 sm:py-5">
        <nav
          aria-label="Legal and editorial"
          className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 sm:gap-x-6 text-[11px] sm:text-xs font-medium text-white/75"
        >
          {onOpenAuthors && (
            <button
              type="button"
              onClick={onOpenAuthors}
              className="hover:text-white transition-colors whitespace-nowrap"
            >
              Authors
            </button>
          )}
          {LEGAL_ORDER.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => onOpenLegal(id)}
              className="hover:text-white transition-colors whitespace-nowrap"
            >
              {LEGAL_TITLES[id]}
            </button>
          ))}
        </nav>

        <div className="mt-3 pt-3 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-1.5 sm:gap-4 text-[10px] sm:text-xs text-white/45">
          <p>
            © {SITE.copyrightYear} {SITE.legalName}. All rights reserved.
          </p>
          <p>
            Powered by{' '}
            <a
              href="https://cosnametech.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-white/80 hover:text-white transition-colors"
            >
              Cosname Technologies
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
};
