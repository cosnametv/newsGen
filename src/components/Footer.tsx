import React from 'react';
import { SITE, SHELL_DARK_BG } from '../config/site';
import { LEGAL_TITLES, type LegalDocId } from '../content/legal';

interface FooterProps {
  onOpenLegal: (doc: LegalDocId) => void;
}

const LEGAL_ORDER: LegalDocId[] = [
  'about',
  'contact',
  'privacy',
  'terms',
  'editorial',
  'disclaimer',
];

const SOCIAL_LINKS = [
  {
    name: 'X',
    label: 'Follow GenZ TV News on X',
    href: SITE.twitterUrl,
    icon: (
      <svg className="w-4 h-4 fill-current shrink-0" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
      </svg>
    ),
  },
  {
    name: 'Instagram',
    label: 'Follow GenZ TV News on Instagram',
    href: SITE.instagramUrl,
    icon: (
      <svg className="w-4 h-4 fill-current shrink-0" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881z" />
      </svg>
    ),
  },
  {
    name: 'Facebook',
    label: 'Follow GenZ TV News on Facebook',
    href: SITE.facebookUrl,
    icon: (
      <svg className="w-4 h-4 fill-current shrink-0" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M22 12.06C22 6.505 17.523 2 12 2S2 6.505 2 12.06c0 5.02 3.657 9.18 8.438 9.94v-7.03H7.898v-2.91h2.54V9.845c0-2.522 1.492-3.915 3.777-3.915 1.094 0 2.238.197 2.238.197v2.476h-1.26c-1.243 0-1.63.775-1.63 1.57v1.887h2.773l-.443 2.91h-2.33v7.03C18.343 21.24 22 17.08 22 12.06z" />
      </svg>
    ),
  },
  {
    name: 'WhatsApp',
    label: 'Join GenZ TV News on WhatsApp',
    href: SITE.contact.whatsappChannel,
    icon: (
      <svg className="w-4 h-4 fill-current shrink-0" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12.012 2c-5.508 0-9.989 4.478-9.99 9.984 0 1.763.459 3.483 1.332 5.001l-1.417 5.178 5.297-1.389c1.462.798 3.109 1.218 4.775 1.219h.004c5.507 0 9.988-4.479 9.989-9.985 0-2.669-1.038-5.176-2.925-7.062s-4.394-2.946-7.065-2.946zm5.827 14.129c-.244.688-1.229 1.261-1.696 1.328-.468.067-.935.152-3.125-.719-2.617-1.042-4.298-3.708-4.428-3.882-.13-.173-1.058-1.408-1.058-2.688 0-1.28.672-1.908.911-2.167.239-.258.521-.325.695-.325.173 0 .347.002.499.009.16.008.373-.061.583.443.217.521.738 1.8.803 1.93.065.13.109.282.022.456-.087.173-.13.282-.26.434-.13.152-.273.34-.391.456-.13.13-.266.271-.115.531.152.26.674 1.111 1.446 1.799.993.886 1.83 1.161 2.091 1.291.26.13.412.109.564-.065.152-.173.651-.76.825-.998.173-.238.347-.195.586-.108.239.087 1.52.716 1.78.846.26.13.434.195.499.303.065.108.065.629-.179 1.317z" />
      </svg>
    ),
  },
];

export const Footer: React.FC<FooterProps> = ({ onOpenLegal }) => {
  return (
    <footer
      id="site-footer"
      className={`mt-auto ${SHELL_DARK_BG} text-white border-t border-white/5`}
    >
      <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 py-4 sm:py-5">
        <div className="flex flex-col items-center lg:flex-row lg:justify-between gap-3 lg:gap-6">
          <nav
            aria-label="Legal and editorial"
            className="flex flex-wrap items-center justify-center lg:justify-start lg:flex-nowrap gap-x-5 lg:gap-x-6 gap-y-1.5 text-[11px] sm:text-xs font-medium text-white/75"
          >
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

          <div
            aria-label="Social media"
            className="flex flex-wrap items-center justify-center lg:justify-end lg:flex-nowrap gap-x-5 lg:gap-x-4 gap-y-1.5 text-[11px] sm:text-xs font-medium text-white/70"
          >
            {SOCIAL_LINKS.map((social) => (
              <a
                key={social.name}
                href={social.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={social.label}
                className="inline-flex items-center gap-1.5 hover:text-white transition-colors whitespace-nowrap"
              >
                {social.icon}
                <span>{social.name}</span>
              </a>
            ))}
          </div>
        </div>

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
