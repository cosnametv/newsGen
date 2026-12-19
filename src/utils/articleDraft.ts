export interface ArticleDraft {
  title: string;
  subtitle: string;
  category: string;
  authorName: string;
  imageUrl: string;
  videoUrl: string;
  mediaFileName: string;
  imageCaption?: string;
  content: string;
  tags: string[];
  tagsTouched: boolean;
  isTopNews: boolean;
  editingArticleId: string | null;
  activeTab: 'overview' | 'create' | 'manage' | 'posters' | 'settings';
  savedAt: string;
}

const DRAFT_KEY = 'genztv_article_draft';

/** Real recoverable work only — ignore auto tags / empty shells. */
export function isDraftMeaningful(draft: Partial<ArticleDraft> | null | undefined): boolean {
  if (!draft) return false;
  return Boolean(
    draft.title?.trim() ||
      draft.subtitle?.trim() ||
      draft.content?.trim() ||
      draft.imageUrl?.trim() ||
      draft.videoUrl?.trim() ||
      draft.editingArticleId
  );
}

export function loadArticleDraft(): ArticleDraft | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ArticleDraft;
    if (!parsed || typeof parsed !== 'object') return null;
    const draft: ArticleDraft = {
      title: String(parsed.title || ''),
      subtitle: String(parsed.subtitle || ''),
      category: String(parsed.category || ''),
      authorName: String(parsed.authorName || ''),
      imageUrl: String(parsed.imageUrl || ''),
      videoUrl: String(parsed.videoUrl || ''),
      mediaFileName: String(parsed.mediaFileName || ''),
      imageCaption: String(parsed.imageCaption || ''),
      content: String(parsed.content || ''),
      tags: Array.isArray(parsed.tags) ? parsed.tags.map(String) : [],
      tagsTouched: Boolean(parsed.tagsTouched),
      isTopNews: Boolean(parsed.isTopNews),
      editingArticleId: parsed.editingArticleId ? String(parsed.editingArticleId) : null,
      activeTab:
        parsed.activeTab === 'overview' ||
        parsed.activeTab === 'manage' ||
        parsed.activeTab === 'settings' ||
        parsed.activeTab === 'posters'
          ? parsed.activeTab
          : 'create',
      savedAt: String(parsed.savedAt || new Date().toISOString()),
    };

    // Clean up empty/junk drafts left by autosave of default tags only
    if (!isDraftMeaningful(draft)) {
      clearArticleDraft();
      return null;
    }

    return draft;
  } catch {
    return null;
  }
}

export function saveArticleDraft(draft: Omit<ArticleDraft, 'savedAt'>): boolean {
  if (!isDraftMeaningful(draft)) {
    clearArticleDraft();
    return true;
  }

  const payload: ArticleDraft = {
    ...draft,
    savedAt: new Date().toISOString(),
  };

  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(payload));
    return true;
  } catch {
    // Quota exceeded (often large media) - retry without media payloads
    try {
      const slim: ArticleDraft = {
        ...payload,
        imageUrl: '',
        videoUrl: '',
        mediaFileName: payload.mediaFileName || '',
      };
      // If without media there's still no text, treat as empty
      if (!isDraftMeaningful(slim)) {
        clearArticleDraft();
        return false;
      }
      localStorage.setItem(DRAFT_KEY, JSON.stringify(slim));
      return true;
    } catch {
      return false;
    }
  }
}

export function clearArticleDraft(): void {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch {
    // Private mode or blocked storage — ignore
  }
}

export function formatDraftSavedAt(iso: string): string {
  try {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return 'recently';
    return date.toLocaleString();
  } catch {
    return 'recently';
  }
}
