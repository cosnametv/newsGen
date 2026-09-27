import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { SHELL_DARK_BG } from '../config/site';
import {
  ADSTERRA,
  bannerSrc,
  type AdsterraBannerId,
} from '../config/ads';

const NATIVE_DESKTOP_H = 270;
const TILE_W = 190;
const TILE_GAP = 10;
const TILE_COUNT = 4;
const TILE_IMG_H = 150;
const TILE_H = 230;
const TRACK_W = TILE_COUNT * TILE_W + (TILE_COUNT - 1) * TILE_GAP;
const TILE_STEP = TILE_W + TILE_GAP;
const AUTO_MS = 3500;

function useIsDesktop() {
  const [desktop, setDesktop] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(min-width: 768px)').matches
      : false
  );

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const onChange = () => setDesktop(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return desktop;
}

function nativeSrcDoc(phone: boolean) {
  const { src, containerId } = ADSTERRA.native;
  const layout = phone
    ? `
  html,body{margin:0;padding:8px 0;width:${TRACK_W}px;min-width:${TRACK_W}px;background:transparent;overflow:visible}
  #${containerId}{
    display:flex !important;
    flex-direction:row !important;
    flex-wrap:nowrap !important;
    align-items:stretch !important;
    gap:${TILE_GAP}px !important;
    width:max-content !important;
    max-width:none !important;
    overflow:visible !important;
  }
  #${containerId} > div{
    display:flex !important;
    flex-direction:row !important;
    flex-wrap:nowrap !important;
    gap:${TILE_GAP}px !important;
    width:max-content !important;
    max-width:none !important;
  }
  #${containerId} > div > *,
  #${containerId} > a,
  #${containerId} > div > a,
  #${containerId} td{
    flex:0 0 ${TILE_W}px !important;
    width:${TILE_W}px !important;
    min-width:${TILE_W}px !important;
    max-width:${TILE_W}px !important;
    box-sizing:border-box !important;
    overflow:visible !important;
  }
  #${containerId} img,
  #${containerId} video,
  #${containerId} picture{
    width:100% !important;
    max-width:100% !important;
    height:${TILE_IMG_H}px !important;
    object-fit:contain !important;
    object-position:center !important;
    background:#f5f5f5;
  }
  #${containerId} table{display:flex !important;width:max-content !important}
  #${containerId} tr{display:flex !important}
`
    : `
  html,body{margin:0;padding:0;width:100%;background:transparent;overflow:visible}
  #${containerId}{width:100% !important;max-width:100% !important}
`;

  return `<!doctype html>
<html><head>
<meta charset="utf-8">
<style>${layout}</style>
</head>
<body>
<script async data-cfasync="false" src="${src}"></script>
<div id="${containerId}"></div>
<script>
  function report() {
    var h = Math.max(
      document.body ? document.body.scrollHeight : 0,
      document.documentElement ? document.documentElement.scrollHeight : 0
    );
    if (h > 0) parent.postMessage({ source: 'adsterra-native', height: h }, '*');
  }
  window.addEventListener('load', report);
  setInterval(report, 700);
  new MutationObserver(report).observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true
  });
</script>
</body></html>`;
}

/** Native 4-tile row on PC; small uncropped auto-slider on phones. */
export function AdsterraNative({ className = '' }: { className?: string }) {
  const isDesktop = useIsDesktop();
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(isDesktop ? NATIVE_DESKTOP_H : TILE_H);
  const srcDoc = nativeSrcDoc(!isDesktop);

  useEffect(() => {
    setHeight(isDesktop ? NATIVE_DESKTOP_H : TILE_H);
  }, [isDesktop]);

  useEffect(() => {
    const onMsg = (event: MessageEvent) => {
      if (event.source !== iframeRef.current?.contentWindow) return;
      if (event.data?.source !== 'adsterra-native') return;
      const next = Number(event.data.height);
      if (!Number.isFinite(next) || next < 80) return;
      const cap = isDesktop ? 320 : 280;
      setHeight(Math.min(Math.max(Math.round(next), 120), cap));
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [isDesktop]);

  useEffect(() => {
    if (isDesktop) return;
    const el = scrollerRef.current;
    if (!el) return;
    const tick = () => {
      if (el.clientWidth < 8) return;
      const max = el.scrollWidth - el.clientWidth;
      if (max <= 8) return;
      const next = el.scrollLeft + TILE_STEP;
      el.scrollTo({
        left: next >= max - 8 ? 0 : next,
        behavior: 'smooth',
      });
    };
    const id = window.setInterval(tick, AUTO_MS);
    return () => window.clearInterval(id);
  }, [isDesktop]);

  return (
    <aside
      className={`ad-native w-full max-w-full ${className}`}
      aria-label="Advertisement"
    >
      {isDesktop ? (
        <iframe
          ref={iframeRef}
          title="Advertisement"
          srcDoc={srcDoc}
          width="100%"
          height={height}
          className="ad-native-frame border-0 block w-full max-w-full"
          sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-same-origin"
          scrolling="no"
        />
      ) : (
        <div
          ref={scrollerRef}
          className="ad-native-slider"
        >
          <iframe
            ref={iframeRef}
            title="Advertisement"
            srcDoc={srcDoc}
            width={TRACK_W}
            height={height}
            className="ad-native-frame border-0 block max-w-none"
            style={{ width: TRACK_W, minWidth: TRACK_W, height }}
            sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-same-origin"
            scrolling="no"
          />
        </div>
      )}
    </aside>
  );
}

/** Adsterra iframe banner (160×300 rail or 728×90 leaderboard). */
export function AdsterraBanner({
  unit = 'skyscraper',
  className = '',
}: {
  unit?: AdsterraBannerId;
  className?: string;
}) {
  const { key, width, height } = ADSTERRA.banners[unit];
  const src = bannerSrc(key);
  const srcDoc = `<!doctype html>
<html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;overflow:hidden;background:transparent}</style></head>
<body>
<script>atOptions = { key: '${key}', format: 'iframe', height: ${height}, width: ${width}, params: {} };</script>
<script src="${src}"></script>
</body></html>`;

  return (
    <aside
      className={`flex flex-col items-center shrink-0 ${className}`}
      style={{ width }}
      aria-label="Advertisement"
    >
      <iframe
        title="Advertisement"
        srcDoc={srcDoc}
        width={width}
        height={height}
        className="border border-neutral-200 bg-neutral-50 rounded-md"
        sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-same-origin"
        scrolling="no"
      />
    </aside>
  );
}

/** Right-rail 160×300. */
export function AdsterraRail({ className = '' }: { className?: string }) {
  return (
    <div className={`flex justify-center ${className}`}>
      <AdsterraBanner unit="skyscraper" />
    </div>
  );
}

/** Centered 728×90 leaderboard — scales to full width on phones. */
export function AdsterraStrip({ className = '' }: { className?: string }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const { width, height } = ADSTERRA.banners.leaderboard;
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const fit = () => {
      const available = box.clientWidth;
      if (available < 8) return;
      setScale(Math.min(1, available / width));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(box);
    return () => ro.disconnect();
  }, [width]);

  return (
    <div
      ref={boxRef}
      className={`w-full max-w-[728px] mx-auto overflow-hidden ${className}`}
      style={{ height: Math.ceil((height + 2) * scale) }}
    >
      <div
        style={{
          width,
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
        }}
      >
        <AdsterraBanner unit="leaderboard" />
      </div>
    </div>
  );
}

/** Sticky 728×90 at the bottom — close hides it until the user comes back. */
export function AdsterraStickyFooter() {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const showAgain = () => {
      if (document.visibilityState === 'visible') setHidden(false);
    };
    document.addEventListener('visibilitychange', showAgain);
    window.addEventListener('pageshow', showAgain);
    window.addEventListener('popstate', showAgain);
    const push = history.pushState.bind(history);
    const replace = history.replaceState.bind(history);
    history.pushState = (...args) => {
      push(...args);
      setHidden(false);
    };
    history.replaceState = (...args) => {
      replace(...args);
      setHidden(false);
    };
    return () => {
      document.removeEventListener('visibilitychange', showAgain);
      window.removeEventListener('pageshow', showAgain);
      window.removeEventListener('popstate', showAgain);
      history.pushState = push;
      history.replaceState = replace;
    };
  }, []);

  const dismiss = () => setHidden(true);

  if (hidden) return null;

  return (
    <>
      <div
        className={`h-[4.25rem] sm:h-[6.75rem] ${SHELL_DARK_BG}`}
        aria-hidden
      />
      <div className="fixed bottom-0 inset-x-0 z-40 bg-white border-t border-neutral-200 pb-[env(safe-area-inset-bottom)] shadow-[0_-6px_24px_rgba(0,0,0,0.12)]">
        <button
          type="button"
          onClick={dismiss}
          aria-label="Close advertisement"
          className="absolute right-1.5 top-1.5 z-10 flex h-7 w-7 items-center justify-center rounded-full bg-neutral-800 text-white hover:bg-neutral-700 shadow-sm"
        >
          <X className="h-3.5 w-3.5" strokeWidth={2.5} />
        </button>
        <div className="px-1.5 py-1 sm:px-10 sm:py-2">
          <AdsterraStrip />
        </div>
      </div>
    </>
  );
}
