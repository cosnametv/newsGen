/** Grab a still frame from a video for share cards and the player poster. */

function wait(el: HTMLVideoElement, event: string, ms = 20000): Promise<void> {
  return new Promise((resolve, reject) => {
    if (event === 'loadeddata' && el.readyState >= 2) {
      resolve();
      return;
    }
    if (event === 'loadedmetadata' && el.readyState >= 1) {
      resolve();
      return;
    }
    const timer = window.setTimeout(() => reject(new Error('timeout')), ms);
    const ok = () => {
      window.clearTimeout(timer);
      resolve();
    };
    const fail = () => {
      window.clearTimeout(timer);
      reject(new Error('video error'));
    };
    el.addEventListener(event, ok, { once: true });
    el.addEventListener('error', fail, { once: true });
  });
}

function posterFileName(sourceName: string): string {
  const base = String(sourceName || 'video')
    .split(/[/\\]/)
    .pop()
    ?.replace(/\.[^.]+$/, '') || 'video';
  return `${base}-poster.jpg`;
}

async function decodeFrame(video: HTMLVideoElement): Promise<void> {
  try {
    await wait(video, 'loadedmetadata', 12000);
  } catch {
    /* still try to play */
  }
  try {
    await wait(video, 'loadeddata', 12000);
  } catch {
    /* play() can force the first sample */
  }

  const duration = Number.isFinite(video.duration) ? video.duration : 0;
  const seekTo =
    duration > 1 ? Math.min(1.2, duration * 0.12) : Math.min(0.25, Math.max(0, duration / 3));
  if (seekTo > 0.05) {
    try {
      video.currentTime = seekTo;
      await wait(video, 'seeked', 8000);
    } catch {
      /* use the decoded frame we already have */
    }
  }

  try {
    video.muted = true;
    await video.play();
    await new Promise((resolve) => window.setTimeout(resolve, 280));
    video.pause();
  } catch {
    /* canvas can still copy a loaded frame */
  }

  const rvfc = (
    video as HTMLVideoElement & {
      requestVideoFrameCallback?: (cb: () => void) => number;
    }
  ).requestVideoFrameCallback;
  if (typeof rvfc === 'function') {
    await new Promise<void>((resolve) => {
      const timer = window.setTimeout(() => resolve(), 1500);
      rvfc.call(video, () => {
        window.clearTimeout(timer);
        resolve();
      });
    });
  }
}

async function frameFromVideo(
  video: HTMLVideoElement,
  fileName: string
): Promise<File | null> {
  await decodeFrame(video);
  if (!video.videoWidth || !video.videoHeight) return null;

  const maxW = 1280;
  const scale = Math.min(1, maxW / video.videoWidth);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
  canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', 0.86)
  );
  if (!blob || blob.size < 1) return null;
  return new File([blob], posterFileName(fileName), {
    type: 'image/jpeg',
    lastModified: Date.now(),
  });
}

function attachHiddenVideo(src: string, cors: boolean): HTMLVideoElement {
  const video = document.createElement('video');
  video.muted = true;
  video.defaultMuted = true;
  video.playsInline = true;
  video.setAttribute('playsinline', 'true');
  video.setAttribute('webkit-playsinline', 'true');
  video.preload = 'auto';
  video.controls = false;
  if (cors) video.crossOrigin = 'anonymous';
  video.src = src;
  video.style.cssText =
    'position:fixed;left:0;top:0;width:160px;height:90px;opacity:0.01;pointer-events:none;z-index:-1';
  document.body.appendChild(video);
  return video;
}

function releaseVideo(video: HTMLVideoElement, objectUrl?: string) {
  video.pause();
  video.removeAttribute('src');
  video.load();
  video.remove();
  if (objectUrl) URL.revokeObjectURL(objectUrl);
}

export async function captureVideoPoster(file: File): Promise<File | null> {
  const objectUrl = URL.createObjectURL(file);
  const video = attachHiddenVideo(objectUrl, false);
  try {
    video.load();
    return await frameFromVideo(video, file.name);
  } catch {
    return null;
  } finally {
    releaseVideo(video, objectUrl);
  }
}

export async function captureVideoPosterFromUrl(
  url: string
): Promise<File | null> {
  const src = String(url || '').trim();
  if (!src) return null;
  const video = attachHiddenVideo(src, true);
  try {
    video.load();
    return await frameFromVideo(video, src);
  } catch {
    return null;
  } finally {
    releaseVideo(video);
  }
}
