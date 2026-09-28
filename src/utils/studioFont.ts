import overlayFontUrl from '../assets/fonts/archivo-black-latin.woff2';

/** Bundled face so studio text looks the same on every phone and computer. */
export const STUDIO_FONT = 'GenZ Overlay';

let ready = false;
let loading: Promise<void> | null = null;

export function ensureStudioFont(): Promise<void> {
  if (ready) return Promise.resolve();
  if (loading) return loading;
  loading = (async () => {
    if (typeof FontFace === 'undefined' || !document.fonts) return;
    const face = new FontFace(STUDIO_FONT, `url(${overlayFontUrl})`, {
      weight: '400',
      style: 'normal',
      display: 'block',
    });
    await face.load();
    document.fonts.add(face);
    ready = true;
  })().catch(() => {
    loading = null;
  });
  return loading;
}

export function studioFont(size: number): string {
  const family = ready ? `"${STUDIO_FONT}"` : `"${STUDIO_FONT}", Arial, sans-serif`;
  return `400 ${size}px ${family}`;
}
