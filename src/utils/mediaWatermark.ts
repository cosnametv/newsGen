const LOGO_OPACITY = 0.5;
const LOGO_SIZE = 0.22;
const LOGO_PAD = 0.035;

/** Same mark as the navbar GenZTVLogo, including the white rounded plate. */
const WATERMARK_SVG = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="760" height="620" viewBox="0 0 380 310">
  <rect x="4" y="4" width="372" height="302" rx="36" fill="#ffffff"/>
  <g transform="translate(20, 8)">
    <line x1="122" y1="115" x2="50" y2="10" stroke="#FF0000" stroke-width="12" stroke-linecap="round"/>
    <line x1="130" y1="115" x2="228" y2="5" stroke="#FF0000" stroke-width="12" stroke-linecap="round"/>
    <path d="M 102 118 C 102 98 152 98 152 118 Z" fill="#FF0000"/>
    <path d="M 100 115 L 225 135 C 228 136 215 142 185 142 L 90 142 C 40 142 20 170 18 200 C 15 240 38 270 90 275 C 140 280 175 255 175 255 L 110 262 C 70 262 48 242 45 208 C 42 172 65 142 100 140 Z" fill="#FF0000"/>
    <text x="75" y="185" fill="#000000" font-family="Impact, 'Arial Black', sans-serif" font-size="54" font-weight="900" letter-spacing="-1">Gen Z</text>
    <text x="202" y="185" fill="#FF0000" font-family="Impact, 'Arial Black', sans-serif" font-size="56" font-weight="900" font-style="italic">TV</text>
    <text x="100" y="230" fill="#000000" font-family="Arial, sans-serif" font-size="30" font-weight="700" letter-spacing="2.5">News</text>
  </g>
</svg>`;

let logoImagePromise: Promise<HTMLImageElement> | null = null;

function loadLogo(): Promise<HTMLImageElement> {
  if (logoImagePromise) return logoImagePromise;
  logoImagePromise = new Promise((resolve, reject) => {
    const url = URL.createObjectURL(
      new Blob([WATERMARK_SVG], { type: 'image/svg+xml;charset=utf-8' })
    );
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      logoImagePromise = null;
      reject(new Error('Could not load copyright logo.'));
    };
    img.src = url;
  });
  return logoImagePromise;
}

function logoBox(width: number, height: number, logo: HTMLImageElement) {
  const targetW = Math.min(width, height) * LOGO_SIZE * 1.15;
  const naturalW = logo.naturalWidth || 380;
  const naturalH = logo.naturalHeight || 310;
  const scale = targetW / naturalW;
  const w = Math.max(64, naturalW * scale);
  const h = Math.max(52, naturalH * scale);
  const pad = Math.max(8, Math.min(width, height) * LOGO_PAD);
  return {
    w,
    h,
    x: width - w - pad,
    y: pad,
  };
}

function paintWatermark(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  logo: HTMLImageElement
) {
  const box = logoBox(width, height, logo);
  ctx.save();
  ctx.globalAlpha = LOGO_OPACITY;
  ctx.drawImage(logo, box.x, box.y, box.w, box.h);
  ctx.restore();
}

function replaceExtension(name: string, ext: string): string {
  const base = name.replace(/\.[^.]+$/, '') || 'upload';
  return `${base}${ext}`;
}

const MAX_CANVAS_DIM = 4096;

function loadImageFallback(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not decode image.'));
    };
    img.src = objectUrl;
  });
}

async function stampImage(file: File): Promise<File> {
  const logo = await loadLogo();
  let sourceWidth = 0;
  let sourceHeight = 0;
  let drawSource: CanvasImageSource | null = null;
  let bitmap: ImageBitmap | null = null;

  try {
    if (typeof createImageBitmap === 'function') {
      bitmap = await createImageBitmap(file);
      sourceWidth = bitmap.width;
      sourceHeight = bitmap.height;
      drawSource = bitmap;
    } else {
      throw new Error('no_image_bitmap');
    }
  } catch {
    const img = await loadImageFallback(file);
    sourceWidth = img.naturalWidth;
    sourceHeight = img.naturalHeight;
    drawSource = img;
  }

  if (!drawSource || !sourceWidth || !sourceHeight) {
    bitmap?.close();
    return file;
  }

  // Clamp very large phone camera photos to stay within iOS Safari canvas limits
  const scale = Math.min(1, MAX_CANVAS_DIM / Math.max(sourceWidth, sourceHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(sourceWidth * scale));
  canvas.height = Math.max(1, Math.round(sourceHeight * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap?.close();
    return file;
  }
  ctx.drawImage(drawSource, 0, 0, canvas.width, canvas.height);
  bitmap?.close();
  paintWatermark(ctx, canvas.width, canvas.height, logo);

  const preferPng = /png$/i.test(file.type) || /\.png$/i.test(file.name);
  const type = preferPng ? 'image/png' : 'image/jpeg';
  const ext = preferPng ? '.png' : '.jpg';

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, type, type === 'image/jpeg' ? 0.9 : undefined)
  );
  if (!blob || blob.size < 1) return file;
  return new File([blob], replaceExtension(file.name, ext), {
    type,
    lastModified: Date.now(),
  });
}

function pickRecorderMime(): string {
  if (
    typeof MediaRecorder === 'undefined' ||
    typeof MediaRecorder.isTypeSupported !== 'function'
  ) {
    return '';
  }
  const types = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp9',
    'video/webm',
    'video/mp4',
  ];
  return types.find((type) => MediaRecorder.isTypeSupported(type)) || '';
}

async function stampVideo(file: File): Promise<File> {
  if (typeof MediaRecorder === 'undefined') return file;
  const mime = pickRecorderMime();
  if (!mime) return file;

  const probeCanvas = document.createElement('canvas');
  if (typeof probeCanvas.captureStream !== 'function') return file;

  const logo = await loadLogo();
  const objectUrl = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.playsInline = true;
  video.setAttribute('playsinline', 'true');
  video.setAttribute('webkit-playsinline', 'true');
  video.muted = true;
  video.volume = 0;
  video.preload = 'auto';
  video.crossOrigin = 'anonymous';
  video.style.cssText = 'position:fixed;left:-9999px;width:1px;height:1px;opacity:0';
  video.src = objectUrl;
  document.body.appendChild(video);
  let canvas: HTMLCanvasElement | null = null;

  try {
    await new Promise<void>((resolve, reject) => {
      if (video.readyState >= 2) {
        resolve();
        return;
      }
      const timeout = window.setTimeout(
        () => reject(new Error('Video metadata timed out.')),
        12_000
      );
      video.onloadeddata = () => {
        window.clearTimeout(timeout);
        resolve();
      };
      video.onerror = () => {
        window.clearTimeout(timeout);
        reject(new Error('Could not read video.'));
      };
    });
    if (!video.videoWidth || !video.videoHeight) return file;

    canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.style.cssText = 'position:fixed;left:-9999px;width:1px;height:1px;opacity:0';
    document.body.appendChild(canvas);
    const surface = canvas;
    const ctx = surface.getContext('2d');
    if (!ctx) return file;

    const canvasStream = surface.captureStream(30);
    const mixed = new MediaStream(canvasStream.getVideoTracks());
    const capture = (
      video as HTMLVideoElement & { captureStream?: () => MediaStream }
    ).captureStream?.();
    capture?.getAudioTracks().forEach((track) => mixed.addTrack(track));

    const recorder = new MediaRecorder(mixed, {
      mimeType: mime,
      videoBitsPerSecond: 2_500_000,
    });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    };

    const finished = new Promise<Blob>((resolve, reject) => {
      recorder.onerror = () => reject(new Error('Could not record watermarked video.'));
      recorder.onstop = () => {
        resolve(new Blob(chunks, { type: mime.split(';')[0] }));
      };
    });

    const draw = () => {
      ctx.drawImage(video, 0, 0, surface.width, surface.height);
      paintWatermark(ctx, surface.width, surface.height, logo);
      if (!video.paused && !video.ended) {
        if ('requestVideoFrameCallback' in video) {
          (
            video as HTMLVideoElement & {
              requestVideoFrameCallback: (cb: () => void) => void;
            }
          ).requestVideoFrameCallback(draw);
        } else {
          requestAnimationFrame(draw);
        }
      }
    };

    video.currentTime = 0;
    recorder.start(250);
    await video.play();
    draw();
    await new Promise<void>((resolve) => {
      const maxDurationMs = Math.max(
        15_000,
        Number.isFinite(video.duration) && video.duration > 0
          ? video.duration * 1500 + 5000
          : 120_000
      );
      const timer = window.setTimeout(resolve, maxDurationMs);
      video.onended = () => {
        window.clearTimeout(timer);
        resolve();
      };
      video.onerror = () => {
        window.clearTimeout(timer);
        resolve();
      };
    });
    if (recorder.state !== 'inactive') recorder.stop();
    const blob = await finished;
    if (blob.size < 1) return file;
    const ext = blob.type.includes('mp4') ? '.mp4' : '.webm';
    return new File([blob], replaceExtension(file.name, ext), {
      type: blob.type || 'video/webm',
      lastModified: Date.now(),
    });
  } finally {
    video.pause();
    video.removeAttribute('src');
    video.load();
    video.remove();
    canvas?.remove();
    URL.revokeObjectURL(objectUrl);
  }
}

/** Bake a 50% transparent centered logo onto images and videos before upload. */
export async function stampCopyrightLogo(file: File): Promise<File> {
  const name = file.name || '';
  const isImage =
    file.type.startsWith('image/') ||
    /\.(jpe?g|jpe|jfif|png|gif|webp|bmp)$/i.test(name);
  const isVideo =
    file.type.startsWith('video/') ||
    /\.(mp4|m4v|mov|webm|ogv|ogg|avi|mkv|3gp|3g2)$/i.test(name);

  try {
    if (isImage) return await stampImage(file);
    if (isVideo) return await stampVideo(file);
  } catch (err) {
    console.error('Copyright logo stamp failed:', err);
  }
  return file;
}
