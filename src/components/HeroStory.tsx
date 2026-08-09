import React from 'react';
import { Eye, Clock, ArrowRight, Share2, Sparkles, CheckCircle2 } from 'lucide-react';
import { Article } from '../types';

interface HeroStoryProps {
  article: Article;
  onSelectArticle: (article: Article) => void;
}

export const HeroStory: React.FC<HeroStoryProps> = ({ article, onSelectArticle }) => {
  return (
    <div className="relative group rounded-2xl overflow-hidden bg-neutral-900 text-white shadow-xl border border-neutral-800 hover:border-neutral-700 transition-all">
      <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[380px]">
        {/* Left Column: Image with gradient overlay */}
        <div className="lg:col-span-7 relative overflow-hidden min-h-[260px] lg:min-h-full">
          <img
            src={article.imageUrl}
            alt={article.title}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-neutral-950 via-neutral-950/40 to-transparent lg:bg-gradient-to-r lg:from-transparent lg:via-neutral-950/60 lg:to-neutral-950" />

          {/* Badge Overlays */}
          <div className="absolute top-4 left-4 flex flex-wrap gap-2">
            {article.isBreaking && (
              <span className="px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-red-600 text-white shadow-lg animate-pulse">
                ⚡ BREAKING NEWS
              </span>
            )}
            <span className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-black/60 backdrop-blur-md text-amber-300 border border-amber-400/30">
              {article.category}
            </span>
          </div>

          {/* Auto Generated Slug Pill on Image */}
          <div className="absolute bottom-4 left-4 bg-black/70 backdrop-blur-md px-3 py-1 rounded-lg border border-white/20 text-xs font-mono text-emerald-400 flex items-center gap-1.5 shadow-md">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>Link: {article.slug}</span>
          </div>
        </div>

        {/* Right Column: Title, Subtitle, Author, Action */}
        <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between bg-neutral-900/90 backdrop-blur-sm">
          <div>
            <div className="flex items-center gap-3 text-xs text-neutral-400 mb-3">
              <span className="flex items-center gap-1 text-neutral-300 font-medium">
                <Clock className="w-3.5 h-3.5 text-red-500" />
                {article.publishedAt}
              </span>
              <span>•</span>
              <span className="flex items-center gap-1 text-neutral-300">
                <Eye className="w-3.5 h-3.5 text-emerald-400" />
                {article.views.toLocaleString()} views
              </span>
            </div>

            <h1
              onClick={() => onSelectArticle(article)}
              className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white hover:text-red-400 cursor-pointer transition-colors leading-tight mb-3"
            >
              {article.title}
            </h1>

            <p className="text-neutral-300 text-sm line-clamp-3 leading-relaxed mb-6">
              {article.subtitle}
            </p>

            {/* Takeaways Bullets */}
            {article.summaryBullets && article.summaryBullets.length > 0 && (
              <div className="mb-6 bg-neutral-800/80 p-3.5 rounded-xl border border-neutral-700/60">
                <p className="text-[11px] font-bold text-amber-400 uppercase tracking-wider mb-2 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Key Highlights
                </p>
                <ul className="space-y-1.5 text-xs text-neutral-300">
                  {article.summaryBullets.slice(0, 2).map((bullet, idx) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <span className="text-red-500 font-bold">•</span>
                      <span className="line-clamp-1">{bullet}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Author & Action */}
          <div className="pt-4 border-t border-neutral-800 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <img
                src={article.author.avatar}
                alt={article.author.name}
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded-full object-cover border border-neutral-700"
              />
              <div>
                <p className="text-xs font-bold text-white leading-tight">
                  {article.author.name}
                </p>
                <p className="text-[10px] text-neutral-400">{article.author.role}</p>
              </div>
            </div>

            <button
              onClick={() => onSelectArticle(article)}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs shadow-lg shadow-red-600/30 transition-all hover:translate-x-0.5"
            >
              <span>Read Article</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
