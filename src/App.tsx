import { useState, useEffect, useRef } from 'react';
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
import { AuthorPage } from './components/AuthorPage';
import { Article, CategoryType } from './types';
import { Sparkles, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  authorPath,
  authorSlug,
  buildAuthorBio,
  isAuthorPath,
  parseAuthorSlug,
} from './utils/authorPath';
import { addCalendarDays, nairobiDateISO } from './utils/viewDays';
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
  isArticlesCacheFresh,
  loadArticlesCache,
  saveArticlesCache,
} from './utils/articlesCache';
import { rankSearchArticles } from './utils/fuzzySearch';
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
import { ARTICLE_LIST_COLUMNS, mapArticle, type ArticleRow } from './server/articles';
import { useSeo } from './hooks/useSeo';
import { selectTopNews } from './utils/topNews';
import { MonetagAds } from './components/MonetagAds';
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

async function resolveArticleByPath(
  path: string,
  articleId?: string
): Promise<Article | null> {
  const db = publicSupabase();
  if (db) {
    if (articleId) {
      const { data, error } = await db
        .from('articles')
        .select('*')
        .eq('id', articleId)
        .maybeSingle();
      if (!error && data) return mapArticle(data as ArticleRow);
    }

    for (const slug of slugLookupCandidates(path)) {
      const { data: exact, error: exactErr } = await db
        .from('articles')
        .select('*')
        .eq('slug', slug)
        .maybeSingle();
      if (!exactErr && exact) return mapArticle(exact as ArticleRow);

      const { data, error } = await db
        .from('articles')
        .select('*')
        .ilike('slug', slug)
        .maybeSingle();
      if (!error && data) return mapArticle(data as ArticleRow);
    }
  }

  if (articleId) {
    try {
      const idRes = await fetch(`/api/news/${encodeURIComponent(articleId)}`);
      if (idRes.ok) {
        const article = (await idRes.json()) as Article;
        if (article?.id) return article;
      }
    } catch {
      // fall through to slug lookup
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
  const [currentPage, setCurrentPage] = useState(1);
  const moreNewsRef = useRef<HTMLElement>(null);
  const fetchInFlightRef = useRef<Promise<void> | null>(null);
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(min-width: 1024px)').matches
      : true
  );
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = (event: MediaQueryListEvent) => setIsDesktop(event.matches);
    setIsDesktop(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  const lastFetchedAtRef = useRef<number>(
    typeof window !== 'undefined' && isArticlesCacheFresh()
      ? Date.now()
      : 0
  );
  const [bodyLoading, setBodyLoading] = useState(false);
  const [bodyError, setBodyError] = useState(false);
  const [bodyRetryNonce, setBodyRetryNonce] = useState(0);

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
      isAuthor: isAuthorPath,
    });
  });
  // Cached feed must not count as "this URL is resolved" — wait for slug lookup
  const [deepLinkChecked, setDeepLinkChecked] = useState(() => !routePending);
  const [legalDoc, setLegalDoc] = useState<LegalDocId | null>(() =>
    typeof window !== 'undefined' ? parseLegalPath(window.location.pathname) : null
  );
  const [authorViewSlug, setAuthorViewSlug] = useState<string | null>(() =>
    typeof window !== 'undefined' ? parseAuthorSlug(window.location.pathname) : null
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

  // Resolve display name for the active author profile route
  const activeAuthorArticles = authorViewSlug
    ? articles.filter(
        (a) => authorSlug(a.author?.name || 'GenZ TV Editorial') === authorViewSlug
      )
    : [];
  const activeAuthorName = authorViewSlug
    ? activeAuthorArticles[0]?.author?.name ||
      authorViewSlug
        .split('-')
        .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
        .join(' ')
    : '';

  // Dynamic SEO / document naming
  useSeo(
    showAdmin
      ? {
          title: adminAuthenticated ? 'Publishing Studio' : 'Staff Login',
          description: `Manage and publish stories on ${SITE.name}.`,
          path: adminPathForTab(adminTab),
          noIndex: true,
        }
      : authorViewSlug
          ? {
              title: activeAuthorName,
              description: buildAuthorBio(
                activeAuthorName,
                activeAuthorArticles[0]?.author?.role,
                [...new Set(activeAuthorArticles.map((a) => a.category).filter(Boolean))]
              ),
              path: `/author/${authorViewSlug}`,
              type: 'profile',
              author: activeAuthorName,
              keywords: mergeKeywords(activeAuthorName, 'Articles', SITE.name),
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

  // Fetch live articles with stale-while-revalidate caching. Never use demo/seed content.
  const fetchArticles = async (options?: { force?: boolean; silent?: boolean }) => {
    const force = Boolean(options?.force);
    const silent = Boolean(options?.silent);
    if (!force && lastFetchedAtRef.current && Date.now() - lastFetchedAtRef.current < 60_000) {
      return;
    }
    if (fetchInFlightRef.current) {
      return fetchInFlightRef.current;
    }
    const run = (async () => {
      try {
        if (!silent && articles.length === 0) {
          setIsLoading(true);
        }
        try {
          const url = force ? `/api/news?refresh=1&_=${Date.now()}` : '/api/news';
          const res = await fetch(
            url,
            force
              ? { cache: 'no-store', headers: { ...adminAuthHeaders() } }
              : undefined
          );
          if (res.ok) {
            const data = await res.json();
            if (Array.isArray(data)) {
              setArticles(data);
              saveArticlesCache(data);
              lastFetchedAtRef.current = Date.now();
              return;
            }
          }
        } catch {
          /* fall back to direct Supabase read */
        }
        const db = publicSupabase();
        if (db) {
          const { data, error } = await db
            .from('articles')
            .select(ARTICLE_LIST_COLUMNS)
            .order('published_at', { ascending: false });
          if (!error && Array.isArray(data)) {
            const weeklyMap = new Map<string, number>();
            try {
              const today = nairobiDateISO();
              const fromDay = addCalendarDays(today, -6);
              const { data: dayRows, error: dayErr } = await db
                .from('article_view_days')
                .select('article_id, views')
                .gte('day', fromDay)
                .lte('day', today);
              if (!dayErr && Array.isArray(dayRows)) {
                for (const row of dayRows) {
                  const id = String((row as { article_id?: string }).article_id || '');
                  const v = Number((row as { views?: number }).views) || 0;
                  if (id && v > 0) weeklyMap.set(id, (weeklyMap.get(id) || 0) + v);
                }
              }
            } catch {
              // Optional table — fall back gracefully
            }
            const mapped = data.map((row) => {
              const articleRow = (row as unknown) as ArticleRow;
              return mapArticle({
                ...articleRow,
                weekly_views: weeklyMap.has(articleRow.id)
                  ? weeklyMap.get(articleRow.id)
                  : undefined,
              });
            });
            setArticles(mapped);
            saveArticlesCache(mapped);
            lastFetchedAtRef.current = Date.now();
          }
        }
      } catch (err) {
        console.error('Failed to fetch news from API:', err);
      } finally {
        fetchInFlightRef.current = null;
        setIsLoading(false);
        setArticlesReady(true);
      }
    })();
    fetchInFlightRef.current = run;
    return run;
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
        !isAuthorPath(path) &&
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

      await Promise.all([slugTask, fetchArticles({ silent: cached.length > 0 })]);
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

  // Reset pagination whenever category or search changes
  useEffect(() => {
    setCurrentPage(1);
  }, [activeCategory, searchQuery]);

  // Hydrate full article body when opened from slim cache or missing content
  useEffect(() => {
    if (!selectedArticle) {
      setBodyLoading(false);
      setBodyError(false);
      return;
    }
    if (selectedArticle.content?.trim()) {
      setBodyLoading(false);
      setBodyError(false);
      return;
    }
    let cancelled = false;
    setBodyLoading(true);
    setBodyError(false);
    resolveArticleByPath(selectedArticle.slug, selectedArticle.id)
      .then((full) => {
        if (cancelled) return;
        if (full?.content?.trim()) {
          setSelectedArticle((prev) => (prev?.id === full.id ? full : prev));
          setArticles((prev) => prev.map((a) => (a.id === full.id ? full : a)));
          setBodyError(false);
        } else {
          setBodyError(true);
        }
      })
      .catch(() => {
        if (!cancelled) setBodyError(true);
      })
      .finally(() => {
        if (!cancelled) setBodyLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedArticle?.id, selectedArticle?.content, selectedArticle?.slug, bodyRetryNonce]);

  // Keep open article badges (e.g. Trending) in sync after engagement recomputes
  useEffect(() => {
    if (!selectedArticle) return;
    const fresh = articles.find((a) => a.id === selectedArticle.id);
    if (
      fresh &&
      (fresh.isTrending !== selectedArticle.isTrending ||
        fresh.views !== selectedArticle.views)
    ) {
      setSelectedArticle((prev) =>
        prev && prev.id === fresh.id
          ? {
              ...prev,
              isTrending: fresh.isTrending,
              views: fresh.views,
              weeklyViews: fresh.weeklyViews ?? prev.weeklyViews,
            }
          : prev
      );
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
      setAuthorViewSlug(null);
      setRoutePending(false);
      // Normalize legacy /genz/admin → /admin/write
      if (path.replace(/\/+$/, '') === '/genz/admin') {
        window.history.replaceState({}, '', adminPathForTab(tab));
      }
      return;
    }

    setShowAdmin(false);

    const parsedAuthor = parseAuthorSlug(path);
    if (parsedAuthor) {
      setAuthorViewSlug(parsedAuthor);
      setLegalDoc(null);
      setSelectedArticle(null);
      setRoutePending(false);
      return;
    }

    setAuthorViewSlug(null);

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
        setSelectedArticle((prev) =>
          prev &&
          prev.id === match.id &&
          prev.content?.trim() &&
          !match.content?.trim()
            ? {
                ...match,
                content: prev.content,
                comments: prev.comments?.length ? prev.comments : match.comments,
              }
            : match
        );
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
    setAuthorViewSlug(null);
    setShowAdmin(false);
    setSearchQuery('');
    const next = categoryPath(cat);
    if (window.location.pathname !== next) {
      window.history.pushState({}, '', next);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectAuthor = (authorName: string) => {
    const slug = authorSlug(authorName);
    if (!slug) {
      handleGoHome();
      return;
    }
    setAuthorViewSlug(slug);
    setLegalDoc(null);
    setSelectedArticle(null);
    setRoutePending(false);
    setDeepLinkChecked(true);
    setShowAdmin(false);
    setSearchQuery('');
    const next = authorPath(authorName);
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
    setAuthorViewSlug(null);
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
    setAuthorViewSlug(null);
    setShowAdmin(false);
    setBodyError(false);
    setBodyLoading(!article.content?.trim());
    setSelectedArticle({ ...article, slug });
    window.history.pushState({}, '', slug);
    window.scrollTo({ top: 0, behavior: 'smooth' });

    // Revalidate quietly only if cache is stale
    void fetchArticles({ silent: true });
  };

  // Back to Main Feed handler
  const handleGoHome = () => {
    setSelectedArticle(null);
    setRoutePending(false);
    setDeepLinkChecked(true);
    setShowAdmin(false);
    setLegalDoc(null);
    setAuthorViewSlug(null);
    setActiveCategory('All');
    setSearchQuery('');
    setCurrentPage(1);
    if (window.location.pathname !== '/') {
      window.history.pushState({}, '', '/');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
    void fetchArticles({ silent: true });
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
        fetchArticles({ force: true, silent: true });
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
      fetchArticles({ force: true, silent: true });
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

  // Filter Articles for Main Feed (with typo-tolerant search)
  const categoryFiltered = articles.filter(
    (a) =>
      activeCategory === 'All' ||
      a.category.toLowerCase() === activeCategory.toLowerCase()
  );
  const filteredArticles = searchQuery.trim()
    ? rankSearchArticles(categoryFiltered, searchQuery)
    : categoryFiltered;

  // Top News is only stories marked in the studio, newest first.
  const topNewsArticles = selectTopNews(articles);
  const topNewsIds = new Set(topNewsArticles.map((article) => article.id));

  // Pagination (30 articles per page)
  const ARTICLES_PER_PAGE = 30;
  const isHomeMixed = activeCategory === 'All' && !searchQuery.trim();

  // Fill the space directly below HeroStory in the left column with mixed recent stories
  const afterHeroArticles = isHomeMixed
    ? (() => {
        const nonTop = articles.filter((a) => !topNewsIds.has(a.id));
        const pool = nonTop.length >= 4 ? nonTop : articles;
        return pool.slice(0, 6);
      })()
    : [];
  const afterHeroIds = new Set(afterHeroArticles.map((a) => a.id));

  const mainFeedPool = isHomeMixed
    ? (() => {
        const rest = articles.filter((a) => !afterHeroIds.has(a.id));
        return rest.length > 0 ? rest : articles;
      })()
    : filteredArticles;

  const totalPages = Math.max(1, Math.ceil(mainFeedPool.length / ARTICLES_PER_PAGE));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const pagedArticles = mainFeedPool.slice(
    (safePage - 1) * ARTICLES_PER_PAGE,
    safePage * ARTICLES_PER_PAGE
  );

  const goToPage = (page: number) => {
    const next = Math.min(Math.max(1, page), totalPages);
    setCurrentPage(next);
    if (isHomeMixed && moreNewsRef.current) {
      moreNewsRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  useEffect(() => {
    // Keep a human-readable site label in the browser tab for screen readers / a11y trees
    document.documentElement.dataset.site = SITE.name;
  }, []);

  return (
    <div className="min-h-screen bg-[#f6f4ef] text-[#464b52] font-sans antialiased flex flex-col">
      {/* Header Bar */}
      <Header
        activeCategory={
          selectedArticle || routePending || legalDoc || authorViewSlug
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
        ) : authorViewSlug ? (
          <AuthorPage
            authorName={activeAuthorName}
            authorSlug={authorViewSlug}
            articles={activeAuthorArticles}
            allArticles={articles}
            loading={!articlesReady}
            onGoHome={handleGoHome}
            onSelectArticle={handleSelectArticle}
            onOpenLegal={handleOpenLegal}
          />
        ) : legalDoc ? (
          <LegalPage
            docId={legalDoc}
            onBack={handleGoHome}
          />
        ) : selectedArticle ? (
          /* Article / blog view */
          <div className="space-y-5">
            <ArticleDetail
              article={selectedArticle}
              allArticles={articles}
              onBack={handleGoHome}
              onSelectCategory={handleSelectCategory}
              onSelectAuthor={handleSelectAuthor}
              onSelectArticle={handleSelectArticle}
              onLikeArticle={handleLikeArticle}
              onAddComment={handleAddComment}
              onViewRecorded={handleViewRecorded}
              contentLoading={bodyLoading}
              contentError={bodyError}
              onRetryContent={() => setBodyRetryNonce((n) => n + 1)}
            />
          </div>
        ) : routePending || !deepLinkChecked ? (
          <ArticleDetailSkeleton />
        ) : !articlesReady && articles.length === 0 ? (
          <HomeFeedSkeleton />
        ) : (
          /* Main Feed View */
          <div className="space-y-8">
            {isHomeMixed && (
              isDesktop ? (
                /* Desktop: left hero + 2-column feed, right sidebar (Trending Now -> Latest Stories -> More to Read) */
                <div className="grid grid-cols-12 gap-7 items-start">
                  <div className="col-span-8 min-w-0 space-y-6">
                    {topNewsArticles.length > 0 && (
                      <HeroStory
                        articles={topNewsArticles}
                        onSelectArticle={handleSelectArticle}
                      />
                    )}
                    {afterHeroArticles.length > 0 && (
                      <div className={topNewsArticles.length > 0 ? 'pt-6 border-t border-[#e3dfd6]' : ''}>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                          {afterHeroArticles.map((article) => (
                            <ArticleCard
                              key={article.id}
                              article={article}
                              showTopNews={topNewsIds.has(article.id)}
                              onSelectArticle={handleSelectArticle}
                            />
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                  <div
                    className={`min-w-0 ${
                      topNewsArticles.length > 0 || afterHeroArticles.length > 0
                        ? 'col-span-4 border-l border-[#e3dfd6] pl-6'
                        : 'col-span-12'
                    }`}
                  >
                    <TrendingSidebar
                      articles={articles}
                      excludeIds={afterHeroIds}
                      onSelectArticle={handleSelectArticle}
                    />
                  </div>
                </div>
              ) : (
                /* Mobile & tablet: interleave Trending Now, Latest Stories, and More to Read between story cards */
                <div className="space-y-7">
                  {topNewsArticles.length > 0 && (
                    <HeroStory
                      articles={topNewsArticles}
                      onSelectArticle={handleSelectArticle}
                    />
                  )}
                  <TrendingSidebar
                    section="trending"
                    articles={articles}
                    excludeIds={afterHeroIds}
                    onSelectArticle={handleSelectArticle}
                  />
                  {afterHeroArticles.length > 0 && (
                    <div className="pt-6 border-t border-[#e3dfd6] grid grid-cols-1 sm:grid-cols-2 gap-6">
                      {afterHeroArticles
                        .slice(0, Math.ceil(afterHeroArticles.length / 2))
                        .map((article) => (
                          <ArticleCard
                            key={article.id}
                            article={article}
                            showTopNews={topNewsIds.has(article.id)}
                            onSelectArticle={handleSelectArticle}
                          />
                        ))}
                    </div>
                  )}
                  <TrendingSidebar
                    section="latest"
                    articles={articles}
                    excludeIds={afterHeroIds}
                    onSelectArticle={handleSelectArticle}
                  />
                  {afterHeroArticles.length > Math.ceil(afterHeroArticles.length / 2) && (
                    <div className="pt-6 border-t border-[#e3dfd6] grid grid-cols-1 sm:grid-cols-2 gap-6">
                      {afterHeroArticles
                        .slice(Math.ceil(afterHeroArticles.length / 2))
                        .map((article) => (
                          <ArticleCard
                            key={article.id}
                            article={article}
                            showTopNews={topNewsIds.has(article.id)}
                            onSelectArticle={handleSelectArticle}
                          />
                        ))}
                    </div>
                  )}
                  <TrendingSidebar
                    section="more"
                    articles={articles}
                    excludeIds={afterHeroIds}
                    onSelectArticle={handleSelectArticle}
                  />
                </div>
              )
            )}

            {activeCategory !== 'All' && !searchQuery && (
              <div className="flex items-baseline justify-between gap-3 pb-2 border-b border-[#e3dfd6]">
                <h1 className="font-news text-2xl sm:text-3xl font-semibold tracking-tight text-[#2f3338] border-b-2 border-[#b91c1c] pb-1 -mb-[9px]">
                  {activeCategory}
                </h1>
                {filteredArticles.length > 0 && (
                  <span className="text-xs text-[#787e86] tabular-nums">
                    {filteredArticles.length} {filteredArticles.length === 1 ? 'story' : 'stories'}
                  </span>
                )}
              </div>
            )}

            {searchQuery.trim() && (
              <div className="flex items-baseline justify-between gap-3 pb-2 border-b border-[#e3dfd6]">
                <h1 className="font-news text-xl sm:text-2xl font-semibold tracking-tight text-[#2f3338]">
                  <span className="font-sans text-[#b91c1c] uppercase tracking-wider text-xs font-semibold">
                    Results for
                  </span>{' '}
                  <span>“{searchQuery.trim()}”</span>
                </h1>
                {filteredArticles.length > 0 && (
                  <span className="text-xs text-[#787e86] tabular-nums">
                    {filteredArticles.length} {filteredArticles.length === 1 ? 'story' : 'stories'}
                  </span>
                )}
              </div>
            )}

            {mainFeedPool.length === 0 ? (
              <div className="text-center py-14 bg-[#fcfbf8] border border-[#e3dfd6] rounded-2xl p-6 space-y-3">
                <Sparkles className="w-9 h-9 text-[#b91c1c] mx-auto" />
                <h3 className="font-news font-semibold text-xl text-[#2f3338]">
                  No stories found
                </h3>
                <p className="text-sm text-[#656b73] max-w-md mx-auto">
                  Nothing matched this search or category. Try another keyword, or browse Home for the latest stories.
                </p>
                <button
                  onClick={handleGoHome}
                  className="px-4 py-2 rounded-lg bg-[#b91c1c] text-white text-xs font-semibold hover:bg-[#991b1b] transition-colors"
                >
                  Back to Home
                </button>
              </div>
            ) : (
              <section ref={moreNewsRef} className="space-y-5 scroll-mt-24">
                {isHomeMixed && (
                  <div className="flex items-baseline justify-between gap-3 pb-2 border-b border-[#e3dfd6]">
                    <h2 className="font-news text-xl sm:text-2xl font-semibold tracking-tight text-[#2f3338] border-b-2 border-[#b91c1c] pb-1 -mb-[9px]">
                      More News
                    </h2>
                    <span className="text-xs text-[#787e86] tabular-nums">
                      Page {safePage} / {totalPages}
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {pagedArticles.map((article) => (
                    <ArticleCard
                      key={article.id}
                      article={article}
                      showTopNews={topNewsIds.has(article.id)}
                      onSelectArticle={handleSelectArticle}
                    />
                  ))}
                </div>

                {totalPages > 1 && (
                  <nav
                    aria-label="Pagination"
                    className="flex items-center justify-center gap-4 pt-6 border-t border-[#e3dfd6]"
                  >
                    <button
                      type="button"
                      onClick={() => goToPage(safePage - 1)}
                      disabled={safePage <= 1}
                      className="inline-flex items-center gap-1 px-4 py-2 rounded-lg border border-[#e3dfd6] bg-[#fcfbf8] text-xs font-medium text-[#2f3338] hover:bg-[#efece5] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      <span>Prev</span>
                    </button>
                    <span className="text-xs sm:text-sm font-medium text-[#5f656d] tabular-nums">
                      {safePage} / {totalPages}
                    </span>
                    <button
                      type="button"
                      onClick={() => goToPage(safePage + 1)}
                      disabled={safePage >= totalPages}
                      className="inline-flex items-center gap-1 px-4 py-2 rounded-lg border border-[#e3dfd6] bg-[#fcfbf8] text-xs font-medium text-[#2f3338] hover:bg-[#efece5] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    >
                      <span>Next</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </nav>
                )}
              </section>
            )}
          </div>
        )}
      </main>

      {/* Footer */}
      <Footer onOpenLegal={handleOpenLegal} />
      <MonetagAds enabled={!showAdmin} />
    </div>
  );
}
