import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Share2,
  Flame,
  ShieldCheck,
} from 'lucide-react';
import { Article } from '../types';
import { ArticleCard } from './ArticleCard';
import { formatPublishedDate } from '../utils/date';

interface ArticleDetailProps {
  article: Article;
  allArticles: Article[];
  onBack: () => void;
  onSelectArticle: (article: Article) => void;
  onLikeArticle?: (id: string) => void;
  onAddComment?: (id: string, author: string, text: string) => void;
}

export const ArticleDetail: React.FC<ArticleDetailProps> = ({
  article,
  allArticles,
  onBack,
  onSelectArticle,
}) => {
  const [copiedLink, setCopiedLink] = useState(false);

  // Computed public URL
  const publicUrl = `${window.location.origin}${article.slug}`;

  useEffect(() => {
    // Scroll to top when article changes
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [article.id]);

  // Handle Copy Link / Share
  const handleCopyLink = () => {
    navigator.clipboard.writeText(publicUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  // Calculate Related Articles based on Category or Tags
  const relatedArticles = allArticles
    .filter((a) => a.id !== article.id)
    .filter(
      (a) =>
        a.category === article.category ||
        a.tags.some((t) => article.tags.includes(t))
    )
    .slice(0, 3);

  // Fallback if not enough matching category articles
  const finalRelated =
    relatedArticles.length >= 3
      ? relatedArticles
      : [
          ...relatedArticles,
          ...allArticles.filter(
            (a) => a.id !== article.id && !relatedArticles.some((r) => r.id === a.id)
          ),
        ].slice(0, 3);

  // Articles for "YOU MIGHT BE INTERESTED"
  const interestedArticles = allArticles
    .filter((a) => a.id !== article.id && !finalRelated.some((r) => r.id === a.id))
    .slice(0, 3);
  const finalInterested =
    interestedArticles.length >= 3
      ? interestedArticles
      : allArticles.filter((a) => a.id !== article.id).slice(0, 3);

  const getFirstSevenWords = (text: string) => {
    if (!text) return '';
    const words = text.trim().split(/\s+/);
    if (words.length <= 7) return text;
    return words.slice(0, 7).join(' ') + '...';
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-6">
      {/* Top Navigation */}
      <div className="flex items-center justify-between gap-3 mb-6 pb-4 border-b border-neutral-200">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-sm font-bold text-neutral-700 hover:text-red-600 transition-colors w-fit"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Feed</span>
        </button>
      </div>

      {/* Main Article Structure */}
      <article className="space-y-6">
        {/* Category & Title */}
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <span className="px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-red-100 text-red-600 border border-red-200 whitespace-nowrap shrink-0">
              {article.category}
            </span>
            {article.isBreaking && (
              <span className="px-2.5 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-red-600 text-white animate-pulse whitespace-nowrap shrink-0">
                TOP NEWS
              </span>
            )}
            {article.isTrending && (
              <span className="px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-amber-500 text-white inline-flex items-center gap-1 whitespace-nowrap shrink-0">
                <Flame className="w-3 h-3 shrink-0" /> Trending
              </span>
            )}
          </div>

          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-neutral-900 leading-tight mb-4">
            {article.title}
          </h1>

          {/* Article Subtitle Callout matching reference design */}
          <div className="border-l-[4px] border-emerald-600 bg-emerald-50/80 text-emerald-950 p-4 sm:p-5 rounded-r-xl font-medium text-sm sm:text-base leading-relaxed mb-6 shadow-xs">
            {article.subtitle}
          </div>

          {/* Author Card & Engagement Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-neutral-50 border border-neutral-200">
            <div className="flex items-center gap-3">
              <img
                src={article.author.avatar}
                alt={article.author.name}
                referrerPolicy="no-referrer"
                className="w-11 h-11 rounded-full object-cover border-2 border-red-500"
              />
              <div>
                <p className="font-extrabold text-sm text-neutral-900 flex items-center gap-1">
                  By {article.author.name}
                  <ShieldCheck className="w-4 h-4 text-emerald-500" />
                </p>
                <p className="text-xs text-neutral-500 font-medium">
                  {formatPublishedDate(article.publishedAt)}
                </p>
              </div>
            </div>

            {/* Interactive Actions */}
            <div className="flex items-center gap-2 flex-wrap">
              <a
                href="https://whatsapp.com/channel/0029Vb64nfN0QeambIYt5Y3W"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition-all"
              >
                <svg className="w-4 h-4 fill-current shrink-0" viewBox="0 0 24 24">
                  <path d="M12.012 2c-5.508 0-9.989 4.478-9.99 9.984 0 1.763.459 3.483 1.332 5.001l-1.417 5.178 5.297-1.389c1.462.798 3.109 1.218 4.775 1.219h.004c5.507 0 9.988-4.479 9.989-9.985 0-2.669-1.038-5.176-2.925-7.062s-4.394-2.946-7.065-2.946zm5.827 14.129c-.244.688-1.229 1.261-1.696 1.328-.468.067-.935.152-3.125-.719-2.617-1.042-4.298-3.708-4.428-3.882-.13-.173-1.058-1.408-1.058-2.688 0-1.28.672-1.908.911-2.167.239-.258.521-.325.695-.325.173 0 .347.002.499.009.16.008.373-.061.583.443.217.521.738 1.8.803 1.93.065.13.109.282.022.456-.087.173-.13.282-.26.434-.13.152-.273.34-.391.456-.13.13-.266.271-.115.531.152.26.674 1.111 1.446 1.799.993.886 1.83 1.161 2.091 1.291.26.13.412.109.564-.065.152-.173.651-.76 0.825-.998.173-.238.347-.195.586-.108.239.087 1.52.716 1.78.846.26.13.434.195.499.303.065.108.065.629-.179 1.317z"/>
                </svg>
                <span>WhatsApp Channel</span>
              </a>

              <button
                onClick={handleCopyLink}
                className="p-2 rounded-xl bg-white text-neutral-700 border border-neutral-200 hover:bg-neutral-100 transition-all flex items-center gap-1.5 text-xs font-bold"
                title="Share article link"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>{copiedLink ? 'Copied Link' : 'Share'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Hero Article Image */}
        <div className="rounded-2xl overflow-hidden bg-neutral-100 border border-neutral-200 shadow-xs">
          <img
            src={article.imageUrl}
            alt={article.title}
            referrerPolicy="no-referrer"
            className="w-full max-h-[460px] object-cover"
          />
          {article.imageCaption && (
            <p className="p-3 text-xs text-neutral-500 bg-neutral-50 border-t border-neutral-200 italic">
              📷 {article.imageCaption}
            </p>
          )}
        </div>

        {/* Main Article Body Text */}
        <div className="prose max-w-none text-neutral-800 text-base leading-relaxed space-y-4">
          {article.content.split('\n\n').map((paragraph, idx) => {
            if (paragraph.startsWith('### ')) {
              return (
                <h3
                  key={idx}
                  className="text-xl font-bold text-neutral-900 pt-4 pb-1 border-b border-neutral-200"
                >
                  {paragraph.replace('### ', '')}
                </h3>
              );
            }
            if (paragraph.startsWith('> ')) {
              return (
                <blockquote
                  key={idx}
                  className="p-4 my-4 border-l-4 border-red-500 bg-red-50/50 text-neutral-900 font-medium rounded-r-xl italic"
                >
                  {paragraph.replace('> ', '')}
                </blockquote>
              );
            }
            return (
              <p key={idx} className="leading-relaxed">
                {paragraph}
              </p>
            );
          })}
        </div>

        {/* Article Tags */}
        {article.tags && article.tags.length > 0 && (
          <div className="pt-6 border-t border-neutral-200 flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-neutral-500 mr-2">
              TOPICS:
            </span>
            {article.tags.map((tag) => (
              <span
                key={tag}
                className="px-3 py-1 rounded-full text-xs font-medium bg-neutral-100 text-neutral-700 hover:bg-red-50 cursor-pointer transition-colors whitespace-nowrap shrink-0"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}

        {/* RELATED NEWS SECTION */}
        <section className="pt-10 border-t-2 border-neutral-200">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2">
              <div className="w-3 h-6 bg-red-600 rounded-sm" />
              <h2 className="text-xl font-extrabold text-neutral-900 tracking-tight uppercase">
                Related News & Articles
              </h2>
            </div>
            <span className="text-xs text-neutral-500 font-semibold">
              More from {article.category}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {finalRelated.map((rel) => (
              <ArticleCard
                key={rel.id}
                article={rel}
                onSelectArticle={onSelectArticle}
              />
            ))}
          </div>
        </section>

        {/* YOU MIGHT BE INTERESTED SECTION */}
        {finalInterested.length > 0 && (
          <section className="mt-8 p-5 bg-neutral-50 border border-neutral-200 rounded-2xl shadow-xs">
            <div className="text-xs font-extrabold uppercase tracking-wider text-red-600 mb-3 pb-2 border-b border-neutral-200">
              YOU MIGHT BE INTERESTED
            </div>
            <div className="space-y-3">
              {finalInterested.map((relItem, relIdx) => (
                <div
                  key={relItem.id}
                  onClick={() => onSelectArticle(relItem)}
                  className={`group cursor-pointer ${
                    relIdx < finalInterested.length - 1
                      ? 'pb-3 border-b border-dashed border-neutral-200'
                      : ''
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <h4 className="font-bold text-sm sm:text-base text-neutral-900 group-hover:text-red-600 leading-snug transition-colors flex-1 line-clamp-3">
                      {relItem.title}
                    </h4>
                    <span className="text-xs text-neutral-500 font-medium whitespace-nowrap shrink-0">
                      {formatPublishedDate(relItem.publishedAt)}
                    </span>
                  </div>
                  {relItem.subtitle && (
                    <p className="text-xs text-neutral-500 font-medium mt-1 line-clamp-2 leading-relaxed">
                      {relItem.subtitle}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}
      </article>
    </div>
  );
};
