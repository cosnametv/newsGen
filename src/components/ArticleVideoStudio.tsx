import React, { useEffect, useRef, useState } from 'react';
import { Download, Loader2, Play, Video } from 'lucide-react';
import { loadStudioLogo } from './ArticlePosterStudio';
import { SITE } from '../config/site';
import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import { ensureStudioFont, studioFont } from '../utils/studioFont';

const RED = '#FF0000';
const SITE_HOST = SITE.url.replace(/^https?:\/\//, '').replace(/^www\./, '');

function ensureOverlayFont(): Promise<void> {
  return ensureStudioFont();
}

function overlayFont(size: number): string {
  return studioFont(size);
}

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
  return lines;
}

function drawOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  logo: HTMLImageElement | null,
  headline: string
) {
  const fadeTop = h * 0.57;
  const wash = ctx.createLinearGradient(0, fadeTop, 0, h);
  wash.addColorStop(0, 'rgba(8,10,16,0)');
  wash.addColorStop(0.35, 'rgba(8,10,16,0.35)');
  wash.addColorStop(0.72, 'rgba(8,10,16,0.72)');
  wash.addColorStop(1, 'rgba(8,10,16,0.92)');
  ctx.fillStyle = wash;
  ctx.fillRect(0, fadeTop, w, h - fadeTop);

  const pad = Math.max(10, Math.round(h * 0.025));
  const urlSize = Math.max(13, Math.round(h * 0.026));
  ctx.font = overlayFont(urlSize);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const urlW = ctx.measureText(SITE_HOST).width;
  const pillH = urlSize + 12;
  const pillW = urlW + 18;
  ctx.fillStyle = RED;
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(pad, pad, pillW, pillH, 8);
  } else {
    ctx.rect(pad, pad, pillW, pillH);
  }
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(SITE_HOST, pad + 9, pad + 6);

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

  const bottomPad = Math.max(12, Math.round(h * 0.028));
  const copy = headline.trim();
  if (!copy) return;
  const x = w * 0.05;
  const maxW = w * 0.88;
  const textRoom = Math.max(48, h * 0.35 - bottomPad);
  let size = Math.max(28, Math.floor(textRoom / 1.15));
  ctx.font = overlayFont(size);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  let lines = wrapLines(ctx, copy, maxW);
  const tooBig = () =>
    lines.length * size * 1.15 > textRoom + 1 ||
    lines.some((line) => ctx.measureText(line).width > maxW);
  while (size > 20 && tooBig()) {
    size -= 2;
    ctx.font = overlayFont(size);
    lines = wrapLines(ctx, copy, maxW);
  }
  const lineH = size * 1.15;
  const blockH = lines.length * lineH;
  const bandTop = h * 0.65;
  const fittedTop = h - bottomPad - blockH;
  const y = Math.max(bandTop, fittedTop);
  ctx.fillStyle = RED;
  ctx.fillRect(x, y - 8, 8, lines.length * lineH + 4);
  ctx.fillStyle = '#ffffff';
  ctx.font = overlayFont(size);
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

/** Nearly flat and very dark — a lead-in blank, not a night scene. */
function isBlackScreen(source: HTMLVideoElement | HTMLCanvasElement): boolean {
  const width = source instanceof HTMLVideoElement ? source.videoWidth : source.width;
  const height = source instanceof HTMLVideoElement ? source.videoHeight : source.height;
  if (!width || !height) return true;
  const sampleW = 40;
  const sampleH = Math.max(1, Math.round((height / width) * sampleW));
  const sample = document.createElement('canvas');
  sample.width = sampleW;
  sample.height = sampleH;
  const ctx = sample.getContext('2d', { willReadFrequently: true });
  if (!ctx) return false;
  ctx.drawImage(source, 0, 0, sampleW, sampleH);
  const data = ctx.getImageData(0, 0, sampleW, sampleH).data;
  let sum = 0;
  let count = 0;
  for (let i = 0; i < data.length; i += 4) {
    sum += data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722;
    count += 1;
  }
  const mean = count ? sum / count : 0;
  if (mean >= 16) return false;
  let spread = 0;
  for (let i = 0; i < data.length; i += 4) {
    const luma = data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722;
    spread += Math.abs(luma - mean);
  }
  spread = count ? spread / count : 0;
  return mean < 14 && spread < 6;
}

async function presentFrame(video: HTMLVideoElement) {
  if (typeof video.requestVideoFrameCallback === 'function') {
    await new Promise<void>((resolve) => {
      const timer = window.setTimeout(() => resolve(), 800);
      video.requestVideoFrameCallback(() => {
        window.clearTimeout(timer);
        resolve();
      });
    });
    return;
  }
  await waitMs(120);
}

function contentProbeTimes(duration: number): number[] {
  if (!(duration > 0.15)) return [0];
  const marks = [0.04, 0.15, 0.35, 0.6, 1, 1.6, 2.4, 3.5, duration * 0.12, duration * 0.4];
  const times: number[] = [];
  const limit = Math.max(0, duration - 0.06);
  for (const mark of marks) {
    const time = Math.min(Math.max(0, mark), limit);
    if (!times.some((existing) => Math.abs(existing - time) < 0.07)) times.push(time);
  }
  return times;
}

function copyVideoFrame(video: HTMLVideoElement): HTMLCanvasElement {
  const still = document.createElement('canvas');
  still.width = video.videoWidth || 1;
  still.height = video.videoHeight || 1;
  still.getContext('2d')?.drawImage(video, 0, 0, still.width, still.height);
  return still;
}

/** First frame that is not a black screen. Falls back to the brightest probe. */
async function captureVisibleStill(
  video: HTMLVideoElement
): Promise<{ still: HTMLCanvasElement; time: number }> {
  await waitEvent(video, 'loadedmetadata');
  try {
    await waitEvent(video, 'loadeddata', 8000);
  } catch {
    /* a seek can still produce a frame */
  }
  const wasMuted = video.muted;
  video.muted = true;
  try {
    await video.play();
    await presentFrame(video);
    video.pause();
  } catch {
    /* keep seeking */
  } finally {
    video.muted = wasMuted;
  }
  const duration = Number.isFinite(video.duration) ? video.duration : 0;
  let fallback: { still: HTMLCanvasElement; time: number } | null = null;
  let bestMean = -1;
  for (const time of contentProbeTimes(duration)) {
    await seekTo(video, time);
    await presentFrame(video);
    if (video.readyState < 2 || !video.videoWidth) continue;
    const still = copyVideoFrame(video);
    if (!isBlackScreen(still)) return { still, time };
    const sample = document.createElement('canvas');
    sample.width = 8;
    sample.height = 8;
    const ctx = sample.getContext('2d', { willReadFrequently: true });
    let mean = 0;
    if (ctx) {
      ctx.drawImage(still, 0, 0, 8, 8);
      const data = ctx.getImageData(0, 0, 8, 8).data;
      for (let i = 0; i < data.length; i += 4) {
        mean += data[i] + data[i + 1] + data[i + 2];
      }
      mean /= data.length / 4;
    }
    if (mean > bestMean) {
      bestMean = mean;
      fallback = { still, time };
    }
  }
  return fallback ?? { still: copyVideoFrame(video), time: video.currentTime || 0 };
}

async function shareableVideoConfig(
  width: number,
  height: number
): Promise<VideoEncoderConfig | null> {
  if (typeof VideoEncoder === 'undefined') return null;
  const bitrate = Math.round(Math.min(4_000_000, Math.max(1_400_000, width * height * 2.4)));
  const codecs = ['avc1.420028', 'avc1.4d0028', 'avc1.640028', 'avc1.42001f'];
  for (const codec of codecs) {
    const config = {
      codec,
      width,
      height,
      bitrate,
      framerate: 30,
      latencyMode: 'quality',
      avc: { format: 'avc' },
    } as VideoEncoderConfig;
    try {
      const support = await VideoEncoder.isConfigSupported(config);
      if (support.supported) return support.config ?? config;
    } catch {
      /* try the next profile */
    }
  }
  return null;
}

function hasStartCode(data: Uint8Array): boolean {
  return (
    data.length > 4 &&
    data[0] === 0 &&
    data[1] === 0 &&
    (data[2] === 1 || (data[2] === 0 && data[3] === 1))
  );
}

function splitAnnexB(data: Uint8Array): Uint8Array[] {
  const units: Uint8Array[] = [];
  let start = -1;
  let i = 0;
  while (i + 2 < data.length) {
    if (data[i] === 0 && data[i + 1] === 0 && data[i + 2] === 1) {
      if (start >= 0) {
        let end = i;
        while (end > start && data[end - 1] === 0) end -= 1;
        units.push(data.subarray(start, end));
      }
      i += 3;
      start = i;
    } else {
      i += 1;
    }
  }
  if (start >= 0 && start < data.length) units.push(data.subarray(start));
  return units.filter((unit) => unit.length > 0);
}

function buildAvcC(sps: Uint8Array, pps: Uint8Array): Uint8Array {
  const out = new Uint8Array(11 + sps.length + pps.length);
  out.set([1, sps[1], sps[2], sps[3], 0xff, 0xe1, sps.length >> 8, sps.length & 0xff], 0);
  out.set(sps, 8);
  const at = 8 + sps.length;
  out.set([1, pps.length >> 8, pps.length & 0xff], at);
  out.set(pps, at + 3);
  return out;
}

function lengthPrefixed(units: Uint8Array[]): Uint8Array {
  const total = units.reduce((sum, unit) => sum + 4 + unit.length, 0);
  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  let at = 0;
  for (const unit of units) {
    view.setUint32(at, unit.length);
    out.set(unit, at + 4);
    at += 4 + unit.length;
  }
  return out;
}

async function shareableAudioConfig(
  sampleRate: number,
  numberOfChannels: number
): Promise<{ config: AudioEncoderConfig; codec: 'aac' | 'opus' } | null> {
  if (typeof AudioEncoder === 'undefined' || typeof AudioData === 'undefined') return null;
  const options = [
    { codec: 'aac' as const, config: { codec: 'mp4a.40.2', sampleRate, numberOfChannels, bitrate: 128_000 } },
    { codec: 'opus' as const, config: { codec: 'opus', sampleRate, numberOfChannels, bitrate: 128_000 } },
  ];
  for (const option of options) {
    try {
      const support = await AudioEncoder.isConfigSupported(option.config);
      if (support.supported) return { codec: option.codec, config: support.config ?? option.config };
    } catch {
      /* try the next codec */
    }
  }
  return null;
}

async function decodeSoundtrack(url: string, sampleRate: number): Promise<AudioBuffer | null> {
  try {
    const bytes = await (await fetch(url)).arrayBuffer();
    const ctx = new OfflineAudioContext(2, 1, sampleRate);
    const buffer = await ctx.decodeAudioData(bytes);
    return buffer.length > 0 ? buffer : null;
  } catch {
    return null;
  }
}

export const ArticleVideoStudio: React.FC = () => {
  const previewRef = useRef<HTMLVideoElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const objectUrlRef = useRef('');
  const stopRef = useRef<(() => void) | null>(null);
  const rawFrameRef = useRef<HTMLCanvasElement | null>(null);
  const headlineRef = useRef('');
  const thumbTokenRef = useRef(0);
  const contentStartRef = useRef(0);
  const contentReadyRef = useRef(false);
  const [videoUrl, setVideoUrl] = useState('');
  const [headline, setHeadline] = useState('');
  const [posterUrl, setPosterUrl] = useState('');
  const [cover, setCover] = useState(true);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [message, setMessage] = useState('');
  const [aspect, setAspect] = useState({ w: 16, h: 9 });

  headlineRef.current = headline;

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
    rawFrameRef.current = null;
    contentStartRef.current = 0;
    contentReadyRef.current = false;
    setPosterUrl('');
    setCover(true);
    setVideoUrl(url);
    setAspect({ w: 16, h: 9 });
    setMessage('');
    setProgress('');
  };

  const paintThumbnail = async (raw: HTMLCanvasElement, text: string) => {
    const token = ++thumbTokenRef.current;
    await ensureOverlayFont();
    if (token !== thumbTokenRef.current) return;
    const logo = await loadStudioLogo().catch(() => null);
    if (token !== thumbTokenRef.current) return;
    const out = document.createElement('canvas');
    out.width = raw.width;
    out.height = raw.height;
    const ctx = out.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(raw, 0, 0);
    drawOverlay(ctx, out.width, out.height, logo, text);
    if (token !== thumbTokenRef.current) return;
    const url = out.toDataURL('image/jpeg', 0.86);
    setPosterUrl(url);
    if (previewRef.current) previewRef.current.poster = url;
  };

  useEffect(() => {
    const video = previewRef.current;
    if (!video || !videoUrl) return;
    let cancelled = false;
    const capturePoster = async () => {
      const probe = document.createElement('video');
      probe.src = videoUrl;
      probe.muted = true;
      probe.defaultMuted = true;
      probe.playsInline = true;
      probe.preload = 'auto';
      probe.style.cssText =
        'position:fixed;left:0;top:0;width:2px;height:2px;opacity:0;pointer-events:none';
      document.body.appendChild(probe);
      try {
        const { still, time } = await captureVisibleStill(probe);
        if (cancelled) return;
        rawFrameRef.current = still;
        contentStartRef.current = time;
        contentReadyRef.current = true;
        await paintThumbnail(still, headlineRef.current);
        if (cancelled) return;
        if (video.paused && video.currentTime < 0.12 && time > 0.12) {
          await seekTo(video, time);
        }
      } catch {
        /* keep default poster */
      } finally {
        probe.pause();
        probe.removeAttribute('src');
        probe.load();
        probe.remove();
      }
    };
    void capturePoster();
    return () => {
      cancelled = true;
    };
  }, [videoUrl]);

  useEffect(() => {
    const raw = rawFrameRef.current;
    if (!raw || !videoUrl) return;
    let cancelled = false;
    void paintThumbnail(raw, headline).catch(() => {
      if (!cancelled) {
        /* keep the last thumbnail */
      }
    });
    return () => {
      cancelled = true;
    };
  }, [headline, videoUrl]);

  useEffect(() => {
    if (!videoUrl || (cover && posterUrl)) return;
    const video = previewRef.current;
    const canvas = overlayRef.current;
    if (!video || !canvas) return;
    let cancelled = false;
    const paint = async () => {
      await ensureOverlayFont();
      if (cancelled) return;
      const logo = await loadStudioLogo().catch(() => null);
      if (cancelled) return;
      const w = video.videoWidth || 1280;
      const h = video.videoHeight || 720;
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, w, h);
      drawOverlay(ctx, w, h, logo, headline);
    };
    void paint();
    return () => {
      cancelled = true;
    };
  }, [cover, posterUrl, videoUrl, headline, aspect]);

  const loadOverlayLogo = async (): Promise<HTMLImageElement | null> => {
    return loadStudioLogo();
  };

  const download = async () => {
    const preview = previewRef.current;
    if (!videoUrl || !preview) {
      setMessage('Upload a video first.');
      return;
    }
    if (typeof VideoEncoder === 'undefined') {
      setMessage('This browser cannot export a video you can share. Try Chrome or Edge.');
      return;
    }
    setBusy(true);
    setMessage('');
    setProgress('Preparing…');
    await ensureOverlayFont();
    let exportVideo: HTMLVideoElement | null = null;
    try {
      const logo = await loadOverlayLogo();
      exportVideo = document.createElement('video');
      exportVideo.src = videoUrl;
      exportVideo.muted = true;
      exportVideo.defaultMuted = true;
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

      const videoConfig = await shareableVideoConfig(w, h);
      if (!videoConfig) {
        throw new Error('This browser cannot make a video you can share. Try Chrome or Edge.');
      }
      const sampleRate = 48000;
      const channels = 2;
      setProgress('Reading sound…');
      const soundtrack = await decodeSoundtrack(videoUrl, sampleRate);
      const audioConfig = soundtrack ? await shareableAudioConfig(sampleRate, channels) : null;
      const target = new ArrayBufferTarget();
      const muxer = new Muxer({
        target,
        video: { codec: 'avc', width: w, height: h, frameRate: 30 },
        ...(audioConfig
          ? {
              audio: {
                codec: audioConfig.codec,
                sampleRate,
                numberOfChannels: channels,
              },
            }
          : {}),
        fastStart: 'in-memory',
        firstTimestampBehavior: 'offset',
      });

      let encodeError: Error | null = null;
      let videoReady = false;
      let annexB: boolean | null = null;
      let sps: Uint8Array | null = null;
      let pps: Uint8Array | null = null;
      const onVideoChunk = (chunk: EncodedVideoChunk, meta?: EncodedVideoChunkMetadata) => {
        const data = new Uint8Array(chunk.byteLength);
        chunk.copyTo(data);
        if (annexB === null) {
          annexB = !meta?.decoderConfig?.description && hasStartCode(data);
        }
        if (!annexB) {
          if (!videoReady && !meta?.decoderConfig) return;
          muxer.addVideoChunkRaw(data, chunk.type, chunk.timestamp, chunk.duration ?? 0, meta);
          videoReady = true;
          return;
        }
        const units: Uint8Array[] = [];
        for (const unit of splitAnnexB(data)) {
          const type = unit[0] & 0x1f;
          if (type === 7) sps = unit.slice();
          else if (type === 8) pps = unit.slice();
          else if (type !== 9) units.push(unit);
        }
        if (!units.length) return;
        let chunkMeta: EncodedVideoChunkMetadata | undefined;
        if (!videoReady) {
          if (!sps || !pps || chunk.type !== 'key') return;
          chunkMeta = {
            decoderConfig: {
              codec: videoConfig.codec,
              codedWidth: w,
              codedHeight: h,
              description: buildAvcC(sps, pps),
            },
          };
        }
        muxer.addVideoChunkRaw(
          lengthPrefixed(units),
          chunk.type,
          chunk.timestamp,
          chunk.duration ?? 0,
          chunkMeta
        );
        videoReady = true;
      };
      const videoEncoder = new VideoEncoder({
        output: (chunk, meta) => {
          try {
            onVideoChunk(chunk, meta);
          } catch (err) {
            encodeError ??= err instanceof Error ? err : new Error('Could not save the video.');
          }
        },
        error: (err) => {
          encodeError = err instanceof Error ? err : new Error('Could not encode the video.');
        },
      });
      videoEncoder.configure(videoConfig);

      let audioEncoder: AudioEncoder | null = null;
      if (audioConfig) {
        audioEncoder = new AudioEncoder({
          output: (chunk, meta) => {
            try {
              const data = new Uint8Array(chunk.byteLength);
              chunk.copyTo(data);
              const duration = chunk.duration ?? Math.round((1024 / sampleRate) * 1_000_000);
              muxer.addAudioChunkRaw(data, chunk.type, chunk.timestamp, duration, meta);
            } catch (err) {
              encodeError ??= err instanceof Error ? err : new Error('Could not save the audio.');
            }
          },
          error: (err) => {
            encodeError = err instanceof Error ? err : new Error('Could not encode the audio.');
          },
        });
        audioEncoder.configure(audioConfig.config);
      }

      const encodeSoundtrack = async (encoder: AudioEncoder, buffer: AudioBuffer, from: number, to: number) => {
        const block = 4096;
        const first = Math.max(0, Math.floor(from * sampleRate));
        const last = Math.min(buffer.length, Math.ceil(to * sampleRate));
        const sources = Array.from({ length: channels }, (_, channel) =>
          buffer.getChannelData(Math.min(channel, buffer.numberOfChannels - 1))
        );
        for (let at = first; at < last; at += block) {
          if (encodeError || encoder.state !== 'configured') return;
          const frames = Math.min(block, last - at);
          const planar = new Float32Array(frames * channels);
          sources.forEach((source, channel) => {
            planar.set(source.subarray(at, at + frames), channel * frames);
          });
          const audioData = new AudioData({
            format: 'f32-planar',
            sampleRate,
            numberOfFrames: frames,
            numberOfChannels: channels,
            timestamp: Math.round(((at - first) / sampleRate) * 1_000_000),
            data: planar,
          });
          encoder.encode(audioData);
          audioData.close();
          while (encoder.encodeQueueSize > 32) {
            await new Promise((resolve) => setTimeout(resolve, 5));
          }
        }
        await encoder.flush();
      };

      let raf = 0;
      let lastTimestamp = -1;
      let lastKey = -1;
      const encodePicture = (origin: number, keyFrame: boolean) => {
        if (!exportVideo || exportVideo.readyState < 2) return false;
        if (videoEncoder.state !== 'configured' || videoEncoder.encodeQueueSize > 10) return false;
        const timestamp = Math.max(0, Math.round((exportVideo.currentTime - origin) * 1_000_000));
        if (timestamp <= lastTimestamp) return false;
        ctx.drawImage(exportVideo, 0, 0, w, h);
        drawOverlay(ctx, w, h, logo, headline);
        const frame = new VideoFrame(canvas, { timestamp });
        videoEncoder.encode(frame, { keyFrame });
        frame.close();
        lastTimestamp = timestamp;
        if (keyFrame) lastKey = timestamp;
        return true;
      };
      const paint = (origin: number) => {
        if (!exportVideo) return;
        encodePicture(origin, lastKey < 0 || lastTimestamp - lastKey >= 2_000_000);
        const length = exportVideo.duration || 0;
        if (length > 0) {
          setProgress(
            `Rendering ${exportVideo.currentTime.toFixed(0)}s / ${length.toFixed(0)}s`
          );
        }
        raf = requestAnimationFrame(() => paint(origin));
      };

      stopRef.current = () => {
        cancelAnimationFrame(raf);
        try {
          exportVideo?.pause();
        } catch {
          /* ignore */
        }
      };

      setProgress('Capturing thumbnail…');
      let startAt = contentReadyRef.current ? contentStartRef.current : 0;
      if (!contentReadyRef.current) {
        try {
          const found = await captureVisibleStill(exportVideo);
          startAt = found.time;
          contentStartRef.current = startAt;
          contentReadyRef.current = true;
        } catch {
          startAt = 0;
        }
      }
      await seekTo(exportVideo, startAt);
      await presentFrame(exportVideo);
      if (isBlackScreen(exportVideo)) {
        const found = await captureVisibleStill(exportVideo);
        startAt = found.time;
        contentStartRef.current = startAt;
        contentReadyRef.current = true;
        await seekTo(exportVideo, startAt);
        await presentFrame(exportVideo);
      }
      if (!encodePicture(startAt, true)) {
        throw new Error('Could not read a picture from that video.');
      }
      paint(startAt);
      await exportVideo.play();
      await new Promise<void>((resolve) => {
        if (exportVideo!.ended) {
          resolve();
          return;
        }
        exportVideo!.onended = () => resolve();
      });
      cancelAnimationFrame(raf);
      encodePicture(startAt, false);
      if (encodeError) throw encodeError;
      if (videoEncoder.state === 'configured') await videoEncoder.flush();
      if (audioEncoder && soundtrack) {
        setProgress('Adding sound…');
        const videoEnd = startAt + lastTimestamp / 1_000_000 + 1 / 30;
        await encodeSoundtrack(audioEncoder, soundtrack, startAt, videoEnd);
      }
      videoEncoder.close();
      audioEncoder?.close();
      if (encodeError) throw encodeError;
      if (!videoReady) {
        throw new Error('This browser could not encode the video. Try Chrome or Edge.');
      }
      muxer.finalize();
      const blob = new Blob([target.buffer], { type: 'video/mp4' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'genztv-video.mp4';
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
            Export stays on this computer and downloads an MP4 you can send on WhatsApp. Rendering takes about as long as the video.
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
                  onPlay={(e) => {
                    const start = contentStartRef.current;
                    const el = e.currentTarget;
                    if (start > 0.2 && el.currentTime < start - 0.12) {
                      el.currentTime = start;
                    }
                    setCover(false);
                  }}
                />
                {cover && posterUrl ? (
                  <button
                    type="button"
                    aria-label="Play video"
                    className="absolute inset-0 z-[2]"
                    onClick={() => void previewRef.current?.play()}
                  >
                    <img
                      alt=""
                      src={posterUrl}
                      className="h-full w-full object-fill"
                    />
                    <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
                      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-black/70 text-white shadow-md">
                        <Play className="h-5 w-5 fill-current ml-0.5" />
                      </span>
                    </span>
                  </button>
                ) : (
                  <canvas
                    ref={overlayRef}
                    className="absolute inset-0 z-[1] h-full w-full pointer-events-none"
                  />
                )}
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
