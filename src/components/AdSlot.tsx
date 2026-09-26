import React, { useEffect, useRef, useState } from 'react';
import {
  ADSTERRA,
  bannerSrc,
  type AdsterraBannerId,
} from '../config/ads';

const NATIVE_TILE = 220;
const NATIVE_GAP = 12;
const NATIVE_COUNT = 4;
const NATIVE_TRACK =
  NATIVE_COUNT * NATIVE_TILE + (NATIVE_COUNT - 1) * NATIVE_GAP;
const NATIVE_STEP = NATIVE_TILE + NATIVE_GAP;
const NATIVE_HEIGHT = 240;
const AUTO_MS = 3500;

function AdLabel() {
  return (
    <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1.5 text-center">
      Advertisement
    </p>
  );
}

function nativeSrcDoc() {
  const { src, containerId } = ADSTERRA.native;
  return `<!doctype html>
<html><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  html,body{margin:0;padding:0;width:100%;background:transparent;overflow:hidden}
  #${containerId}{width:100% !important}
</style>
</head>
<body>
<script async data-cfasync="false" src="${src}"></script>
<div id="${containerId}"></div>
</body></html>`;
}

/** Native 4-tile unit. Full row on PC; auto-advancing strip on phones. */
export function AdsterraNative({ className = '' }: { className?: string }) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const srcDoc = nativeSrcDoc();

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const tick = () => {
      if (el.clientWidth < 8) return;
      const max = el.scrollWidth - el.clientWidth;
      if (max <= 8) return;
      const next = el.scrollLeft + NATIVE_STEP;
      el.scrollTo({
        left: next >= max - 8 ? 0 : next,
        behavior: 'smooth',
      });
    };
    const id = window.setInterval(tick, AUTO_MS);
    return () => window.clearInterval(id);
  }, []);

  return (
    <aside
      className={`ad-native w-full ${className}`}
      aria-label="Advertisement"
    >
      <AdLabel />
      <div
        ref={scrollerRef}
        className="ad-native-slider overflow-x-auto overflow-y-hidden md:overflow-visible"
      >
        <iframe
          title="Advertisement"
          srcDoc={srcDoc}
          width={NATIVE_TRACK}
          height={NATIVE_HEIGHT}
          className="ad-native-frame border-0 block max-w-none"
          sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-same-origin"
          scrolling="no"
        />
      </div>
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
