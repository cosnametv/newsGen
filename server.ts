import express from 'express';
import path from 'path';
import crypto from 'crypto';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { INITIAL_ARTICLES } from './src/data/initialNews.js';
import { generateSlug } from './src/utils/slug.js';
import { generateTagsFromText, computeFeedFlags } from './src/utils/articleMeta.js';
import { buildAuthorFromName } from './src/utils/author.js';
import { Article } from './src/types.js';

dotenv.config();

// In-memory store initialized with seed articles
let articles: Article[] = [...INITIAL_ARTICLES];

const app = express();
const PORT = 3000;

const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'admin';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'genzadmin';
const adminSessions = new Set<string>();

app.use(express.json({ limit: '15mb' }));

function getBearerToken(req: express.Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
}

function requireAdmin(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  const token = getBearerToken(req);
  if (!token || !adminSessions.has(token)) {
    return res.status(401).json({ error: 'Unauthorized. Please sign in.' });
  }
  next();
}

// Admin auth
app.post('/api/admin/login', (req, res) => {
  const username = String(req.body?.username || '').trim();
  const password = String(req.body?.password || '');

  if (username !== ADMIN_USERNAME || password !== ADMIN_PASSWORD) {
    return res.status(401).json({ error: 'Invalid username or password.' });
  }

  const token = crypto.randomBytes(32).toString('hex');
  adminSessions.add(token);
  res.json({ ok: true, token });
});

app.post('/api/admin/logout', (req, res) => {
  const token = getBearerToken(req);
  if (token) adminSessions.delete(token);
  res.json({ ok: true });
});

app.get('/api/admin/session', (req, res) => {
  const token = getBearerToken(req);
  res.json({ authenticated: Boolean(token && adminSessions.has(token)) });
});

// --- API ROUTES ---

// 1. Get all articles with optional filters
app.get('/api/news', (req, res) => {
  const { category, search, trending, featured } = req.query;
  let filtered = [...articles];

  if (category && category !== 'All') {
    filtered = filtered.filter(
      (a) => a.category.toLowerCase() === String(category).toLowerCase()
    );
  }

  if (trending === 'true') {
    filtered = filtered.filter((a) => a.isTrending);
  }

  if (featured === 'true') {
    filtered = filtered.filter((a) => a.isFeatured);
  }

  if (search && typeof search === 'string' && search.trim()) {
    const q = search.toLowerCase().trim();
    filtered = filtered.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.subtitle.toLowerCase().includes(q) ||
        a.content.toLowerCase().includes(q) ||
        a.tags.some((t) => t.toLowerCase().includes(q))
    );
  }

  // Sort by publishedAt / newest first
  res.json(filtered);
});

// 2. Get article by exact slug or query slug
app.get('/api/news/by-slug', (req, res) => {
  let slug = req.query.slug as string;
  if (!slug) {
    return res.status(400).json({ error: 'Slug parameter is required' });
  }

  const article = articles.find((a) => {
    if (a.slug.toLowerCase() === slug.toLowerCase()) return true;

    const cleanArticleSlug = a.slug.replace(/^\/article\/*/, '').toLowerCase();
    const cleanQuerySlug = slug.replace(/^\/article\/*/, '').toLowerCase();
    return cleanArticleSlug === cleanQuerySlug;
  });

  if (!article) {
    return res.status(404).json({ error: 'Article not found for slug ' + slug });
  }

  // Increment views counter
  article.views += 1;

  res.json(article);
});

// 3. Get single article by ID
app.get('/api/news/:id', (req, res) => {
  const article = articles.find((a) => a.id === req.params.id);
  if (!article) {
    return res.status(404).json({ error: 'Article not found' });
  }
  article.views += 1;
  res.json(article);
});

// 4. Create new article (Admin)
app.post('/api/news', requireAdmin, (req, res) => {
  const data = req.body;

  if (!data.title || !data.content) {
    return res.status(400).json({ error: 'Title and content are required' });
  }

  // Always auto-generate slug from title
  let finalSlug = generateSlug(data.title);
  let attempts = 0;
  while (articles.some((a) => a.slug.toLowerCase() === finalSlug.toLowerCase()) && attempts < 10) {
    finalSlug = generateSlug(data.title);
    attempts++;
  }

  const subtitle = data.subtitle || '';
  const category = data.category || 'Tech & AI';
  const tags = Array.isArray(data.tags)
    ? data.tags.map((t: string) => String(t).trim().replace(/^#/, '')).filter(Boolean)
    : generateTagsFromText(
        [data.title, subtitle, data.content].filter(Boolean).join('\n'),
        category
      );
  const flags = computeFeedFlags(data.title, subtitle, articles);
  const isBreaking =
    data.isTopNews !== undefined
      ? Boolean(data.isTopNews)
      : data.isBreaking !== undefined
        ? Boolean(data.isBreaking)
        : flags.isBreaking;

  // Only one featured hero at a time
  if (flags.isFeatured) {
    articles = articles.map((a) => ({ ...a, isFeatured: false }));
  }

  const newArticle: Article = {
    id: 'art-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
    title: data.title,
    subtitle,
    slug: finalSlug,
    category,
    author: buildAuthorFromName(data.authorName || 'GenZ TV Editorial'),
    publishedAt: 'Just Now',
    readTime: `${Math.max(2, Math.ceil(String(data.content).split(' ').length / 180))} min read`,
    imageUrl:
      data.imageUrl ||
      (data.videoUrl
        ? ''
        : 'https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&q=80&w=1200'),
    imageCaption: data.imageCaption || '',
    content: data.content,
    summaryBullets: Array.isArray(data.summaryBullets) && data.summaryBullets.length > 0
      ? data.summaryBullets
      : [
          'Breaking news report published on GenZ TV News.',
          'Read full analysis and community discussions below.',
        ],
    views: 1,
    likes: 0,
    isTrending: flags.isTrending,
    isBreaking,
    isFeatured: flags.isFeatured,
    tags,
    videoUrl: data.videoUrl || undefined,
    comments: [],
  };

  articles.unshift(newArticle);
  res.status(201).json(newArticle);
});

// 5. Update article (Admin)
app.put('/api/news/:id', requireAdmin, (req, res) => {
  const index = articles.findIndex((a) => a.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ error: 'Article not found' });
  }

  const current = articles[index];
  const data = req.body;

  const title = data.title || current.title;
  const subtitle = data.subtitle ?? current.subtitle;
  const category = data.category || current.category;

  // Keep existing slug on update; regenerate only if title changed and no slug lock needed
  let newSlug = current.slug;
  if (data.title && data.title !== current.title) {
    newSlug = generateSlug(data.title);
    let attempts = 0;
    while (
      articles.some((a) => a.id !== current.id && a.slug.toLowerCase() === newSlug.toLowerCase()) &&
      attempts < 10
    ) {
      newSlug = generateSlug(data.title);
      attempts++;
    }
  }

  const tags = Array.isArray(data.tags)
    ? data.tags.map((t: string) => String(t).trim().replace(/^#/, '')).filter(Boolean)
    : generateTagsFromText(
        [title, subtitle, data.content ?? current.content].filter(Boolean).join('\n'),
        category
      );
  const others = articles.filter((a) => a.id !== current.id);
  const flags = computeFeedFlags(title, subtitle, others, {
    isUpdate: true,
    currentlyFeatured: current.isFeatured,
  });
  const isBreaking =
    data.isTopNews !== undefined
      ? Boolean(data.isTopNews)
      : data.isBreaking !== undefined
        ? Boolean(data.isBreaking)
        : flags.isBreaking;

  if (flags.isFeatured) {
    articles = articles.map((a) =>
      a.id === current.id ? a : { ...a, isFeatured: false }
    );
  }

  articles[index] = {
    ...current,
    title,
    subtitle,
    slug: newSlug,
    category,
    content: data.content || current.content,
    imageUrl: data.imageUrl !== undefined ? data.imageUrl : current.imageUrl,
    imageCaption: data.imageCaption ?? current.imageCaption,
    isTrending: flags.isTrending,
    isBreaking,
    isFeatured: flags.isFeatured,
    tags,
    videoUrl: data.videoUrl !== undefined ? (data.videoUrl || undefined) : current.videoUrl,
    author: data.authorName
      ? buildAuthorFromName(data.authorName, current.author.role || 'Staff Writer')
      : current.author,
  };

  res.json(articles[index]);
});

// 6. Delete article (Admin)
app.delete('/api/news/:id', requireAdmin, (req, res) => {
  const initialLength = articles.length;
  articles = articles.filter((a) => a.id !== req.params.id);
  if (articles.length === initialLength) {
    return res.status(404).json({ error: 'Article not found' });
  }
  res.json({ success: true });
});

// 7. Like article
app.post('/api/news/:id/like', (req, res) => {
  const article = articles.find((a) => a.id === req.params.id);
  if (!article) {
    return res.status(404).json({ error: 'Article not found' });
  }
  article.likes += 1;
  res.json({ likes: article.likes });
});

// 8. Add comment
app.post('/api/news/:id/comment', (req, res) => {
  const article = articles.find((a) => a.id === req.params.id);
  if (!article) {
    return res.status(404).json({ error: 'Article not found' });
  }

  const { author, text } = req.body;
  if (!text || !text.trim()) {
    return res.status(400).json({ error: 'Comment text is required' });
  }

  const newComment = {
    id: 'c-' + Date.now(),
    author: author || 'GenZ Reader',
    text: text.trim(),
    createdAt: 'Just Now',
    likes: 0,
  };

  article.comments.unshift(newComment);
  res.status(201).json(newComment);
});

// SEO: robots.txt (admin excluded from indexing)
app.get('/robots.txt', (req, res) => {
  const origin = `${req.protocol}://${req.get('host')}`;
  res.type('text/plain').send(`User-agent: *
Allow: /
Disallow: /genz/admin

Sitemap: ${origin}/sitemap.xml
`);
});

// SEO: dynamic sitemap for published articles
app.get('/sitemap.xml', (req, res) => {
  const origin = `${req.protocol}://${req.get('host')}`;
  const urls = [
    { loc: `${origin}/`, priority: '1.0' },
    ...articles.map((a) => ({
      loc: `${origin}${a.slug.startsWith('/') ? a.slug : `/${a.slug}`}`,
      priority: '0.8',
    })),
  ];

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) => `  <url>
    <loc>${u.loc}</loc>
    <changefreq>hourly</changefreq>
    <priority>${u.priority}</priority>
  </url>`
  )
  .join('\n')}
</urlset>`;

  res.type('application/xml').send(body);
});

// --- VITE MIDDLEWARE & SERVER LISTEN ---

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[GenZ TV News Server] Listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
