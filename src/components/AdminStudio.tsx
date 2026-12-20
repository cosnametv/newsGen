import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  PlusCircle,
  Eye,
  Trash2,
  Edit,
  Copy,
  Check,
  Layout,
  ImagePlus,
  Video,
  X,
  Settings,
  User,
  Tag,
  Heading1,
  Heading2,
  Bold,
  Link2,
  CaseUpper,
  List,
  Image as ImageIcon,
  LogOut,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Loader2,
  PanelLeftClose,
  PanelLeftOpen,
  KeyRound,
  Mail,
  EyeOff,
  BarChart2,
  Wand2,
  RefreshCw,
  Images,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Search,
} from 'lucide-react';
import { Article, CategoryType } from '../types';
import { ArticleMedia } from './ArticleMedia';
import {
  ArticleContent,
  wrapTextareaSelection,
  prefixTextareaLines,
  insertTextareaSnippet,
} from './ArticleContent';
import { AdminSettings } from '../utils/adminSettings';
import { generateTagsFromText } from '../utils/articleMeta';
import {
  clearArticleDraft,
  formatDraftSavedAt,
  isDraftMeaningful,
  loadArticleDraft,
  saveArticleDraft,
} from '../utils/articleDraft';
import { uploadAdminMedia, deleteAdminMedia, studioStaffAction, setStaffProfile as persistStaffProfile, MAX_IMAGE_BYTES, MAX_VIDEO_BYTES, type StaffProfile } from '../utils/adminAuth';
import { mediaTitleFromFileName, preferRealFileName, resolveImageCaption, isGenericUploadName } from '../utils/mediaTitle';
import { captureVideoPoster, captureVideoPosterFromUrl } from '../utils/videoPoster';
import { isUsableShareImage } from '../utils/shareImage';
import {
  fetchArticlePerformance,
  type ArticlePerformance,
} from '../utils/articlePerformance';
import { formatCompactPublishedAge, formatPublishedDateTime } from '../utils/date';
import { rankSearchArticles } from '../utils/fuzzySearch';
import { selectTrendingNow } from '../utils/trending';
import { generateStrongPassword } from '../utils/strongPassword';
import { loadStaffCache, saveStaffCache } from '../utils/staffCache';
import { publicSupabase } from '../utils/studioClient';
import { ArticlePosterStudio } from './ArticlePosterStudio';
import { ArticleVideoStudio } from './ArticleVideoStudio';
import { StudioOverview } from './StudioOverview';

export type AdminStudioTab = 'overview' | 'create' | 'manage' | 'posters' | 'settings';

export type PublishResult =
  | { ok: true; article: Article }
  | { ok: false; error: string };

interface AdminStudioProps {
  articles: Article[];
  settings: AdminSettings;
  staff?: StaffProfile | null;
  onStaffProfileChange?: (profile: StaffProfile) => void;
  onSettingsChange: (settings: AdminSettings) => void | Promise<void>;
  onCreateArticle: (articleData: any) => Promise<PublishResult>;
  onUpdateArticle: (id: string, articleData: any) => Promise<PublishResult>;
  onDeleteArticle: (id: string) => Promise<PublishResult>;
  onViewArticle?: (article: Article) => void;
  onLogout?: () => void | Promise<void>;
  onRefreshArticles?: (options?: { force?: boolean; silent?: boolean }) => void | Promise<void>;
  activeTab?: AdminStudioTab;
  onTabChange?: (tab: AdminStudioTab) => void;
}

const fieldClass =
  'w-full px-3.5 py-2.5 text-base sm:text-sm bg-white border border-neutral-300 rounded-xl text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500';
const labelClass = 'block text-xs font-bold text-neutral-800 mb-1.5';

async function copyTextSafely(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to legacy textarea copy for iOS Safari / older WebViews
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
    document.body.appendChild(area);
    area.focus();
    area.select();
    area.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

export const AdminStudio: React.FC<AdminStudioProps> = ({
  articles,
  settings,
  staff = null,
  onStaffProfileChange,
  onSettingsChange,
  onCreateArticle,
  onUpdateArticle,
  onDeleteArticle,
  onViewArticle,
  onLogout,
  onRefreshArticles,
  activeTab: controlledTab,
  onTabChange,
}) => {
  const initialDraftRef = useRef(loadArticleDraft());
  const initialDraft = initialDraftRef.current;
  const recoveredOnLoad = isDraftMeaningful(initialDraft);

  const [internalTab, setInternalTab] = useState<AdminStudioTab>(
    initialDraft?.activeTab || 'create'
  );
  const activeTab = controlledTab ?? internalTab;
  const setActiveTab = (tab: AdminStudioTab) => {
    if (!controlledTab) setInternalTab(tab);
    onTabChange?.(tab);
  };
  const [editingArticleId, setEditingArticleId] = useState<string | null>(
    initialDraft?.editingArticleId || null
  );

  const [title, setTitle] = useState(initialDraft?.title || '');
  const [subtitle, setSubtitle] = useState(initialDraft?.subtitle || '');
  const [category, setCategory] = useState<CategoryType>(
    initialDraft?.category || settings.categories[0] || 'Politics'
  );
  const [authorName, setAuthorName] = useState(
    initialDraft?.authorName || staff?.displayName || ''
  );
  const [imageUrl, setImageUrl] = useState(initialDraft?.imageUrl || '');
  const [videoUrl, setVideoUrl] = useState(initialDraft?.videoUrl || '');
  const [mediaFileName, setMediaFileName] = useState(initialDraft?.mediaFileName || '');
  const [imageCaption, setImageCaption] = useState(initialDraft?.imageCaption || '');
  const [mediaError, setMediaError] = useState('');
  const [mediaUploading, setMediaUploading] = useState(false);
  const [mediaClearing, setMediaClearing] = useState(false);
  const [mediaUploadKind, setMediaUploadKind] = useState<'image' | 'video' | null>(
    null
  );
  const [mediaUploadProgress, setMediaUploadProgress] = useState(0);
  const [inlineImageUploading, setInlineImageUploading] = useState(false);
  const [inlineImageProgress, setInlineImageProgress] = useState(0);
  const [content, setContent] = useState(initialDraft?.content || '');
  const [editBodyLoading, setEditBodyLoading] = useState(false);
  const editBodyRequestRef = useRef<string | null>(null);
  const [tags, setTags] = useState<string[]>(initialDraft?.tags || []);
  const [isTopNews, setIsTopNews] = useState(Boolean(initialDraft?.isTopNews));
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const inlineImageInputRef = useRef<HTMLInputElement>(null);
  const mediaPickKindRef = useRef<'image' | 'video' | 'any'>('any');

  const contentRef = useRef<HTMLTextAreaElement>(null);
  const contentSelectionRef = useRef({ start: 0, end: 0 });
  const contentHistoryRef = useRef<{ past: string[]; future: string[] }>({
    past: [],
    future: [],
  });
  const skipNextAutosaveRef = useRef(false);

  const [newAuthor, setNewAuthor] = useState('');
  const [newAuthorEmail, setNewAuthorEmail] = useState('');
  const [newAuthorPassword, setNewAuthorPassword] = useState('GenZpass');
  const [showAuthorPassword, setShowAuthorPassword] = useState(false);
  const [addEditorOpen, setAddEditorOpen] = useState(false);
  const [staffList, setStaffList] = useState<StaffProfile[]>(
    () => loadStaffCache() || []
  );
  const [passwordForm, setPasswordForm] = useState({
    next: '',
    confirm: '',
    show: false,
    open: false,
    notice: '',
    noticeError: false,
    saving: false,
  });
  const [newCategory, setNewCategory] = useState('');
  const [settingsMessage, setSettingsMessage] = useState('');
  const [settingsMessageError, setSettingsMessageError] = useState(false);
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [showContentPreview, setShowContentPreview] = useState(false);
  const [linkBarOpen, setLinkBarOpen] = useState(false);
  const [linkLabel, setLinkLabel] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [linkError, setLinkError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<
    | null
    | { type: 'author'; name: string; userId: string }
    | { type: 'category'; name: string }
    | { type: 'article'; id: string; name: string }
  >(null);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [refreshingArticles, setRefreshingArticles] = useState(false);
  const [posterArticleId, setPosterArticleId] = useState('');
  const [posterStudioTab, setPosterStudioTab] = useState<'image' | 'video'>(
    'image'
  );
  const [feedSort, setFeedSort] = useState<'latest' | 'popular' | 'trending'>('latest');
  const [feedCategory, setFeedCategory] = useState('');
  const [feedSearch, setFeedSearch] = useState('');
  const [feedPage, setFeedPage] = useState(1);
  const FEED_PAGE_SIZE = 20;
  const [showDraftRecovery, setShowDraftRecovery] = useState(recoveredOnLoad);
  const [draftSavedAt, setDraftSavedAt] = useState(initialDraft?.savedAt || '');
  const [draftSaveOk, setDraftSaveOk] = useState(true);
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishOverlay, setPublishOverlay] = useState<null | {
    status: 'success' | 'error';
    message: string;
    article?: Article;
  }>(null);
  const [linkCopied, setLinkCopied] = useState(false);
  const [performanceArticle, setPerformanceArticle] = useState<Article | null>(null);
  const [performance, setPerformance] = useState<ArticlePerformance | null>(null);
  const [performanceLoading, setPerformanceLoading] = useState(false);
  const [performanceError, setPerformanceError] = useState('');
  const [navOpen, setNavOpen] = useState(() => {
    try {
      const stored = localStorage.getItem('genztv_studio_nav_open');
      if (stored === '0') return false;
      if (stored === '1') return true;
    } catch {
      /* ignore */
    }
    return typeof window !== 'undefined' ? window.innerWidth >= 768 : true;
  });

  const toggleNav = () => {
    setNavOpen((open) => {
      const next = !open;
      try {
        localStorage.setItem('genztv_studio_nav_open', next ? '1' : '0');
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  const resetContentHistory = (value = '') => {
    contentHistoryRef.current = { past: [], future: [] };
    setContent(value);
  };

  const updateContent = (next: string, options?: { recordHistory?: boolean }) => {
    const recordHistory = options?.recordHistory !== false;
    if (recordHistory && next !== content) {
      contentHistoryRef.current.past.push(content);
      if (contentHistoryRef.current.past.length > 100) {
        contentHistoryRef.current.past.shift();
      }
      contentHistoryRef.current.future = [];
    }
    setContent(next);
  };

  const undoContent = () => {
    const { past, future } = contentHistoryRef.current;
    if (past.length === 0) return;
    const previous = past.pop() as string;
    future.push(content);
    setContent(previous);
    requestAnimationFrame(() => {
      const el = contentRef.current;
      if (!el) return;
      el.focus();
      const pos = previous.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const redoContent = () => {
    const { past, future } = contentHistoryRef.current;
    if (future.length === 0) return;
    const next = future.pop() as string;
    past.push(content);
    setContent(next);
    requestAnimationFrame(() => {
      const el = contentRef.current;
      if (!el) return;
      el.focus();
      const pos = next.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const handleContentKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const isMod = e.ctrlKey || e.metaKey;
    if (!isMod) return;

    const key = e.key.toLowerCase();

    // Explicitly allow clipboard / select-all shortcuts
    if (key === 'c' || key === 'v' || key === 'a' || key === 'x') {
      e.stopPropagation();
      return;
    }

    if (key === 'z' && !e.shiftKey) {
      e.preventDefault();
      e.stopPropagation();
      undoContent();
      return;
    }

    if (key === 'y' || (key === 'z' && e.shiftKey)) {
      e.preventDefault();
      e.stopPropagation();
      redoContent();
    }
  };

  useEffect(() => {
    if (editingArticleId) return;
    if (staff?.displayName) setAuthorName(staff.displayName);
    if (!settings.categories.includes(category) && settings.categories.length > 0) {
      setCategory(settings.categories[0]);
    }
  }, [settings.categories, staff?.displayName, editingArticleId]);

  const isAdminStaff = staff?.role === 'admin';
  const feedCategories = useMemo(() => {
    const names = new Set<string>();
    settings.categories.forEach((name) => {
      if (name.trim()) names.add(name);
    });
    articles.forEach((art) => {
      if (art.category?.trim()) names.add(art.category);
    });
    return [...names].sort((a, b) => a.localeCompare(b));
  }, [articles, settings.categories]);
  const trendingNowList = useMemo(
    () => selectTrendingNow(articles, 5),
    [articles]
  );
  const trendingNowIds = useMemo(
    () => new Set(trendingNowList.map((art) => art.id)),
    [trendingNowList]
  );
  const trendingOrder = useMemo(
    () => new Map(trendingNowList.map((art, idx) => [art.id, idx])),
    [trendingNowList]
  );
  const filteredArticles = useMemo(() => {
    const base = feedCategory
      ? articles.filter((art) => art.category === feedCategory)
      : [...articles];
    const query = feedSearch.trim();
    if (query) {
      return rankSearchArticles(base, query);
    }
    const publishedTime = (art: Article) => {
      const time = new Date(art.publishedAt).getTime();
      return Number.isFinite(time) ? time : 0;
    };
    base.sort((a, b) => {
      if (feedSort === 'popular') {
        const byViews = (b.views || 0) - (a.views || 0);
        if (byViews) return byViews;
      } else if (feedSort === 'trending') {
        const aRank = trendingOrder.get(a.id) ?? Number.MAX_SAFE_INTEGER;
        const bRank = trendingOrder.get(b.id) ?? Number.MAX_SAFE_INTEGER;
        if (aRank !== bRank) return aRank - bRank;
        const byWeekly = (b.weeklyViews || 0) - (a.weeklyViews || 0);
        if (byWeekly) return byWeekly;
        const byViews = (b.views || 0) - (a.views || 0);
        if (byViews) return byViews;
      }
      const byDate = publishedTime(b) - publishedTime(a);
      if (byDate) return byDate;
      return String(b.id).localeCompare(String(a.id));
    });
    return base;
  }, [articles, feedCategory, feedSearch, feedSort, trendingOrder]);
  const feedPages = Math.max(1, Math.ceil(filteredArticles.length / FEED_PAGE_SIZE));
  const pagedArticles = filteredArticles.slice(
    (feedPage - 1) * FEED_PAGE_SIZE,
    feedPage * FEED_PAGE_SIZE
  );

  useEffect(() => {
    setFeedPage(1);
  }, [feedSort, feedCategory, feedSearch]);

  useEffect(() => {
    setFeedPage((page) => Math.min(Math.max(1, page), feedPages));
  }, [feedPages]);

  useEffect(() => {
    if (activeTab !== 'settings' || !isAdminStaff) return;
    let cancelled = false;
    studioStaffAction('list-staff').then((result) => {
      if (cancelled || !result.ok || !Array.isArray(result.data.staff)) return;
      const next = result.data.staff as StaffProfile[];
      setStaffList(next);
      saveStaffCache(next);
    });
    return () => {
      cancelled = true;
    };
  }, [activeTab, isAdminStaff]);

  useEffect(() => {
    if (staff?.mustChangePassword) {
      setPasswordForm((prev) => ({ ...prev, open: true }));
    }
  }, [staff?.mustChangePassword]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setTags(
        generateTagsFromText(
          [title, subtitle, content].filter(Boolean).join('\n'),
          category
        )
      );
    }, 350);
    return () => window.clearTimeout(timer);
  }, [title, subtitle, content, category]);

  // Autosave draft so refresh can recover work
  useEffect(() => {
    if (skipNextAutosaveRef.current) {
      skipNextAutosaveRef.current = false;
      return;
    }

    const timer = window.setTimeout(() => {
      const draft = {
        title,
        subtitle,
        category,
        authorName,
        imageUrl,
        videoUrl,
        mediaFileName,
        imageCaption,
        content,
        tags,
        tagsTouched: false,
        isTopNews,
        editingArticleId,
        activeTab,
      };
      const ok = saveArticleDraft(draft);
      setDraftSaveOk(ok);
      if (isDraftMeaningful(draft)) {
        setDraftSavedAt(new Date().toISOString());
      } else {
        setDraftSavedAt('');
      }
    }, 450);

    return () => window.clearTimeout(timer);
  }, [
    title,
    subtitle,
    category,
    authorName,
    imageUrl,
    videoUrl,
    mediaFileName,
    imageCaption,
    content,
    tags,
    isTopNews,
    editingArticleId,
    activeTab,
  ]);

  // Warn + flush cache before unwanted refresh/close
  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      const draft = {
        title,
        subtitle,
        category,
        authorName,
        imageUrl,
        videoUrl,
        mediaFileName,
        imageCaption,
        content,
        tags,
        tagsTouched: false,
        isTopNews,
        editingArticleId,
        activeTab,
      };
      if (!isDraftMeaningful(draft)) return;
      saveArticleDraft(draft);
      event.preventDefault();
      event.returnValue = '';
    };

    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [
    title,
    subtitle,
    category,
    authorName,
    imageUrl,
    videoUrl,
    mediaFileName,
    imageCaption,
    content,
    tags,
    isTopNews,
    editingArticleId,
    activeTab,
  ]);

  const rememberContentSelection = () => {
    const el = contentRef.current;
    if (!el) return;
    contentSelectionRef.current = {
      start: el.selectionStart,
      end: el.selectionEnd,
    };
  };

  const openLinkBar = () => {
    const el = contentRef.current;
    const remembered = contentSelectionRef.current;
    const start = el && document.activeElement === el ? el.selectionStart : remembered.start;
    const end = el && document.activeElement === el ? el.selectionEnd : remembered.end;
    contentSelectionRef.current = { start, end };
    const selected = content.slice(start, end).trim();
    setLinkLabel(selected);
    setLinkUrl('');
    setLinkError('');
    setShowContentPreview(false);
    setLinkBarOpen(true);
  };

  const handleInsertLink = () => {
    const rawUrl = linkUrl.trim();
    if (!rawUrl) {
      setLinkError('Enter a URL (for example https://x.com/Genztvnews21 or /article/...).');
      return;
    }

    let normalized = rawUrl;
    if (!normalized.startsWith('/') && !/^https?:\/\//i.test(normalized)) {
      normalized = `https://${normalized}`;
    }

    const isValidRelative = normalized.startsWith('/') && !normalized.startsWith('//');
    if (!isValidRelative) {
      try {
        const parsed = new URL(normalized);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          throw new Error('Invalid protocol');
        }
        normalized = parsed.toString();
      } catch {
        setLinkError('Enter a valid http://, https://, or /article/... link.');
        return;
      }
    }

    const safeLabel = (linkLabel.trim() || normalized).replace(/[[\]]/g, '').trim() || normalized;
    const snippet = `[${safeLabel}](${normalized})`;
    const { start, end } = contentSelectionRef.current;
    const safeStart = Math.max(0, Math.min(start, content.length));
    const safeEnd = Math.max(safeStart, Math.min(end, content.length));
    const next = content.slice(0, safeStart) + snippet + content.slice(safeEnd);
    const caret = safeStart + snippet.length;

    updateContent(next);
    contentSelectionRef.current = { start: caret, end: caret };
    setLinkBarOpen(false);
    setLinkLabel('');
    setLinkUrl('');
    setLinkError('');

    requestAnimationFrame(() => {
      const textarea = contentRef.current;
      if (!textarea) return;
      textarea.focus({ preventScroll: true });
      textarea.setSelectionRange(caret, caret);
    });
  };

  const applyContentFormat = (
    mode:
      | 'title'
      | 'subtitle'
      | 'bold'
      | 'caps'
      | 'list'
  ) => {
    const el = contentRef.current;
    if (!el) return;

    // Toolbar click can blur the textarea; restore remembered caret/selection first
    const remembered = contentSelectionRef.current;
    if (
      document.activeElement !== el ||
      (el.selectionStart === 0 &&
        el.selectionEnd === 0 &&
        (remembered.start > 0 || remembered.end > 0))
    ) {
      el.setSelectionRange(remembered.start, remembered.end);
    }

    const scrollTop = el.scrollTop;
    let result: { next: string; selectionStart: number; selectionEnd: number };

    switch (mode) {
      case 'title':
        result = prefixTextareaLines(el, content, '# ');
        break;
      case 'subtitle':
        result = prefixTextareaLines(el, content, '## ');
        break;
      case 'bold':
        result = wrapTextareaSelection(el, content, '**', '**', 'bold text');
        break;
      case 'caps': {
        const start = el.selectionStart;
        const end = el.selectionEnd;
        const selected = content.slice(start, end);
        if (selected) {
          const upper = selected.toUpperCase();
          const insertion = `!!${upper}!!`;
          const next = content.slice(0, start) + insertion + content.slice(end);
          result = {
            next,
            selectionStart: start + 2,
            selectionEnd: start + 2 + upper.length,
          };
        } else {
          result = wrapTextareaSelection(el, content, '!!', '!!', 'CAPS TEXT');
        }
        break;
      }
      case 'list':
        result = prefixTextareaLines(el, content, '- ');
        break;
      default:
        return;
    }

    updateContent(result.next);
    contentSelectionRef.current = {
      start: result.selectionStart,
      end: result.selectionEnd,
    };

    requestAnimationFrame(() => {
      const textarea = contentRef.current;
      if (!textarea) return;
      textarea.focus({ preventScroll: true });
      textarea.setSelectionRange(result.selectionStart, result.selectionEnd);
      textarea.scrollTop = scrollTop;
    });
  };

  const insertInlineImageMarkdown = (url: string, alt = 'Image') => {
    const el = contentRef.current;
    if (!el) return;

    const remembered = contentSelectionRef.current;
    el.setSelectionRange(remembered.start, remembered.end);
    const scrollTop = el.scrollTop;
    const safeAlt = alt.replace(/[[\]]/g, '').trim() || 'Image';
    const snippet = `![${safeAlt}](${url})`;
    const result = insertTextareaSnippet(el, content, snippet);
    updateContent(result.next);
    contentSelectionRef.current = {
      start: result.selectionStart,
      end: result.selectionEnd,
    };

    requestAnimationFrame(() => {
      const textarea = contentRef.current;
      if (!textarea) return;
      textarea.focus({ preventScroll: true });
      textarea.setSelectionRange(result.selectionStart, result.selectionEnd);
      textarea.scrollTop = scrollTop;
    });
  };

  const handleInlineImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > MAX_IMAGE_BYTES) {
      setMediaError('Image is too large. Max size is 20MB.');
      return;
    }
    if (!file.type.startsWith('image/') && !/\.(jpe?g|png|gif|webp|bmp|avif|heic|heif)$/i.test(file.name)) {
      setMediaError('Please select an image file for inline content.');
      return;
    }

    setMediaError('');
    setInlineImageProgress(0);
    setInlineImageUploading(true);
    try {
      const result = await uploadAdminMedia(file, setInlineImageProgress);
      if (result.ok === false) {
        setMediaError(result.error);
        return;
      }
      const alt =
        mediaTitleFromFileName(preferRealFileName(file.name, result.fileName)) ||
        result.title ||
        'Image';
      insertInlineImageMarkdown(result.url, alt);
    } catch {
      setMediaError('Could not upload that image. Try another file.');
    } finally {
      setInlineImageUploading(false);
      setInlineImageProgress(0);
    }
  };

  const hasMedia = Boolean(imageUrl || videoUrl);

  const handleMediaPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setMediaError('');
    const want = mediaPickKindRef.current;
    const isImage = file.type.startsWith('image/') || /\.(jpe?g|png|gif|webp|bmp|avif|heic|heif)$/i.test(file.name);
    const isVideo = file.type.startsWith('video/') || /\.(mp4|m4v|mov|webm|ogv|ogg|avi|mkv|3gp|3g2)$/i.test(file.name);

    if (want === 'image' && !isImage) {
      setMediaError('Please select an image file (JPG, JPEG, PNG, WebP, GIF, BMP, AVIF, HEIC).');
      return;
    }
    if (want === 'video' && !isVideo) {
      setMediaError('Please select a video file (MP4, MOV, WebM, M4V, OGV, AVI, MKV, 3GP).');
      return;
    }
    if (!isImage && !isVideo) {
      setMediaError('Please select an image or video file.');
      return;
    }
    if (isVideo && file.size > MAX_VIDEO_BYTES) {
      setMediaError('Video is too large. Max size is 100MB.');
      return;
    }
    if (!isVideo && file.size > MAX_IMAGE_BYTES) {
      setMediaError('Image is too large. Max size is 20MB.');
      return;
    }

    setMediaUploadKind(want === 'video' || (!isImage && isVideo) ? 'video' : 'image');
    setMediaUploadProgress(0);
    setMediaUploading(true);
    const previousImage = imageUrl.trim();
    const previousVideo = videoUrl.trim();
    try {
      let posterUrl = '';
      if (isVideo) {
        try {
          const poster = await captureVideoPoster(file);
          if (poster) {
            const posted = await uploadAdminMedia(poster, (pct) =>
              setMediaUploadProgress(Math.round(pct * 0.18))
            );
            if (posted.ok) posterUrl = posted.url;
          }
        } catch {
          /* /api/og-image can still pull a frame after publish */
        }
      }

      const result = await uploadAdminMedia(file, (pct) =>
        setMediaUploadProgress(isVideo ? 18 + Math.round(pct * 0.82) : pct)
      );
      if (result.ok === false) {
        if (posterUrl) void deleteAdminMedia(posterUrl);
        setMediaError(result.error);
        return;
      }

      const realName = preferRealFileName(file.name, result.fileName);
      setMediaFileName(realName);
      const caption =
        mediaTitleFromFileName(realName) ||
        mediaTitleFromFileName(file.name) ||
        result.title ||
        '';
      const footerName = isGenericUploadName(caption) ? '' : caption;
      if (result.type === 'video') {
        setVideoUrl(result.url);
        setImageCaption(footerName);
        if (!posterUrl) {
          try {
            const poster = await captureVideoPoster(file);
            if (poster) {
              const posted = await uploadAdminMedia(poster);
              if (posted.ok) posterUrl = posted.url;
            }
          } catch {
            /* share card uses /api/og-image when no still is saved */
          }
        }
        setImageUrl(posterUrl);
      } else {
        setImageUrl(result.url);
        setVideoUrl('');
        setImageCaption(footerName);
      }
      for (const oldUrl of [previousImage, previousVideo]) {
        if (oldUrl && oldUrl !== result.url && oldUrl !== posterUrl) {
          void deleteAdminMedia(oldUrl);
        }
      }
    } catch {
      setMediaError('Could not upload that file. Try another image or video.');
    } finally {
      setMediaUploading(false);
      setMediaUploadKind(null);
      setMediaUploadProgress(0);
      mediaPickKindRef.current = 'any';
    }
  };

  const clearMedia = async () => {
    if (mediaClearing || mediaUploading) return;
    const previousImage = imageUrl.trim();
    const previousVideo = videoUrl.trim();
    setMediaClearing(true);
    try {
      if (previousImage) await deleteAdminMedia(previousImage);
      if (previousVideo && previousVideo !== previousImage) {
        await deleteAdminMedia(previousVideo);
      }
    } finally {
      setImageUrl('');
      setVideoUrl('');
      setMediaFileName('');
      setImageCaption('');
      setMediaError('');
      setMediaClearing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isPublishing) return;
    if (!title.trim() || !content.trim() || !subtitle.trim()) return;
    if (!hasMedia) {
      setMediaError('Please pick an image or video.');
      return;
    }

    setIsPublishing(true);
    setPublishOverlay(null);
    setLinkCopied(false);

    const resolvedCaption =
      resolveImageCaption(imageCaption, title, mediaFileName) ||
      imageCaption.trim() ||
      mediaTitleFromFileName(mediaFileName);

    let shareImageUrl = imageUrl.trim();
    if (videoUrl.trim() && !isUsableShareImage(shareImageUrl)) {
      try {
        const poster = await captureVideoPosterFromUrl(videoUrl.trim());
        if (poster) {
          const posted = await uploadAdminMedia(poster);
          if (posted.ok) {
            shareImageUrl = posted.url;
            setImageUrl(posted.url);
          }
        }
      } catch {
        /* keep publishing the video even if the poster cannot be made */
      }
    }

    const payload = {
      title: title.trim(),
      subtitle: subtitle.trim(),
      category,
      authorName: (staff?.displayName || authorName).trim(),
      imageUrl: shareImageUrl,
      videoUrl: videoUrl.trim(),
      imageCaption: resolvedCaption,
      content: content.trim(),
      tags,
      isTopNews,
      isBreaking: isTopNews,
    };

    const wasEditing = Boolean(editingArticleId);

    try {
      const result = wasEditing
        ? await onUpdateArticle(editingArticleId as string, payload)
        : await onCreateArticle(payload);

      if ('error' in result) {
        setPublishOverlay({
          status: 'error',
          message: result.error || 'Publish failed. Please try again.',
        });
      } else {
        clearArticleDraft();
        setShowDraftRecovery(false);
        setDraftSavedAt('');
        resetForm();
        setActiveTab('create');
        setPublishOverlay({
          status: 'success',
          message: wasEditing
            ? 'Article updated and live on the feed.'
            : 'News published successfully.',
          article: result.article,
        });
      }
    } catch {
      setPublishOverlay({
        status: 'error',
        message: 'Publish failed. Please try again.',
      });
    } finally {
      setIsPublishing(false);
    }
  };

  const publishedUrl = publishOverlay?.article
    ? `${window.location.origin}${publishOverlay.article.slug}`
    : '';

  const publishedShareText =
    publishOverlay?.article && publishedUrl
      ? `${(publishOverlay.article.subtitle || publishOverlay.article.title).trim()}\n${publishedUrl}`
      : '';

  const handleCopyPublishedLink = async () => {
    if (!publishedShareText) return;
    const ok = await copyTextSafely(publishedShareText);
    setLinkCopied(ok);
    if (ok) {
      window.setTimeout(() => setLinkCopied(false), 2000);
    }
  };

  const resetForm = () => {
    skipNextAutosaveRef.current = true;
    setTitle('');
    setSubtitle('');
    resetContentHistory('');
    setImageUrl('');
    setVideoUrl('');
    setMediaFileName('');
    setImageCaption('');
    setMediaError('');
    setTags([]);
    setIsTopNews(false);
    setCategory(settings.categories[0] || 'Politics');
    setAuthorName(staff?.displayName || '');
    editBodyRequestRef.current = null;
    setEditBodyLoading(false);
    setEditingArticleId(null);
    clearArticleDraft();
    setDraftSavedAt('');
  };

  const applyDraftToForm = (draft: NonNullable<ReturnType<typeof loadArticleDraft>>) => {
    skipNextAutosaveRef.current = true;
    setTitle(draft.title);
    setSubtitle(draft.subtitle);
    setCategory(draft.category || settings.categories[0] || 'Politics');
    setAuthorName(staff?.displayName || draft.authorName || '');
    setImageUrl(draft.imageUrl || '');
    setVideoUrl(draft.videoUrl || '');
    setMediaFileName(draft.mediaFileName || '');
    setImageCaption(draft.imageCaption || mediaTitleFromFileName(draft.mediaFileName || ''));
    setMediaError('');
    setTags(draft.tags || []);
    setIsTopNews(Boolean(draft.isTopNews));
    resetContentHistory(draft.content || '');
    setEditingArticleId(draft.editingArticleId);
    setActiveTab('create');
    setDraftSavedAt(draft.savedAt);
    setDraftSaveOk(true);
  };

  const discardRecoveredDraft = () => {
    skipNextAutosaveRef.current = true;
    clearArticleDraft();
    setShowDraftRecovery(false);
    setDraftSavedAt('');
    setTitle('');
    setSubtitle('');
    resetContentHistory('');
    setImageUrl('');
    setVideoUrl('');
    setMediaFileName('');
    setImageCaption('');
    setMediaError('');
    setTags([]);
    setIsTopNews(false);
    setCategory(settings.categories[0] || 'Politics');
    setAuthorName(staff?.displayName || '');
    editBodyRequestRef.current = null;
    setEditBodyLoading(false);
    setEditingArticleId(null);
    setActiveTab('create');
  };

  const keepRecoveredDraft = () => {
    const draft = loadArticleDraft();
    if (!draft || !isDraftMeaningful(draft)) {
      clearArticleDraft();
      setShowDraftRecovery(false);
      setDraftSavedAt('');
      return;
    }
    applyDraftToForm(draft);
    setShowDraftRecovery(false);
  };

  const handleEditClick = (art: Article) => {
    setEditingArticleId(art.id);
    setTitle(art.title);
    setSubtitle(art.subtitle);
    setCategory(art.category);
    setAuthorName(art.author.name);
    setImageUrl(art.imageUrl || '');
    setVideoUrl(art.videoUrl || '');
    setMediaFileName(
      art.imageCaption ||
        (art.videoUrl ? 'Saved video' : art.imageUrl ? 'Saved image' : '')
    );
    setImageCaption(art.imageCaption || '');
    setMediaError('');
    setTags(art.tags || []);
    setIsTopNews(Boolean(art.isBreaking));
    setActiveTab('create');

    if (art.content?.trim()) {
      editBodyRequestRef.current = null;
      setEditBodyLoading(false);
      resetContentHistory(art.content);
      return;
    }

    const requestId = art.id;
    editBodyRequestRef.current = requestId;
    setEditBodyLoading(true);
    resetContentHistory('');

    (async () => {
      let fullContent = '';
      try {
        const res = await fetch(`/api/news/${encodeURIComponent(art.id)}`);
        if (res.ok) {
          const data = (await res.json()) as { content?: string };
          fullContent = typeof data?.content === 'string' ? data.content : '';
        }
      } catch {
        /* fall back to Supabase direct read */
      }
      if (!fullContent) {
        const db = publicSupabase();
        if (db) {
          const { data } = await db
            .from('articles')
            .select('content')
            .eq('id', art.id)
            .maybeSingle();
          if (typeof data?.content === 'string') {
            fullContent = data.content;
          }
        }
      }
      if (editBodyRequestRef.current !== requestId) return;
      if (fullContent) {
        resetContentHistory(fullContent);
      } else {
        setMediaError('Could not load article body. Refresh and try again.');
      }
      setEditBodyLoading(false);
    })();
  };

  const handleCopyLink = async (art: Article) => {
    const fullUrl = `${window.location.origin}${art.slug}`;
    const description = (art.subtitle || art.title).trim();
    const ok = await copyTextSafely(`${description}\n${fullUrl}`);
    if (ok) {
      setCopiedId(art.id);
      window.setTimeout(() => setCopiedId(null), 2000);
    }
  };

  const showSettingsMsg = (msg: string, isError = false) => {
    setSettingsMessage(msg);
    setSettingsMessageError(isError);
    setTimeout(() => setSettingsMessage(''), 3500);
  };

  const saveSettings = async (next: AdminSettings, successMsg: string) => {
    if (settingsSaving) return false;
    setSettingsSaving(true);
    try {
      await onSettingsChange(next);
      showSettingsMsg(successMsg);
      return true;
    } catch (err) {
      showSettingsMsg(
        err instanceof Error && err.message
          ? err.message
          : 'Could not save settings. Try again.',
        true
      );
      return false;
    } finally {
      setSettingsSaving(false);
    }
  };

  const handleAddAuthor = async () => {
    const name = newAuthor.trim();
    const email = newAuthorEmail.trim().toLowerCase();
    const password = newAuthorPassword;
    if (!name || !email || !password) {
      showSettingsMsg('Name, email, and a default password are required.', true);
      return;
    }
    if (settingsSaving) return;
    setSettingsSaving(true);
    try {
      const result = await studioStaffAction('create-editor', {
        displayName: name,
        email,
        password,
      });
      if (!result.ok) {
        showSettingsMsg(
          String(result.data.error || 'Could not add editor.'),
          true
        );
        return;
      }
      if (Array.isArray(result.data.staff)) {
        const next = result.data.staff as StaffProfile[];
        setStaffList(next);
        saveStaffCache(next);
      }
      const authors = Array.isArray(result.data.authors)
        ? (result.data.authors as string[])
        : [...settings.authors, name];
      await onSettingsChange({
        ...settings,
        authors,
      });
      setNewAuthor('');
      setNewAuthorEmail('');
      setNewAuthorPassword('GenZpass');
      setShowAuthorPassword(false);
      setAddEditorOpen(false);
      showSettingsMsg('Editor added. They can sign in with that email.');
    } catch (err) {
      showSettingsMsg(
        err instanceof Error ? err.message : 'Could not add editor.',
        true
      );
    } finally {
      setSettingsSaving(false);
    }
  };

  const requestRemoveAuthor = (person: StaffProfile) => {
    if (person.role === 'admin') {
      showSettingsMsg('Admin accounts cannot be removed here.', true);
      return;
    }
    setConfirmDelete({
      type: 'author',
      name: person.displayName,
      userId: person.userId,
    });
  };

  const handleChangePassword = async () => {
    const next = passwordForm.next;
    if (next.length < 8) {
      setPasswordForm((prev) => ({
        ...prev,
        notice: 'Password must be at least 8 characters.',
        noticeError: true,
      }));
      return;
    }
    if (next !== passwordForm.confirm) {
      setPasswordForm((prev) => ({
        ...prev,
        notice: 'Passwords do not match.',
        noticeError: true,
      }));
      return;
    }
    setPasswordForm((prev) => ({
      ...prev,
      saving: true,
      notice: '',
      noticeError: false,
    }));
    try {
      const result = await studioStaffAction('change-password', { password: next });
      if (!result.ok) {
        setPasswordForm((prev) => ({
          ...prev,
          saving: false,
          notice: String(result.data.error || 'Could not change password.'),
          noticeError: true,
        }));
        return;
      }
      const profile = result.data.profile as StaffProfile | undefined;
      if (staff) {
        const nextProfile = {
          ...(profile?.userId ? profile : staff),
          mustChangePassword: false,
        };
        persistStaffProfile(nextProfile);
        onStaffProfileChange?.(nextProfile);
      }
      setPasswordForm({
        next: '',
        confirm: '',
        show: false,
        open: false,
        notice: '',
        noticeError: false,
        saving: false,
      });
      showSettingsMsg('Password updated.');
    } catch (err) {
      setPasswordForm((prev) => ({
        ...prev,
        saving: false,
        notice: err instanceof Error ? err.message : 'Could not change password.',
        noticeError: true,
      }));
    }
  };

  const suggestStrongPassword = () => {
    const suggested = generateStrongPassword();
    setPasswordForm((prev) => ({
      ...prev,
      next: suggested,
      confirm: suggested,
      show: true,
      notice:
        'Suggested once in this window. Copy it now. We do not save recommendations.',
      noticeError: false,
    }));
  };

  const handleConfirmLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    await onLogout?.();
  };

  const handleRefreshArticles = async () => {
    if (refreshingArticles || !onRefreshArticles) return;
    setRefreshingArticles(true);
    try {
      await onRefreshArticles({ force: true, silent: true });
    } finally {
      setRefreshingArticles(false);
    }
  };

  useEffect(() => {
    if (activeTab !== 'manage' || !onRefreshArticles) return;
    void onRefreshArticles();
  }, [activeTab]);

  const handleAddCategory = async () => {
    const name = newCategory.trim();
    if (!name) return;
    if (settings.categories.some((c) => c.toLowerCase() === name.toLowerCase())) {
      showSettingsMsg('Category already exists.', true);
      return;
    }
    const ok = await saveSettings(
      {
        ...settings,
        categories: [...settings.categories, name],
      },
      'Category added.'
    );
    if (ok) setNewCategory('');
  };

  const moveCategory = async (name: string, dir: -1 | 1) => {
    const i = settings.categories.indexOf(name);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= settings.categories.length) return;
    const categories = [...settings.categories];
    const swap = categories[i];
    categories[i] = categories[j];
    categories[j] = swap;
    await saveSettings({ ...settings, categories }, 'Navbar order updated.');
  };

  const requestRemoveCategory = (name: string) => {
    if (settings.categories.length <= 1) {
      showSettingsMsg('Keep at least one category.');
      return;
    }
    setConfirmDelete({ type: 'category', name });
  };

  const confirmPendingDelete = async () => {
    if (!confirmDelete) return;

    if (confirmDelete.type === 'author') {
      setSettingsSaving(true);
      try {
        const result = await studioStaffAction('delete-editor', {
          userId: confirmDelete.userId,
        });
        if (!result.ok) {
          showSettingsMsg(
            String(result.data.error || 'Could not remove editor.'),
            true
          );
          return;
        }
        if (Array.isArray(result.data.staff)) {
          const next = result.data.staff as StaffProfile[];
          setStaffList(next);
          saveStaffCache(next);
        }
        const authors = Array.isArray(result.data.authors)
          ? (result.data.authors as string[])
          : settings.authors.filter((a) => a !== confirmDelete.name);
        await onSettingsChange({ ...settings, authors });
        showSettingsMsg('Editor removed.');
      } finally {
        setSettingsSaving(false);
      }
    } else if (confirmDelete.type === 'category') {
      const categories = settings.categories.filter((c) => c !== confirmDelete.name);
      const ok = await saveSettings({ ...settings, categories }, 'Category removed.');
      if (!ok) return;
      if (category === confirmDelete.name) setCategory(categories[0]);
    } else if (confirmDelete.type === 'article') {
      const result = await onDeleteArticle(confirmDelete.id);
      if (!result.ok) {
        setPublishOverlay({
          status: 'error',
          message: 'error' in result ? result.error : 'Failed to delete article.',
        });
        setConfirmDelete(null);
        return;
      }
    }

    setConfirmDelete(null);
  };

  const categoryOptions =
    category && !settings.categories.includes(category)
      ? [...settings.categories, category]
      : settings.categories;

  const navItemClass = (active: boolean) =>
    `w-full flex items-center rounded-xl text-xs font-bold transition-all ${
      navOpen ? 'gap-2 px-2.5 py-2' : 'justify-center px-0 py-2.5'
    } ${
      active
        ? 'bg-red-600 text-white shadow-md'
        : 'text-neutral-700 hover:bg-neutral-100'
    }`;

  const articleStatusBadges = (art: Article) => (
    <div className="flex gap-1 flex-wrap">
      {art.videoUrl && (
        <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-blue-600 text-white">
          Video
        </span>
      )}
      {trendingNowIds.has(art.id) && (
        <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-500 text-neutral-950">
          Trending
        </span>
      )}
      {art.isBreaking && (
        <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-red-600 text-white">
          Top
        </span>
      )}
      {art.isFeatured && (
        <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-neutral-900 text-white">
          Hero
        </span>
      )}
    </div>
  );

  const openArticlePerformance = async (art: Article) => {
    setPerformanceArticle(art);
    setPerformance(null);
    setPerformanceError('');
    setPerformanceLoading(true);
    const result = await fetchArticlePerformance(art.id);
    setPerformanceLoading(false);
    if (result.ok === false) {
      setPerformanceError(result.error);
      return;
    }
    setPerformance(result.data);
  };

  const closeArticlePerformance = () => {
    setPerformanceArticle(null);
    setPerformance(null);
    setPerformanceError('');
    setPerformanceLoading(false);
  };

  const articleViewsCell = (art: Article) => (
    <button
      type="button"
      onClick={() => openArticlePerformance(art)}
      className="inline-flex items-center gap-1.5 text-left group"
      title="View performance"
      aria-label={`View performance for ${art.title}`}
    >
      <span className="font-bold tabular-nums text-neutral-900">
        {(art.views || 0).toLocaleString()}
      </span>
      <span className="text-[10px] font-bold uppercase tracking-wide text-red-600 group-hover:underline">
        {(art.views || 0) === 1 ? 'View' : 'Views'}
      </span>
    </button>
  );

  const articleActions = (art: Article) => (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => {
          const url = `${window.location.origin}${art.slug}`;
          window.open(url, '_blank', 'noopener,noreferrer');
        }}
        className="p-2.5 md:p-1.5 rounded-lg bg-neutral-100 hover:bg-neutral-200 text-neutral-700"
        title="View article in a new tab"
        aria-label="View article in a new tab"
      >
        <Eye className="w-4 h-4 md:w-3.5 md:h-3.5" />
      </button>
      <button
        type="button"
        onClick={() => handleCopyLink(art)}
        className="p-2.5 md:p-1.5 rounded-lg bg-neutral-100 hover:bg-neutral-200 text-neutral-700"
        title="Copy description and link"
        aria-label="Copy description and link"
      >
        {copiedId === art.id ? (
          <Check className="w-4 h-4 md:w-3.5 md:h-3.5 text-emerald-500" />
        ) : (
          <Copy className="w-4 h-4 md:w-3.5 md:h-3.5" />
        )}
      </button>
      <button
        type="button"
        onClick={() => {
          setPosterArticleId(art.id);
          goTab('posters');
        }}
        className="p-2.5 md:p-1.5 rounded-lg bg-violet-50 text-violet-600 hover:bg-violet-100"
        title="Create poster"
        aria-label="Create poster from this article"
      >
        <Images className="w-4 h-4 md:w-3.5 md:h-3.5" />
      </button>
      <button
        type="button"
        onClick={() => handleEditClick(art)}
        className="p-2.5 md:p-1.5 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100"
        title="Edit Article"
        aria-label="Edit article"
      >
        <Edit className="w-4 h-4 md:w-3.5 md:h-3.5" />
      </button>
      <button
        type="button"
        onClick={() =>
          setConfirmDelete({
            type: 'article',
            id: art.id,
            name: art.title,
          })
        }
        className="p-2.5 md:p-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100"
        title="Delete Article"
        aria-label="Delete article"
      >
        <Trash2 className="w-4 h-4 md:w-3.5 md:h-3.5" />
      </button>
    </div>
  );

  const goTab = (tab: AdminStudioTab) => {
    if (tab === 'settings' && !isAdminStaff) return;
    if (tab === 'create') resetForm();
    setActiveTab(tab);
  };

  return (
    <div className="studio-root flex w-full min-h-[calc(100dvh-4.5rem)] overflow-x-clip">
      <aside
        className={`hidden md:flex shrink-0 sticky top-0 self-start h-[calc(100dvh-4.5rem)] border-r border-neutral-200 bg-neutral-50 flex-col transition-[width] duration-200 ease-out ${
          navOpen ? 'w-44' : 'w-16'
        }`}
      >
        <div className={`p-2 border-b border-neutral-200 ${navOpen ? '' : 'flex justify-center'}`}>
          <button
            type="button"
            onClick={toggleNav}
            className={`flex items-center rounded-xl text-xs font-bold text-neutral-600 hover:bg-neutral-200/80 hover:text-neutral-900 transition-colors ${
              navOpen ? 'w-full gap-2 px-2.5 py-2' : 'p-2.5'
            }`}
            aria-expanded={navOpen}
            aria-label={navOpen ? 'Close studio menu' : 'Open studio menu'}
            title={navOpen ? 'Close menu' : 'Open menu'}
          >
            {navOpen ? (
              <PanelLeftClose className="w-4 h-4 shrink-0" />
            ) : (
              <PanelLeftOpen className="w-4 h-4 shrink-0" />
            )}
            {navOpen && <span>Close</span>}
          </button>
        </div>

        <nav className="flex-1 p-2 space-y-1 overflow-y-auto">
          <button
            type="button"
            title={navOpen ? undefined : 'Home'}
            aria-label="Home"
            onClick={() => goTab('overview')}
            className={navItemClass(activeTab === 'overview')}
          >
            <BarChart2 className="w-4 h-4 shrink-0" />
            {navOpen && <span className="truncate">Home</span>}
          </button>

          <button
            type="button"
            title={navOpen ? undefined : 'Write'}
            aria-label="Write"
            onClick={() => goTab('create')}
            className={navItemClass(activeTab === 'create')}
          >
            <PlusCircle className="w-4 h-4 shrink-0" />
            {navOpen && <span className="truncate">Write</span>}
          </button>

          <button
            type="button"
            title={navOpen ? undefined : `Feed (${articles.length})`}
            aria-label={`Feed (${articles.length})`}
            onClick={() => goTab('manage')}
            className={navItemClass(activeTab === 'manage')}
          >
            <span className="relative shrink-0">
              <Layout className="w-4 h-4" />
              {!navOpen && articles.length > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[1rem] h-4 px-0.5 rounded-full bg-red-600 text-white text-[9px] font-extrabold leading-4 text-center">
                  {articles.length > 99 ? '99+' : articles.length}
                </span>
              )}
            </span>
            {navOpen && <span className="truncate">Feed</span>}
          </button>

          <button
            type="button"
            title={navOpen ? undefined : 'Posters'}
            aria-label="Posters"
            onClick={() => goTab('posters')}
            className={navItemClass(activeTab === 'posters')}
          >
            <Images className="w-4 h-4 shrink-0" />
            {navOpen && <span className="truncate">Posters</span>}
          </button>

          {isAdminStaff && (
          <button
            type="button"
            title={navOpen ? undefined : 'Settings'}
            aria-label="Settings"
            onClick={() => goTab('settings')}
            className={navItemClass(activeTab === 'settings')}
          >
            <Settings className="w-4 h-4 shrink-0" />
            {navOpen && <span className="truncate">Settings</span>}
          </button>
          )}
        </nav>

        <div className="p-2 border-t border-neutral-200">
          <button
            type="button"
            title={navOpen ? undefined : 'Change password'}
            aria-label="Change password"
            onClick={() => setPasswordForm((prev) => ({ ...prev, open: true }))}
            className={`w-full flex items-center rounded-xl text-xs font-bold text-neutral-700 hover:bg-white border border-transparent hover:border-neutral-200 transition-all mb-1 ${
              navOpen ? 'gap-2 px-2.5 py-2' : 'justify-center px-0 py-2.5'
            }`}
          >
            <KeyRound className="w-4 h-4 shrink-0" />
            {navOpen && <span className="truncate">Password</span>}
          </button>
          {onLogout && (
            <button
              type="button"
              title={navOpen ? undefined : 'Log out'}
              aria-label="Log out"
              onClick={() => setConfirmLogout(true)}
              className={`w-full flex items-center rounded-xl text-xs font-bold text-neutral-700 hover:bg-white border border-transparent hover:border-neutral-200 transition-all ${
                navOpen ? 'gap-2 px-2.5 py-2' : 'justify-center px-0 py-2.5'
              }`}
            >
              <LogOut className="w-4 h-4 shrink-0" />
              {navOpen && <span className="truncate">Log out</span>}
            </button>
          )}
        </div>
      </aside>

      <div className="flex-1 min-w-0 px-3 sm:px-6 py-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] md:pb-6">
        {activeTab === 'overview' ? (
          <StudioOverview
            articles={articles}
            onOpenPerformance={openArticlePerformance}
            onOpenFeed={() => goTab('manage')}
            onViewArticle={onViewArticle}
          />
        ) : activeTab === 'create' ? (
          <form onSubmit={handleSubmit} className="space-y-6">
            {showDraftRecovery && (
              <div className="px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 space-y-2">
                <p className="text-xs font-semibold leading-relaxed">
                  Draft found in cache
                  {draftSavedAt ? ` (saved ${formatDraftSavedAt(draftSavedAt)})` : ''}.
                  Click Keep editing to load it into the form, or Discard draft to start fresh.
                </p>
                <div className="flex flex-wrap gap-2">
              <button
                type="button"
                    onClick={keepRecoveredDraft}
                    className="px-3 py-1.5 rounded-lg text-[11px] font-bold bg-amber-500 hover:bg-amber-600 text-neutral-950"
                  >
                    Keep editing
                  </button>
                  <button
                    type="button"
                    onClick={discardRecoveredDraft}
                    className="px-3 py-1.5 rounded-lg text-[11px] font-bold bg-white border border-amber-300 text-amber-900 hover:bg-amber-100"
                  >
                    Discard draft
              </button>
            </div>
              </div>
            )}

            {editingArticleId && (
              <div className="px-4 py-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-800 text-xs font-semibold">
                Editing existing article. Update fields below, then publish changes.
              </div>
            )}

            {!showDraftRecovery && draftSavedAt && (
              <p className="text-[11px] text-neutral-500">
                {draftSaveOk
                  ? `Draft autosaved ${formatDraftSavedAt(draftSavedAt)}`
                  : 'Draft text saved (media too large for cache).'}
              </p>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:items-stretch">
              <div className="space-y-4">
                <p className="text-lg font-extrabold text-neutral-900">
                  Welcome, {staff?.displayName || authorName || 'Editor'}
                </p>
                <div>
                  <label className={labelClass}>Article Title *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Explore Google models"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className={`${fieldClass} font-semibold`}
                  />
                </div>

                <div>
                  <label className={labelClass}>Subtitle / Summary *</label>
                  <textarea
                    rows={3}
                    required
                    placeholder="Short summary or catchphrase for news feeds..."
                    value={subtitle}
                    onChange={(e) => setSubtitle(e.target.value)}
                    className={`${fieldClass} resize-none`}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className={labelClass}>Category</label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className={fieldClass}
                    >
                      {categoryOptions.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className={labelClass}>Top News</label>
                    <label
                      className={`${fieldClass} flex items-center gap-2.5 cursor-pointer select-none`}
                    >
                      <input
                        type="checkbox"
                        checked={isTopNews}
                        onChange={(e) => setIsTopNews(e.target.checked)}
                        className="h-4 w-4 rounded border-neutral-300 text-red-600 focus:ring-red-500 accent-red-600"
                      />
                      <span className="text-sm font-bold text-neutral-800">
                        Show in Top News
                      </span>
                    </label>
                  </div>
                </div>

                <div>
                  <label className={labelClass}>Hero Media *</label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*,.jpg,.jpeg,.jpe,.jfif,.png,.gif,.webp,.bmp,.avif,.heic,.heif"
                    className="hidden"
                    onChange={handleMediaPick}
                  />
                  <input
                    ref={videoInputRef}
                    type="file"
                    accept="video/*,.mp4,.m4v,.mov,.webm,.ogv,.ogg,.avi,.mkv,.3gp,.3g2"
                    className="hidden"
                    onChange={handleMediaPick}
                  />

                  <div className="rounded-xl border border-dashed border-neutral-300 bg-white p-4 space-y-3">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={mediaUploading || mediaClearing}
                        onClick={() => {
                          mediaPickKindRef.current = 'image';
                          fileInputRef.current?.click();
                        }}
                        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 disabled:opacity-60 text-white text-xs font-bold transition-colors"
                      >
                        <ImagePlus className="w-4 h-4" />
                        {mediaUploading && mediaUploadKind === 'image'
                          ? mediaUploadProgress < 12
                            ? 'Preparing...'
                            : `Uploading ${mediaUploadProgress}%`
                          : 'Pick Image'}
                      </button>
                      <button
                        type="button"
                        disabled={mediaUploading || mediaClearing}
                        onClick={() => {
                          mediaPickKindRef.current = 'video';
                          videoInputRef.current?.click();
                        }}
                        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white hover:bg-neutral-50 disabled:opacity-60 text-neutral-800 text-xs font-bold border border-neutral-300 transition-colors"
                      >
                        <Video className="w-4 h-4" />
                        {mediaUploading && mediaUploadKind === 'video'
                          ? mediaUploadProgress < 12
                            ? 'Preparing...'
                            : `Uploading ${mediaUploadProgress}%`
                          : 'Pick Video'}
                      </button>
                      {hasMedia && (
                        <button
                          type="button"
                          onClick={() => void clearMedia()}
                          disabled={mediaClearing || mediaUploading}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold border border-red-200 transition-colors disabled:opacity-60"
                        >
                          <X className="w-3.5 h-3.5" />
                          {mediaClearing ? 'Removing...' : 'Clear'}
                        </button>
                      )}
                </div>

                    <p className="text-[11px] text-neutral-500">
                      Uploads to the database. Images (JPG, JPEG, PNG, WebP, GIF, BMP, AVIF, HEIC) max 20MB. Videos (MP4, MOV, WebM, M4V, OGV, AVI, MKV, 3GP) max 100MB.
                    </p>

                    {mediaFileName && (
                      <p className="text-xs font-semibold text-neutral-700 truncate">
                        {videoUrl ? 'Video' : 'Image'}: {mediaFileName}
                      </p>
                    )}

                    {mediaError && (
                      <p className="text-xs font-medium text-red-600">{mediaError}</p>
                    )}

                    {hasMedia && (
                      <figure className="rounded-xl overflow-hidden border border-neutral-200 bg-neutral-50 w-fit max-w-full">
                          <ArticleMedia
                            imageUrl={imageUrl}
                            videoUrl={videoUrl}
                            alt={imageCaption || 'Hero media preview'}
                            className="w-full"
                            fit="contain"
                            playback="player"
                            controls={Boolean(videoUrl)}
                          />
                        {imageCaption.trim() ? (
                          <figcaption className="p-2.5 text-xs text-neutral-500 bg-neutral-50 border-t border-neutral-200 italic text-center">
                            {imageCaption.trim()}
                          </figcaption>
                        ) : null}
                      </figure>
                    )}

                    {hasMedia && (
                      <div>
                        <label className={labelClass} htmlFor="hero-footer-name">
                          Photo credit / caption
                        </label>
                        <input
                          id="hero-footer-name"
                          type="text"
                          value={imageCaption}
                          onChange={(e) => setImageCaption(e.target.value)}
                          placeholder="Photographer, agency, or licence (shown under the image)"
                          maxLength={300}
                          className={fieldClass}
                        />
                        <p className="text-[11px] text-neutral-500 mt-1">
                          Use original or licensed media only. Name the source so the article can show a credit.
                        </p>
                      </div>
                    )}
              </div>
                </div>
              </div>

              <div className="flex flex-col h-full min-h-[20rem] md:min-h-[36rem]">
                <div className="flex flex-col flex-1 min-h-0">
                  <div className="flex items-center justify-between gap-2 mb-1.5 shrink-0">
                    <label className={labelClass + ' mb-0'}>
                      Full Article Content *
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowContentPreview((v) => !v)}
                      className="text-[11px] font-bold text-red-600 hover:text-red-700"
                    >
                      {showContentPreview ? 'Edit' : 'Preview'}
                    </button>
                  </div>

                  <div className="rounded-xl border border-neutral-300 overflow-hidden bg-white flex flex-col flex-1 min-h-[16rem] md:min-h-[28rem]">
                    <div className="flex flex-wrap gap-1 p-2 border-b border-neutral-200 bg-neutral-50 shrink-0">
                      <input
                        ref={inlineImageInputRef}
                        type="file"
                        accept="image/*,.jpg,.jpeg,.jpe,.jfif,.png,.gif,.webp,.bmp,.avif,.heic,.heif"
                        className="hidden"
                        onChange={handleInlineImagePick}
                      />
                      {(
                        [
                          { mode: 'title', label: 'Title', icon: Heading1 },
                          { mode: 'subtitle', label: 'Subtitle', icon: Heading2 },
                          { mode: 'bold', label: 'Bold', icon: Bold },
                          { mode: 'caps', label: 'Caps', icon: CaseUpper },
                          { mode: 'list', label: 'List', icon: List },
                        ] as const
                      ).map(({ mode, label, icon: Icon }) => (
                        <button
                          key={mode}
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => applyContentFormat(mode)}
                          title={label}
                          className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-bold text-neutral-700 bg-white border border-neutral-200 hover:border-red-500 hover:text-red-600 transition-colors"
                        >
                          <Icon className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">{label}</span>
                        </button>
                      ))}
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={openLinkBar}
                        title="Insert link"
                        className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-bold border transition-colors ${
                          linkBarOpen
                            ? 'border-red-500 text-red-600 bg-red-50'
                            : 'text-neutral-700 bg-white border-neutral-200 hover:border-red-500 hover:text-red-600'
                        }`}
                      >
                        <Link2 className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Link</span>
                      </button>
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => inlineImageInputRef.current?.click()}
                        disabled={inlineImageUploading}
                        title="Insert image"
                        className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-bold text-neutral-700 bg-white border border-neutral-200 hover:border-red-500 hover:text-red-600 transition-colors disabled:opacity-60"
                      >
                        {inlineImageUploading ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <ImageIcon className="w-3.5 h-3.5" />
                        )}
                        <span className="hidden sm:inline">
                          {inlineImageUploading
                            ? inlineImageProgress < 12
                              ? 'Preparing...'
                              : `Uploading ${inlineImageProgress}%`
                            : 'Image'}
                        </span>
                      </button>
                    </div>

                    {linkBarOpen && (
                      <div className="p-2.5 border-b border-neutral-200 bg-red-50/40 shrink-0 space-y-2">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={linkLabel}
                            onChange={(e) => {
                              setLinkLabel(e.target.value);
                              if (linkError) setLinkError('');
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleInsertLink();
                              } else if (e.key === 'Escape') {
                                setLinkBarOpen(false);
                              }
                            }}
                            placeholder="Display text (e.g. X)"
                            aria-label="Link display text"
                            className="w-full px-2.5 py-2 rounded-lg border border-neutral-300 bg-white text-base sm:text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:border-red-500"
                          />
                          <input
                            type="url"
                            inputMode="url"
                            value={linkUrl}
                            onChange={(e) => {
                              setLinkUrl(e.target.value);
                              if (linkError) setLinkError('');
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleInsertLink();
                              } else if (e.key === 'Escape') {
                                setLinkBarOpen(false);
                              }
                            }}
                            placeholder="URL (e.g. https://x.com/Genztvnews21)"
                            aria-label="Link URL"
                            className="w-full px-2.5 py-2 rounded-lg border border-neutral-300 bg-white text-base sm:text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:border-red-500"
                          />
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          {linkError ? (
                            <p className="text-[11px] font-medium text-red-600">{linkError}</p>
                          ) : (
                            <p className="text-[11px] text-neutral-500">
                              Shows the display text as a clickable link inside the story.
                            </p>
                          )}
                          <div className="flex items-center gap-1.5 ml-auto">
                            <button
                              type="button"
                              onClick={() => {
                                setLinkBarOpen(false);
                                setLinkError('');
                              }}
                              className="px-2.5 py-1.5 rounded-lg border border-neutral-300 bg-white text-[11px] font-semibold text-neutral-700 hover:bg-neutral-100"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={handleInsertLink}
                              className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold"
                            >
                              Insert link
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {showContentPreview ? (
                      <div className="relative flex-1 min-h-0 overflow-y-auto p-4 bg-white">
                        {content.trim() ? (
                          <ArticleContent content={content} />
                        ) : (
                          <p className="text-sm text-neutral-400">Nothing to preview yet.</p>
                        )}
                      </div>
                    ) : (
                      <div className="relative flex-1 min-h-0">
                        <textarea
                          ref={contentRef}
                          required
                          placeholder={`Write your article here.\n\nUse Markdown: # Title, ## Subtitle, **bold**, !!CAPS!!, - list, [X](https://x.com/Genztvnews21).\nUse the Link button to add clickable links and Image to insert photos.\n\nShortcuts: Ctrl+A select all, Ctrl+C copy, Ctrl+V paste, Ctrl+Z undo.`}
                          value={content}
                          onChange={(e) => updateContent(e.target.value)}
                          onSelect={rememberContentSelection}
                          onKeyUp={rememberContentSelection}
                          onMouseUp={rememberContentSelection}
                          onKeyDown={handleContentKeyDown}
                          onCopy={(e) => e.stopPropagation()}
                          onCut={(e) => e.stopPropagation()}
                          onPaste={(e) => e.stopPropagation()}
                          className="absolute inset-0 w-full h-full px-3.5 py-2.5 text-sm bg-white text-neutral-900 placeholder:text-neutral-400 focus:outline-none leading-relaxed resize-none border-0"
                        />
                  </div>
                    )}
                  </div>
                  <p className="mt-1.5 text-[11px] text-neutral-500 shrink-0">
                    Tip: Title #, Subtitle ##, Bold **, Caps !!text!!, List -, Link [X](https://x.com/Genztvnews21). Use Link to add clickable links and Image to insert photos.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 pt-3 shrink-0">
                  <button
                    type="submit"
                    disabled={isPublishing || editBodyLoading}
                    className="flex-1 py-3 rounded-2xl bg-red-600 hover:bg-red-700 disabled:opacity-70 text-white font-extrabold text-sm shadow-lg shadow-red-600/25 transition-all flex items-center justify-center gap-2"
                  >
                    {isPublishing || editBodyLoading ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <PlusCircle className="w-5 h-5" />
                    )}
                    <span>
                      {editBodyLoading
                        ? 'Loading article...'
                        : isPublishing
                          ? 'Publishing...'
                          : editingArticleId
                            ? 'Update & Publish'
                            : 'Publish'}
                    </span>
                  </button>

                  {editingArticleId && (
                    <button
                      type="button"
                      onClick={resetForm}
                      className="px-4 py-3 rounded-2xl bg-neutral-200 hover:bg-neutral-300 text-neutral-800 font-bold text-xs"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>
              </div>
            </div>
          </form>
        ) : activeTab === 'posters' ? (
          <div className="space-y-5">
            <div className="flex rounded-xl border border-neutral-200 bg-neutral-50 p-1 w-full sm:w-fit">
              <button
                type="button"
                onClick={() => setPosterStudioTab('image')}
                className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-extrabold transition-colors ${
                  posterStudioTab === 'image'
                    ? 'bg-white text-neutral-900 shadow-sm'
                    : 'text-neutral-500 hover:text-neutral-800'
                }`}
              >
                <Images className="w-3.5 h-3.5" />
                Posters
              </button>
              <button
                type="button"
                onClick={() => setPosterStudioTab('video')}
                className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-extrabold transition-colors ${
                  posterStudioTab === 'video'
                    ? 'bg-white text-neutral-900 shadow-sm'
                    : 'text-neutral-500 hover:text-neutral-800'
                }`}
              >
                <Video className="w-3.5 h-3.5" />
                Video
              </button>
            </div>
            {posterStudioTab === 'image' ? (
              <ArticlePosterStudio
                articles={articles}
                staff={staff}
                seedArticleId={posterArticleId}
              />
            ) : (
              <ArticleVideoStudio />
            )}
          </div>
        ) : activeTab === 'settings' ? (
          <div className="space-y-6">
            <div>
              <h3 className="font-extrabold text-base text-neutral-900">Admin Settings</h3>
              <p className="text-xs text-neutral-500 mt-1">
                Manage editors (name, email, login) and news categories.
              </p>
              {settingsMessage && (
                <p
                  className={`mt-2 text-xs font-semibold ${
                    settingsMessageError ? 'text-red-600' : 'text-emerald-700'
                  }`}
                >
                  {settingsMessage}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <section className="rounded-xl border border-neutral-200 bg-white p-4 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <User className="w-4 h-4 text-red-600" />
                    <h4 className="font-bold text-sm text-neutral-900">Editors</h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAddEditorOpen(true)}
                    disabled={settingsSaving}
                    className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold disabled:opacity-60"
                  >
                    Add editor
                  </button>
                </div>
                <p className="text-[11px] text-neutral-500">
                  Add editors with a name, email, and default password. They can sign in, publish under their name, and change the password after login.
                </p>

                <div className="grid grid-cols-1 gap-2">
                  {staffList.length === 0 && (
                    <p className="text-xs text-neutral-500">
                      No editors yet. Click Add editor to create a login.
                    </p>
                  )}
                  {staffList.map((person) => (
                    <div
                      key={person.userId}
                      className="flex items-center gap-2 px-3 py-2 rounded-xl border border-neutral-200 bg-neutral-50 min-w-0"
                    >
                      <p className="min-w-0 flex-1 truncate text-sm text-neutral-800">
                        <span className="font-semibold text-neutral-900">
                          {person.displayName}
                        </span>
                        <span className="text-neutral-400"> · </span>
                        <span className="text-neutral-500">{person.email}</span>
                        <span className="text-neutral-400"> · </span>
                        <span className="font-bold uppercase tracking-wide text-[10px] text-amber-600">
                          {person.role === 'admin' ? 'Admin' : 'Editor'}
                          {person.mustChangePassword ? ' · Default pw' : ''}
                        </span>
                      </p>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {person.role !== 'admin' && (
                          <button
                            type="button"
                            onClick={() => requestRemoveAuthor(person)}
                            disabled={settingsSaving}
                            className="p-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 disabled:opacity-50"
                            title="Remove editor"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="rounded-xl border border-neutral-200 bg-white p-4 space-y-4">
                <div className="flex items-center gap-2">
                  <Tag className="w-4 h-4 text-red-600" />
                  <h4 className="font-bold text-sm text-neutral-900">Categories</h4>
                </div>
                <p className="text-[11px] text-neutral-500">
                  Categories appear in the publish form and site navigation. The order here is the navbar order (after Home). Use the arrows to move a category, e.g. News first.
                </p>

                <div className="grid grid-cols-1 gap-2">
                  {settings.categories.map((cat, idx) => (
                    <div
                      key={cat}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-neutral-200 bg-neutral-50 min-w-0"
                    >
                      <p className="text-sm font-semibold text-neutral-900 truncate">
                        {cat}
                      </p>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => moveCategory(cat, -1)}
                          disabled={settingsSaving || idx === 0}
                          className="p-1.5 rounded-lg bg-white border border-neutral-200 text-neutral-700 hover:bg-neutral-100 disabled:opacity-40"
                          title="Move up in navbar"
                        >
                          <ChevronUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveCategory(cat, 1)}
                          disabled={
                            settingsSaving || idx === settings.categories.length - 1
                          }
                          className="p-1.5 rounded-lg bg-white border border-neutral-200 text-neutral-700 hover:bg-neutral-100 disabled:opacity-40"
                          title="Move down in navbar"
                        >
                          <ChevronDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => requestRemoveCategory(cat)}
                          disabled={settingsSaving}
                          className="p-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 disabled:opacity-50"
                          title="Remove category"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    placeholder="Add category (e.g. Climate, Education)..."
                    className={fieldClass}
                    disabled={settingsSaving}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCategory();
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleAddCategory}
                    disabled={settingsSaving}
                    className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shrink-0 disabled:opacity-60"
                  >
                    Add
                  </button>
                </div>
              </section>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-neutral-200">
              <h3 className="font-extrabold text-base text-neutral-900 min-w-0">
                Live Published Articles ({filteredArticles.length})
              </h3>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleRefreshArticles}
                  disabled={refreshingArticles}
                  className="inline-flex items-center justify-center gap-1.5 shrink-0 px-3 py-1.5 rounded-lg text-[11px] font-bold bg-neutral-100 hover:bg-neutral-200 text-neutral-800 border border-neutral-200 disabled:opacity-60"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${refreshingArticles ? 'animate-spin' : ''}`}
                  />
                  {refreshingArticles ? 'Refreshing...' : 'Refresh'}
                </button>
              </div>
            </div>

            <div className="space-y-2 md:hidden">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={feedSearch}
                  onChange={(e) => setFeedSearch(e.target.value)}
                  placeholder="Search published articles..."
                  aria-label="Search published articles"
                  className="w-full rounded-lg border border-neutral-200 bg-white pl-8 pr-8 py-2 text-base font-medium text-neutral-800 placeholder:text-neutral-400 focus:outline-none focus:border-red-500"
                />
                {feedSearch && (
                  <button
                    type="button"
                    onClick={() => setFeedSearch('')}
                    aria-label="Clear article search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-neutral-400 hover:text-neutral-700"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="min-w-[9rem] flex-1 text-[10px] font-bold uppercase tracking-wide text-neutral-500">
                  Category
                  <select
                    value={feedCategory}
                    onChange={(e) => setFeedCategory(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-neutral-200 bg-white px-2 py-1.5 text-xs font-bold text-neutral-800"
                  >
                    <option value="">All</option>
                    {feedCategories.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="min-w-[9rem] flex-1 text-[10px] font-bold uppercase tracking-wide text-neutral-500">
                  Views
                  <select
                    value={feedSort}
                    onChange={(e) =>
                      setFeedSort(e.target.value as 'latest' | 'popular' | 'trending')
                    }
                    className="mt-1 w-full rounded-lg border border-neutral-200 bg-white px-2 py-1.5 text-xs font-bold text-neutral-800"
                  >
                    <option value="latest">Latest</option>
                    <option value="popular">Popular</option>
                    <option value="trending">Trending</option>
                  </select>
                </label>
              </div>
            </div>

            <div className="md:hidden space-y-3">
              {pagedArticles.length === 0 ? (
                <div className="rounded-xl border border-dashed border-neutral-200 bg-white p-6 text-center text-xs font-medium text-neutral-500">
                  No published articles match your search.
                </div>
              ) : (
                pagedArticles.map((art) => (
                  <article
                    key={art.id}
                    className="rounded-xl border border-neutral-200 bg-white p-3.5 space-y-3"
                  >
                    <h4 className="font-bold text-sm text-neutral-900 leading-snug">
                      {art.title}
                    </h4>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-red-600 shrink-0">
                        {art.category}
                      </span>
                      <div className="min-w-0 flex-1 flex justify-center [&_div]:flex-nowrap [&_div]:justify-center">
                        {articleStatusBadges(art)}
                      </div>
                      <div className="shrink-0 flex items-center gap-2">
                        {articleViewsCell(art)}
                        <span
                          title={formatPublishedDateTime(art.publishedAt)}
                          className="text-[11px] font-semibold text-neutral-500 whitespace-nowrap tabular-nums"
                        >
                          {formatCompactPublishedAge(art.publishedAt)}
                        </span>
                      </div>
                    </div>
                    <div className="flex justify-end border-t border-neutral-100 pt-2">
                      {articleActions(art)}
                    </div>
                  </article>
                ))
              )}
            </div>

            <div className="hidden md:block overflow-x-auto rounded-xl border border-neutral-200 bg-white">
              <table className="w-full text-left text-xs text-neutral-800">
                <thead className="bg-neutral-100 uppercase text-[10px] text-neutral-600 font-bold">
                  <tr>
                    <th className="p-2.5 align-top">
                      <div className="flex flex-col">
                        <span>Article Title</span>
                        <div className="relative mt-1 max-w-[16rem]">
                          <Search className="w-3 h-3 text-neutral-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="text"
                            value={feedSearch}
                            onChange={(e) => setFeedSearch(e.target.value)}
                            placeholder="Search..."
                            aria-label="Search published articles"
                            className="w-full rounded-md border border-neutral-200 bg-white pl-6 pr-6 py-1 text-[10px] font-semibold text-neutral-800 normal-case tracking-normal placeholder:text-neutral-400 focus:outline-none focus:border-red-500"
                          />
                          {feedSearch && (
                            <button
                              type="button"
                              onClick={() => setFeedSearch('')}
                              aria-label="Clear article search"
                              className="absolute right-1.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    </th>
                    <th className="p-2.5 align-top">
                      <label className="block">
                        Category
                        <select
                          value={feedCategory}
                          onChange={(e) => setFeedCategory(e.target.value)}
                          className="mt-1 block w-full max-w-[10rem] rounded-md border border-neutral-200 bg-white px-1.5 py-1 text-[10px] font-bold text-neutral-800 normal-case tracking-normal"
                          aria-label="Sort by category"
                        >
                          <option value="">All</option>
                          {feedCategories.map((name) => (
                            <option key={name} value={name}>
                              {name}
                            </option>
                          ))}
                        </select>
                      </label>
                    </th>
                    <th className="p-2.5 align-top">Status</th>
                    <th className="p-2.5 align-top">
                      <label className="block">
                        Views
                        <select
                          value={feedSort}
                          onChange={(e) =>
                            setFeedSort(e.target.value as 'latest' | 'popular' | 'trending')
                          }
                          className="mt-1 block w-full max-w-[9rem] rounded-md border border-neutral-200 bg-white px-1.5 py-1 text-[10px] font-bold text-neutral-800 normal-case tracking-normal"
                          aria-label="Sort by views"
                        >
                          <option value="latest">Latest</option>
                          <option value="popular">Popular</option>
                          <option value="trending">Trending</option>
                        </select>
                      </label>
                    </th>
                    <th className="p-2.5 align-top whitespace-nowrap">Date</th>
                    <th className="p-2.5 align-top text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200">
                  {pagedArticles.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="p-6 text-center text-xs font-medium text-neutral-500"
                      >
                        No published articles match your search.
                      </td>
                    </tr>
                  ) : (
                    pagedArticles.map((art) => (
                      <tr key={art.id} className="hover:bg-neutral-50 transition-colors">
                        <td className="p-2.5 font-bold max-w-xs truncate text-neutral-900">
                          {art.title}
                        </td>
                        <td className="p-2.5 font-medium text-red-600">{art.category}</td>
                        <td className="p-2.5">{articleStatusBadges(art)}</td>
                        <td className="p-2.5">{articleViewsCell(art)}</td>
                        <td
                          title={formatPublishedDateTime(art.publishedAt)}
                          className="p-2.5 font-semibold text-neutral-500 whitespace-nowrap tabular-nums"
                        >
                          {formatCompactPublishedAge(art.publishedAt)}
                        </td>
                        <td className="p-2.5 text-right">
                          <div className="flex items-center justify-end">
                            {articleActions(art)}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-center pt-1">
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setFeedPage((page) => Math.max(1, page - 1))}
                  disabled={feedPage <= 1}
                  className="inline-flex items-center justify-center h-8 w-8 rounded-lg text-neutral-700 bg-neutral-100 hover:bg-neutral-200 border border-neutral-200 disabled:opacity-40 disabled:pointer-events-none"
                  aria-label="Previous page"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="min-w-[3.25rem] text-center text-[11px] font-extrabold text-neutral-800 tabular-nums">
                  {feedPage}/{feedPages}
                </span>
                <button
                  type="button"
                  onClick={() => setFeedPage((page) => Math.min(feedPages, page + 1))}
                  disabled={feedPage >= feedPages}
                  className="inline-flex items-center justify-center h-8 w-8 rounded-lg text-neutral-700 bg-neutral-100 hover:bg-neutral-200 border border-neutral-200 disabled:opacity-40 disabled:pointer-events-none"
                  aria-label="Next page"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-neutral-200 bg-white/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
        aria-label="Studio"
      >
        <div className="flex">
          {(
            [
              { tab: 'overview' as const, label: 'Home', icon: BarChart2 },
              { tab: 'create' as const, label: 'Write', icon: PlusCircle },
              { tab: 'manage' as const, label: 'Feed', icon: Layout, count: articles.length },
              { tab: 'posters' as const, label: 'Posters', icon: Images },
              ...(isAdminStaff
                ? [{ tab: 'settings' as const, label: 'Settings', icon: Settings }]
                : []),
            ]
          ).map(({ tab, label, icon: Icon, ...rest }) => {
            const count = 'count' in rest ? rest.count : undefined;
            const active = activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => goTab(tab)}
                className={`relative flex-1 flex flex-col items-center justify-center gap-0.5 py-2.5 px-1 text-[10px] leading-tight font-bold min-w-0 min-h-[56px] ${
                  active ? 'text-red-600' : 'text-neutral-500'
                }`}
              >
                <span className="relative shrink-0">
                  <Icon className="w-5 h-5" />
                  {typeof count === 'number' && count > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[1rem] h-4 px-1 rounded-full bg-red-600 text-white text-[9px] font-extrabold leading-4 text-center tabular-nums">
                      {count > 99 ? '99+' : count}
                    </span>
                  )}
                </span>
                <span className="truncate max-w-full">{label}</span>
                {active && (
                  <span className="absolute top-0 left-2 right-2 h-0.5 rounded-full bg-red-600" />
                )}
              </button>
            );
          })}
          {!isAdminStaff && (
            <button
              type="button"
              onClick={() => setPasswordForm((prev) => ({ ...prev, open: true }))}
              className="flex-1 flex flex-col items-center justify-center gap-0.5 py-2.5 px-1 text-[10px] leading-tight font-bold text-neutral-500 min-w-0 min-h-[56px]"
            >
              <KeyRound className="w-5 h-5 shrink-0" />
              <span className="truncate max-w-full">Password</span>
            </button>
          )}
          {onLogout ? (
            <button
              type="button"
              onClick={() => setConfirmLogout(true)}
              className="flex-1 flex flex-col items-center justify-center gap-0.5 py-2.5 px-1 text-[10px] leading-tight font-bold text-neutral-500 min-w-0 min-h-[56px]"
            >
              <LogOut className="w-5 h-5 shrink-0" />
              <span className="truncate max-w-full">Log out</span>
            </button>
          ) : (
            <span />
          )}
        </div>
      </nav>

      {confirmDelete && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-neutral-200 rounded-2xl shadow-2xl max-w-md w-full max-h-[calc(100dvh-2rem)] overflow-y-auto p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-red-50 text-red-600 shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-extrabold text-base text-neutral-900">
                  Confirm deletion
                </h3>
                <p className="text-sm text-neutral-600 mt-1 leading-relaxed">
                  Are you sure you want to delete the{' '}
                  {confirmDelete.type === 'author'
                    ? 'editor login'
                    : confirmDelete.type === 'category'
                      ? 'category'
                      : 'article'}{' '}
                  <span className="font-bold text-neutral-900">
                    “{confirmDelete.name}”
                  </span>
                  ? This cannot be undone.
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-neutral-100 hover:bg-neutral-200 text-neutral-700 border border-neutral-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmPendingDelete}
                disabled={settingsSaving}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-700 text-white disabled:opacity-60"
              >
                {settingsSaving ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmLogout && (
        <div className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-neutral-200 rounded-2xl shadow-2xl max-w-md w-full max-h-[calc(100dvh-2rem)] overflow-y-auto p-5 space-y-4">
            {loggingOut ? (
              <div className="flex flex-col items-center text-center gap-3 py-4">
                <div className="relative">
                  <div className="w-16 h-16 rounded-full border-4 border-red-100 border-t-red-600 animate-spin" />
                  <LogOut className="w-6 h-6 text-red-600 absolute inset-0 m-auto" />
                </div>
                <div>
                  <h3 className="font-extrabold text-lg text-neutral-900">
                    Signing out...
                  </h3>
                  <p className="text-sm text-neutral-500 mt-1">
                    Taking you to login.
                  </p>
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-xl bg-red-50 text-red-600 shrink-0">
                    <LogOut className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-base text-neutral-900">
                      Log out?
                    </h3>
                    <p className="text-sm text-neutral-600 mt-1 leading-relaxed">
                      You will need to sign in again to open Publishing Studio.
                    </p>
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setConfirmLogout(false)}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-neutral-100 hover:bg-neutral-200 text-neutral-700 border border-neutral-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmLogout}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-700 text-white"
                  >
                    Log out
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {performanceArticle && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-neutral-200 rounded-2xl shadow-2xl max-w-lg w-full max-h-[calc(100dvh-2rem)] overflow-y-auto p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-red-50 text-red-600 shrink-0">
                <BarChart2 className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="font-extrabold text-base text-neutral-900">
                  Article performance
                </h3>
                <p className="text-sm font-bold text-neutral-900 mt-1 leading-snug">
                  {performanceArticle.title}
                </p>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Published{' '}
                  {formatPublishedDateTime(
                    performance?.publishedAt || performanceArticle.publishedAt
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={closeArticlePerformance}
                className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100"
                aria-label="Close performance"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {performanceLoading ? (
              <div className="flex items-center justify-center gap-2 py-8 text-sm text-neutral-500">
                <Loader2 className="w-4 h-4 animate-spin" />
                Loading stats…
              </div>
            ) : performanceError ? (
              <p className="text-sm text-red-600 py-4">{performanceError}</p>
            ) : performance ? (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  {(
                    [
                      { label: 'Today', value: performance.today },
                      { label: 'Yesterday', value: performance.yesterday },
                      { label: 'Last 7 days', value: performance.thisWeek },
                      { label: 'Since published', value: performance.sincePublished },
                    ] as const
                  ).map((stat) => (
                    <div
                      key={stat.label}
                      className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-3"
                    >
                      <p className="text-[10px] font-bold uppercase tracking-wide text-neutral-500">
                        {stat.label}
                      </p>
                      <p className="text-xl font-extrabold tabular-nums text-neutral-900 mt-1">
                        {stat.value.toLocaleString()}
                      </p>
                      <p className="text-[10px] text-neutral-500 mt-0.5">views</p>
                    </div>
                  ))}
                </div>
                <p className="text-[10px] text-neutral-400">
                  Today, yesterday, and last 7 days use East Africa Time (rolling 7
                  days, not Monday–Sunday). Lifetime views include traffic from before
                  daily tracking.
                </p>
              </div>
            ) : null}

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={closeArticlePerformance}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-neutral-100 hover:bg-neutral-200 text-neutral-700 border border-neutral-200"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {addEditorOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-neutral-200 rounded-2xl shadow-2xl max-w-md w-full max-h-[calc(100dvh-2rem)] overflow-y-auto p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-extrabold text-base text-neutral-900">Add editor</h3>
                <p className="text-sm text-neutral-600 mt-1">
                  They sign in with this email, publish under their name, and can change the password after login.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (settingsSaving) return;
                  setAddEditorOpen(false);
                  setNewAuthor('');
                  setNewAuthorEmail('');
                  setNewAuthorPassword('GenZpass');
                  setShowAuthorPassword(false);
                }}
                className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100"
                aria-label="Close add editor"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {settingsMessage && (
              <p
                className={`text-xs font-semibold ${
                  settingsMessageError ? 'text-red-600' : 'text-emerald-700'
                }`}
              >
                {settingsMessage}
              </p>
            )}

            <form
              className="space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                handleAddAuthor();
              }}
            >
              <input
                type="text"
                value={newAuthor}
                onChange={(e) => setNewAuthor(e.target.value)}
                placeholder="Author name"
                className={fieldClass}
                disabled={settingsSaving}
                autoFocus
              />
              <div className="relative">
                <Mail className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={newAuthorEmail}
                  onChange={(e) => setNewAuthorEmail(e.target.value)}
                  placeholder="Editor email"
                  className={`${fieldClass} pl-9`}
                  disabled={settingsSaving}
                />
              </div>
              <div className="relative">
                <input
                  type={showAuthorPassword ? 'text' : 'password'}
                  value={newAuthorPassword}
                  onChange={(e) => setNewAuthorPassword(e.target.value)}
                  placeholder="Default password (they can change it)"
                  className={`${fieldClass} pr-11`}
                  disabled={settingsSaving}
                  minLength={8}
                />
                <button
                  type="button"
                  onClick={() => setShowAuthorPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-neutral-400 hover:text-neutral-700"
                  aria-label={showAuthorPassword ? 'Hide password' : 'Show password'}
                >
                  {showAuthorPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
              <button
                type="submit"
                disabled={settingsSaving}
                className="w-full px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold disabled:opacity-60"
              >
                {settingsSaving ? 'Adding...' : 'Add editor'}
              </button>
            </form>
          </div>
        </div>
      )}

      {passwordForm.open && (
        <div className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-neutral-200 rounded-2xl shadow-2xl max-w-md w-full max-h-[calc(100dvh-2rem)] overflow-y-auto p-5 space-y-4">
            <div>
              <h3 className="font-extrabold text-base text-neutral-900">
                {staff?.mustChangePassword ? 'Set a new password' : 'Change password'}
              </h3>
              <p className="text-sm text-neutral-600 mt-1">
                {staff?.mustChangePassword
                  ? 'You signed in with a default password. Choose a new one of at least 8 characters to continue.'
                  : 'Use a password only you know. At least 8 characters.'}
              </p>
            </div>

            {passwordForm.notice && (
              <p
                className={`text-xs font-semibold ${
                  passwordForm.noticeError ? 'text-red-600' : 'text-emerald-700'
                }`}
              >
                {passwordForm.notice}
              </p>
            )}

            <form
              className="space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (!passwordForm.saving) handleChangePassword();
              }}
            >
              <input
                type={passwordForm.show ? 'text' : 'password'}
                value={passwordForm.next}
                onChange={(e) =>
                  setPasswordForm((prev) => ({
                    ...prev,
                    next: e.target.value,
                    notice: '',
                  }))
                }
                placeholder="New password (8+ characters)"
                className={fieldClass}
                minLength={8}
                autoComplete="new-password"
                disabled={passwordForm.saving}
              />
              <input
                type={passwordForm.show ? 'text' : 'password'}
                value={passwordForm.confirm}
                onChange={(e) =>
                  setPasswordForm((prev) => ({
                    ...prev,
                    confirm: e.target.value,
                    notice: '',
                  }))
                }
                placeholder="Confirm new password"
                className={fieldClass}
                minLength={8}
                autoComplete="new-password"
                disabled={passwordForm.saving}
              />
              {passwordForm.next.length > 0 && passwordForm.next.length < 8 && (
                <p className="text-[11px] font-semibold text-red-600">
                  {8 - passwordForm.next.length} more character
                  {8 - passwordForm.next.length === 1 ? '' : 's'} needed.
                </p>
              )}
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setPasswordForm((prev) => ({ ...prev, show: !prev.show }))
                  }
                  className="text-[11px] font-bold text-neutral-500 hover:text-neutral-800"
                >
                  {passwordForm.show ? 'Hide passwords' : 'Show passwords'}
                </button>
                <button
                  type="button"
                  onClick={suggestStrongPassword}
                  disabled={passwordForm.saving}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-red-600 hover:text-red-700 disabled:opacity-50"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  Suggest a strong password
                </button>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                {!staff?.mustChangePassword && (
                  <button
                    type="button"
                    onClick={() =>
                      setPasswordForm({
                        next: '',
                        confirm: '',
                        show: false,
                        open: false,
                        notice: '',
                        noticeError: false,
                        saving: false,
                      })
                    }
                    disabled={passwordForm.saving}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-neutral-100 hover:bg-neutral-200 text-neutral-700 border border-neutral-200 disabled:opacity-60"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="submit"
                  disabled={passwordForm.saving}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-700 text-white disabled:opacity-60 min-w-[8.5rem]"
                >
                  {passwordForm.saving ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    'Save password'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {(isPublishing || publishOverlay) && (
        <div className="fixed inset-0 z-[70] bg-black/55 backdrop-blur-[3px] flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200">
          <div className="bg-white border border-neutral-200 rounded-3xl shadow-2xl max-w-md w-full max-h-[calc(100dvh-2rem)] overflow-y-auto p-6 sm:p-7 space-y-5 animate-in zoom-in-95 duration-300">
            {isPublishing && !publishOverlay ? (
              <div className="flex flex-col items-center text-center gap-3 py-4">
                <div className="relative">
                  <div className="w-16 h-16 rounded-full border-4 border-red-100 border-t-red-600 animate-spin" />
                  <Loader2 className="w-6 h-6 text-red-600 absolute inset-0 m-auto" />
                </div>
                <div>
                  <h3 className="font-extrabold text-lg text-neutral-900">
                    Publishing...
                  </h3>
                  <p className="text-sm text-neutral-500 mt-1">
                    Sending your story to the live feed.
                  </p>
                </div>
              </div>
            ) : publishOverlay ? (
              <>
                <div className="flex flex-col items-center text-center gap-3">
                  <div
                    className={`w-16 h-16 rounded-full flex items-center justify-center ${
                      publishOverlay.status === 'success'
                        ? 'bg-emerald-50 text-emerald-600'
                        : 'bg-red-50 text-red-600'
                    }`}
                  >
                    {publishOverlay.status === 'success' ? (
                      <CheckCircle2 className="w-9 h-9 animate-in zoom-in duration-300" />
                    ) : (
                      <AlertCircle className="w-9 h-9 animate-in zoom-in duration-300" />
                    )}
                  </div>
                  <div>
                    <h3 className="font-extrabold text-lg text-neutral-900">
                      {publishOverlay.status === 'success'
                        ? 'Published'
                        : 'Publish failed'}
                    </h3>
                    <p className="text-sm text-neutral-600 mt-1 leading-relaxed">
                      {publishOverlay.message}
                    </p>
                    {publishOverlay.article && (
                      <p className="text-xs font-semibold text-neutral-500 mt-2 line-clamp-2">
                        {publishOverlay.article.title}
                      </p>
                    )}
                  </div>
                </div>

                {publishOverlay.status === 'success' && publishOverlay.article && (
                  <div className="space-y-2">
                    <div className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-[11px] text-neutral-600 font-medium space-y-1">
                      <p className="text-neutral-900">
                        {(publishOverlay.article.subtitle || publishOverlay.article.title).trim()}
                      </p>
                      <p className="break-all">{publishedUrl}</p>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={handleCopyPublishedLink}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-bold bg-white border border-neutral-200 hover:bg-neutral-50 text-neutral-800"
                      >
                        {linkCopied ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        {linkCopied ? 'Copied' : 'Copy link'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!publishedUrl) return;
                          window.open(publishedUrl, '_blank', 'noopener,noreferrer');
                        }}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-700 text-white"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Visit
                      </button>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setPublishOverlay(null)}
                  className="w-full px-4 py-2.5 rounded-xl text-xs font-bold bg-neutral-100 hover:bg-neutral-200 text-neutral-700"
                >
                  {publishOverlay.status === 'success'
                    ? 'Keep writing'
                    : 'Close'}
                </button>
              </>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
};
