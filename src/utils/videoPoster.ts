/** Grab a still frame from a video for share cards and the player poster. */

function wait(el: HTMLVideoElement, event: string, ms = 8000): Promise<void> {
  return new Promise((resolve, reject) => {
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

async function frameFromVideo(
  video: HTMLVideoElement,
  fileName: string
): Promise<File | null> {
  await wait(video, 'loadeddata');
  if (!video.videoWidth || !video.videoHeight) return null;

  const duration = Number.isFinite(video.duration) ? video.duration : 0;
  const seekTo = duration > 1 ? Math.min(1.2, duration * 0.12) : Math.min(0.2, Math.max(0, duration / 3));
  if (seekTo > 0) {
    try {
      video.currentTime = seekTo;
      await wait(video, 'seeked');
    } catch {
      /* use whatever frame is decoded */
    }
  }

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

export async function captureVideoPoster(file: File): Promise<File | null> {
  const objectUrl = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.setAttribute('playsinline', 'true');
  video.preload = 'auto';
  video.src = objectUrl;
  video.style.cssText = 'position:fixed;left:-9999px;width:1px;height:1px;opacity:0';
  document.body.appendChild(video);
  try {
    video.load();
    return await frameFromVideo(video, file.name);
  } catch {
    return null;
  } finally {
    video.pause();
    video.removeAttribute('src');
    video.load();
    video.remove();
    URL.revokeObjectURL(objectUrl);
  }
}

export async function captureVideoPosterFromUrl(
  url: string
): Promise<File | null> {
  const src = String(url || '').trim();
  if (!src) return null;
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.setAttribute('playsinline', 'true');
  video.preload = 'auto';
  video.crossOrigin = 'anonymous';
  video.src = src;
  video.style.cssText = 'position:fixed;left:-9999px;width:1px;height:1px;opacity:0';
  document.body.appendChild(video);
  try {
    video.load();
    return await frameFromVideo(video, src);
  } catch {
    return null;
  } finally {
    video.pause();
    video.removeAttribute('src');
    video.load();
    video.remove();
  }
}
