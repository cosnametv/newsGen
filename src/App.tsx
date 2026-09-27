import React, { useState, useEffect, useRef } from 'react';
import { Header } from './components/Header';
import { HeroStory } from './components/HeroStory';
import { TrendingSidebar } from './components/TrendingSidebar';
import { ArticleCard } from './components/ArticleCard';
import { ArticleDetail } from './components/ArticleDetail';
import { ArticleDetailSkeleton } from './components/ArticleDetailSkeleton';
import { AdminStudio, AdminStudioTab, PublishResult } from './components/AdminStudio';
import { AdminLogin } from './components/AdminLogin';
import { Footer } from './components/Footer';
import { LegalPage } from './components/LegalPage';
import { Article, CategoryType } from './types';
import { Sparkles, ChevronRight } from 'lucide-react';
import {
  categoryPath,
  findCategoryByPath,
} from './utils/categoryPath';
import {
  findArticleByPath,
  isHomePath,
  isUnresolvedDeepPath,
  slugLookupCandidates,
} from './utils/routeMatch';
import {
  loadArticlesCache,
  saveArticlesCache,
} from './utils/articlesCache';
import { HomeFeedSkeleton } from './components/HomeFeedSkeleton';
import {
  AdminSettings,
  DEFAULT_CATEGORIES,
  fetchAdminSettings,
  getDefaultAdminSettings,
  loadSettingsCache,
  persistAdminSettings,
} from './utils/adminSettings';
import {
  adminAuthHeaders,
  getAdminToken,
  getStaffProfile,
  logoutAdmin,
  validateAdminSession,
  type StaffProfile,
} from './utils/adminAuth';
import {
  canUseStudioSupabase,
  studioCreateArticle,
  studioDeleteArticle,
  studioUpdateArticle,
} from './utils/studioNews';
import { publicSupabase } from './utils/studioClient';
import { mapArticle, type ArticleRow } from './server/articles';
import { useSeo } from './hooks/useSeo';
import { AdsterraNative, AdsterraStickyFooter, AdsterraStrip } from './components/AdSlot';
import { SITE, mergeKeywords } from './config/site';
import {
  LEGAL_PATHS,
  LEGAL_TITLES,
  parseLegalPath,
  type LegalDocId,
} from './content/legal';

const ADMIN_BASE = '/admin';

const adminPathForTab = (tab: AdminStudioTab) => {
  if (tab === 'overview') return `${ADMIN_BASE}/overview`;
  if (tab === 'create') return `${ADMIN_BASE}/write`;
  if (tab === 'manage') return `${ADMIN_BASE}/manage`;
  if (tab === 'posters') return `${ADMIN_BASE}/posters`;
  return `${ADMIN_BASE}/settings`;
};

const parseAdminTab = (path: string): AdminStudioTab | null => {
  const normalized = path.replace(/\/+$/, '') || '/';
  if (normalized === `${ADMIN_BASE}/overview`) return 'overview';
  if (
    normalized === ADMIN_BASE ||
    normalized === `${ADMIN_BASE}/write` ||
    normalized === '/genz/admin'
  ) {
    return 'create';
  }
  if (normalized === `${ADMIN_BASE}/manage`) return 'manage';
  if (normalized === `${ADMIN_BASE}/posters`) return 'posters';
  if (normalized === `${ADMIN_BASE}/settings`) return 'settings';
  return null;
};

const isAdminPath = (path: string) => parseAdminTab(path) !== null;

async function resolveArticleByPath(path: string): Promise<Article | null> {
  const db = publicSupabase();
  if (db) {
    for (const slug of slugLookupCandidates(path)) {
      const { data, error } = await db
        .from('articles')
        .select('*')
        .ilike('slug', slug)
        .maybeSingle();
      if (!error && data) return mapArticle(data as ArticleRow);
    }
  }

  try {
    const slugRes = await fetch(
      `/api/news/by-slug?slug=${encodeURIComponent(path)}`
    );
    if (!slugRes.ok) return null;
    const article = (await slugRes.json()) as Article;
    return article?.id ? article : null;
  } catch {
    return null;
  }
}

export default function App() {
  const initialPath =
    typeof window !== 'undefined' ? window.location.pathname : '/';
  const cachedArticles =
    typeof window !== 'undefined' ? loadArticlesCache() : null;
  const cachedSettings =
    typeof window !== 'undefined' ? loadSettingsCache() : null;
  const [articles, setArticles] = useState<Article[]>(() => cachedArticles || []);
  const [isLoading, setIsLoading] = useState(() => !cachedArticles?.length);
  const [articlesReady, setArticlesReady] = useState(() =>
    Boolean(cachedArticles && cachedArticles.length > 0)
  );
  const [adminSettings, setAdminSettings] = useState<AdminSettings>(
    () => cachedSettings || getDefaultAdminSettings()
  );
  const settingsEpochRef = useRef(0);
  const [activeCategory, setActiveCategory] = useState<CategoryType>(() => {
    if (typeof window === 'undefined') return 'All';
    return (
      findCategoryByPath(initialPath, cachedSettings?.categories || [
        ...DEFAULT_CATEGORIES,
      ]) || 'All'
    );
  });
  const [searchQuery, setSearchQuery] = useState('');

  // Navigation State — resolve article from URL on first paint when possible
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(() =>
    typeof window !== 'undefined' && cachedArticles
      ? findArticleByPath(initialPath, cachedArticles) || null
      : null
  );
  const selectedArticleRef = useRef<Article | null>(selectedArticle);
  selectedArticleRef.current = selectedArticle;
  const [routePending, setRoutePending] = useState(() => {
    if (typeof window === 'undefined') return false;
    return isUnresolvedDeepPath(initialPath, {
      articles: cachedArticles || [],
      categories: cachedSettings?.categories || [...DEFAULT_CATEGORIES],
      isAdmin: isAdminPath,
      parseLegal: parseLegalPath,
      findCategory: findCategoryByPath,
    });
  });
  // Cached feed must not count as "this URL is resolved" — wait for slug lookup
  const [deepLinkChecked, setDeepLinkChecked] = useState(() => !routePending);
  const [legalDoc, setLegalDoc] = useState<LegalDocId | null>(() =>
    typeof window !== 'undefined' ? parseLegalPath(window.location.pathname) : null
  );
  const [showAdmin, setShowAdmin] = useState(() =>
    typeof window !== 'undefined' && isAdminPath(window.location.pathname)
  );
  const [adminAuthenticated, setAdminAuthenticated] = useState(
    () => Boolean(getAdminToken())
  );
  const [staffProfile, setStaffProfile] = useState<StaffProfile | null>(() =>
    getStaffProfile()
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
            description: `${LEGAL_TITLES[legalDoc]} for ${SITE.name}, Kenya's youth digital news network.`,
            path: LEGAL_PATHS[legalDoc],
            keywords: mergeKeywords(LEGAL_TITLES[legalDoc], SITE.name),
          }
      : selectedArticle
        ? {
            title: selectedArticle.title,
            description: selectedArticle.subtitle || SITE.description,
            path: selectedArticle.slug,
            image: selectedArticle.imageUrl,
            videoUrl: selectedArticle.videoUrl,
            content: selectedArticle.content,
            type: 'article',
            keywords: mergeKeywords(
              selectedArticle.tags,
              selectedArticle.category,
              `${selectedArticle.category} news Kenya`
            ),
            author: selectedArticle.author?.name,
            section: selectedArticle.category,
            publishedTime: selectedArticle.publishedAt,
            modifiedTime: selectedArticle.updatedAt || selectedArticle.publishedAt,
          }
        : activeCategory !== 'All'
          ? {
              title: `${activeCategory} News`,
              description: `Latest ${activeCategory} news from Kenya and East Africa on ${SITE.name}. ${SITE.tagline}.`,
              path: categoryPath(activeCategory),
              keywords: mergeKeywords(
                `${activeCategory} news Kenya`,
                `${activeCategory} East Africa`,
                activeCategory
              ),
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
      const profile = await validateAdminSession();
      if (!cancelled) {
        setAdminAuthenticated(Boolean(profile));
        setStaffProfile(profile);
        setAdminSessionChecked(true);
      }
    };
    check();
    return () => {
      cancelled = true;
    };
  }, [showAdmin]);

  useEffect(() => {
    if (staffProfile?.role === 'editor' && adminTab === 'settings') {
      setAdminTab('create');
      if (window.location.pathname !== adminPathForTab('create')) {
        window.history.replaceState({}, '', adminPathForTab('create'));
      }
    }
  }, [staffProfile, adminTab]);

  const handleSettingsChange = async (next: AdminSettings) => {
    const previous = adminSettings;
    settingsEpochRef.current += 1;
    setAdminSettings(next);
    try {
      const saved = await persistAdminSettings(next, adminAuthHeaders());
      setAdminSettings(saved);
    } catch (err) {
      setAdminSettings(previous);
      console.error('Failed to save settings:', err);
      throw err instanceof Error ? err : new Error('Failed to save settings');
    }
  };

  // Fetch live articles (+ cache). Never use demo/seed content.
  const fetchArticles = async () => {
    try {
      setIsLoading(true);
      const db = publicSupabase();
      if (db) {
        const { data, error } = await db
          .from('articles')
          .select('*')
          .order('published_at', { ascending: false });
        if (!error && Array.isArray(data)) {
          const mapped = data.map((row) => mapArticle(row as ArticleRow));
          setArticles(mapped);
          saveArticlesCache(mapped);
          return;
        }
      }
      const res = await fetch('/api/news');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          setArticles(data);
          saveArticlesCache(data);
        }
      }
    } catch (err) {
      console.error('Failed to fetch news from API:', err);
    } finally {
      setIsLoading(false);
      setArticlesReady(true);
    }
  };

  useEffect(() => {
    let cancelled = false;
    const path = window.location.pathname;
    const cached = loadArticlesCache() || [];

    const boot = async () => {
      fetchAdminSettings().then((settings) => {
        if (!cancelled && settingsEpochRef.current === 0) {
          setAdminSettings(settings);
        }
      });

      // Direct article link: resolve by slug in parallel with the feed so a
      // cached homepage never paints before the shared story is ready.
      const needsArticleResolve =
        !isHomePath(path) &&
        !isAdminPath(path) &&
        !parseLegalPath(path) &&
        !findCategoryByPath(
          path,
          cachedSettings?.categories || [...DEFAULT_CATEGORIES]
        ) &&
        !findArticleByPath(path, cached);

      const slugTask = needsArticleResolve
        ? resolveArticleByPath(path).then((article) => {
            if (!cancelled && article) {
              setSelectedArticle(article);
              setRoutePending(false);
            }
            return article;
          })
        : Promise.resolve(null);

      await Promise.all([slugTask, fetchArticles()]);
      if (!cancelled) setDeepLinkChecked(true);
    };

    boot();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!articlesReady) return;
    saveArticlesCache(articles);
  }, [articles, articlesReady]);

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

  // Sync UI from URL (admin at /admin/*, legal pages, categories, articles by slug)
  const syncRouteFromUrl = () => {
    const path = window.location.pathname;
    const tab = parseAdminTab(path);

    if (tab) {
      setShowAdmin(true);
      setAdminTab(tab);
      setSelectedArticle(null);
      setLegalDoc(null);
      setRoutePending(false);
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
      setRoutePending(false);
      return;
    }

    setLegalDoc(null);

    if (!isHomePath(path)) {
      const match = findArticleByPath(path, articles);
      if (match) {
        setSelectedArticle(match);
        setRoutePending(false);
        return;
      }

      const category = findCategoryByPath(path, adminSettings.categories);
      if (category) {
        setSelectedArticle(null);
        setActiveCategory(category);
        setSearchQuery('');
        setRoutePending(false);
        return;
      }

      // Already viewing this URL from Visit / by-slug — keep it, never flash empty
      const current = selectedArticleRef.current;
      if (current && findArticleByPath(path, [current])) {
        setRoutePending(false);
        return;
      }

      // Deep link not resolved yet — keep the article skeleton, never the home feed
      if (!deepLinkChecked) {
        setRoutePending(true);
        return;
      }

      setSelectedArticle(null);
      setRoutePending(false);
      return;
    }

    setSelectedArticle(null);
    setRoutePending(false);
    setActiveCategory('All');
  };

  useEffect(() => {
    syncRouteFromUrl();
    window.addEventListener('popstate', syncRouteFromUrl);
    return () => window.removeEventListener('popstate', syncRouteFromUrl);
  }, [articles, adminSettings.categories, articlesReady, deepLinkChecked]);

  const handleSelectCategory = (cat: CategoryType) => {
    if (cat === 'All') {
      handleGoHome();
      return;
    }
    setActiveCategory(cat);
    setSelectedArticle(null);
    setRoutePending(false);
    setDeepLinkChecked(true);
    setLegalDoc(null);
    setShowAdmin(false);
    setSearchQuery('');
    const next = categoryPath(cat);
    if (window.location.pathname !== next) {
      window.history.pushState({}, '', next);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const handleAdminTabChange = (tab: AdminStudioTab) => {
    const nextTab =
      staffProfile?.role !== 'admin' && tab === 'settings' ? 'create' : tab;
    setAdminTab(nextTab);
    const next = adminPathForTab(nextTab);
    if (window.location.pathname !== next) {
      window.history.pushState({}, '', next);
    }
  };

  const handleOpenLegal = (doc: LegalDocId) => {
    setLegalDoc(doc);
    setSelectedArticle(null);
    setRoutePending(false);
    setDeepLinkChecked(true);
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
    setStaffProfile(getStaffProfile());
  };

  const handleAdminLogout = async () => {
    const started = Date.now();
    await logoutAdmin();
    const wait = Math.max(0, 550 - (Date.now() - started));
    if (wait) {
      await new Promise((resolve) => window.setTimeout(resolve, wait));
    }
    setAdminAuthenticated(false);
    setStaffProfile(null);
  };

  // Article selection handler (updates browser history URL slug cleanly)
  const handleSelectArticle = (article: Article) => {
    const slug = article.slug?.startsWith('/')
      ? article.slug
      : `/${article.slug || ''}`.replace(/\/+/g, '/');
    if (!slug || slug === '/') return;

    setRoutePending(false);
    setDeepLinkChecked(true);
    setLegalDoc(null);
    setShowAdmin(false);
    setSelectedArticle({ ...article, slug });
    window.history.pushState({}, '', slug);
    window.scrollTo({ top: 0, behavior: 'smooth' });

    // Keep the feed in sync from the database (not the Vercel /api/news fallback).
    void fetchArticles();
  };

  // Back to Main Feed handler
  const handleGoHome = () => {
    setSelectedArticle(null);
    setRoutePending(false);
    setDeepLinkChecked(true);
    setShowAdmin(false);
    setLegalDoc(null);
    setActiveCategory('All');
    setSearchQuery('');
    if (window.location.pathname !== '/') {
      window.history.pushState({}, '', '/');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
    void fetchArticles();
  };

  const handleViewRecorded = (articleId: string, views: number) => {
    setArticles((prev) => {
      const next = prev.map((article) =>
        article.id === articleId ? { ...article, views } : article
      );
      saveArticlesCache(next);
      return next;
    });
    setSelectedArticle((prev) =>
      prev?.id === articleId ? { ...prev, views } : prev
    );
  };

  // Admin Article Creation
  const handleCreateArticle = async (articleData: any): Promise<PublishResult> => {
    try {
      if (canUseStudioSupabase()) {
        const result = await studioCreateArticle(articleData);
        if (!result.ok) return result;
        setArticles((prev) => [result.article, ...prev]);
        fetchArticles();
        return result;
      }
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
      if (canUseStudioSupabase()) {
        const result = await studioUpdateArticle(id, articleData);
        if (!result.ok) return result;
        setArticles((prev) => prev.map((a) => (a.id === id ? result.article : a)));
        if (selectedArticle?.id === id) setSelectedArticle(result.article);
        return result;
      }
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
  const handleDeleteArticle = async (id: string): Promise<PublishResult> => {
    try {
      if (canUseStudioSupabase()) {
        const result = await studioDeleteArticle(id);
        if (!result.ok) return result;
        setArticles((prev) => prev.filter((a) => a.id !== id));
        if (selectedArticle?.id === id) handleGoHome();
        return result;
      }
      const res = await fetch(`/api/news/${id}`, {
        method: 'DELETE',
        headers: { ...adminAuthHeaders() },
      });
      if (res.status === 401) {
        setAdminAuthenticated(false);
        return { ok: false, error: 'Session expired. Please sign in again.' };
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { ok: false, error: data.error || 'Failed to delete article.' };
      }
      setArticles((prev) => prev.filter((a) => a.id !== id));
      if (selectedArticle?.id === id) {
        handleGoHome();
      }
      return { ok: true, article: { id } as Article };
    } catch (err) {
      console.error('Failed to delete article:', err);
      return { ok: false, error: 'Could not reach the server.' };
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
        activeCategory={
          selectedArticle || routePending || legalDoc
            ? ''
            : activeCategory
        }
        categories={adminSettings.categories}
        articles={articles}
        onSelectCategory={handleSelectCategory}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onSelectArticle={handleSelectArticle}
        onGoHome={handleGoHome}
        isDarkMode={isDarkMode}
        studioMode={showAdmin && adminAuthenticated}
      />

      {/* Main App Body */}
      <main
        className={
          showAdmin && adminAuthenticated
            ? 'w-full flex-1 min-h-0'
            : 'w-full flex-1 max-w-screen-2xl mx-auto px-4 sm:px-6 py-4'
        }
      >
        {/* Admin Studio View at /admin/* */}
        {showAdmin ? (
          !adminSessionChecked ? (
            <div className="min-h-[50vh] flex items-center justify-center text-sm text-neutral-500 font-semibold">
              Checking session...
            </div>
          ) : adminAuthenticated ? (
            <AdminStudio
              articles={
                staffProfile?.role === 'editor'
                  ? articles.filter(
                      (a) =>
                        a.author?.name?.toLowerCase() ===
                        staffProfile.displayName.toLowerCase()
                    )
                  : articles
              }
              settings={adminSettings}
              staff={staffProfile}
              onStaffProfileChange={setStaffProfile}
              onSettingsChange={handleSettingsChange}
              onCreateArticle={handleCreateArticle}
              onUpdateArticle={handleUpdateArticle}
              onDeleteArticle={handleDeleteArticle}
              onViewArticle={handleSelectArticle}
              onLogout={handleAdminLogout}
              onRefreshArticles={fetchArticles}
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
          /* Article / blog view */
          <div className="space-y-5">
            <AdsterraStrip />
            <ArticleDetail
              article={selectedArticle}
              allArticles={articles}
              onBack={handleGoHome}
              onSelectArticle={handleSelectArticle}
              onLikeArticle={handleLikeArticle}
              onAddComment={handleAddComment}
              onViewRecorded={handleViewRecorded}
            />
          </div>
        ) : routePending || !deepLinkChecked ? (
          <ArticleDetailSkeleton />
        ) : !articlesReady && articles.length === 0 ? (
          <HomeFeedSkeleton />
        ) : (
          /* Main Feed View */
          <div className="space-y-5">
            <AdsterraStrip />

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

            {activeCategory !== 'All' && !searchQuery && (
              <div className="flex items-center gap-2 pb-1 border-b-2 border-neutral-200">
                <span className="w-1 h-6 bg-red-600 rounded-full" />
                <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-neutral-900 uppercase">
                  {activeCategory}
                </h1>
              </div>
            )}

            {searchQuery.trim() && (
              <div className="flex items-baseline gap-2 pb-1 border-b-2 border-neutral-200">
                <span className="w-1 h-6 bg-red-600 rounded-full shrink-0 self-center" />
                <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-neutral-900">
                  <span className="text-red-600 uppercase tracking-wider text-xs sm:text-sm">
                    Showing results for
                  </span>{' '}
                  <span>“{searchQuery.trim()}”</span>
                </h1>
              </div>
            )}

            {filteredArticles.length === 0 ? (
              <div className="text-center py-12 border border-neutral-200 p-6 space-y-3">
                <Sparkles className="w-10 h-10 text-red-500 mx-auto" />
                <h3 className="font-extrabold text-lg text-neutral-900">
                  No stories found
                </h3>
                <p className="text-xs text-neutral-500 max-w-md mx-auto">
                  Nothing matched this search or category. Try another keyword, or browse Home for the latest stories.
                </p>
                <button
                  onClick={handleGoHome}
                  className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold shadow-md hover:bg-red-700 transition-colors"
                >
                  Back to Home
                </button>
              </div>
            ) : activeCategory === 'All' && !searchQuery ? (
              <div className="space-y-8">
                {adminSettings.categories
                  .map((subTopic) => ({
                    subTopic,
                    subArticles: articles
                      .filter((art) => art.category === subTopic)
                      .slice(0, 3),
                  }))
                  .filter((group) => group.subArticles.length > 0)
                  .map((group) => (
                    <React.Fragment key={group.subTopic}>
                      <section className="space-y-3">
                        <div className="flex items-center justify-between pb-2 border-b-2 border-neutral-200">
                          <div className="flex items-center gap-2">
                            <span className="w-1 h-5 bg-red-600 rounded-full" />
                            <h3 className="text-lg font-extrabold tracking-tight text-neutral-900 uppercase">
                              {group.subTopic}
                            </h3>
                          </div>

                          <button
                            onClick={() => handleSelectCategory(group.subTopic)}
                            className="flex items-center gap-1 text-xs font-extrabold text-red-600 hover:text-red-700 uppercase tracking-wider group transition-colors"
                          >
                            <span>More</span>
                            <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                          {group.subArticles.map((article) => (
                            <ArticleCard
                              key={article.id}
                              article={article}
                              onSelectArticle={handleSelectArticle}
                            />
                          ))}
                        </div>
                      </section>
                      {['politics', 'sports', 'entertainment'].includes(
                        group.subTopic.toLowerCase()
                      ) ? (
                        <AdsterraNative />
                      ) : null}
                    </React.Fragment>
                  ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredArticles.map((article, idx) => (
                  <React.Fragment key={article.id}>
                    <ArticleCard
                      article={article}
                      onSelectArticle={handleSelectArticle}
                    />
                    {(idx + 1) % 6 === 0 ? (
                      <div className="col-span-full">
                        <AdsterraNative />
                      </div>
                    ) : null}
                  </React.Fragment>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Footer */}
      <Footer
        onOpenLegal={handleOpenLegal}
      />
      {!showAdmin && !legalDoc ? <AdsterraStickyFooter /> : null}
    </div>
  );
}
