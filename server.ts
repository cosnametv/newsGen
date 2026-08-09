import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import { INITIAL_ARTICLES } from './src/data/initialNews.js';
import { generateSlug, generateRandomCode } from './src/utils/slug.js';
import { Article } from './src/types.js';

// In-memory store initialized with seed articles
let articles: Article[] = [...INITIAL_ARTICLES];

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '10mb' }));

// Lazy Gemini AI Client Initialization
const getGeminiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey: apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
};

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
app.post('/api/news', (req, res) => {
  const data = req.body;
  
  if (!data.title || !data.content) {
    return res.status(400).json({ error: 'Title and content are required' });
  }

  // Generate slug automatically if customSlug or slug is not provided
  let slug = data.customSlug || data.slug;
  if (!slug) {
    slug = generateSlug(data.title);
  } else if (!slug.startsWith('/')) {
    slug = '/' + slug;
  }

  // Ensure slug uniqueness
  let finalSlug = slug;
  let attempts = 0;
  while (articles.some((a) => a.slug.toLowerCase() === finalSlug.toLowerCase()) && attempts < 10) {
    finalSlug = generateSlug(data.title);
    attempts++;
  }

  const newArticle: Article = {
    id: 'art-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
    title: data.title,
    subtitle: data.subtitle || '',
    slug: finalSlug,
    category: data.category || 'Tech & AI',
    author: {
      name: data.authorName || 'GenZ TV Editorial',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=200',
      role: 'Staff Writer',
    },
    publishedAt: 'Just Now',
    readTime: `${Math.max(2, Math.ceil(data.content.split(' ').length / 180))} min read`,
    imageUrl:
      data.imageUrl ||
      'https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&q=80&w=1200',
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
    isTrending: Boolean(data.isTrending),
    isBreaking: Boolean(data.isBreaking),
    isFeatured: Boolean(data.isFeatured),
    tags: Array.isArray(data.tags)
      ? data.tags
      : (data.tags || '').split(',').map((t: string) => t.trim().replace(/^#/, '')).filter(Boolean),
    videoUrl: data.videoUrl || undefined,
    comments: [],
  };

  articles.unshift(newArticle);
  res.status(201).json(newArticle);
});

// 5. Update article (Admin)
app.put('/api/news/:id', (req, res) => {
  const index = articles.findIndex((a) => a.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ error: 'Article not found' });
  }

  const current = articles[index];
  const data = req.body;

  let newSlug = data.customSlug || data.slug || current.slug;
  if (!newSlug.startsWith('/')) {
    newSlug = '/' + newSlug;
  }

  articles[index] = {
    ...current,
    title: data.title || current.title,
    subtitle: data.subtitle ?? current.subtitle,
    slug: newSlug,
    category: data.category || current.category,
    content: data.content || current.content,
    imageUrl: data.imageUrl || current.imageUrl,
    imageCaption: data.imageCaption ?? current.imageCaption,
    isTrending: data.isTrending !== undefined ? Boolean(data.isTrending) : current.isTrending,
    isBreaking: data.isBreaking !== undefined ? Boolean(data.isBreaking) : current.isBreaking,
    isFeatured: data.isFeatured !== undefined ? Boolean(data.isFeatured) : current.isFeatured,
    tags: Array.isArray(data.tags)
      ? data.tags
      : (data.tags || '').split(',').map((t: string) => t.trim().replace(/^#/, '')).filter(Boolean),
    videoUrl: data.videoUrl ?? current.videoUrl,
  };

  res.json(articles[index]);
});

// 6. Delete article (Admin)
app.delete('/api/news/:id', (req, res) => {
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

// 9. Gemini AI Journalist Assistant route
app.post('/api/gemini/generate-article', async (req, res) => {
  try {
    const { topic, category = 'Tech & AI', tone = 'GenZ Bold' } = req.body;
    if (!topic || !topic.trim()) {
      return res.status(400).json({ error: 'Topic is required for AI news generation' });
    }

    const ai = getGeminiClient();

    if (!ai) {
      // Fallback response if GEMINI_API_KEY is not set
      const generatedSlug = generateSlug(topic);
      return res.json({
        title: topic,
        subtitle: `Latest updates on ${topic} from GenZ TV News.`,
        category,
        content: `### ${topic}\n\nKey breaking developments are emerging regarding ${topic}. Young analysts and industry leaders in East Africa have highlighted the significance of these events for digital infrastructure and youth opportunity.\n\n> "Innovation and digital transparency are driving the next wave of civic and economic growth." — GenZ Editorial\n\nStay tuned as GenZ TV News brings you live updates, expert opinions, and community discussions.`,
        summaryBullets: [
          `Key developments in ${topic} shaping regional conversations.`,
          `Youth perspectives and technological implications analyzed.`,
          `Live commentary and community feedback active on GenZ TV.`
        ],
        tags: ['GenZNews', category.replace(/[^a-zA-Z]/g, ''), 'KenyaTech'],
        generatedSlug,
        suggestedImageUrl: 'https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&q=80&w=1200'
      });
    }

    const prompt = `You are a senior digital journalist at GenZ TV News (a vibrant, youth-centric Kenyan news house like Citizen Digital and NTV Kenya).
Write a compelling, professional news article on the topic: "${topic}".
Category: ${category}.
Tone: ${tone}.

Return a JSON object matching this schema:
{
  "title": "A punchy, engaging headline (under 12 words)",
  "subtitle": "A clear, informative sub-headline summarizing the key angle",
  "content": "Rich markdown article content with subheadings (###), bullet points, and a prominent pull quote (> )",
  "summaryBullets": ["3 bullet point key takeaways"],
  "tags": ["3-5 trending hashtag words without #"],
  "suggestedImagePrompt": "Description of hero image"
}`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.6-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            subtitle: { type: Type.STRING },
            content: { type: Type.STRING },
            summaryBullets: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            tags: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            suggestedImagePrompt: { type: Type.STRING },
          },
          required: ['title', 'subtitle', 'content', 'summaryBullets', 'tags'],
        },
      },
    });

    const jsonText = response.text || '{}';
    const parsed = JSON.parse(jsonText);

    // Auto generate the required slug format: /Title-Words-CODE
    const generatedSlug = generateSlug(parsed.title || topic);

    res.json({
      title: parsed.title || topic,
      subtitle: parsed.subtitle || '',
      category,
      content: parsed.content || '',
      summaryBullets: parsed.summaryBullets || [],
      tags: parsed.tags || [],
      generatedSlug,
      suggestedImageUrl: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&q=80&w=1200',
    });
  } catch (error: any) {
    console.error('Error generating AI article:', error);
    res.status(500).json({ error: error?.message || 'Failed to generate AI article' });
  }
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
