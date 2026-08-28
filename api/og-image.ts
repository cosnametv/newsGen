/**
 * JPEG still for WhatsApp/Facebook video stories.
 * Social crawlers cannot use an .mp4 as og:image, so this pulls one frame.
 */
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readFile, unlink } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const SITE_URL = 'https://www.genztvnews.co.ke';
const LOGO_OG = /og-default\.png/i;
const NEWSPAPER_OG =
  /photo-1504711434969|images\.unsplash\.com\/photo-150471/i;

type ShareArticle = {
  id?: string;
  title?: string;
  slug?: string;
  image_url?: string | null;
  video_url?: string | null;
};

type NodeReq = {
  url?: string;
  headers: Record<string, string | string[] | undefined>;
  query?: Record<string, unknown>;
};

type NodeRes = {
  statusCode: number;
  headersSent?: boolean;
  setHeader: (name: string, value: string) => void;
  end: (body?: string | Buffer) => void;
};

function env(...names: string[]): string {
  for (const name of names) {
    const value = process.env[name]?.trim();
    if (value) return value;
  }
  return '';
}

function header(req: NodeReq, name: string): string {
  const raw = req.headers[name] ?? req.headers[name.toLowerCase()];
  return String(Array.isArray(raw) ? raw[0] : raw || '').trim();
}

function query(req: NodeReq, key: string): string {
  const raw = req.query?.[key];
  return String(Array.isArray(raw) ? raw[0] : raw || '').trim();
}

function decodePath(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function slugFromReq(req: NodeReq): string {
  const fromQuery = query(req, 'slug') || query(req, 'path');
  if (fromQuery && !fromQuery.includes(':path')) {
    const decoded = decodePath(fromQuery);
    return decoded.startsWith('/') ? decoded : `/article/${decoded}`;
  }
  const match = String(req.url || '').match(/[?&]slug=([^&]+)/i);
  if (match?.[1]) {
    const decoded = decodePath(match[1]);
    if (decoded.includes(':path')) return '';
    return decoded.startsWith('/') ? decoded : `/article/${decoded}`;
  }
  return '';
}

function slugCandidates(pathname: string): string[] {
  const raw = String(pathname || '').trim().replace(/\/+$/, '');
  if (!raw) return [];
  const withSlash = raw.startsWith('/') ? raw : `/${raw}`;
  const tail = withSlash.replace(/^\/article\/*/i, '').replace(/^\/+/, '');
  return [...new Set([raw, withSlash, tail ? `/article/${tail}` : '', tail ? `/${tail}` : ''])].filter(
    (s) => s && s !== '/'
  );
}

function isUsableImage(url?: string | null): boolean {
  const raw = String(url || '').trim();
  if (!raw || raw.startsWith('data:')) return false;
  if (NEWSPAPER_OG.test(raw) || LOGO_OG.test(raw)) return false;
  if (/\.(mp4|webm|mov|m4v|avi|mkv|ogv|ogg|3gp|heic|heif|svg)(\?|$)/i.test(raw)) {
    return false;
  }
  return /^https?:\/\//i.test(raw) || raw.startsWith('/');
}

async function ffmpegBin(): Promise<string> {
  if (process.env.FFMPEG_PATH && existsSync(process.env.FFMPEG_PATH)) {
    return process.env.FFMPEG_PATH;
  }
  try {
    const mod = await import('ffmpeg-static');
    const packed = typeof mod.default === 'string' ? mod.default : String(mod.default || '');
    if (packed && existsSync(packed)) return packed;
  } catch {
    /* resolve from node_modules next */
  }
  const name = os.platform() === 'win32' ? 'ffmpeg.exe' : 'ffmpeg';
  const roots = [process.cwd(), path.join(process.cwd(), '..'), '/var/task'];
  for (const root of roots) {
    const candidate = path.join(root, 'node_modules', 'ffmpeg-static', name);
    if (existsSync(candidate)) return candidate;
    const nested = path.join(root, name);
    if (existsSync(nested)) return nested;
  }
  return name;
}

async function fetchArticle(pathname: string): Promise<ShareArticle | null> {
  const supabaseUrl = env('SUPABASE_URL', 'VITE_SUPABASE_URL').replace(/\/+$/, '');
  const key = env(
    'SUPABASE_SERVICE_ROLE_KEY',
    'SUPABASE_ANON_KEY',
    'VITE_SUPABASE_ANON_KEY'
  );
  if (!supabaseUrl || !key) return null;

  for (const candidate of slugCandidates(pathname)) {
    const url = `${supabaseUrl}/rest/v1/articles?or=(slug.eq.${encodeURIComponent(
      candidate
    )},slug.ilike.${encodeURIComponent(candidate)})&select=id,title,slug,image_url,video_url&limit=1`;
    const res = await fetch(url, {
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        Accept: 'application/json',
      },
    });
    if (!res.ok) continue;
    const rows = (await res.json().catch(() => [])) as ShareArticle[];
    if (Array.isArray(rows) && rows[0]) return rows[0];
  }
  return null;
}

async function fetchBytes(
  url: string
): Promise<{ body: Buffer; type: string } | null> {
  try {
    const res = await fetch(url, { redirect: 'follow' });
    if (!res.ok) return null;
    const type = (res.headers.get('content-type') || '').split(';')[0].trim();
    if (type && !type.startsWith('image/')) return null;
    const body = Buffer.from(await res.arrayBuffer());
    if (body.length < 32) return null;
    return { body, type: type || 'image/jpeg' };
  } catch {
    return null;
  }
}

async function extractFrame(videoUrl: string): Promise<Buffer | null> {
  const bin = await ffmpegBin();
  const out = path.join(os.tmpdir(), `og-${Date.now()}-${Math.random().toString(16).slice(2)}.jpg`);
  const runs: string[][] = [
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-ss',
      '1',
      '-t',
      '3',
      '-i',
      videoUrl,
      '-frames:v',
      '1',
      '-vf',
      'scale=1200:-2',
      '-q:v',
      '4',
      '-y',
      out,
    ],
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-t',
      '3',
      '-i',
      videoUrl,
      '-frames:v',
      '1',
      '-vf',
      'scale=1200:-2',
      '-q:v',
      '4',
      '-y',
      out,
    ],
  ];
  try {
    for (const args of runs) {
      try {
        await execFileAsync(bin, args, {
          timeout: 18000,
          windowsHide: true,
          maxBuffer: 1024 * 1024,
        });
        const body = await readFile(out);
        if (body.length > 32) return body;
      } catch {
        /* try the next seek strategy */
      }
    }
    return null;
  } finally {
    await unlink(out).catch(() => {});
  }
}

async function persistPoster(articleId: string, jpeg: Buffer): Promise<string> {
  const supabaseUrl = env('SUPABASE_URL', 'VITE_SUPABASE_URL').replace(/\/+$/, '');
  const key = env('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !key || !articleId) return '';

  const objectPath = `articles/${Date.now()}-poster-${articleId}.jpg`;
  const upload = await fetch(
    `${supabaseUrl}/storage/v1/object/media/${objectPath}`,
    {
      method: 'POST',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'image/jpeg',
        'x-upsert': 'true',
      },
      body: new Uint8Array(jpeg),
    }
  );
  if (!upload.ok) return '';

  const publicUrl = `${supabaseUrl}/storage/v1/object/public/media/${objectPath}`;
  await fetch(`${supabaseUrl}/rest/v1/articles?id=eq.${encodeURIComponent(articleId)}`, {
    method: 'PATCH',
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal',
    },
    body: JSON.stringify({ image_url: publicUrl }),
  }).catch(() => null);
  return publicUrl;
}

function sendImage(res: NodeRes, body: Buffer, type: string, cache = 'public, max-age=86400, s-maxage=86400') {
  res.statusCode = 200;
  res.setHeader('Content-Type', type);
  res.setHeader('Cache-Control', cache);
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.end(body);
}

async function sendLogo(origin: string, res: NodeRes) {
  const logoUrl = `${origin.replace(/\/+$/, '')}/og-default.png`;
  const logo = await fetchBytes(logoUrl);
  if (logo) {
    sendImage(res, logo.body, logo.type, 'public, max-age=300');
    return;
  }
  res.statusCode = 302;
  res.setHeader('Location', logoUrl);
  res.end();
}

export default async function handler(req: NodeReq, res: NodeRes) {
  const origin =
    env('APP_URL', 'PUBLIC_ORIGIN').replace(/\/+$/, '') ||
    (() => {
      const host = header(req, 'x-forwarded-host') || header(req, 'host');
      if (host && !host.startsWith('localhost') && !host.startsWith('127.0.0.1')) {
        const proto = (header(req, 'x-forwarded-proto') || 'https').split(',')[0].trim();
        return `${proto}://${host.split(',')[0].trim()}`.replace(/\/+$/, '');
      }
      return SITE_URL;
    })();
  const slug = slugFromReq(req);

  try {
    const article = slug ? await fetchArticle(slug) : null;
    if (isUsableImage(article?.image_url)) {
      const existing = await fetchBytes(String(article?.image_url));
      if (existing) {
        sendImage(res, existing.body, existing.type);
        return;
      }
    }

    const videoUrl = String(article?.video_url || '').trim();
    if (videoUrl && /^https?:\/\//i.test(videoUrl)) {
      const frame = await extractFrame(videoUrl);
      if (frame) {
        if (article?.id) {
          await persistPoster(article.id, frame).catch(() => '');
        }
        sendImage(res, frame, 'image/jpeg', 'public, max-age=3600, s-maxage=86400');
        return;
      }
    }

    await sendLogo(origin, res);
  } catch (err) {
    console.error('og-image failed:', err);
    if (res.headersSent) return;
    await sendLogo(origin, res);
  }
}
