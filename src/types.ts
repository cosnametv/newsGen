export type CategoryType = string;

export interface Comment {
  id: string;
  author: string;
  text: string;
  createdAt: string;
  likes: number;
}

export interface Author {
  name: string;
  avatar: string;
  role: string;
}

export interface Article {
  id: string;
  title: string;
  subtitle: string;
  slug: string; // e.g. "/article/explore-google-models-12HFJF"
  category: CategoryType;
  author: Author;
  publishedAt: string;
  updatedAt?: string;
  readTime: string;
  imageUrl: string;
  imageCaption?: string;
  content: string;
  summaryBullets: string[];
  views: number;
  weeklyViews?: number;
  likes: number;
  isTrending: boolean;
  isBreaking: boolean;
  isFeatured: boolean;
  tags: string[];
  videoUrl?: string;
  comments: Comment[];
}

export interface ArticleFormData {
  title: string;
  subtitle: string;
  category: CategoryType;
  authorName: string;
  imageUrl: string;
  imageCaption: string;
  content: string;
  tags: string;
  isTrending: boolean;
  isBreaking: boolean;
  isFeatured: boolean;
  videoUrl: string;
  customSlug?: string;
}

export interface AIArticleRequest {
  topic: string;
  category: CategoryType;
  tone?: 'GenZ Bold' | 'Investigative' | 'Tech Deep Dive' | 'Breaking News';
  targetLength?: 'Short' | 'Medium' | 'In-depth';
}
