import React, { useEffect, useRef, useState } from 'react';
import {
  ADSTERRA,
  bannerSrc,
  type AdsterraBannerId,
} from '../config/ads';

const NATIVE_TRACK_W = 1280;
const NATIVE_TRACK_H = 270;
const NATIVE_COUNT = 4;
const NATIVE_STEP = NATIVE_TRACK_W / NATIVE_COUNT;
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

function AdLabel() {
  return (
    <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1.5 text-center">
      Advertisement
    </p>
  );
}

function nativeSrcDoc(widthPx?: number) {
  const { src, containerId } = ADSTERRA.native;
  const w = widthPx ? `${widthPx}px` : '100%';
  return `<!doctype html>
<html><head>
<meta charset="utf-8">
<style>
  html,body{margin:0;padding:0;width:${w};min-width:${w};height:${NATIVE_TRACK_H}px;background:transparent;overflow:hidden}
  #${containerId}{width:${w} !important;min-width:${w} !important;max-width:${w} !important}
</style>
</head>
<body>
<script async data-cfasync="false" src="${src}"></script>
<div id="${containerId}"></div>
</body></html>`;
}

/** Native 4-tile unit. Full row on PC; one full-width tile at a time on phones. */
export function AdsterraNative({ className = '' }: { className?: string }) {
  const isDesktop = useIsDesktop();
  const boxRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const srcDoc = nativeSrcDoc(isDesktop ? undefined : NATIVE_TRACK_W);

  useEffect(() => {
    const box = boxRef.current;
    if (!box || isDesktop) {
      setScale(1);
      return;
    }
    const fit = () => {
      const available = box.clientWidth;
      if (available < 8) return;
      setScale(available / NATIVE_STEP);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(box);
    return () => ro.disconnect();
  }, [isDesktop]);

  useEffect(() => {
    if (isDesktop) return;
    const el = scrollerRef.current;
    if (!el) return;
    const step = NATIVE_STEP * scale;
    const tick = () => {
      if (el.clientWidth < 8) return;
      const max = el.scrollWidth - el.clientWidth;
      if (max <= 8) return;
      const next = el.scrollLeft + step;
      el.scrollTo({
        left: next >= max - 8 ? 0 : next,
        behavior: 'smooth',
      });
    };
    const id = window.setInterval(tick, AUTO_MS);
    return () => window.clearInterval(id);
  }, [isDesktop, scale]);

  const visualW = NATIVE_TRACK_W * scale;
  const visualH = NATIVE_TRACK_H * scale;

  return (
    <aside
      className={`ad-native w-full ${className}`}
      aria-label="Advertisement"
    >
      <AdLabel />
      {isDesktop ? (
        <iframe
          title="Advertisement"
          srcDoc={srcDoc}
          width="100%"
          height={NATIVE_TRACK_H}
          className="ad-native-frame border-0 block w-full"
          sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-same-origin"
          scrolling="no"
        />
      ) : (
        <div ref={boxRef} className="w-full overflow-hidden">
          <div
            ref={scrollerRef}
            className="ad-native-slider overflow-x-auto overflow-y-hidden"
            style={{ height: visualH }}
          >
            <div style={{ width: visualW, height: visualH }}>
              <div
                style={{
                  width: NATIVE_TRACK_W,
                  height: NATIVE_TRACK_H,
                  transform: `scale(${scale})`,
                  transformOrigin: 'top left',
                }}
              >
                <iframe
                  title="Advertisement"
                  srcDoc={srcDoc}
                  width={NATIVE_TRACK_W}
                  height={NATIVE_TRACK_H}
                  className="ad-native-frame border-0 block max-w-none"
                  style={{
                    width: NATIVE_TRACK_W,
                    minWidth: NATIVE_TRACK_W,
                    height: NATIVE_TRACK_H,
                  }}
                  sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-same-origin"
                  scrolling="no"
                />
              </div>
            </div>
          </div>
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
      <AdLabel />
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
  const labelH = 24;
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
      style={{ height: Math.ceil((height + labelH) * scale) }}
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
