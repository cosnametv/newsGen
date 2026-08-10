import React, { useEffect } from 'react';
import { ArrowLeft } from 'lucide-react';
import { LEGAL_DOCUMENTS, type LegalDocId } from '../content/legal';
import { SITE } from '../config/site';

interface LegalPageProps {
  docId: LegalDocId;
  onBack: () => void;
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
            {SITE.name} · Legal
          </p>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-neutral-900">
            {doc.title}
          </h1>
          <p className="text-xs font-semibold text-neutral-500">
            Effective date: {doc.effectiveDate}
          </p>
          <p className="text-sm sm:text-base text-neutral-700 leading-relaxed">
            {doc.intro}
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
                  {p}
                </p>
              ))}
            </section>
          ))}
        </div>

        <p className="text-sm text-neutral-600 leading-relaxed border-t border-neutral-200 pt-6">
          {doc.closing}
        </p>
      </article>
    </div>
  );
};
