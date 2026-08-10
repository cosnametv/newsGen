import React, { useState, useEffect } from 'react';
import { Header } from './components/Header';
import { HeroStory } from './components/HeroStory';
import { TrendingSidebar } from './components/TrendingSidebar';
import { ArticleCard } from './components/ArticleCard';
import { ArticleDetail } from './components/ArticleDetail';
import { AdminStudio, AdminStudioTab, PublishResult } from './components/AdminStudio';
import { AdminLogin } from './components/AdminLogin';
import { Footer } from './components/Footer';
import { LegalPage } from './components/LegalPage';
import { Article, CategoryType } from './types';
import { INITIAL_ARTICLES } from './data/initialNews';
import { Sparkles, ChevronRight } from 'lucide-react';
import {
  AdminSettings,
  fetchAdminSettings,
  getDefaultAdminSettings,
  persistAdminSettings,
} from './utils/adminSettings';
import {
  adminAuthHeaders,
  getAdminToken,
  logoutAdmin,
  validateAdminSession,
} from './utils/adminAuth';
import { useSeo } from './hooks/useSeo';
import { SITE } from './config/site';
import {
  LEGAL_PATHS,
  LEGAL_TITLES,
  parseLegalPath,
  type LegalDocId,
} from './content/legal';

const ADMIN_BASE = '/admin';

const adminPathForTab = (tab: AdminStudioTab) => {
  if (tab === 'create') return `${ADMIN_BASE}/write`;
  if (tab === 'manage') return `${ADMIN_BASE}/manage`;
  return `${ADMIN_BASE}/settings`;
};

const parseAdminTab = (path: string): AdminStudioTab | null => {
  const normalized = path.replace(/\/+$/, '') || '/';
  if (
    normalized === ADMIN_BASE ||
    normalized === `${ADMIN_BASE}/write` ||
    normalized === '/genz/admin'
  ) {
    return 'create';
  }
  if (normalized === `${ADMIN_BASE}/manage`) return 'manage';
  if (normalized === `${ADMIN_BASE}/settings`) return 'settings';
  return null;
};

const isAdminPath = (path: string) => parseAdminTab(path) !== null;

export default function App() {
  const [articles, setArticles] = useState<Article[]>(INITIAL_ARTICLES);
  const [isLoading, setIsLoading] = useState(false);
  const [activeCategory, setActiveCategory] = useState<CategoryType>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [adminSettings, setAdminSettings] = useState<AdminSettings>(() =>
    getDefaultAdminSettings()
  );
  
  // Navigation State
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null);
  const [legalDoc, setLegalDoc] = useState<LegalDocId | null>(() =>
    typeof window !== 'undefined' ? parseLegalPath(window.location.pathname) : null
  );
  const [showAdmin, setShowAdmin] = useState(() =>
    typeof window !== 'undefined' && isAdminPath(window.location.pathname)
  );
  const [adminAuthenticated, setAdminAuthenticated] = useState(
    () => Boolean(getAdminToken())
  );
  const [adminSessionChecked, setAdminSessionChecked] = useState(false);
  const [adminTab, setAdminTab] = useState<AdminStudioTab>(() =>
    typeof window !== 'undefined'
      ? parseAdminTab(window.location.pathname) || 'create'
      : 'create'
  );

  // Light Mode Only
  const isDarkMode = false;

  // Dynamic SEO / document naming
  useSeo(
    showAdmin
      ? {
          title: adminAuthenticated ? 'Publishing Studio' : 'Staff Login',
          description: `Manage and publish stories on ${SITE.name}.`,
          path: adminPathForTab(adminTab),
          noIndex: true,
        }
      : legalDoc
        ? {
            title: LEGAL_TITLES[legalDoc],
            description: `${LEGAL_TITLES[legalDoc]} for ${SITE.name}.`,
            path: LEGAL_PATHS[legalDoc],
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

  // Validate admin session when entering /admin/*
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

  const handleSettingsChange = async (next: AdminSettings) => {
    setAdminSettings(next);
    try {
      const saved = await persistAdminSettings(next, adminAuthHeaders());
      setAdminSettings(saved);
    } catch (err) {
      console.error('Failed to save settings:', err);
    }
  };

  // Fetch articles from Express backend
  const fetchArticles = async () => {
    try {
      setIsLoading(true);
      const res = await fetch('/api/news');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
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
    fetchAdminSettings().then(setAdminSettings);
  }, []);

  // Keep open article badges (e.g. Trending) in sync after engagement recomputes
  useEffect(() => {
    if (!selectedArticle) return;
    const fresh = articles.find((a) => a.id === selectedArticle.id);
    if (
      fresh &&
      (fresh.isTrending !== selectedArticle.isTrending ||
        fresh.views !== selectedArticle.views)
    ) {
      setSelectedArticle(fresh);
    }
  }, [articles, selectedArticle]);

  // Sync UI from URL (admin at /admin/*, legal pages, articles by slug)
  const syncRouteFromUrl = () => {
    const path = window.location.pathname;
    const tab = parseAdminTab(path);

    if (tab) {
      setShowAdmin(true);
      setAdminTab(tab);
      setSelectedArticle(null);
      setLegalDoc(null);
      // Normalize legacy /genz/admin → /admin/write
      if (path.replace(/\/+$/, '') === '/genz/admin') {
        window.history.replaceState({}, '', adminPathForTab(tab));
      }
      return;
    }

    setShowAdmin(false);

    const legal = parseLegalPath(path);
    if (legal) {
      setLegalDoc(legal);
      setSelectedArticle(null);
      return;
    }

    setLegalDoc(null);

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

  const handleAdminTabChange = (tab: AdminStudioTab) => {
    setAdminTab(tab);
    const next = adminPathForTab(tab);
    if (window.location.pathname !== next) {
      window.history.pushState({}, '', next);
    }
  };

  // Open Admin Studio at /admin/write (login required)
  const handleOpenAdmin = () => {
    setShowAdmin(true);
    setSelectedArticle(null);
    setLegalDoc(null);
    setAdminTab('create');
    const next = adminPathForTab('create');
    if (window.location.pathname !== next) {
      window.history.pushState({}, '', next);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenLegal = (doc: LegalDocId) => {
    setLegalDoc(doc);
    setSelectedArticle(null);
    setShowAdmin(false);
    setSearchQuery('');
    const next = LEGAL_PATHS[doc];
    if (window.location.pathname !== next) {
      window.history.pushState({}, '', next);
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
    setLegalDoc(null);
    window.history.pushState({}, '', article.slug);
    // Increment views; server recomputes Trending from views + reading time
    fetch(`/api/news/${article.id}`)
      .then(() =>
        fetch('/api/news')
          .then((res) => (res.ok ? res.json() : null))
          .then((data) => {
            if (Array.isArray(data)) setArticles(data);
          })
      )
      .catch(() => {});
  };

  // Back to Main Feed handler
  const handleGoHome = () => {
    setSelectedArticle(null);
    setShowAdmin(false);
    setLegalDoc(null);
    setActiveCategory('All');
    setSearchQuery('');
    if (window.location.pathname !== '/') {
      window.history.pushState({}, '', '/');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
    // Refresh badges after reading-time engagement may have updated Trending
    fetch('/api/news')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data)) setArticles(data);
      })
      .catch(() => {});
  };

  // Admin Article Creation
  const handleCreateArticle = async (articleData: any): Promise<PublishResult> => {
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
        return { ok: false, error: 'Session expired. Please sign in again.' };
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { ok: false, error: data.error || 'Failed to publish article.' };
      }

      setArticles((prev) => [data, ...prev]);
      fetchArticles();
      return { ok: true, article: data as Article };
    } catch (err) {
      console.error('Failed to create article:', err);
      return { ok: false, error: 'Could not reach the server.' };
    }
  };

  // Admin Article Update
  const handleUpdateArticle = async (
    id: string,
    articleData: any
  ): Promise<PublishResult> => {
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
        return { ok: false, error: 'Session expired. Please sign in again.' };
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { ok: false, error: data.error || 'Failed to update article.' };
      }

      setArticles((prev) => prev.map((a) => (a.id === id ? data : a)));
      if (selectedArticle?.id === id) {
        setSelectedArticle(data);
      }
      return { ok: true, article: data as Article };
    } catch (err) {
      console.error('Failed to update article:', err);
      return { ok: false, error: 'Could not reach the server.' };
    }
  };

  // Admin Article Delete
  const handleDeleteArticle = async (id: string) => {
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
          setLegalDoc(null);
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
        {/* Admin Studio View at /admin/* */}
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
              activeTab={adminTab}
              onTabChange={handleAdminTabChange}
            />
          ) : (
            <AdminLogin
              onSuccess={handleAdminLoginSuccess}
              onCancel={handleGoHome}
            />
          )
        ) : legalDoc ? (
          <LegalPage
            docId={legalDoc}
            onBack={handleGoHome}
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
          <div className="space-y-5">
            {/* Top Grid: Featured Hero Story + Trending Sidebar */}
            {activeCategory === 'All' && !searchQuery && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 lg:items-start">
                <div className="lg:col-span-8 min-w-0">
                  <HeroStory
                    articles={topNewsArticles}
                    onSelectArticle={handleSelectArticle}
                  />
                </div>
                <div className="lg:col-span-4 lg:border-l lg:border-neutral-200 lg:pl-6 min-w-0">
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
          setLegalDoc(null);
          setShowAdmin(false);
          setSearchQuery('');
          if (window.location.pathname !== '/') {
            window.history.pushState({}, '', '/');
          }
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenAdmin={handleOpenAdmin}
        onOpenLegal={handleOpenLegal}
      />
    </div>
  );
}
