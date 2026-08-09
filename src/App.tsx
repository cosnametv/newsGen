import React, { useState, useEffect } from 'react';
import { Header } from './components/Header';
import { HeroStory } from './components/HeroStory';
import { TrendingSidebar } from './components/TrendingSidebar';
import { ArticleCard } from './components/ArticleCard';
import { ArticleDetail } from './components/ArticleDetail';
import { AdminStudio } from './components/AdminStudio';
import { Footer } from './components/Footer';
import { Article, CategoryType } from './types';
import { INITIAL_ARTICLES } from './data/initialNews';
import { normalizeSlug } from './utils/slug';
import { RefreshCw, Sparkles, Filter, Grid, List, ChevronRight } from 'lucide-react';

export default function App() {
  const [articles, setArticles] = useState<Article[]>(INITIAL_ARTICLES);
  const [isLoading, setIsLoading] = useState(false);
  const [activeCategory, setActiveCategory] = useState<CategoryType>('All');
  const [searchQuery, setSearchQuery] = useState('');
  
  // Navigation State
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null);
  const [showAdmin, setShowAdmin] = useState(false);
  const [feedLayout, setFeedLayout] = useState<'grid' | 'list'>('grid');

  // Dark Mode State
  const [isDarkMode, setIsDarkMode] = useState(() => {
    const saved = localStorage.getItem('genztv_theme');
    return saved ? saved === 'dark' : true; // Default to sleek dark mode
  });

  // Sync dark mode class on <html>
  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('genztv_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('genztv_theme', 'light');
    }
  }, [isDarkMode]);

  // Fetch articles from Express backend
  const fetchArticles = async () => {
    try {
      setIsLoading(true);
      const res = await fetch('/api/news');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          setArticles(data);
        }
      }
    } catch (err) {
      console.error('Failed to fetch news from API, using initial state:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchArticles();
  }, []);

  // Handle URL Path matching (e.g. /Explore-Google-models-12HFJF)
  const handleUrlSlugCheck = () => {
    const path = window.location.pathname;
    if (path && path !== '/' && path !== '/index.html') {
      const cleanPath = normalizeSlug(path);
      const match = articles.find(
        (a) => a.slug.toLowerCase() === cleanPath.toLowerCase()
      );
      if (match) {
        setSelectedArticle(match);
      }
    }
  };

  useEffect(() => {
    handleUrlSlugCheck();
    window.addEventListener('popstate', handleUrlSlugCheck);
    return () => window.removeEventListener('popstate', handleUrlSlugCheck);
  }, [articles]);

  // Article selection handler (updates browser history URL slug cleanly)
  const handleSelectArticle = (article: Article) => {
    setSelectedArticle(article);
    setShowAdmin(false);
    window.history.pushState({}, '', article.slug);
    // Call backend endpoint to increment views counter
    fetch(`/api/news/${article.id}`).catch(() => {});
  };

  // Back to Main Feed handler
  const handleGoHome = () => {
    setSelectedArticle(null);
    setShowAdmin(false);
    window.history.pushState({}, '', '/');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Admin Article Creation
  const handleCreateArticle = async (articleData: any) => {
    try {
      const res = await fetch('/api/news', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(articleData),
      });

      if (res.ok) {
        const newArt = await res.json();
        setArticles((prev) => [newArt, ...prev]);
        fetchArticles();
      }
    } catch (err) {
      console.error('Failed to create article:', err);
    }
  };

  // Admin Article Update
  const handleUpdateArticle = async (id: string, articleData: any) => {
    try {
      const res = await fetch(`/api/news/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(articleData),
      });

      if (res.ok) {
        const updated = await res.json();
        setArticles((prev) => prev.map((a) => (a.id === id ? updated : a)));
        if (selectedArticle?.id === id) {
          setSelectedArticle(updated);
        }
      }
    } catch (err) {
      console.error('Failed to update article:', err);
    }
  };

  // Admin Article Delete
  const handleDeleteArticle = async (id: string) => {
    if (!confirm('Are you sure you want to delete this news article?')) return;
    try {
      const res = await fetch(`/api/news/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setArticles((prev) => prev.filter((a) => a.id !== id));
        if (selectedArticle?.id === id) {
          handleGoHome();
        }
      }
    } catch (err) {
      console.error('Failed to delete article:', err);
    }
  };

  // Like Article
  const handleLikeArticle = async (id: string) => {
    try {
      const res = await fetch(`/api/news/${id}/like`, { method: 'POST' });
      if (res.ok) {
        const { likes } = await res.json();
        setArticles((prev) =>
          prev.map((a) => (a.id === id ? { ...a, likes } : a))
        );
      }
    } catch (err) {
      console.error('Error liking article:', err);
    }
  };

  // Add Comment
  const handleAddComment = async (id: string, author: string, text: string) => {
    try {
      const res = await fetch(`/api/news/${id}/comment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ author, text }),
      });

      if (res.ok) {
        const newComment = await res.json();
        setArticles((prev) =>
          prev.map((a) =>
            a.id === id ? { ...a, comments: [newComment, ...a.comments] } : a
          )
        );
        if (selectedArticle?.id === id) {
          setSelectedArticle((prev) =>
            prev ? { ...prev, comments: [newComment, ...prev.comments] } : null
          );
        }
      }
    } catch (err) {
      console.error('Error adding comment:', err);
    }
  };

  // Filter Articles for Main Feed
  const filteredArticles = articles.filter((a) => {
    const matchesCategory =
      activeCategory === 'All' ||
      a.category.toLowerCase() === activeCategory.toLowerCase();

    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      a.title.toLowerCase().includes(q) ||
      a.subtitle.toLowerCase().includes(q) ||
      a.slug.toLowerCase().includes(q) ||
      a.tags.some((t) => t.toLowerCase().includes(q));

    return matchesCategory && matchesSearch;
  });

  // Featured Hero Story (Primary article or first matching)
  const heroArticle =
    articles.find((a) => a.isFeatured) || articles[0] || INITIAL_ARTICLES[0];

  return (
    <div className="min-h-screen bg-neutral-100 dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 transition-colors font-sans antialiased">
      {/* Header Bar */}
      <Header
        activeCategory={activeCategory}
        onSelectCategory={(cat) => {
          setActiveCategory(cat);
          if (selectedArticle) setSelectedArticle(null);
        }}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onOpenAdmin={() => {
          setShowAdmin(true);
          setSelectedArticle(null);
        }}
        onGoHome={handleGoHome}
        isDarkMode={isDarkMode}
        onToggleDarkMode={() => setIsDarkMode(!isDarkMode)}
      />

      {/* Main App Body */}
      <main className="max-w-7xl mx-auto px-4 py-6">
        {/* Admin Studio View */}
        {showAdmin ? (
          <AdminStudio
            articles={articles}
            onCreateArticle={handleCreateArticle}
            onUpdateArticle={handleUpdateArticle}
            onDeleteArticle={handleDeleteArticle}
            onClose={() => setShowAdmin(false)}
            onViewArticle={handleSelectArticle}
          />
        ) : selectedArticle ? (
          /* Article Detail View (e.g. /Explore-Google-models-12HFJF) */
          <ArticleDetail
            article={selectedArticle}
            allArticles={articles}
            onBack={handleGoHome}
            onSelectArticle={handleSelectArticle}
            onLikeArticle={handleLikeArticle}
            onAddComment={handleAddComment}
          />
        ) : (
          /* Main Feed View */
          <div className="space-y-8">
            {/* Top Grid: Featured Hero Story + Trending Sidebar */}
            {activeCategory === 'All' && !searchQuery && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-8">
                  <HeroStory
                    article={heroArticle}
                    onSelectArticle={handleSelectArticle}
                  />
                </div>
                <div className="lg:col-span-4">
                  <TrendingSidebar
                    articles={articles}
                    onSelectArticle={handleSelectArticle}
                  />
                </div>
              </div>
            )}

            {/* Latest News Feed Header & Controls */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-neutral-200 dark:border-neutral-800">
              <div className="flex items-center gap-3">
                <div className="w-3.5 h-7 bg-red-600 rounded-sm" />
                <div>
                  <h2 className="text-xl font-extrabold tracking-tight text-neutral-900 dark:text-white uppercase flex items-center gap-2">
                    {searchQuery
                      ? `Search Results for "${searchQuery}"`
                      : activeCategory === 'All'
                      ? 'Stories By Category'
                      : `${activeCategory} Feed`}
                  </h2>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    {activeCategory === 'All' && !searchQuery
                      ? 'Explore top news across key subtopics'
                      : `Showing ${filteredArticles.length} published stories`}
                  </p>
                </div>
              </div>

              {/* View Layout Controls */}
              <div className="flex items-center gap-2">
                {activeCategory !== 'All' && (
                  <button
                    onClick={() => setActiveCategory('All')}
                    className="px-3 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-xs font-bold text-neutral-600 dark:text-neutral-300 hover:border-red-500 transition-colors mr-2"
                  >
                    ← All Categories
                  </button>
                )}
                <button
                  onClick={() => setFeedLayout('grid')}
                  className={`p-2 rounded-xl border text-xs font-bold transition-all ${
                    feedLayout === 'grid'
                      ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 border-transparent shadow-sm'
                      : 'bg-white dark:bg-neutral-900 text-neutral-600 dark:text-neutral-400 border-neutral-200 dark:border-neutral-800'
                  }`}
                  title="Grid view"
                >
                  <Grid className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setFeedLayout('list')}
                  className={`p-2 rounded-xl border text-xs font-bold transition-all ${
                    feedLayout === 'list'
                      ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 border-transparent shadow-sm'
                      : 'bg-white dark:bg-neutral-900 text-neutral-600 dark:text-neutral-400 border-neutral-200 dark:border-neutral-800'
                  }`}
                  title="List view"
                >
                  <List className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* News Articles Grid / Feed */}
            {filteredArticles.length === 0 ? (
              <div className="text-center py-16 bg-white dark:bg-neutral-900 rounded-3xl border border-neutral-200 dark:border-neutral-800 p-8 space-y-3">
                <Sparkles className="w-10 h-10 text-red-500 mx-auto" />
                <h3 className="font-extrabold text-lg text-neutral-900 dark:text-white">
                  No News Stories Found
                </h3>
                <p className="text-xs text-neutral-500 max-w-md mx-auto">
                  No articles matched your filter or search query. Try searching for a different keyword or check the Admin Studio to write a new article!
                </p>
                <button
                  onClick={() => {
                    setActiveCategory('All');
                    setSearchQuery('');
                  }}
                  className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold shadow-md hover:bg-red-700 transition-colors"
                >
                  Reset Filters
                </button>
              </div>
            ) : activeCategory === 'All' && !searchQuery ? (
              /* Group by Subtopic Section */
              <div className="space-y-10">
                {(['Politics', 'Tech & AI', 'Business', 'Entertainment', 'Sports'] as const).map(
                  (subTopic) => {
                    const subArticles = articles
                      .filter((art) => art.category === subTopic)
                      .slice(0, 3);

                    if (subArticles.length === 0) return null;

                    return (
                      <section key={subTopic} className="space-y-4">
                        {/* Subtopic Header with Title and More Link */}
                        <div className="flex items-center justify-between pb-2 border-b-2 border-neutral-200 dark:border-neutral-800">
                          <div className="flex items-center gap-2">
                            <span className="w-2.5 h-5 bg-amber-500 rounded-sm" />
                            <h3 className="text-lg font-extrabold tracking-tight text-neutral-900 dark:text-white uppercase">
                              {subTopic}
                            </h3>
                          </div>

                          <button
                            onClick={() => setActiveCategory(subTopic)}
                            className="flex items-center gap-1 text-xs font-extrabold text-red-600 hover:text-red-700 dark:text-red-500 dark:hover:text-red-400 uppercase tracking-wider group transition-colors"
                          >
                            <span>More</span>
                            <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                          </button>
                        </div>

                        {/* 3 Article Cards */}
                        {feedLayout === 'grid' ? (
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                            {subArticles.map((article) => (
                              <ArticleCard
                                key={article.id}
                                article={article}
                                onSelectArticle={handleSelectArticle}
                              />
                            ))}
                          </div>
                        ) : (
                          <div className="space-y-4">
                            {subArticles.map((article) => (
                              <ArticleCard
                                key={article.id}
                                article={article}
                                onSelectArticle={handleSelectArticle}
                                layout="horizontal"
                              />
                            ))}
                          </div>
                        )}
                      </section>
                    );
                  }
                )}
              </div>
            ) : feedLayout === 'grid' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredArticles.map((article) => (
                  <ArticleCard
                    key={article.id}
                    article={article}
                    onSelectArticle={handleSelectArticle}
                  />
                ))}
              </div>
            ) : (
              <div className="space-y-4">
                {filteredArticles.map((article) => (
                  <ArticleCard
                    key={article.id}
                    article={article}
                    onSelectArticle={handleSelectArticle}
                    layout="horizontal"
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Footer */}
      <Footer
        onSelectCategory={(cat) => {
          setActiveCategory(cat);
          if (selectedArticle) setSelectedArticle(null);
        }}
        onOpenAdmin={() => {
          setShowAdmin(true);
          setSelectedArticle(null);
        }}
      />
    </div>
  );
}
