import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Clock,
  Eye,
  ThumbsUp,
  Share2,
  Copy,
  Check,
  Volume2,
  VolumeX,
  Sparkles,
  MessageSquare,
  Bookmark,
  Send,
  Flame,
  ChevronRight,
  ExternalLink,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react';
import { Article, Comment } from '../types';
import { ArticleCard } from './ArticleCard';

interface ArticleDetailProps {
  article: Article;
  allArticles: Article[];
  onBack: () => void;
  onSelectArticle: (article: Article) => void;
  onLikeArticle: (id: string) => void;
  onAddComment: (id: string, author: string, text: string) => void;
}

export const ArticleDetail: React.FC<ArticleDetailProps> = ({
  article,
  allArticles,
  onBack,
  onSelectArticle,
  onLikeArticle,
  onAddComment,
}) => {
  const [copiedLink, setCopiedLink] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [commentAuthor, setCommentAuthor] = useState('');
  const [likesCount, setLikesCount] = useState(article.likes);
  const [hasLiked, setHasLiked] = useState(false);
  const [showAiSummary, setShowAiSummary] = useState(true);

  // Computed public URL
  const publicUrl = `${window.location.origin}${article.slug}`;

  useEffect(() => {
    setLikesCount(article.likes);
    setHasLiked(false);
    // Scroll to top when article changes
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [article.id]);

  // Handle Copy Link
  const handleCopyLink = () => {
    navigator.clipboard.writeText(publicUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  // Handle Text-to-Speech (Read Aloud)
  const handleToggleSpeech = () => {
    if (!('speechSynthesis' in window)) {
      alert('Speech synthesis is not supported in this browser.');
      return;
    }

    if (isPlayingAudio) {
      window.speechSynthesis.cancel();
      setIsPlayingAudio(false);
    } else {
      const textToRead = `${article.title}. ${article.subtitle}. ${article.content
        .replace(/#/g, '')
        .replace(/>/g, '')}`;
      const utterance = new SpeechSynthesisUtterance(textToRead);
      utterance.rate = 1.0;
      utterance.onend = () => setIsPlayingAudio(false);
      utterance.onerror = () => setIsPlayingAudio(false);
      window.speechSynthesis.speak(utterance);
      setIsPlayingAudio(true);
    }
  };

  // Clean up speech on unmount
  useEffect(() => {
    return () => {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Handle Like
  const handleLike = () => {
    if (hasLiked) return;
    setLikesCount((prev) => prev + 1);
    setHasLiked(true);
    onLikeArticle(article.id);
  };

  // Handle Submit Comment
  const handleSubmitComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    onAddComment(article.id, commentAuthor || 'GenZ Reader', commentText.trim());
    setCommentText('');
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

  return (
    <div className="max-w-4xl mx-auto px-4 py-6">
      {/* Top Navigation & Auto Link Display Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6 pb-4 border-b border-neutral-200 dark:border-neutral-800">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-sm font-bold text-neutral-700 dark:text-neutral-300 hover:text-red-600 dark:hover:text-red-400 transition-colors w-fit"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Feed</span>
        </button>

        {/* Auto Generated Link Bar */}
        <div className="flex items-center gap-2 bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-1.5 px-3 rounded-xl max-w-full sm:max-w-md">
          <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
          <span className="text-xs font-mono text-neutral-600 dark:text-neutral-300 truncate">
            {article.slug}
          </span>
          <button
            onClick={handleCopyLink}
            className="ml-auto flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 hover:opacity-90 transition-all shrink-0"
            title="Copy public link"
          >
            {copiedLink ? (
              <>
                <Check className="w-3 h-3 text-emerald-400" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3 h-3" />
                <span>Copy Link</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Main Article Structure */}
      <article className="space-y-6">
        {/* Category & Title */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <span className="px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-red-100 dark:bg-red-950/80 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-900">
              {article.category}
            </span>
            {article.isBreaking && (
              <span className="px-2.5 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-red-600 text-white animate-pulse">
                ⚡ BREAKING
              </span>
            )}
            {article.isTrending && (
              <span className="px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-amber-500 text-white flex items-center gap-1">
                <Flame className="w-3 h-3" /> Trending
              </span>
            )}
          </div>

          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-neutral-900 dark:text-white leading-tight mb-4">
            {article.title}
          </h1>

          <p className="text-base sm:text-lg text-neutral-600 dark:text-neutral-300 font-normal leading-relaxed mb-6">
            {article.subtitle}
          </p>

          {/* Author Card & Engagement Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-neutral-50 dark:bg-neutral-900/80 border border-neutral-200 dark:border-neutral-800">
            <div className="flex items-center gap-3">
              <img
                src={article.author.avatar}
                alt={article.author.name}
                referrerPolicy="no-referrer"
                className="w-11 h-11 rounded-full object-cover border-2 border-red-500"
              />
              <div>
                <p className="font-extrabold text-sm text-neutral-900 dark:text-white flex items-center gap-1">
                  {article.author.name}
                  <ShieldCheck className="w-4 h-4 text-emerald-500" />
                </p>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  {article.author.role} • {article.publishedAt}
                </p>
              </div>
            </div>

            {/* Interactive Actions */}
            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={handleToggleSpeech}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                  isPlayingAudio
                    ? 'bg-amber-500 text-white border-amber-600 animate-pulse'
                    : 'bg-white dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-700'
                }`}
                title="Listen to audio read aloud"
              >
                {isPlayingAudio ? (
                  <>
                    <VolumeX className="w-3.5 h-3.5" /> Stop Audio
                  </>
                ) : (
                  <>
                    <Volume2 className="w-3.5 h-3.5 text-amber-500" /> Read Aloud
                  </>
                )}
              </button>

              <button
                onClick={handleLike}
                disabled={hasLiked}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                  hasLiked
                    ? 'bg-red-600 text-white border-red-600'
                    : 'bg-white dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-700'
                }`}
              >
                <ThumbsUp className={`w-3.5 h-3.5 ${hasLiked ? 'fill-white' : 'text-red-500'}`} />
                <span>{likesCount}</span>
              </button>

              <a
                href="#comments"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-700 transition-all"
              >
                <MessageSquare className="w-3.5 h-3.5 text-blue-500" />
                <span>{article.comments.length}</span>
              </a>

              <button
                onClick={handleCopyLink}
                className="p-2 rounded-xl bg-white dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-700 transition-all"
                title="Share article"
              >
                <Share2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Hero Article Image */}
        <div className="rounded-2xl overflow-hidden bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-md">
          <img
            src={article.imageUrl}
            alt={article.title}
            referrerPolicy="no-referrer"
            className="w-full max-h-[460px] object-cover"
          />
          {article.imageCaption && (
            <p className="p-3 text-xs text-neutral-500 dark:text-neutral-400 bg-neutral-100 dark:bg-neutral-950 border-t border-neutral-200 dark:border-neutral-800 italic">
              📷 {article.imageCaption}
            </p>
          )}
        </div>

        {/* AI Key Takeaways Box */}
        {article.summaryBullets && article.summaryBullets.length > 0 && (
          <div className="bg-gradient-to-br from-amber-500/10 via-rose-500/5 to-red-500/10 dark:from-amber-950/30 dark:to-red-950/30 border border-amber-500/30 rounded-2xl p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-500 animate-pulse" />
                <h3 className="font-extrabold text-sm uppercase tracking-wider text-neutral-900 dark:text-amber-200">
                  ⚡ 3-Bullet GenZ Summary
                </h3>
              </div>
              <button
                onClick={() => setShowAiSummary(!showAiSummary)}
                className="text-xs font-bold text-amber-600 dark:text-amber-400 hover:underline"
              >
                {showAiSummary ? 'Hide' : 'Show Summary'}
              </button>
            </div>

            {showAiSummary && (
              <ul className="space-y-2 text-sm text-neutral-800 dark:text-neutral-200">
                {article.summaryBullets.map((bullet, index) => (
                  <li key={index} className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                    <span className="leading-snug">{bullet}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* Main Article Body Text */}
        <div className="prose dark:prose-invert max-w-none text-neutral-800 dark:text-neutral-200 text-base leading-relaxed space-y-4">
          {article.content.split('\n\n').map((paragraph, idx) => {
            if (paragraph.startsWith('### ')) {
              return (
                <h3
                  key={idx}
                  className="text-xl font-bold text-neutral-900 dark:text-white pt-4 pb-1 border-b border-neutral-200 dark:border-neutral-800"
                >
                  {paragraph.replace('### ', '')}
                </h3>
              );
            }
            if (paragraph.startsWith('> ')) {
              return (
                <blockquote
                  key={idx}
                  className="p-4 my-4 border-l-4 border-red-500 bg-red-50/50 dark:bg-red-950/20 text-neutral-900 dark:text-neutral-100 font-medium rounded-r-xl italic"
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
        <div className="pt-6 border-t border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-neutral-500 dark:text-neutral-400 mr-2">
            TOPICS:
          </span>
          {article.tags.map((tag) => (
            <span
              key={tag}
              className="px-3 py-1 rounded-full text-xs font-medium bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-red-50 dark:hover:bg-neutral-700 cursor-pointer transition-colors"
            >
              #{tag}
            </span>
          ))}
        </div>

        {/* RELATED NEWS SECTION (Explicit requirement) */}
        <section className="pt-10 border-t-2 border-neutral-200 dark:border-neutral-800">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2">
              <div className="w-3 h-6 bg-red-600 rounded-sm" />
              <h2 className="text-xl font-extrabold text-neutral-900 dark:text-white tracking-tight uppercase">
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

        {/* COMMENTS SECTION */}
        <section id="comments" className="pt-10 border-t border-neutral-200 dark:border-neutral-800">
          <h2 className="text-xl font-extrabold text-neutral-900 dark:text-white mb-6 flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-red-500" />
            <span>Community Discussion ({article.comments.length})</span>
          </h2>

          {/* Add Comment Form */}
          <form
            onSubmit={handleSubmitComment}
            className="mb-8 p-4 rounded-2xl bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 space-y-3"
          >
            <input
              type="text"
              placeholder="Your handle or name (e.g. Nairobi_Dev)..."
              value={commentAuthor}
              onChange={(e) => setCommentAuthor(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500 text-neutral-900 dark:text-white"
            />
            <textarea
              rows={3}
              placeholder="Join the discussion... Share your thoughts on this news."
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              className="w-full p-3 text-xs bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500 text-neutral-900 dark:text-white resize-none"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={!commentText.trim()}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-bold text-xs shadow-md transition-all"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Post Comment</span>
              </button>
            </div>
          </form>

          {/* Comment List */}
          <div className="space-y-4">
            {article.comments.length === 0 ? (
              <p className="text-xs text-center text-neutral-500 py-6">
                Be the first to share your thoughts on this article!
              </p>
            ) : (
              article.comments.map((comment) => (
                <div
                  key={comment.id}
                  className="p-4 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-extrabold text-xs text-neutral-900 dark:text-white">
                      @{comment.author}
                    </span>
                    <span className="text-[10px] text-neutral-400">{comment.createdAt}</span>
                  </div>
                  <p className="text-xs text-neutral-700 dark:text-neutral-300 leading-relaxed">
                    {comment.text}
                  </p>
                </div>
              ))
            )}
          </div>
        </section>
      </article>
    </div>
  );
};
