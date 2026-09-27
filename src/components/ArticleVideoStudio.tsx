import React, { useEffect, useRef, useState } from 'react';
import { Download, Loader2, Video } from 'lucide-react';
import { loadStudioLogo, LOGO_SVG } from './ArticlePosterStudio';
import { SITE } from '../config/site';

const RED = '#FF0000';
const SITE_HOST = SITE.url.replace(/^https?:\/\//, '').replace(/^www\./, '');

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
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
    current = word;
  }
  if (current) lines.push(current);
  return lines.slice(0, 4);
}

function drawOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  logo: HTMLImageElement | null,
  headline: string
) {
  const fadeTop = h * 0.62;
  const wash = ctx.createLinearGradient(0, fadeTop, 0, h);
  wash.addColorStop(0, 'rgba(8,10,16,0)');
  wash.addColorStop(0.35, 'rgba(8,10,16,0.35)');
  wash.addColorStop(0.72, 'rgba(8,10,16,0.72)');
  wash.addColorStop(1, 'rgba(8,10,16,0.92)');
  ctx.fillStyle = wash;
  ctx.fillRect(0, fadeTop, w, h - fadeTop);

  const pad = Math.max(10, Math.round(h * 0.025));
  const urlSize = Math.max(13, Math.round(h * 0.026));
  ctx.font = `800 ${urlSize}px Arial, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const urlW = ctx.measureText(SITE_HOST).width;
  const pillH = urlSize + 12;
  const pillW = urlW + 18;
  const pillX = pad;
  const pillY = pad;

  ctx.fillStyle = RED;
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(pillX, pillY, pillW, pillH, 8);
  } else {
    ctx.rect(pillX, pillY, pillW, pillH);
  }
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(SITE_HOST, pillX + 9, pillY + 6);

  if (logo) {
    const logoH = Math.max(26, Math.round(h * 0.07));
    const logoW = (logo.width / Math.max(logo.height, 1)) * logoH;
    const logoX = w - pad - logoW;
    const logoY = pad;
    ctx.save();
    ctx.fillStyle = '#ffffff';
    const plateX = logoX - 6;
    const plateY = logoY - 4;
    const plateW = logoW + 12;
    const plateH = logoH + 8;
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(plateX, plateY, plateW, plateH, 12);
    } else {
      ctx.rect(plateX, plateY, plateW, plateH);
    }
    ctx.fill();
    ctx.restore();
    ctx.drawImage(logo, logoX, logoY, logoW, logoH);
  }

  const copy = headline.trim();
  if (!copy) return;
  const maxW = w * 0.9;
  let size = Math.max(22, Math.round(h * 0.048));
  ctx.font = `900 ${size}px "Arial Black", Impact, Arial, sans-serif`;
  let lines = wrapLines(ctx, copy, maxW);
  while (size > 18 && lines.length > 3) {
    size -= 2;
    ctx.font = `900 ${size}px "Arial Black", Impact, Arial, sans-serif`;
    lines = wrapLines(ctx, copy, maxW);
  }
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const lineH = size * 1.18;
  const bottomPad = Math.max(12, Math.round(h * 0.028));
  const y = h - bottomPad - lines.length * lineH;
  const x = w * 0.05;
  ctx.fillStyle = RED;
  ctx.fillRect(x, y - 8, 8, lines.length * lineH + 4);
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${size}px "Arial Black", Impact, Arial, sans-serif`;
  lines.forEach((line, i) => {
    ctx.fillText(line, x + 22, y + i * lineH);
  });
}

function waitEvent(el: HTMLVideoElement, event: string, ms = 12000): Promise<void> {
  if (event === 'loadedmetadata' && el.readyState >= 1) return Promise.resolve();
  if (event === 'loadeddata' && el.readyState >= 2) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error('timeout')), ms);
    const ok = () => {
      window.clearTimeout(timer);
      el.removeEventListener('error', fail);
      resolve();
    };
    const fail = () => {
      window.clearTimeout(timer);
      el.removeEventListener(event, ok);
      reject(new Error('video error'));
    };
    el.addEventListener(event, ok, { once: true });
    el.addEventListener('error', fail, { once: true });
  });
}

async function seekTo(video: HTMLVideoElement, time: number) {
  const duration = Number.isFinite(video.duration) ? video.duration : 0;
  const target = Math.max(
    0,
    Math.min(time, duration > 0.08 ? duration - 0.04 : duration)
  );
  video.pause();
  if (
    Math.abs(video.currentTime - target) < 0.05 &&
    video.readyState >= 2
  ) {
    return;
  }
  video.currentTime = target;
  await waitEvent(video, 'seeked', 8000);
}

function waitMs(ms: number) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function pickRecorder(): { mime: string; ext: string } {
  const options = [
    { mime: 'video/mp4', ext: 'mp4' },
    { mime: 'video/webm;codecs=vp9,opus', ext: 'webm' },
    { mime: 'video/webm;codecs=vp8,opus', ext: 'webm' },
    { mime: 'video/webm', ext: 'webm' },
  ];
  for (const option of options) {
    if (
      typeof MediaRecorder !== 'undefined' &&
      MediaRecorder.isTypeSupported(option.mime)
    ) {
      return option;
    }
  }
  return { mime: '', ext: 'webm' };
}

export const ArticleVideoStudio: React.FC = () => {
  const previewRef = useRef<HTMLVideoElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const objectUrlRef = useRef('');
  const stopRef = useRef<(() => void) | null>(null);
  const [videoUrl, setVideoUrl] = useState('');
  const [headline, setHeadline] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [message, setMessage] = useState('');
  const [aspect, setAspect] = useState({ w: 16, h: 9 });

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
      stopRef.current?.();
    };
  }, []);

  const onPickVideo = (file?: File) => {
    if (!file || !file.type.startsWith('video/')) {
      setMessage('Please choose an MP4, WebM, or MOV video.');
      return;
    }
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    const url = URL.createObjectURL(file);
    objectUrlRef.current = url;
    setVideoUrl(url);
    setAspect({ w: 16, h: 9 });
    setMessage('');
    setProgress('');
  };

  useEffect(() => {
    const video = previewRef.current;
    if (!video || !videoUrl) return;
    let cancelled = false;
    const capturePoster = async () => {
      try {
        await waitEvent(video, 'loadedmetadata');
        const length = Number.isFinite(video.duration) ? video.duration : 0;
        await seekTo(video, length > 0.2 ? length / 2 : 0);
        if (cancelled || video.readyState < 2) return;
        const still = document.createElement('canvas');
        still.width = video.videoWidth || 1;
        still.height = video.videoHeight || 1;
        const stillCtx = still.getContext('2d');
        stillCtx?.drawImage(video, 0, 0, still.width, still.height);
        video.poster = still.toDataURL('image/jpeg', 0.78);
        await seekTo(video, 0);
      } catch {
        /* keep default poster */
      }
    };
    void capturePoster();
    return () => {
      cancelled = true;
    };
  }, [videoUrl]);

  const loadOverlayLogo = async (): Promise<HTMLImageElement | null> => {
    return loadStudioLogo();
  };

  const download = async () => {
    const preview = previewRef.current;
    if (!videoUrl || !preview) {
      setMessage('Upload a video first.');
      return;
    }
    if (typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream) {
      setMessage('This browser cannot export video. Try Chrome or Edge.');
      return;
    }
    setBusy(true);
    setMessage('');
    setProgress('Preparing…');
    let exportVideo: HTMLVideoElement | null = null;
    let audioCtx: AudioContext | null = null;
    try {
      const logo = await loadOverlayLogo();
      exportVideo = document.createElement('video');
      exportVideo.src = videoUrl;
      exportVideo.muted = false;
      exportVideo.playsInline = true;
      exportVideo.preload = 'auto';
      await waitEvent(exportVideo, 'loadedmetadata');
      try {
        await waitEvent(exportVideo, 'loadeddata', 8000);
      } catch {
        /* seek will force a frame */
      }

      const srcW = exportVideo.videoWidth || 1280;
      const srcH = exportVideo.videoHeight || 720;
      const scale = Math.min(1, 1280 / Math.max(srcW, srcH));
      const w = Math.max(2, Math.round(srcW * scale / 2) * 2);
      const h = Math.max(2, Math.round(srcH * scale / 2) * 2);
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Could not draw the video.');

      const canvasStream = canvas.captureStream(30);
      const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];
      try {
        audioCtx = new (window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext)();
        await audioCtx.resume();
        const source = audioCtx.createMediaElementSource(exportVideo);
        const dest = audioCtx.createMediaStreamDestination();
        source.connect(dest);
        dest.stream.getAudioTracks().forEach((track) => tracks.push(track));
      } catch {
        /* video-only export */
      }

      const { mime, ext } = pickRecorder();
      const recorder = mime
        ? new MediaRecorder(new MediaStream(tracks), { mimeType: mime })
        : new MediaRecorder(new MediaStream(tracks));
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunks.push(event.data);
      };

      const done = new Promise<Blob>((resolve, reject) => {
        recorder.onerror = () => reject(new Error('Recording failed.'));
        recorder.onstop = () =>
          resolve(new Blob(chunks, { type: recorder.mimeType || 'video/webm' }));
      });

      let raf = 0;
      const paint = () => {
        if (!exportVideo) return;
        if (exportVideo.readyState >= 2) {
          ctx.drawImage(exportVideo, 0, 0, w, h);
          drawOverlay(ctx, w, h, logo, headline);
        }
        const length = exportVideo.duration || 0;
        if (length > 0) {
          setProgress(
            `Rendering ${exportVideo.currentTime.toFixed(0)}s / ${length.toFixed(0)}s`
          );
        }
        raf = requestAnimationFrame(paint);
      };

      stopRef.current = () => {
        cancelAnimationFrame(raf);
        try {
          exportVideo?.pause();
        } catch {
          /* ignore */
        }
        if (recorder.state !== 'inactive') recorder.stop();
      };

      const length = Number.isFinite(exportVideo.duration) ? exportVideo.duration : 0;
      const mid = length > 0.2 ? length / 2 : 0;
      setProgress('Capturing thumbnail…');
      await seekTo(exportVideo, mid);
      paint();
      const videoTrack = canvasStream.getVideoTracks()[0] as MediaStreamTrack & {
        requestFrame?: () => void;
      };
      videoTrack.requestFrame?.();
      recorder.start(100);
      await waitMs(450);
      await seekTo(exportVideo, 0);
      videoTrack.requestFrame?.();
      await exportVideo.play();
      await new Promise<void>((resolve) => {
        exportVideo!.onended = () => resolve();
      });
      cancelAnimationFrame(raf);
      if (exportVideo.readyState >= 2) {
        ctx.drawImage(exportVideo, 0, 0, w, h);
        drawOverlay(ctx, w, h, logo, headline);
      }
      if (recorder.state !== 'inactive') recorder.stop();
      const blob = await done;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `genztv-video.${ext}`;
      a.click();
      URL.revokeObjectURL(url);
      setProgress('');
    } catch (err) {
      setMessage(
        err instanceof Error ? err.message : 'Could not download that video.'
      );
      setProgress('');
    } finally {
      stopRef.current = null;
      exportVideo?.removeAttribute('src');
      exportVideo?.load();
      void audioCtx?.close();
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h3 className="font-extrabold text-base text-neutral-900">Video overlay</h3>
        <p className="text-xs text-neutral-500 mt-1">
          Upload a clip, add the logo and a heading, then download. Nothing is saved to the site or database.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] gap-6 items-start">
        <div className="space-y-4">
          <div>
            <p className="text-[11px] font-bold text-neutral-600 mb-1.5">Video</p>
            <input
              ref={fileRef}
              type="file"
              accept="video/mp4,video/webm,video/quicktime,video/*"
              className="hidden"
              onChange={(e) => {
                onPickVideo(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="w-full flex items-center justify-center gap-2 rounded-xl border border-dashed border-neutral-300 bg-neutral-50 px-3 py-3 text-xs font-bold text-neutral-700 hover:bg-neutral-100"
            >
              <Video className="w-4 h-4" />
              {videoUrl ? 'Replace video' : 'Upload video'}
            </button>
          </div>

          <label className="block text-[11px] font-bold text-neutral-600">
            Heading
            <textarea
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              rows={4}
              maxLength={180}
              placeholder="The line on the video"
              className="mt-1 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-sm font-semibold text-neutral-900 resize-y min-h-[6rem]"
            />
          </label>

          <button
            type="button"
            onClick={() => void download()}
            disabled={busy}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-red-600 hover:bg-red-700 text-white px-4 py-3 text-sm font-extrabold disabled:opacity-60"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            {busy ? 'Rendering…' : 'Download video'}
          </button>
          {progress ? (
            <p className="text-xs font-semibold text-neutral-600">{progress}</p>
          ) : null}
          {message ? <p className="text-xs font-semibold text-red-600">{message}</p> : null}
          <p className="text-[10px] text-neutral-400 leading-relaxed">
            Export stays on this computer. Rendering takes about as long as the video.
          </p>
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-neutral-100 p-3 sm:p-4">
          <div className="flex items-center gap-2 text-[11px] font-bold text-neutral-500 mb-3">
            <Video className="w-3.5 h-3.5" />
            Live preview
            {videoUrl ? (
              <span className="font-semibold text-neutral-400">
                · {aspect.w} × {aspect.h}
              </span>
            ) : null}
          </div>
          {videoUrl ? (
            <div className="flex justify-center">
              <div
                className="relative rounded-lg overflow-hidden bg-black max-w-full"
                style={{
                  aspectRatio: `${aspect.w} / ${aspect.h}`,
                  width: `min(100%, calc(36rem * ${aspect.w} / ${aspect.h}))`,
                  height: 'auto',
                }}
              >
                <video
                  ref={previewRef}
                  src={videoUrl}
                  controls
                  playsInline
                  onLoadedMetadata={(e) => {
                    const el = e.currentTarget;
                    if (el.videoWidth > 0 && el.videoHeight > 0) {
                      setAspect({ w: el.videoWidth, h: el.videoHeight });
                    }
                  }}
                  className="block h-auto w-full bg-black"
                  style={{ aspectRatio: `${aspect.w} / ${aspect.h}` }}
                />
              <span className="absolute top-2 left-2 z-[1] pointer-events-none rounded bg-red-600 px-2 py-0.5 text-[10px] sm:text-xs font-extrabold text-white shadow">
                {SITE_HOST}
              </span>
              <img
                  alt=""
                  src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(LOGO_SVG)}`}
                  className="absolute top-2 right-2 z-[1] h-8 sm:h-9 w-auto bg-white rounded p-0.5 shadow pointer-events-none"
                />
              {headline.trim() ? (
                <div className="absolute inset-x-0 bottom-0 px-4 pt-20 pb-3 bg-gradient-to-t from-black/90 via-black/55 to-transparent pointer-events-none">
                  <p className="text-white font-black text-sm sm:text-lg leading-tight border-l-4 border-red-600 pl-3">
                    {headline.trim()}
                  </p>
                </div>
              ) : null}
              </div>
            </div>
          ) : (
            <div className="h-48 rounded-lg border border-dashed border-neutral-300 bg-white flex items-center justify-center text-xs font-semibold text-neutral-400">
              Upload a video to preview
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
