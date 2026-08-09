import React, { useState, useEffect } from 'react';
import { Header } from './components/Header';
import { HeroStory } from './components/HeroStory';
import { TrendingSidebar } from './components/TrendingSidebar';
import { ArticleCard } from './components/ArticleCard';
import { ArticleDetail } from './components/ArticleDetail';
import { AdminStudio } from './components/AdminStudio';
import { AdminLogin } from './components/AdminLogin';
import { Footer } from './components/Footer';
import { Article, CategoryType } from './types';
import { INITIAL_ARTICLES } from './data/initialNews';
import { Sparkles, ChevronRight } from 'lucide-react';
import {
  AdminSettings,
  loadAdminSettings,
  saveAdminSettings,
} from './utils/adminSettings';
import {
  adminAuthHeaders,
  getAdminToken,
  logoutAdmin,
  validateAdminSession,
} from './utils/adminAuth';
import { useSeo } from './hooks/useSeo';
import { SITE } from './config/site';

const ADMIN_PATH = '/genz/admin';

const isAdminPath = (path: string) =>
  path === ADMIN_PATH || path === `${ADMIN_PATH}/`;

export default function App() {
  const [articles, setArticles] = useState<Article[]>(INITIAL_ARTICLES);
  const [isLoading, setIsLoading] = useState(false);
  const [activeCategory, setActiveCategory] = useState<CategoryType>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [adminSettings, setAdminSettings] = useState<AdminSettings>(() =>
    loadAdminSettings()
  );
  
  // Navigation State
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null);
  const [showAdmin, setShowAdmin] = useState(() =>
    typeof window !== 'undefined' && isAdminPath(window.location.pathname)
  );
  const [adminAuthenticated, setAdminAuthenticated] = useState(
    () => Boolean(getAdminToken())
  );
  const [adminSessionChecked, setAdminSessionChecked] = useState(false);

  // Light Mode Only
  const isDarkMode = false;

  // Dynamic SEO / document naming
  useSeo(
    showAdmin
      ? {
          title: adminAuthenticated ? 'Publishing Studio' : 'Staff Login',
          description: `Manage and publish stories on ${SITE.name}.`,
          path: ADMIN_PATH,
          noIndex: true,
        }
      : selectedArticle
        ? {
            title: selectedArticle.title,
            description: selectedArticle.subtitle || SITE.description,
            path: selectedArticle.slug,
            image: selectedArticle.imageUrl || selectedArticle.videoUrl,
            type: 'article',
            keywords: selectedArticle.tags,
            author: selectedArticle.author?.name,
            section: selectedArticle.category,
          }
        : activeCategory !== 'All'
          ? {
              title: `${activeCategory} News`,
              description: `${activeCategory} stories and updates from ${SITE.name}. ${SITE.tagline}.`,
              path: `/`,
              keywords: [activeCategory, ...SITE.keywords],
            }
          : searchQuery.trim()
            ? {
                title: `Search: ${searchQuery.trim()}`,
                description: `Search results for "${searchQuery.trim()}" on ${SITE.name}.`,
                path: `/`,
                noIndex: true,
              }
            : {
                title: null,
                description: SITE.description,
                path: '/',
                type: 'website',
              }
  );

  // Force light mode on <html>
  useEffect(() => {
    document.documentElement.classList.remove('dark');
    localStorage.setItem('genztv_theme', 'light');
  }, []);

  // Validate admin session when entering /genz/admin
  useEffect(() => {
    let cancelled = false;
    const check = async () => {
      if (!showAdmin) {
        setAdminSessionChecked(true);
        return;
      }
      setAdminSessionChecked(false);
      const ok = await validateAdminSession();
      if (!cancelled) {
        setAdminAuthenticated(ok);
        setAdminSessionChecked(true);
      }
    };
    check();
    return () => {
      cancelled = true;
    };
  }, [showAdmin]);

  const handleSettingsChange = (next: AdminSettings) => {
    setAdminSettings(next);
    saveAdminSettings(next);
  };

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

  // Sync UI from URL (admin at /genz/admin, articles by slug)
  const syncRouteFromUrl = () => {
    const path = window.location.pathname;

    if (isAdminPath(path)) {
      setShowAdmin(true);
      setSelectedArticle(null);
      return;
    }

    setShowAdmin(false);

    if (path && path !== '/' && path !== '/index.html') {
      const match = articles.find((a) => {
        if (a.slug.toLowerCase() === path.toLowerCase()) return true;

        const cleanArticleSlug = a.slug.replace(/^\/article\/*/, '').toLowerCase();
        const cleanPath = path.replace(/^\/article\/*/, '').toLowerCase();
        return cleanArticleSlug === cleanPath;
      });
      if (match) {
        setSelectedArticle(match);
        return;
      }
    }

    setSelectedArticle(null);
  };

  useEffect(() => {
    syncRouteFromUrl();
    window.addEventListener('popstate', syncRouteFromUrl);
    return () => window.removeEventListener('popstate', syncRouteFromUrl);
  }, [articles]);

  // Open Admin Studio at /genz/admin (login required)
  const handleOpenAdmin = () => {
    setShowAdmin(true);
    setSelectedArticle(null);
    if (!isAdminPath(window.location.pathname)) {
      window.history.pushState({}, '', ADMIN_PATH);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAdminLoginSuccess = () => {
    setAdminAuthenticated(true);
  };

  const handleAdminLogout = async () => {
    await logoutAdmin();
    setAdminAuthenticated(false);
  };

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
    setActiveCategory('All');
    setSearchQuery('');
    if (window.location.pathname !== '/') {
      window.history.pushState({}, '', '/');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Admin Article Creation
  const handleCreateArticle = async (articleData: any) => {
    try {
      const res = await fetch('/api/news', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...adminAuthHeaders(),
        },
        body: JSON.stringify(articleData),
      });

      if (res.status === 401) {
        setAdminAuthenticated(false);
        return;
      }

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
        headers: {
          'Content-Type': 'application/json',
          ...adminAuthHeaders(),
        },
        body: JSON.stringify(articleData),
      });

      if (res.status === 401) {
        setAdminAuthenticated(false);
        return;
      }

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
      const res = await fetch(`/api/news/${id}`, {
        method: 'DELETE',
        headers: { ...adminAuthHeaders() },
      });
      if (res.status === 401) {
        setAdminAuthenticated(false);
        return;
      }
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

  // Top News slider (up to 10); fall back to featured / latest if none marked
  const topNewsArticles = (() => {
    const marked = articles.filter((a) => a.isBreaking).slice(0, 10);
    if (marked.length > 0) return marked;
    const featured = articles.find((a) => a.isFeatured);
    if (featured) return [featured];
    return articles.slice(0, 1);
  })();

  useEffect(() => {
    // Keep a human-readable site label in the browser tab for screen readers / a11y trees
    document.documentElement.dataset.site = SITE.name;
  }, []);

  return (
    <div className="min-h-screen bg-white text-neutral-900 font-sans antialiased flex flex-col">
      {/* Header Bar */}
      <Header
        activeCategory={activeCategory}
        categories={adminSettings.categories}
        articles={articles}
        onSelectCategory={(cat) => {
          if (cat === 'All') {
            handleGoHome();
            return;
          }
          setActiveCategory(cat);
          setSelectedArticle(null);
          setShowAdmin(false);
          setSearchQuery('');
          if (window.location.pathname !== '/') {
            window.history.pushState({}, '', '/');
          }
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onSelectArticle={handleSelectArticle}
        onOpenAdmin={handleOpenAdmin}
        onGoHome={handleGoHome}
        isDarkMode={isDarkMode}
      />

      {/* Main App Body */}
      <main className="w-full max-w-screen-2xl mx-auto px-4 sm:px-6 py-4">
        {/* Admin Studio View at /genz/admin */}
        {showAdmin ? (
          !adminSessionChecked ? (
            <div className="min-h-[50vh] flex items-center justify-center text-sm text-neutral-500 font-semibold">
              Checking session...
            </div>
          ) : adminAuthenticated ? (
            <AdminStudio
              articles={articles}
              settings={adminSettings}
              onSettingsChange={handleSettingsChange}
              onCreateArticle={handleCreateArticle}
              onUpdateArticle={handleUpdateArticle}
              onDeleteArticle={handleDeleteArticle}
              onViewArticle={handleSelectArticle}
              onLogout={handleAdminLogout}
            />
          ) : (
            <AdminLogin
              onSuccess={handleAdminLoginSuccess}
              onCancel={handleGoHome}
            />
          )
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
          <div className="space-y-5">
            {/* Top Grid: Featured Hero Story + Trending Sidebar */}
            {activeCategory === 'All' && !searchQuery && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6">
                <div className="lg:col-span-8">
                  <HeroStory
                    articles={topNewsArticles}
                    onSelectArticle={handleSelectArticle}
                  />
                </div>
                <div className="lg:col-span-4 lg:border-l lg:border-neutral-200 lg:pl-6">
                  <TrendingSidebar
                    articles={articles}
                    onSelectArticle={handleSelectArticle}
                  />
                </div>
              </div>
            )}

            {/* News Articles Grid / Feed */}
            {filteredArticles.length === 0 ? (
              <div className="text-center py-12 border border-neutral-200 p-6 space-y-3">
                <Sparkles className="w-10 h-10 text-red-500 mx-auto" />
                <h3 className="font-extrabold text-lg text-neutral-900">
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
              <div className="space-y-8">
                {adminSettings.categories.map((subTopic) => {
                    const subArticles = articles
                      .filter((art) => art.category === subTopic)
                      .slice(0, 3);

                    if (subArticles.length === 0) return null;

                    return (
                      <section key={subTopic} className="space-y-3">
                        {/* Subtopic Header with Title and More Link */}
                        <div className="flex items-center justify-between pb-2 border-b-2 border-neutral-200">
                          <div className="flex items-center gap-2">
                            <span className="w-1 h-5 bg-amber-500 rounded-full" />
                            <h3 className="text-lg font-extrabold tracking-tight text-neutral-900 uppercase">
                              {subTopic}
                            </h3>
                          </div>

                          <button
                            onClick={() => setActiveCategory(subTopic)}
                            className="flex items-center gap-1 text-xs font-extrabold text-red-600 hover:text-red-700 uppercase tracking-wider group transition-colors"
                          >
                            <span>More</span>
                            <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                          </button>
                        </div>

                        {/* 3 Article Cards */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                          {subArticles.map((article) => (
                            <ArticleCard
                              key={article.id}
                              article={article}
                              onSelectArticle={handleSelectArticle}
                            />
                          ))}
                        </div>
                      </section>
                    );
                  })}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredArticles.map((article) => (
                  <ArticleCard
                    key={article.id}
                    article={article}
                    onSelectArticle={handleSelectArticle}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Footer */}
      <Footer
        categories={adminSettings.categories}
        onSelectCategory={(cat) => {
          if (cat === 'All') {
            handleGoHome();
            return;
          }
          setActiveCategory(cat);
          setSelectedArticle(null);
          setShowAdmin(false);
          setSearchQuery('');
          if (window.location.pathname !== '/') {
            window.history.pushState({}, '', '/');
          }
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenAdmin={handleOpenAdmin}
      />
    </div>
  );
}
