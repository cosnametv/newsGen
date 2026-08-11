/** Turns a file name into a display title, e.g. "crop-protection.jpg" → "crop protection". */
export function mediaTitleFromFileName(fileName: string): string {
  const base = String(fileName || '')
    .split(/[/\\]/)
    .pop() || '';
  return base
    .replace(/\.[^.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** True when the name is a generic multer/storage fallback like "upload.jpg". */
export function isGenericUploadName(fileName: string): boolean {
  const base = String(fileName || '')
    .split(/[/\\]/)
    .pop()
    ?.trim()
    .toLowerCase();
  if (!base) return true;
  return /^upload(\.[a-z0-9]+)?$/i.test(base) || base === 'blob' || base === 'image' || base === 'video';
}

/**
 * Prefer the browser File.name over a generic server "upload.*" fallback.
 */
export function preferRealFileName(
  clientFileName: string,
  serverFileName?: string | null
): string {
  const client = String(clientFileName || '').trim();
  const server = String(serverFileName || '').trim();
  if (client && !isGenericUploadName(client)) return client;
  if (server && !isGenericUploadName(server)) return server;
  return client || server || '';
}

/**
 * Hero/image footer label: prefer saved image caption / file name.
 * Never falls back to the article title. Keeps real names even if they
 * happen to match the title (e.g. photo named after the headline).
 */
export function resolveImageCaption(
  imageCaption: string | undefined | null,
  _articleTitle?: string | null,
  fileName?: string | null
): string {
  const caption = String(imageCaption || '').trim();
  if (caption && !isGenericUploadName(caption)) {
    return caption;
  }
  const fromFile = mediaTitleFromFileName(String(fileName || ''));
  if (fromFile && !isGenericUploadName(fromFile)) {
    return fromFile;
  }
  return '';
}
