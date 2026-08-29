import React, { useEffect, useRef, useState } from 'react';
import { Play } from 'lucide-react';

interface ArticleMediaProps {
  imageUrl?: string;
  videoUrl?: string;
  alt: string;
  className?: string;
  imgClassName?: string;
  videoClassName?: string;
  /**
   * thumbnail: never fetch the mp4 (cards, hero, related).
   * player: show the poster until play, then load the file.
   */
  playback?: 'thumbnail' | 'player';
  /** cover crops to the box (listings). contain shows the full frame. rail is a portrait column. */
  fit?: 'cover' | 'contain' | 'rail';
  controls?: boolean;
  muted?: boolean;
  loading?: 'lazy' | 'eager';
  fetchPriority?: 'high' | 'low' | 'auto';
}

function PlayMark({ large = false }: { large?: boolean }) {
  return (
    <span className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
      <span
        className={`flex items-center justify-center rounded-full bg-black/70 text-white shadow-md ${
          large ? 'h-14 w-14' : 'h-10 w-10'
        }`}
      >
        <Play className={`${large ? 'h-6 w-6' : 'h-4 w-4'} fill-current ml-0.5`} />
      </span>
    </span>
  );
}

function Still({
  imageUrl,
  alt,
  imgClassName,
  loading = 'lazy',
  fetchPriority,
}: {
  imageUrl?: string;
  alt: string;
  imgClassName: string;
  loading?: 'lazy' | 'eager';
  fetchPriority?: 'high' | 'low' | 'auto';
}) {
  if (imageUrl) {
    return (
      <img
        src={imageUrl}
        alt={alt}
        loading={loading}
        decoding="async"
        fetchPriority={fetchPriority}
        referrerPolicy="no-referrer"
        className={imgClassName}
      />
    );
  }
  return <div className="h-full w-full min-h-[8rem] bg-neutral-900" />;
}

const CONTAIN_STILL =
  'mx-auto block h-auto w-auto max-w-full max-h-[min(80vh,720px)]';
const CONTAIN_VIDEO =
  'mx-auto block h-auto w-auto max-w-full max-h-[min(80vh,720px)]';
const RAIL_STILL =
  'mx-auto block h-auto w-auto max-w-full max-h-[min(52vh,26rem)] md:max-h-[min(72vh,640px)]';
const RAIL_VIDEO =
  'mx-auto block h-auto w-auto max-w-full max-h-[min(52vh,26rem)] md:max-h-[min(72vh,640px)]';

/** Article media: posters on listings, mp4 only after play on the story page. */
export const ArticleMedia: React.FC<ArticleMediaProps> = ({
  imageUrl,
  videoUrl,
  alt,
  className = '',
  imgClassName = 'w-full h-full object-cover',
  videoClassName = 'w-full h-full object-cover',
  playback = 'thumbnail',
  fit = 'cover',
  controls = false,
  muted = false,
  loading = 'lazy',
  fetchPriority,
}) => {
  const [started, setStarted] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hasVideo = Boolean(videoUrl);
  const contain = fit === 'contain' || fit === 'rail';
  const wrapClass = contain
    ? `relative w-fit max-w-full mx-auto ${className}`
    : `relative ${className}`;
  const stillClass =
    fit === 'rail' ? RAIL_STILL : fit === 'contain' ? CONTAIN_STILL : imgClassName;
  const playClass =
    fit === 'rail' ? RAIL_VIDEO : fit === 'contain' ? CONTAIN_VIDEO : videoClassName;

  useEffect(() => {
    setStarted(false);
  }, [videoUrl]);

  useEffect(() => {
    if (!started) return;
    const el = videoRef.current;
    if (!el) return;
    void el.play().catch(() => {});
  }, [started]);

  if (hasVideo && playback === 'player' && started && videoUrl) {
    return (
      <div className={wrapClass}>
        <video
          ref={videoRef}
          src={videoUrl}
          poster={imageUrl || undefined}
          className={playClass}
          controls={controls}
          muted={muted}
          playsInline
          preload="auto"
          onClick={(e) => {
            if (controls) e.stopPropagation();
          }}
        />
      </div>
    );
  }

  if (hasVideo && playback === 'player') {
    return (
      <div className={wrapClass}>
        <Still
          imageUrl={imageUrl}
          alt={alt}
          imgClassName={stillClass}
          loading={loading}
          fetchPriority={fetchPriority}
        />
        <button
          type="button"
          aria-label="Play video"
          className="absolute inset-0 z-20 cursor-pointer"
          onClick={(e) => {
            e.stopPropagation();
            setStarted(true);
          }}
        >
          <PlayMark large />
        </button>
      </div>
    );
  }

  if (imageUrl || hasVideo) {
    return (
      <div className={wrapClass}>
        <Still
          imageUrl={imageUrl}
          alt={alt}
          imgClassName={stillClass}
          loading={loading}
          fetchPriority={fetchPriority}
        />
        {hasVideo ? <PlayMark /> : null}
      </div>
    );
  }

  return (
    <div className={`bg-neutral-200 flex items-center justify-center ${className}`}>
      <span className="text-xs text-neutral-500 font-medium">No media</span>
    </div>
  );
};
