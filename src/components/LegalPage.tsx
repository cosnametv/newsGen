import React, { useEffect, type ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { LEGAL_DOCUMENTS, type LegalDocId } from '../content/legal';
import { SITE } from '../config/site';

interface LegalPageProps {
  docId: LegalDocId;
  onBack: () => void;
}

const LINK_CLASS =
  'font-semibold text-red-600 hover:text-red-700 underline underline-offset-2';

/** Renders [label](url) markdown links and bare emails as clickable anchors. */
function renderLinkedText(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern =
    /\[([^\]]+)\]\((https?:\/\/[^)\s]+|\/[a-zA-Z0-9/_-]*)\)|([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    if (match[1] && match[2]) {
      const href = match[2];
      const external = /^https?:\/\//i.test(href);
      nodes.push(
        <a
          key={`l-${key++}`}
          href={href}
          className={LINK_CLASS}
          {...(external
            ? { target: '_blank', rel: 'noopener noreferrer' }
            : {})}
          onClick={
            !external
              ? (e) => {
                  // Let App routing handle internal legal paths via normal navigation
                  // when user clicks; pushState for SPA paths that LegalPage owns.
                  if (href.startsWith('/')) {
                    e.preventDefault();
                    window.history.pushState({}, '', href);
                    window.dispatchEvent(new PopStateEvent('popstate'));
                  }
                }
              : undefined
          }
        >
          {match[1]}
        </a>
      );
    } else if (match[3]) {
      nodes.push(
        <a key={`e-${key++}`} href={`mailto:${match[3]}`} className={LINK_CLASS}>
          {match[3]}
        </a>
      );
    }

    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes.length > 0 ? nodes : [text];
}

export const LegalPage: React.FC<LegalPageProps> = ({ docId, onBack }) => {
  const doc = LEGAL_DOCUMENTS[docId];

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [docId]);

  return (
    <div className="max-w-3xl mx-auto px-4 py-6">
      <button
        type="button"
        onClick={onBack}
        className="flex items-center gap-2 text-sm font-bold text-neutral-700 hover:text-red-600 transition-colors mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Feed
      </button>

      <article className="space-y-8">
        <header className="space-y-3 border-b border-neutral-200 pb-6">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-red-600">
            {docId === 'about' || docId === 'contact'
              ? SITE.name
              : `${SITE.name} · Legal`}
          </p>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-neutral-900">
            {doc.title}
          </h1>
          <p className="text-xs font-semibold text-neutral-500">
            Effective date: {doc.effectiveDate}
          </p>
          <p className="text-sm sm:text-base text-neutral-700 leading-relaxed">
            {renderLinkedText(doc.intro)}
          </p>
        </header>

        <div className="space-y-8">
          {doc.sections.map((section) => (
            <section key={section.heading} className="space-y-3">
              <h2 className="text-lg font-extrabold text-neutral-900 tracking-tight">
                {section.heading}
              </h2>
              {section.paragraphs.map((p, i) => (
                <p
                  key={`${section.heading}-${i}`}
                  className="text-sm sm:text-[15px] text-neutral-700 leading-relaxed"
                >
                  {renderLinkedText(p)}
                </p>
              ))}
            </section>
          ))}
        </div>

        <p className="text-sm text-neutral-600 leading-relaxed border-t border-neutral-200 pt-6">
          {renderLinkedText(doc.closing)}
        </p>
      </article>
    </div>
  );
};
