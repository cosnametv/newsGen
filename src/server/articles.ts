import { Article, Comment } from '../types';
import { buildAuthorFromName } from '../utils/author';

export const ARTICLE_LIST_COLUMNS =
  'id, title, subtitle, slug, category, author, published_at, updated_at, read_time, image_url, image_caption, summary_bullets, views, likes, is_trending, is_breaking, is_featured, tags, video_url';

export type ArticleRow = {
  id: string;
  title: string;
  subtitle: string;
  slug: string;
  category: string;
  author: { name?: string; avatar?: string; role?: string } | null;
  published_at: string;
  updated_at?: string | null;
  read_time: string;
  image_url: string;
  image_caption: string | null;
  content?: string | null;
  summary_bullets: string[] | null;
  views: number;
  weekly_views?: number;
  likes: number;
  read_seconds?: number;
  is_trending: boolean;
  is_breaking: boolean;
  is_featured: boolean;
  tags: string[] | null;
  video_url: string | null;
  comments?: CommentRow[] | null;
};

export type CommentRow = {
  id: string;
  article_id?: string;
  author: string;
  body: string;
  likes: number;
  created_at: string;
};

export function mapComment(row: CommentRow): Comment {
  return {
    id: row.id,
    author: row.author,
    text: row.body,
    createdAt: row.created_at,
    likes: row.likes ?? 0,
  };
}

export function mapArticle(row: ArticleRow): Article {
  const author = row.author?.name
    ? {
        name: String(row.author.name),
        avatar: String(row.author.avatar || ''),
        role: String(row.author.role || 'Staff Writer'),
      }
    : buildAuthorFromName('GenZ TV Editorial');

  const comments = Array.isArray(row.comments)
    ? [...row.comments]
        .sort(
          (a, b) =>
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        )
        .map(mapComment)
    : [];

  return {
    id: row.id,
    title: row.title,
    subtitle: row.subtitle || '',
    slug: row.slug,
    category: row.category,
    author,
    publishedAt: row.published_at,
    updatedAt: row.updated_at || row.published_at,
    readTime: row.read_time,
    imageUrl: row.image_url || '',
    imageCaption: row.image_caption || '',
    content: row.content || '',
    summaryBullets: row.summary_bullets || [],
    views: row.views ?? 0,
    ...(typeof row.weekly_views === 'number'
      ? { weeklyViews: row.weekly_views }
      : {}),
    likes: row.likes ?? 0,
    isTrending: Boolean(row.is_trending),
    isBreaking: Boolean(row.is_breaking),
    isFeatured: Boolean(row.is_featured),
    tags: row.tags || [],
    videoUrl: row.video_url || undefined,
    comments,
  };
}

export function readTimeFromContent(content: string): string {
  const words = String(content || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  const mins = Math.max(1, Math.ceil(words / 180));
  return `${mins} ${mins === 1 ? 'min' : 'mins'} read`;
}
