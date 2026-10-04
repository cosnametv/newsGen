import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Download, ImagePlus, Images, Loader2 } from 'lucide-react';
import { Article } from '../types';
import { SITE } from '../config/site';
import { ensureStudioFont, studioFont } from '../utils/studioFont';
import type { StaffProfile } from '../utils/adminAuth';

const SIZE = 1080;
const RED = '#FF0000';
const INK = '#111111';

export const LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 300" fill="none">
  <rect x="8" y="8" width="324" height="284" rx="36" fill="#ffffff"/>
  <line x1="122" y1="115" x2="50" y2="10" stroke="#FF0000" stroke-width="12" stroke-linecap="round"/>
  <line x1="130" y1="115" x2="228" y2="5" stroke="#FF0000" stroke-width="12" stroke-linecap="round"/>
  <path d="M 102 118 C 102 98 152 98 152 118 Z" fill="#FF0000"/>
  <path d="M 100 115 L 225 135 C 228 136 215 142 185 142 L 90 142 C 40 142 20 170 18 200 C 15 240 38 270 90 275 C 140 280 175 255 175 255 L 110 262 C 70 262 48 242 45 208 C 42 172 65 142 100 140 Z" fill="#FF0000"/>
  <text x="75" y="185" fill="#000000" font-family="Impact, 'Arial Black', sans-serif" font-size="54" font-weight="900">Gen Z</text>
  <text x="202" y="185" fill="#FF0000" font-family="Impact, 'Arial Black', sans-serif" font-size="56" font-weight="900" font-style="italic">TV</text>
  <text x="100" y="230" fill="#000000" font-family="Arial, sans-serif" font-size="30" font-weight="700" letter-spacing="2.5">News</text>
</svg>`;

function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function parseIso(iso: string): Date {
  const date = iso ? new Date(`${iso}T12:00:00`) : new Date();
  return Number.isNaN(date.getTime()) ? new Date() : date;
}

function ordinalDate(iso: string): string {
  const date = parseIso(iso);
  const day = date.getDate();
  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  const v = day % 100;
  const suffix =
    v >= 11 && v <= 13
      ? 'th'
      : day % 10 === 1
        ? 'st'
        : day % 10 === 2
          ? 'nd'
          : day % 10 === 3
            ? 'rd'
            : 'th';
  return `${day}${suffix} ${months[date.getMonth()]} ${date.getFullYear()}`;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement) {
  const scale = Math.max(SIZE / img.width, SIZE / img.height);
  const w = img.width * scale;
  const h = img.height * scale;
  ctx.drawImage(img, (SIZE - w) / 2, (SIZE - h) / 2, w, h);
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
      continue;
    }
    if (current) lines.push(current);
    if (ctx.measureText(word).width <= maxWidth) {
      current = word;
      continue;
    }
    let chunk = '';
    for (const ch of word) {
      const next = chunk + ch;
      if (ctx.measureText(next).width > maxWidth && chunk) {
        lines.push(chunk);
        chunk = ch;
      } else {
        chunk = next;
      }
    }
    current = chunk;
  }
  if (current) lines.push(current);
  return lines;
}

function fillHeadline(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxHeight: number,
  minSize: number
): { lines: string[]; size: number; ascent: number; lineHeight: number; block: number } {
  const copy = String(text || '').trim() || 'Write a headline';
  const cap = Math.max(minSize, Math.min(168, Math.floor(maxHeight)));

  const measure = (size: number) => {
    ctx.font = studioFont(size);
    const sample = ctx.measureText('Hg');
    const ascent = sample.actualBoundingBoxAscent || size * 0.8;
    const descent = sample.actualBoundingBoxDescent || size * 0.22;
    const gap = Math.max(4, Math.round(size * 0.06));
    const words = copy.split(/\s+/).filter(Boolean);
    const wordFits = words.every((word) => ctx.measureText(word).width <= maxWidth);
    const lines = wrapLines(ctx, copy, maxWidth);
    const lineHeight = ascent + descent + gap;
    const block = Math.max(ascent + descent, lines.length * lineHeight - gap);
    return { lines, size, ascent, lineHeight, block, wordFits };
  };

  let fit = measure(minSize);
  for (let size = cap; size >= minSize; size -= 2) {
    const next = measure(size);
    if (!next.wordFits && size > minSize) continue;
    if (next.block <= maxHeight + 0.5) {
      fit = next;
      break;
    }
  }

  if (fit.block > maxHeight + 0.5) {
    const maxLines = Math.max(1, Math.floor(maxHeight / fit.lineHeight));
    const lines = fit.lines.slice(0, maxLines);
    const last = lines[lines.length - 1];
    if (last && fit.lines.length > lines.length) {
      lines[lines.length - 1] = last.replace(/\s+\S*$/, '').replace(/[.,;:]+$/, '') + '…';
    }
    fit = {
      ...fit,
      lines,
      block: Math.max(fit.ascent + (fit.lineHeight - fit.ascent), lines.length * fit.lineHeight),
    };
  }

  return fit;
}

function loadImage(src: string, cors: boolean): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (cors) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not load image'));
    img.src = src;
  });
}

async function loadLogo(): Promise<HTMLImageElement> {
  return loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(LOGO_SVG)}`, false);
}

export async function loadStudioLogo(): Promise<HTMLImageElement> {
  return loadLogo();
}

function drawLogo(
  ctx: CanvasRenderingContext2D,
  logo: HTMLImageElement,
  x: number,
  y: number,
  h: number
) {
  const w = (logo.width / Math.max(logo.height, 1)) * h;
  ctx.drawImage(logo, x, y, w, h);
}

type PosterKind = 'quote' | 'news';

function drawPoster(
  ctx: CanvasRenderingContext2D,
  photo: HTMLImageElement | null,
  logo: HTMLImageElement,
  headline: string,
  byline: string,
  dateLabel: string,
  kind: PosterKind
) {
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#0b0d12';
  ctx.fillRect(0, 0, SIZE, SIZE);
  if (photo) drawCover(ctx, photo);

  const wash = ctx.createLinearGradient(0, SIZE * 0.45, 0, SIZE);
  wash.addColorStop(0, 'rgba(8,10,16,0)');
  wash.addColorStop(0.42, 'rgba(90,0,0,0.18)');
  wash.addColorStop(0.72, 'rgba(8,10,16,0.78)');
  wash.addColorStop(1, 'rgba(8,10,16,0.96)');
  ctx.fillStyle = wash;
  ctx.fillRect(0, SIZE * 0.45, SIZE, SIZE * 0.55);

  ctx.font = studioFont(24);
  const dateW = Math.min(520, ctx.measureText(dateLabel).width + 40);
  ctx.fillStyle = RED;
  roundRect(ctx, 36, 36, dateW, 56, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(dateLabel, 56, 74);

  const cardX = 32;
  const cardW = SIZE - 64;
  const quote = kind === 'quote';
  const hasByline = quote && Boolean(byline.trim());
  const topInset = quote ? 64 : 58;
  const bottomInset = hasByline ? 96 : 36;
  const maxCardH = Math.round(SIZE * 0.32);
  const textW = cardW - 88;
  const maxBlock = Math.max(80, maxCardH - topInset - bottomInset);
  const fitted = fillHeadline(ctx, headline, textW, maxBlock, 22);
  const cardH = Math.min(maxCardH, topInset + Math.ceil(fitted.block) + bottomInset);
  const cardY = SIZE - cardH;
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  roundRect(ctx, cardX, cardY, cardW, cardH, 22);
  ctx.fill();
  ctx.fillStyle = RED;
  ctx.fillRect(cardX, cardY, 12, cardH);
  ctx.fillRect(cardX, SIZE - 22, cardW, 22);

  ctx.beginPath();
  ctx.arc(SIZE - 108, cardY, 48, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = RED;
  ctx.stroke();
  drawLogo(ctx, logo, SIZE - 144, cardY - 32, 64);

  if (quote) {
    ctx.fillStyle = RED;
    ctx.font = studioFont(56);
    ctx.fillText('\u201C', cardX + 28, cardY + 54);
  } else {
    ctx.fillStyle = RED;
    roundRect(ctx, cardX + 36, cardY + 16, 100, 32, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = studioFont(15);
    ctx.fillText('NEWS', cardX + 52, cardY + 38);
  }

  const textX = cardX + 40;
  const textTop = cardY + topInset;
  const { lines, size, ascent, lineHeight } = fitted;
  ctx.fillStyle = INK;
  ctx.textBaseline = 'alphabetic';
  ctx.font = studioFont(size);
  lines.forEach((line, i) => {
    ctx.fillText(line, textX, textTop + ascent + i * lineHeight);
  });

  if (quote && byline.trim()) {
    const byText = `By ${byline.trim()}`;
    ctx.font = studioFont(20);
    const byW = Math.min(cardW - 80, ctx.measureText(byText).width + 36);
    const byY = SIZE - 64;
    ctx.fillStyle = RED;
    roundRect(ctx, cardX + 36, byY - 28, byW, 38, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(byText, cardX + 54, byY - 2);
  }

  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = studioFont(16);
  ctx.fillText(SITE.url.replace(/^https?:\/\//, ''), SIZE - 48, SIZE - 7);
  ctx.restore();
}

interface ArticlePosterStudioProps {
  articles: Article[];
  staff?: StaffProfile | null;
  seedArticleId?: string | null;
}

export const ArticlePosterStudio: React.FC<ArticlePosterStudioProps> = ({
  articles,
  seedArticleId = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const objectUrlRef = useRef('');
  const [headline, setHeadline] = useState('');
  const [byline, setByline] = useState('');
  const [dateIso, setDateIso] = useState(todayIso());
  const [photoSrc, setPhotoSrc] = useState('');
  const [exportSafe, setExportSafe] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [fromArticle, setFromArticle] = useState('');
  const [kind, setKind] = useState<PosterKind>('news');

  const dateLabel = useMemo(() => ordinalDate(dateIso), [dateIso]);

  const paint = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, SIZE, SIZE);

    let photo: HTMLImageElement | null = null;
    if (photoSrc) {
      const remote = /^https?:/i.test(photoSrc);
      try {
        photo = await loadImage(photoSrc, remote);
        if (remote) setExportSafe(true);
      } catch {
        if (remote) {
          try {
            photo = await loadImage(photoSrc, false);
            setExportSafe(false);
          } catch {
            photo = null;
          }
        } else {
          photo = null;
        }
      }
    }

    await ensureStudioFont();
    const logo = await loadLogo();
    drawPoster(ctx, photo, logo, headline, byline.trim(), dateLabel, kind);
  }, [photoSrc, headline, byline, dateLabel, kind]);

  useEffect(() => {
    void paint();
  }, [paint]);

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    };
  }, []);

  const onPickFile = (file?: File) => {
    if (!file || !file.type.startsWith('image/')) {
      setMessage('Please choose a JPG, PNG, or WebP photo.');
      return;
    }
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    const url = URL.createObjectURL(file);
    objectUrlRef.current = url;
    setPhotoSrc(url);
    setExportSafe(true);
    setMessage('');
  };

  const loadArticle = (id: string) => {
    setFromArticle(id);
    const art = articles.find((item) => item.id === id);
    if (!art) return;
    setHeadline(art.title || '');
    const published = art.publishedAt ? new Date(art.publishedAt) : new Date();
    if (!Number.isNaN(published.getTime())) {
      setDateIso(
        `${published.getFullYear()}-${String(published.getMonth() + 1).padStart(2, '0')}-${String(published.getDate()).padStart(2, '0')}`
      );
    }
    if (art.imageUrl) {
      setPhotoSrc(art.imageUrl);
      setExportSafe(true);
    }
  };

  useEffect(() => {
    if (!seedArticleId) return;
    loadArticle(seedArticleId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seedArticleId, articles]);

  const download = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!photoSrc) {
      setMessage('Add a photo first.');
      return;
    }
    if (!headline.trim()) {
      setMessage('Add a headline first.');
      return;
    }
    if (kind === 'quote' && !byline.trim()) {
      setMessage('Add who said the quote.');
      return;
    }
    if (!exportSafe) {
      setMessage('This photo is blocked for download. Upload the file instead of using the article link.');
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      await paint();
      await new Promise<void>((resolve, reject) => {
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error('Could not build the poster.'));
              return;
            }
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `genztv-poster-${dateIso}.png`;
            a.click();
            URL.revokeObjectURL(url);
            resolve();
          },
          'image/png',
          0.95
        );
      });
    } catch {
      setMessage('Could not download that poster. Try uploading the photo as a file.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h3 className="font-extrabold text-base text-neutral-900">Article posters</h3>
        <p className="text-xs text-neutral-500 mt-1">
          Square cards for WhatsApp, Instagram, and X. Use Quote when someone is speaking, News for a straight headline.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] gap-6 items-start">
        <div className="space-y-4">
          <label className="block text-[11px] font-bold text-neutral-600">
            Start from a published story
            <select
              value={fromArticle}
              onChange={(e) => loadArticle(e.target.value)}
              className="mt-1 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-sm font-semibold text-neutral-900"
            >
              <option value="">Write from scratch</option>
              {articles.slice(0, 40).map((art) => (
                <option key={art.id} value={art.id}>
                  {art.title}
                </option>
              ))}
            </select>
          </label>

          <div>
            <p className="text-[11px] font-bold text-neutral-600 mb-1.5">Design</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setKind('news')}
                className={`rounded-xl border px-3 py-2.5 text-left transition-colors ${
                  kind === 'news'
                    ? 'border-red-600 bg-red-50 text-red-700'
                    : 'border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300'
                }`}
              >
                <span className="block text-[11px] font-extrabold">News</span>
                <span className="block text-[9px] font-medium text-neutral-500 mt-0.5">
                  Straight headline, no quote mark
                </span>
              </button>
              <button
                type="button"
                onClick={() => setKind('quote')}
                className={`rounded-xl border px-3 py-2.5 text-left transition-colors ${
                  kind === 'quote'
                    ? 'border-red-600 bg-red-50 text-red-700'
                    : 'border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300'
                }`}
              >
                <span className="block text-[11px] font-extrabold">Quote</span>
                <span className="block text-[9px] font-medium text-neutral-500 mt-0.5">
                  For “Joe said I am busy”
                </span>
              </button>
            </div>
          </div>

          <div>
            <p className="text-[11px] font-bold text-neutral-600 mb-1.5">Photo</p>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="hidden"
              onChange={(e) => {
                onPickFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="w-full flex items-center justify-center gap-2 rounded-xl border border-dashed border-neutral-300 bg-neutral-50 px-3 py-3 text-xs font-bold text-neutral-700 hover:bg-neutral-100"
            >
              <ImagePlus className="w-4 h-4" />
              {photoSrc ? 'Replace photo' : 'Upload photo'}
            </button>
          </div>

          <label className="block text-[11px] font-bold text-neutral-600">
            Headline
            <textarea
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              rows={4}
              maxLength={220}
              placeholder="The line that carries the story"
              className="mt-1 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-sm font-semibold text-neutral-900 resize-y min-h-[6rem]"
            />
          </label>

          {kind === 'quote' ? (
            <label className="block text-[11px] font-bold text-neutral-600">
              By
              <input
                type="text"
                value={byline}
                onChange={(e) => setByline(e.target.value)}
                maxLength={48}
                placeholder="Who said these words"
                className="mt-1 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-sm font-semibold text-neutral-900"
              />
            </label>
          ) : null}

          <label className="block text-[11px] font-bold text-neutral-600">
            Date
            <input
              type="date"
              value={dateIso}
              onChange={(e) => setDateIso(e.target.value || todayIso())}
              className="mt-1 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-sm font-semibold text-neutral-900"
            />
          </label>

          <button
            type="button"
            onClick={() => void download()}
            disabled={busy}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-red-600 hover:bg-red-700 text-white px-4 py-3 text-sm font-extrabold disabled:opacity-60"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            Download poster
          </button>
          {message ? <p className="text-xs font-semibold text-red-600">{message}</p> : null}
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-neutral-100 p-3 sm:p-4">
          <div className="flex items-center gap-2 text-[11px] font-bold text-neutral-500 mb-3">
            <Images className="w-3.5 h-3.5" />
            Live preview · 1080 × 1080
          </div>
          <canvas
            ref={canvasRef}
            width={SIZE}
            height={SIZE}
            className="w-full max-w-[min(100%,28rem)] mx-auto block rounded-lg shadow-lg bg-neutral-900"
          />
        </div>
      </div>
    </div>
  );
};
