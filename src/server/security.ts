import crypto from 'crypto';
import type { Request, Response, NextFunction, RequestHandler } from 'express';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import type { User } from '@supabase/supabase-js';

/** Allowed admin emails from env (comma-separated) + ADMIN_EMAIL. */
export function adminEmailAllowlist(): Set<string> {
  const raw = [
    process.env.ADMIN_EMAIL || '',
    process.env.ADMIN_EMAILS || '',
  ]
    .join(',')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return new Set(raw);
}

export function isAdminUser(user: User | null | undefined): boolean {
  if (!user) return false;

  const appRole = String(
    (user.app_metadata as { role?: string } | undefined)?.role || ''
  ).toLowerCase();
  const userRole = String(
    (user.user_metadata as { role?: string } | undefined)?.role || ''
  ).toLowerCase();

  if (appRole === 'admin') return true;

  const email = (user.email || '').trim().toLowerCase();
  if (!email) return false;

  const allow = adminEmailAllowlist();
  if (allow.size === 0) {
    // Fail closed if no allowlist configured
    return false;
  }
  // Prefer app_metadata; allowlist is the hard gate. user_metadata role alone is NOT enough.
  return allow.has(email);
}

export function publicOrigin(req?: { protocol?: string; get?: (h: string) => string | undefined }) {
  const fromEnv = (process.env.APP_URL || process.env.PUBLIC_ORIGIN || '')
    .trim()
    .replace(/\/+$/, '');
  if (fromEnv) return fromEnv;
  if (req?.get) {
    const host = req.get('host');
    if (host) return `${req.protocol || 'https'}://${host}`;
  }
  return 'http://localhost:3000';
}

export function clampText(
  value: unknown,
  max: number,
  fallback = ''
): string {
  const text = String(value ?? fallback)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();
  if (!text) return fallback;
  return text.slice(0, max);
}

export function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value
  );
}

const ALLOWED_MEDIA: Record<
  string,
  { ext: string; kind: 'image' | 'video'; sniff: (buf: Buffer) => boolean }
> = {
  'image/jpeg': {
    ext: '.jpg',
    kind: 'image',
    sniff: (b) => b.length > 2 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  },
  'image/png': {
    ext: '.png',
    kind: 'image',
    sniff: (b) =>
      b.length > 7 &&
      b[0] === 0x89 &&
      b[1] === 0x50 &&
      b[2] === 0x4e &&
      b[3] === 0x47,
  },
  'image/webp': {
    ext: '.webp',
    kind: 'image',
    sniff: (b) =>
      b.length > 11 &&
      b.toString('ascii', 0, 4) === 'RIFF' &&
      b.toString('ascii', 8, 12) === 'WEBP',
  },
  'image/gif': {
    ext: '.gif',
    kind: 'image',
    sniff: (b) => b.length > 5 && b.toString('ascii', 0, 3) === 'GIF',
  },
  'video/mp4': {
    ext: '.mp4',
    kind: 'video',
    sniff: (b) => b.length > 11 && b.toString('ascii', 4, 8) === 'ftyp',
  },
  'video/webm': {
    ext: '.webm',
    kind: 'video',
    sniff: (b) =>
      b.length > 3 && b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3,
  },
};

export function validateUploadedMedia(file: {
  mimetype: string;
  buffer: Buffer;
  originalname: string;
}):
  | { ok: true; contentType: string; ext: string; kind: 'image' | 'video' }
  | { ok: false; error: string } {
  const mime = String(file.mimetype || '')
    .toLowerCase()
    .split(';')[0]
    .trim();
  const rule = ALLOWED_MEDIA[mime];
  if (!rule) {
    return { ok: false, error: 'Only JPEG, PNG, WebP, GIF, MP4, or WebM are allowed.' };
  }
  if (!rule.sniff(file.buffer)) {
    return { ok: false, error: 'File content does not match the declared type.' };
  }
  return { ok: true, contentType: mime, ext: rule.ext, kind: rule.kind };
}

export function secureMediaObjectName(ext: string): string {
  const id = crypto.randomBytes(16).toString('hex');
  return `articles/${Date.now()}-${id}${ext}`;
}

/** Allow https media URLs, plus relative/site paths and empty. */
export function sanitizeMediaUrl(value: unknown, max = 2048): string {
  const raw = clampText(value, max, '');
  if (!raw) return '';
  if (raw.startsWith('/') && !raw.startsWith('//')) return raw;
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:') return '';
    return u.toString();
  } catch {
    return '';
  }
}

export function sanitizeTags(input: unknown, maxTags = 4, maxLen = 32): string[] {
  if (!Array.isArray(input)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of input) {
    const tag = clampText(String(item).replace(/^#/, ''), maxLen, '');
    if (!tag) continue;
    const key = tag.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(tag);
    if (out.length >= maxTags) break;
  }
  return out;
}

export const LIMITS = {
  title: 200,
  subtitle: 500,
  content: 200_000,
  category: 60,
  authorName: 80,
  imageCaption: 300,
  commentAuthor: 40,
  commentBody: 1000,
  tags: 4,
  settingsList: 40,
  settingsItem: 60,
  search: 80,
  slugQuery: 200,
} as const;

function clientIp(req: Request): string {
  const xf = req.headers['x-forwarded-for'];
  const forwarded = Array.isArray(xf) ? xf[0] : xf?.split(',')[0];
  const raw = (forwarded || req.ip || req.socket.remoteAddress || 'unknown').trim();
  try {
    return ipKeyGenerator(raw);
  } catch {
    return raw;
  }
}

export const loginRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 8,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    const email = String(req.body?.email || req.body?.username || '')
      .trim()
      .toLowerCase();
    return `${clientIp(req)}:${email || 'unknown'}`;
  },
  message: { error: 'Too many login attempts. Try again in 15 minutes.' },
});

export const writeRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => clientIp(req),
  message: { error: 'Too many requests. Please slow down.' },
});

export const commentRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => clientIp(req),
  message: { error: 'Too many comments. Please wait before posting again.' },
});

export const engagementRateLimit = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => `${clientIp(req)}:${req.params.id || ''}`,
  message: { error: 'Too many engagement updates.' },
});

export const likeRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => `${clientIp(req)}:${req.params.id || ''}`,
  message: { error: 'Too many likes from this connection.' },
});

export const viewRateLimit = rateLimit({
  windowMs: 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => clientIp(req),
  message: { error: 'Too many requests.' },
});

/** Simple in-memory per-IP engagement daily cap (complements rate-limit). */
const engagementBudget = new Map<string, { day: string; seconds: number }>();

export function consumeEngagementBudget(
  req: Request,
  seconds: number,
  dailyMax = 3600
): number {
  const day = new Date().toISOString().slice(0, 10);
  const key = clientIp(req);
  const row = engagementBudget.get(key);
  if (!row || row.day !== day) {
    const allowed = Math.min(seconds, dailyMax);
    engagementBudget.set(key, { day, seconds: allowed });
    return allowed;
  }
  const remaining = Math.max(0, dailyMax - row.seconds);
  const allowed = Math.min(seconds, remaining);
  row.seconds += allowed;
  return allowed;
}

/** Reject non-UUID article ids early. */
export function requireArticleUuid(
  req: Request,
  res: Response,
  next: NextFunction
) {
  if (!isUuid(String(req.params.id || ''))) {
    return res.status(400).json({ error: 'Invalid article id.' });
  }
  next();
}

export function trustProxyIfNeeded(app: { set: (k: string, v: unknown) => void }) {
  if (process.env.TRUST_PROXY === '1' || process.env.TRUST_PROXY === 'true') {
    app.set('trust proxy', 1);
  }
}

export type SecurityRequestHandler = RequestHandler;
