import React, { useState } from 'react';
import {
  ShieldCheck,
  PlusCircle,
  Sparkles,
  FileText,
  Image as ImageIcon,
  Tag,
  Eye,
  Trash2,
  Edit,
  Copy,
  Check,
  Flame,
  Zap,
  ArrowRight,
  RefreshCw,
  Layout,
  Wand2,
  AlertCircle,
  Video,
} from 'lucide-react';
import { Article, CategoryType } from '../types';
import { generateSlug, generateRandomCode } from '../utils/slug';

interface AdminStudioProps {
  articles: Article[];
  onCreateArticle: (articleData: any) => void;
  onUpdateArticle: (id: string, articleData: any) => void;
  onDeleteArticle: (id: string) => void;
  onClose: () => void;
  onViewArticle: (article: Article) => void;
}

const CATEGORIES: CategoryType[] = [
  'Politics',
  'Tech & AI',
  'Business',
  'Entertainment',
  'Sports',
];

const PRESET_NEWS_IMAGES = [
  {
    label: 'AI & Future Tech',
    url: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&q=80&w=1200',
  },
  {
    label: 'Youth Innovation Lab',
    url: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&q=80&w=1200',
  },
  {
    label: 'Bomas Town Hall Forum',
    url: 'https://images.unsplash.com/photo-1540910419892-4a36d2c3266c?auto=format&fit=crop&q=80&w=1200',
  },
  {
    label: 'Podcast Studio',
    url: 'https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?auto=format&fit=crop&q=80&w=1200',
  },
  {
    label: 'Solar & Clean Energy',
    url: 'https://images.unsplash.com/photo-1509391365360-2e959784a276?auto=format&fit=crop&q=80&w=1200',
  },
  {
    label: 'Stadium Celebrations',
    url: 'https://images.unsplash.com/photo-1508098682722-e99c43a406b2?auto=format&fit=crop&q=80&w=1200',
  },
];

export const AdminStudio: React.FC<AdminStudioProps> = ({
  articles,
  onCreateArticle,
  onUpdateArticle,
  onDeleteArticle,
  onClose,
  onViewArticle,
}) => {
  const [activeTab, setActiveTab] = useState<'create' | 'manage'>('create');
  const [editingArticleId, setEditingArticleId] = useState<string | null>(null);

  // Form State
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [category, setCategory] = useState<CategoryType>('Tech & AI');
  const [authorName, setAuthorName] = useState('Kevine Omondi');
  const [imageUrl, setImageUrl] = useState(PRESET_NEWS_IMAGES[0].url);
  const [imageCaption, setImageCaption] = useState('');
  const [content, setContent] = useState('');
  const [tags, setTags] = useState('GoogleModels, TechKenya, GenZ');
  const [isTrending, setIsTrending] = useState(true);
  const [isBreaking, setIsBreaking] = useState(false);
  const [isFeatured, setIsFeatured] = useState(false);
  const [videoUrl, setVideoUrl] = useState('');
  
  // Auto Link Slug State
  const [customSlug, setCustomSlug] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // AI Assistant State
  const [showAiModal, setShowAiModal] = useState(false);
  const [aiTopic, setAiTopic] = useState('');
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  const [aiError, setAiError] = useState('');

  // Auto generate slug whenever title changes
  const handleTitleChange = (newTitle: string) => {
    setTitle(newTitle);
    if (!editingArticleId) {
      const generated = generateSlug(newTitle);
      setCustomSlug(generated);
    }
  };

  // Regenerate slug code
  const handleRegenerateSlug = () => {
    const generated = generateSlug(title || 'News-Article');
    setCustomSlug(generated);
  };

  // Submit Article Handler
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;

    const payload = {
      title: title.trim(),
      subtitle: subtitle.trim(),
      category,
      authorName,
      imageUrl,
      imageCaption: imageCaption.trim(),
      content: content.trim(),
      tags,
      isTrending,
      isBreaking,
      isFeatured,
      videoUrl: videoUrl.trim(),
      customSlug: customSlug.trim() || generateSlug(title),
    };

    if (editingArticleId) {
      onUpdateArticle(editingArticleId, payload);
    } else {
      onCreateArticle(payload);
    }

    // Reset Form
    resetForm();
    setActiveTab('manage');
  };

  const resetForm = () => {
    setTitle('');
    setSubtitle('');
    setContent('');
    setImageCaption('');
    setVideoUrl('');
    setCustomSlug('');
    setEditingArticleId(null);
  };

  // Load article for editing
  const handleEditClick = (art: Article) => {
    setEditingArticleId(art.id);
    setTitle(art.title);
    setSubtitle(art.subtitle);
    setCategory(art.category);
    setAuthorName(art.author.name);
    setImageUrl(art.imageUrl);
    setImageCaption(art.imageCaption || '');
    setContent(art.content);
    setTags(art.tags.join(', '));
    setIsTrending(art.isTrending);
    setIsBreaking(art.isBreaking);
    setIsFeatured(art.isFeatured);
    setVideoUrl(art.videoUrl || '');
    setCustomSlug(art.slug);
    setActiveTab('create');
  };

  // Copy Link Handler
  const handleCopyLink = (slug: string, id: string) => {
    const fullUrl = `${window.location.origin}${slug}`;
    navigator.clipboard.writeText(fullUrl);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Gemini AI Draft Generator Handler
  const handleGenerateWithAi = async () => {
    if (!aiTopic.trim()) return;
    setIsGeneratingAi(true);
    setAiError('');

    try {
      const res = await fetch('/api/gemini/generate-article', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: aiTopic.trim(),
          category,
          tone: 'GenZ Bold',
        }),
      });

      if (!res.ok) {
        throw new Error('Failed to generate article from server');
      }

      const data = await res.json();

      setTitle(data.title || aiTopic);
      setSubtitle(data.subtitle || '');
      setContent(data.content || '');
      setTags(Array.isArray(data.tags) ? data.tags.join(', ') : '');
      if (data.generatedSlug) {
        setCustomSlug(data.generatedSlug);
      } else {
        setCustomSlug(generateSlug(data.title || aiTopic));
      }
      if (data.suggestedImageUrl) {
        setImageUrl(data.suggestedImageUrl);
      }

      setShowAiModal(false);
      setAiTopic('');
    } catch (err: any) {
      console.error(err);
      setAiError(err.message || 'Error communicating with Gemini API.');
    } finally {
      setIsGeneratingAi(false);
    }
  };

  return (
    <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-3xl shadow-2xl overflow-hidden max-w-5xl mx-auto my-6">
      {/* Studio Header Bar */}
      <div className="p-5 bg-gradient-to-r from-neutral-900 via-neutral-950 to-neutral-900 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-neutral-800">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-red-600 text-white shadow-lg shadow-red-600/30">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h2 className="font-black text-lg tracking-tight flex items-center gap-2">
              GenZ TV News Publishing Studio
              <span className="px-2 py-0.5 rounded text-[10px] uppercase font-bold bg-amber-500 text-neutral-950">
                ADMIN
              </span>
            </h2>
            <p className="text-xs text-neutral-400">
              Create news articles, auto-generate links like /Explore-Google-models-12HFJF, and publish directly to main feed.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              resetForm();
              setActiveTab('create');
            }}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'create' && !editingArticleId
                ? 'bg-red-600 text-white shadow-md'
                : 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'
            }`}
          >
            <PlusCircle className="w-4 h-4" />
            Write Article
          </button>

          <button
            onClick={() => setActiveTab('manage')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'manage'
                ? 'bg-red-600 text-white shadow-md'
                : 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'
            }`}
          >
            <Layout className="w-4 h-4" />
            Manage Feed ({articles.length})
          </button>

          <button
            onClick={onClose}
            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-neutral-800 hover:bg-neutral-700 text-neutral-300"
          >
            Close
          </button>
        </div>
      </div>

      {/* Main Studio Body */}
      <div className="p-6">
        {activeTab === 'create' ? (
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* AI Assistant Trigger Banner */}
            <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-500/10 via-rose-500/10 to-red-500/10 border border-amber-500/30 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-amber-500 text-neutral-950 font-bold">
                  <Sparkles className="w-5 h-5 animate-spin" style={{ animationDuration: '6s' }} />
                </div>
                <div>
                  <h4 className="font-extrabold text-sm text-neutral-900 dark:text-white">
                    Gemini AI Journalist Assistant
                  </h4>
                  <p className="text-xs text-neutral-600 dark:text-neutral-300">
                    Auto-write full news articles with catchy headlines, rich markdown body, and auto slugs!
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowAiModal(true)}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-neutral-950 font-extrabold text-xs shadow-md transition-all shrink-0 flex items-center gap-1.5"
              >
                <Wand2 className="w-4 h-4" />
                <span>AI Draft Assistant</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Left Form Inputs */}
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1">
                    Article Title *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Explore Google models"
                    value={title}
                    onChange={(e) => handleTitleChange(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500 text-neutral-900 dark:text-white font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1">
                    Auto Generated Link Slug (Request Example: /Explore-Google-models-12HFJF)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={customSlug}
                      onChange={(e) => setCustomSlug(e.target.value)}
                      placeholder="/Explore-Google-models-12HFJF"
                      className="flex-1 px-3.5 py-2.5 text-xs font-mono bg-emerald-50/50 dark:bg-emerald-950/30 border border-emerald-500/40 rounded-xl text-emerald-700 dark:text-emerald-300 font-bold"
                    />
                    <button
                      type="button"
                      onClick={handleRegenerateSlug}
                      className="p-2.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-200 text-neutral-700 dark:text-neutral-300"
                      title="Regenerate slug ID"
                    >
                      <RefreshCw className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1">
                    Subtitle / Summary *
                  </label>
                  <textarea
                    rows={2}
                    required
                    placeholder="Short summary or catchphrase for news feeds..."
                    value={subtitle}
                    onChange={(e) => setSubtitle(e.target.value)}
                    className="w-full p-3 text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500 text-neutral-900 dark:text-white resize-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1">
                      Category
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as CategoryType)}
                      className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl text-neutral-900 dark:text-white"
                    >
                      {CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1">
                      Author Name
                    </label>
                    <input
                      type="text"
                      value={authorName}
                      onChange={(e) => setAuthorName(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl text-neutral-900 dark:text-white"
                    />
                  </div>
                </div>

                {/* Hero Image Selection */}
                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1">
                    Hero Image URL
                  </label>
                  <input
                    type="url"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl text-neutral-900 dark:text-white mb-2"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    <span className="text-[10px] font-bold text-neutral-400 self-center mr-1">
                      Presets:
                    </span>
                    {PRESET_NEWS_IMAGES.map((preset, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setImageUrl(preset.url)}
                        className="px-2 py-1 text-[10px] rounded-lg bg-neutral-100 dark:bg-neutral-800 hover:bg-red-500 hover:text-white text-neutral-700 dark:text-neutral-300 transition-colors"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1">
                    Tags (comma separated)
                  </label>
                  <input
                    type="text"
                    placeholder="GoogleModels, GeminiAI, SiliconSavannah"
                    value={tags}
                    onChange={(e) => setTags(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl text-neutral-900 dark:text-white"
                  />
                </div>
              </div>

              {/* Right Form Inputs */}
              <div className="space-y-4 flex flex-col justify-between">
                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1">
                    Full Article Content (Markdown Supported) *
                  </label>
                  <textarea
                    rows={12}
                    required
                    placeholder="Write your news article here... Use ### for headings and > for quotes."
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    className="w-full p-3.5 text-xs font-sans bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500 text-neutral-900 dark:text-white leading-relaxed resize-none"
                  />
                </div>

                {/* Display Toggles */}
                <div className="p-4 rounded-2xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700 space-y-2">
                  <p className="text-xs font-bold text-neutral-900 dark:text-white uppercase mb-2">
                    Feed Display Options
                  </p>
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <label className="flex items-center gap-2 cursor-pointer font-medium text-neutral-700 dark:text-neutral-300">
                      <input
                        type="checkbox"
                        checked={isTrending}
                        onChange={(e) => setIsTrending(e.target.checked)}
                        className="rounded text-red-600 focus:ring-red-500"
                      />
                      <span>🔥 Trending Now</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer font-medium text-neutral-700 dark:text-neutral-300">
                      <input
                        type="checkbox"
                        checked={isBreaking}
                        onChange={(e) => setIsBreaking(e.target.checked)}
                        className="rounded text-red-600 focus:ring-red-500"
                      />
                      <span>⚡ Breaking News</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer font-medium text-neutral-700 dark:text-neutral-300">
                      <input
                        type="checkbox"
                        checked={isFeatured}
                        onChange={(e) => setIsFeatured(e.target.checked)}
                        className="rounded text-red-600 focus:ring-red-500"
                      />
                      <span>⭐ Hero Story</span>
                    </label>
                  </div>
                </div>

                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="submit"
                    className="flex-1 py-3 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-extrabold text-sm shadow-xl shadow-red-600/30 transition-all flex items-center justify-center gap-2"
                  >
                    <PlusCircle className="w-5 h-5" />
                    <span>{editingArticleId ? 'Update & Publish' : 'Publish News to Live Feed'}</span>
                  </button>

                  {editingArticleId && (
                    <button
                      type="button"
                      onClick={resetForm}
                      className="px-4 py-3 rounded-2xl bg-neutral-200 dark:bg-neutral-700 text-neutral-800 dark:text-neutral-200 font-bold text-xs"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>
              </div>
            </div>
          </form>
        ) : (
          /* Manage Articles Tab */
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-neutral-200 dark:border-neutral-800">
              <h3 className="font-extrabold text-base text-neutral-900 dark:text-white">
                Live Published Articles ({articles.length})
              </h3>
              <p className="text-xs text-neutral-500">
                Click any slug or edit button to manage
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-neutral-800 dark:text-neutral-200">
                <thead className="bg-neutral-100 dark:bg-neutral-800 uppercase text-[10px] text-neutral-500 dark:text-neutral-400 font-bold">
                  <tr>
                    <th className="p-3">Article Title</th>
                    <th className="p-3">Category</th>
                    <th className="p-3">Auto Generated Link</th>
                    <th className="p-3">Views</th>
                    <th className="p-3">Status</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                  {articles.map((art) => (
                    <tr
                      key={art.id}
                      className="hover:bg-neutral-50 dark:hover:bg-neutral-800/50 transition-colors"
                    >
                      <td className="p-3 font-bold max-w-xs truncate text-neutral-900 dark:text-white">
                        {art.title}
                      </td>
                      <td className="p-3 font-medium text-red-600 dark:text-red-400">
                        {art.category}
                      </td>
                      <td className="p-3 font-mono text-emerald-600 dark:text-emerald-400 font-bold">
                        {art.slug}
                      </td>
                      <td className="p-3 font-medium">{art.views.toLocaleString()}</td>
                      <td className="p-3">
                        <div className="flex gap-1">
                          {art.isTrending && (
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-500 text-neutral-950">
                              Trending
                            </span>
                          )}
                          {art.isBreaking && (
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-red-600 text-white">
                              Breaking
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="p-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => onViewArticle(art)}
                            className="p-1.5 rounded-lg bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 text-neutral-700 dark:text-neutral-300"
                            title="View Article"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>

                          <button
                            onClick={() => handleCopyLink(art.slug, art.id)}
                            className="p-1.5 rounded-lg bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 text-neutral-700 dark:text-neutral-300"
                            title="Copy link"
                          >
                            {copiedId === art.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>

                          <button
                            onClick={() => handleEditClick(art)}
                            className="p-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 hover:bg-blue-100"
                            title="Edit Article"
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </button>

                          <button
                            onClick={() => onDeleteArticle(art.id)}
                            className="p-1.5 rounded-lg bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400 hover:bg-red-100"
                            title="Delete Article"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Gemini AI Modal */}
      {showAiModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-3xl p-6 max-w-lg w-full space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-200 dark:border-neutral-800">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-500 animate-pulse" />
                <h3 className="font-extrabold text-base text-neutral-900 dark:text-white">
                  Gemini AI Journalist Draft Generator
                </h3>
              </div>
              <button
                onClick={() => setShowAiModal(false)}
                className="text-neutral-400 hover:text-white text-sm"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed">
              Enter any news topic or key event prompt. Gemini will generate a headline, sub-headline, rich article content, key takeaways, hashtags, and the auto link slug!
            </p>

            <div>
              <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1">
                News Topic or Story Prompt *
              </label>
              <input
                type="text"
                placeholder="e.g. Google models release, Silicon Savannah AI startup, National Youth Summit..."
                value={aiTopic}
                onChange={(e) => setAiTopic(e.target.value)}
                className="w-full p-3 text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 text-neutral-900 dark:text-white"
              />
            </div>

            {aiError && (
              <p className="text-xs text-red-500 flex items-center gap-1 font-medium">
                <AlertCircle className="w-4 h-4" />
                {aiError}
              </p>
            )}

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowAiModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleGenerateWithAi}
                disabled={isGeneratingAi || !aiTopic.trim()}
                className="px-5 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 text-neutral-950 shadow-md transition-all flex items-center gap-2 disabled:opacity-50"
              >
                {isGeneratingAi ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Writing Article...</span>
                  </>
                ) : (
                  <>
                    <Wand2 className="w-4 h-4" />
                    <span>Generate Full Draft</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
