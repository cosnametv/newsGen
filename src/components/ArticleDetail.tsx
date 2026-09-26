import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Share2,
} from 'lucide-react';
import { Article } from '../types';
import { ArticleCard } from './ArticleCard';
import { ArticleMedia } from './ArticleMedia';
import { ArticleContent } from './ArticleContent';
import { formatPublishedDate } from '../utils/date';
import { mediaAltText, resolveImageCaption } from '../utils/mediaTitle';
import { ArticleByline } from './ArticleByline';
import { AdsterraNative, AdsterraRail, AdsterraStrip } from './AdSlot';
import { useArticleReadTracking } from '../hooks/useArticleReadTracking';
import { useArticleViewTracking } from '../hooks/useArticleViewTracking';

function usePortraitMedia(imageUrl?: string, videoUrl?: string): boolean {
  const [portrait, setPortrait] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setPortrait(false);

    const apply = (width: number, height: number) => {
      if (cancelled || !width || !height) return;
      setPortrait(height / width >= 1.15);
    };

    if (imageUrl) {
      const img = new Image();
      img.onload = () => apply(img.naturalWidth, img.naturalHeight);
      img.src = imageUrl;
      return () => {
        cancelled = true;
      };
    }

    if (videoUrl) {
      const video = document.createElement('video');
      video.preload = 'metadata';
      video.onloadedmetadata = () => apply(video.videoWidth, video.videoHeight);
      video.src = videoUrl;
      return () => {
        cancelled = true;
        video.removeAttribute('src');
        video.load();
      };
    }

    return () => {
      cancelled = true;
    };
  }, [imageUrl, videoUrl]);

  return portrait;
}

interface ArticleDetailProps {
  article: Article;
  allArticles: Article[];
  onBack: () => void;
  onSelectArticle: (article: Article) => void;
  onLikeArticle?: (id: string) => void;
  onAddComment?: (id: string, author: string, text: string) => void;
  onViewRecorded?: (articleId: string, views: number) => void;
}

export const ArticleDetail: React.FC<ArticleDetailProps> = ({
  article,
  allArticles,
  onBack,
  onSelectArticle,
  onViewRecorded,
}) => {
  const [copiedLink, setCopiedLink] = useState(false);
  useArticleReadTracking(article.id);
  useArticleViewTracking(article.id, (views) =>
    onViewRecorded?.(article.id, views)
  );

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

  // Related: same category only. Interested: other categories (never overlap).
  const others = allArticles.filter((a) => a.id !== article.id);
  const categoryKey = article.category.toLowerCase();
  const heroCaption = resolveImageCaption(article.imageCaption, article.title);
  const hasHero = Boolean(article.imageUrl || article.videoUrl);
  const portraitHero = usePortraitMedia(article.imageUrl, article.videoUrl);

  const finalRelated = others
    .filter((a) => a.category.toLowerCase() === categoryKey)
    .slice(0, 3);
  const relatedIds = new Set(finalRelated.map((a) => a.id));

  const finalInterested = others
    .filter((a) => !relatedIds.has(a.id))
    .slice(0, 3);

  return (
    <div className="py-2 px-3 sm:px-6 lg:px-10 xl:px-16">
      <div className="flex items-center justify-between gap-3 mb-6 pb-4 border-b border-neutral-200">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-sm font-bold text-neutral-700 hover:text-red-600 transition-colors w-fit"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Feed</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_160px] gap-6 lg:gap-8 items-start">
        <article className="min-w-0 space-y-6">
        {hasHero && portraitHero ? (
          <div className="flex flex-col md:grid md:grid-cols-[minmax(15rem,40%)_minmax(0,1fr)] gap-4 md:gap-5 md:items-start">
            <figure className="order-2 md:order-1 mx-auto w-fit max-w-full rounded-2xl overflow-hidden bg-neutral-50 border border-neutral-200 shadow-xs min-w-0">
              <ArticleMedia
                imageUrl={article.imageUrl}
                videoUrl={article.videoUrl}
                alt={mediaAltText(heroCaption || article.imageCaption, article.title)}
                className="w-full"
                fit="rail"
                playback="player"
                controls={Boolean(article.videoUrl)}
                loading="eager"
              />
              {heroCaption ? (
                <figcaption className="p-2 sm:p-3 text-[10px] sm:text-xs text-neutral-500 bg-neutral-50 border-t border-neutral-200 italic text-center break-words">
                  Photo: {heroCaption}
                </figcaption>
              ) : null}
            </figure>
            <div className="order-1 md:order-2 min-w-0">
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-neutral-900 leading-tight mb-3 sm:mb-4 break-words">
                {article.title}
              </h1>
              {article.subtitle ? (
                <div className="border-l-[4px] border-red-600 bg-neutral-50 text-neutral-700 p-3.5 sm:p-5 rounded-r-xl font-medium text-sm sm:text-base leading-relaxed mb-3 sm:mb-4">
                  {article.subtitle}
                </div>
              ) : null}
              <ArticleByline
                article={article}
                showTime
                className="text-sm sm:text-[15px] leading-relaxed break-words"
              />
            </div>
          </div>
        ) : (
          <>
            <div>
              <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-neutral-900 leading-tight mb-4">
                {article.title}
              </h1>
              {article.subtitle ? (
                <div className="border-l-[4px] border-red-600 bg-neutral-50 text-neutral-700 p-4 sm:p-5 rounded-r-xl font-medium text-sm sm:text-base leading-relaxed mb-4">
                  {article.subtitle}
                </div>
              ) : null}
              <ArticleByline
                article={article}
                showTime
                className="text-sm sm:text-[15px] leading-relaxed"
              />
            </div>
            {hasHero ? (
              <figure className="rounded-2xl overflow-hidden bg-neutral-50 border border-neutral-200 shadow-xs w-fit max-w-full mx-auto">
                <ArticleMedia
                  imageUrl={article.imageUrl}
                  videoUrl={article.videoUrl}
                  alt={mediaAltText(heroCaption || article.imageCaption, article.title)}
                  className="w-full"
                  fit="contain"
                  playback="player"
                  controls={Boolean(article.videoUrl)}
                  loading="eager"
                />
                {heroCaption ? (
                  <figcaption className="p-3 text-xs text-neutral-500 bg-neutral-50 border-t border-neutral-200 italic text-center">
                    Photo: {heroCaption}
                  </figcaption>
                ) : null}
              </figure>
            ) : null}
          </>
        )}

        {/* Main Article Body Text */}
        <ArticleContent
          content={article.content}
          midSlot={<AdsterraNative />}
        />

        {/* Article Tags */}
        {article.tags && article.tags.length > 0 && (
          <div className="pt-6 border-t border-neutral-200 flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-neutral-500 mr-2">
              TOPICS:
            </span>
            {article.tags.slice(0, 4).map((tag) => (
              <span
                key={tag}
                className="px-3 py-1 rounded-full text-xs font-medium bg-neutral-100 text-neutral-700 hover:bg-red-50 cursor-pointer transition-colors whitespace-nowrap shrink-0"
              >
                {tag.replace(/^#/, '')}
              </span>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between gap-3 flex-wrap">
          <a
            href="https://whatsapp.com/channel/0029Vb64nfN0QeambIYt5Y3W"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-extrabold bg-[#25D366] hover:bg-[#1ebe57] text-white shadow-sm transition-all"
          >
            <svg className="w-4 h-4 fill-current shrink-0" viewBox="0 0 24 24">
              <path d="M12.012 2c-5.508 0-9.989 4.478-9.99 9.984 0 1.763.459 3.483 1.332 5.001l-1.417 5.178 5.297-1.389c1.462.798 3.109 1.218 4.775 1.219h.004c5.507 0 9.988-4.479 9.989-9.985 0-2.669-1.038-5.176-2.925-7.062s-4.394-2.946-7.065-2.946zm5.827 14.129c-.244.688-1.229 1.261-1.696 1.328-.468.067-.935.152-3.125-.719-2.617-1.042-4.298-3.708-4.428-3.882-.13-.173-1.058-1.408-1.058-2.688 0-1.28.672-1.908.911-2.167.239-.258.521-.325.695-.325.173 0 .347.002.499.009.16.008.373-.061.583.443.217.521.738 1.8.803 1.93.065.13.109.282.022.456-.087.173-.13.282-.26.434-.13.152-.273.34-.391.456-.13.13-.266.271-.115.531.152.26.674 1.111 1.446 1.799.993.886 1.83 1.161 2.091 1.291.26.13.412.109.564-.065.152-.173.651-.76 0.825-.998.173-.238.347-.195.586-.108.239.087 1.52.716 1.78.846.26.13.434.195.499.303.065.108.065.629-.179 1.317z"/>
            </svg>
            <span>WhatsApp Channel</span>
          </a>

          <button
            onClick={handleCopyLink}
            className="p-2 rounded-xl bg-white text-neutral-700 border border-neutral-200 hover:bg-neutral-100 transition-all flex items-center gap-1.5 text-xs font-bold ml-auto"
            title="Share article link"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>{copiedLink ? 'Copied Link' : 'Share this article'}</span>
          </button>
        </div>
        </article>

        <aside className="hidden lg:flex justify-center lg:sticky lg:top-24 pt-1">
          <AdsterraRail />
        </aside>
      </div>

        {/* RELATED NEWS SECTION */}
        {finalRelated.length > 0 && (
          <section className="pt-10 border-t-2 border-neutral-200">
            <div className="flex items-center justify-between gap-3 mb-6">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-1 h-5 bg-red-600 rounded-full shrink-0" />
                <h2 className="text-sm sm:text-base md:text-lg font-extrabold text-neutral-900 tracking-tight uppercase leading-tight">
                  Related News & Articles
                </h2>
              </div>
              <span className="text-[10px] sm:text-xs text-neutral-500 font-semibold shrink-0 text-right">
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
        )}

        <div className="mt-8">
          <AdsterraStrip />
        </div>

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
    </div>
  );
};
