import React, { useState, useEffect } from 'react';
import { Share2, ChevronRight } from 'lucide-react';
import { Article } from '../types';
import { ArticleCard } from './ArticleCard';
import { ArticleMedia } from './ArticleMedia';
import { ArticleContent } from './ArticleContent';
import { formatPublishedDate } from '../utils/date';
import { mediaAltText, resolveImageCaption } from '../utils/mediaTitle';
import { ArticleByline } from './ArticleByline';
import { useArticleReadTracking } from '../hooks/useArticleReadTracking';
import { selectTopNews } from '../utils/topNews';
import { useArticleViewTracking } from '../hooks/useArticleViewTracking';
import { categoryPath } from '../utils/categoryPath';
import { authorPath, buildAuthorBio } from '../utils/authorPath';
import { buildAuthorFromName } from '../utils/author';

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
  onSelectCategory?: (category: string) => void;
  onSelectAuthor?: (authorName: string) => void;
  onSelectArticle: (article: Article) => void;
  onLikeArticle?: (id: string) => void;
  onAddComment?: (id: string, author: string, text: string) => void;
  onViewRecorded?: (articleId: string, views: number) => void;
}

export const ArticleDetail: React.FC<ArticleDetailProps> = ({
  article,
  allArticles,
  onBack,
  onSelectCategory,
  onSelectAuthor,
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
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [article.id]);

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
    .slice(0, 5);
  const topNewsIds = new Set(selectTopNews(allArticles).map((item) => item.id));

  const authorName = String(article.author?.name || '').trim() || 'GenZ TV Editorial';
  const authorObj = article.author?.name ? article.author : buildAuthorFromName(authorName);
  const authorAvatar = authorObj.avatar || buildAuthorFromName(authorName).avatar;
  const authorRole = authorObj.role || 'Staff Writer';
  const authorCount = allArticles.filter(
    (a) => (a.author?.name || '').trim().toLowerCase() === authorName.toLowerCase()
  ).length;
  const catHref = categoryPath(article.category);
  const authHref = authorPath(authorName);

  return (
    <div className="py-2 px-1 sm:px-4 lg:px-8 xl:px-14">
      {/* Breadcrumb Navigation: Home / Category / Article */}
      <nav
        aria-label="Breadcrumb"
        className="flex items-center flex-wrap gap-1.5 text-xs sm:text-sm text-[#787e86] mb-6 pb-4 border-b border-[#e3dfd6]"
      >
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onBack();
          }}
          className="font-medium text-[#5f656d] hover:text-[#b91c1c] transition-colors whitespace-nowrap"
        >
          Home
        </a>
        <span aria-hidden="true" className="text-[#b8b3a8]">/</span>
        <a
          href={catHref}
          onClick={(e) => {
            e.preventDefault();
            if (onSelectCategory) onSelectCategory(article.category);
            else onBack();
          }}
          className="font-medium text-[#5f656d] hover:text-[#b91c1c] transition-colors whitespace-nowrap"
        >
          {article.category}
        </a>
        <span aria-hidden="true" className="text-[#b8b3a8]">/</span>
        <span
          aria-current="page"
          className="font-medium text-[#2f3338] truncate max-w-[240px] sm:max-w-[460px] md:max-w-[600px]"
          title={article.title}
        >
          {article.title}
        </span>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px] gap-8 lg:gap-10 items-start">
        <article className="min-w-0 space-y-6">
          {hasHero && portraitHero ? (
            <div className="flex flex-col md:grid md:grid-cols-[minmax(15rem,40%)_minmax(0,1fr)] gap-4 md:gap-6 md:items-start">
              <figure className="order-2 md:order-1 mx-auto w-fit max-w-full rounded-xl overflow-hidden bg-[#fcfbf8] border border-[#e3dfd6] min-w-0">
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
                  <figcaption className="p-2.5 sm:p-3 text-[11px] sm:text-xs text-[#656b73] bg-[#fcfbf8] border-t border-[#e3dfd6] italic text-center break-words">
                    Photo: {heroCaption}
                  </figcaption>
                ) : null}
              </figure>
              <div className="order-1 md:order-2 min-w-0">
                <h1 className="font-news text-2xl sm:text-3xl lg:text-[38px] font-semibold tracking-[-0.015em] text-[#2f3338] leading-[1.18] mb-3 sm:mb-4 break-words">
                  {article.title}
                </h1>
                {article.subtitle ? (
                  <p className="bg-[#fcfbf8] border border-[#e3dfd6] text-[#4e545c] p-4 sm:p-5 rounded-xl text-sm sm:text-[17px] leading-relaxed mb-4">
                    {article.subtitle}
                  </p>
                ) : null}
                <ArticleByline
                  article={article}
                  showTime
                  onSelectAuthor={onSelectAuthor}
                  className="text-sm leading-relaxed break-words"
                />
              </div>
            </div>
          ) : (
            <>
              <div>
                <h1 className="font-news text-2xl sm:text-[40px] font-semibold tracking-[-0.015em] text-[#2f3338] leading-[1.18] mb-4">
                  {article.title}
                </h1>
                {article.subtitle ? (
                  <p className="bg-[#fcfbf8] border border-[#e3dfd6] text-[#4e545c] p-4 sm:p-5 rounded-xl text-sm sm:text-[17px] leading-relaxed mb-4">
                    {article.subtitle}
                  </p>
                ) : null}
                <ArticleByline
                  article={article}
                  showTime
                  onSelectAuthor={onSelectAuthor}
                  className="text-sm leading-relaxed"
                />
              </div>
              {hasHero ? (
                <figure className="rounded-xl overflow-hidden bg-[#fcfbf8] border border-[#e3dfd6] w-fit max-w-full mx-auto">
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
                    <figcaption className="p-3 text-xs text-[#656b73] bg-[#fcfbf8] border-t border-[#e3dfd6] italic text-center">
                      Photo: {heroCaption}
                    </figcaption>
                  ) : null}
                </figure>
              ) : null}
            </>
          )}

          {/* Main Article Body Text */}
          <ArticleContent content={article.content} />

          {/* Topics Metadata (quiet unboxed typography) */}
          {article.tags && article.tags.length > 0 && (
            <div className="pt-4 border-t border-[#e3dfd6] flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#656b73]">
              <span className="font-semibold text-[#464b52]">Topics:</span>
              {article.tags.slice(0, 4).map((tag, i) => (
                <React.Fragment key={tag}>
                  {i > 0 && <span aria-hidden="true" className="text-[#c5c0b5]">·</span>}
                  <span>{tag.replace(/^#/, '')}</span>
                </React.Fragment>
              ))}
            </div>
          )}

          {/* Share Controls */}
          <div className="flex items-center justify-between gap-3 flex-wrap pt-1">
            <a
              href="https://whatsapp.com/channel/0029Vb64nfN0QeambIYt5Y3W"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-[#1f9d55] hover:bg-[#198547] text-white transition-colors"
            >
              <svg className="w-4 h-4 fill-current shrink-0" viewBox="0 0 24 24">
                <path d="M12.012 2c-5.508 0-9.989 4.478-9.99 9.984 0 1.763.459 3.483 1.332 5.001l-1.417 5.178 5.297-1.389c1.462.798 3.109 1.218 4.775 1.219h.004c5.507 0 9.988-4.479 9.989-9.985 0-2.669-1.038-5.176-2.925-7.062s-4.394-2.946-7.065-2.946zm5.827 14.129c-.244.688-1.229 1.261-1.696 1.328-.468.067-.935.152-3.125-.719-2.617-1.042-4.298-3.708-4.428-3.882-.13-.173-1.058-1.408-1.058-2.688 0-1.28.672-1.908.911-2.167.239-.258.521-.325.695-.325.173 0 .347.002.499.009.16.008.373-.061.583.443.217.521.738 1.8.803 1.93.065.13.109.282.022.456-.087.173-.13.282-.26.434-.13.152-.273.34-.391.456-.13.13-.266.271-.115.531.152.26.674 1.111 1.446 1.799.993.886 1.83 1.161 2.091 1.291.26.13.412.109.564-.065.152-.173.651-.76 0.825-.998.173-.238.347-.195.586-.108.239.087 1.52.716 1.78.846.26.13.434.195.499.303.065.108.065.629-.179 1.317z" />
              </svg>
              <span>Follow on WhatsApp</span>
            </a>

            <button
              onClick={handleCopyLink}
              className="px-4 py-2 rounded-lg bg-[#fcfbf8] text-[#464b52] border border-[#e3dfd6] hover:bg-[#efece5] transition-colors flex items-center gap-1.5 text-xs font-medium ml-auto"
              title="Copy article link"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>{copiedLink ? 'Link copied' : 'Share article'}</span>
            </button>
          </div>

          {/* Dedicated Publisher / Author Attribution Box (AdSense & E-E-A-T) */}
          <section
            aria-label="About the author"
            className="mt-6 p-5 bg-[#fcfbf8] border border-[#e3dfd6] rounded-2xl flex flex-col sm:flex-row items-start gap-4"
          >
            <img
              src={authorAvatar}
              alt={authorName}
              className="w-14 h-14 rounded-full object-cover border border-[#e3dfd6] shrink-0 bg-[#edeae2]"
              referrerPolicy="no-referrer"
            />
            <div className="min-w-0 flex-1 space-y-1.5">
              <p className="text-[11px] font-medium text-[#787e86]">
                Published by · {authorRole}
              </p>
              <a
                href={authHref}
                onClick={(e) => {
                  e.preventDefault();
                  onSelectAuthor?.(authorName);
                }}
                className="font-news text-lg font-semibold text-[#2f3338] hover:text-[#b91c1c] transition-colors inline-block"
              >
                {authorName}
              </a>
              <p className="text-xs sm:text-sm text-[#5f656d] leading-relaxed">
                {buildAuthorBio(authorName, authorRole, [article.category])}
              </p>
              <a
                href={authHref}
                onClick={(e) => {
                  e.preventDefault();
                  onSelectAuthor?.(authorName);
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#b91c1c] hover:text-[#991b1b] pt-1 transition-colors"
              >
                <span>
                  View all {authorCount > 0 ? `${authorCount} ` : ''}articles by {authorName}
                </span>
                <ChevronRight className="w-3.5 h-3.5" />
              </a>
            </div>
          </section>
        </article>

        {finalInterested.length > 0 && (
          <aside className="min-w-0 lg:sticky lg:top-24">
            <section className="p-5 bg-[#fcfbf8] border border-[#e3dfd6] rounded-2xl">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#b91c1c] mb-3 pb-2 border-b border-[#e3dfd6]">
                You might also read
              </div>
              <div className="space-y-3">
                {finalInterested.map((relItem, relIdx) => (
                  <div
                    key={relItem.id}
                    onClick={() => onSelectArticle(relItem)}
                    className={`group cursor-pointer ${
                      relIdx < finalInterested.length - 1
                        ? 'pb-3 border-b border-dotted border-[#d6d1c6]'
                        : ''
                    }`}
                  >
                    <h4 className="font-news font-semibold text-[15px] text-[#2f3338] group-hover:text-[#b91c1c] leading-snug transition-colors line-clamp-3">
                      {relItem.title}
                    </h4>
                    <span className="mt-1 block text-xs text-[#787e86] font-normal">
                      {formatPublishedDate(relItem.publishedAt)}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </aside>
        )}
      </div>

      {/* RELATED NEWS SECTION */}
      {finalRelated.length > 0 && (
        <section className="pt-10 mt-8 border-t border-[#e3dfd6]">
          <div className="flex items-center justify-between gap-3 mb-6">
            <h2 className="font-news text-xl sm:text-2xl font-semibold text-[#2f3338] tracking-tight">
              Related Stories
            </h2>
            <a
              href={catHref}
              onClick={(e) => {
                e.preventDefault();
                if (onSelectCategory) onSelectCategory(article.category);
                else onBack();
              }}
              className="text-xs text-[#b91c1c] hover:text-[#991b1b] font-semibold shrink-0 transition-colors"
            >
              More from {article.category}
            </a>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {finalRelated.map((rel) => (
              <ArticleCard
                key={rel.id}
                article={rel}
                showTopNews={topNewsIds.has(rel.id)}
                onSelectArticle={onSelectArticle}
                onSelectAuthor={onSelectAuthor}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
