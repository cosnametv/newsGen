import React from 'react';

interface ArticleMediaProps {
  imageUrl?: string;
  videoUrl?: string;
  alt: string;
  className?: string;
  imgClassName?: string;
  videoClassName?: string;
  controls?: boolean;
  autoPlay?: boolean;
  muted?: boolean;
}

/** Renders article hero media: video when present, otherwise image. */
export const ArticleMedia: React.FC<ArticleMediaProps> = ({
  imageUrl,
  videoUrl,
  alt,
  className = '',
  imgClassName = 'w-full h-full object-cover',
  videoClassName = 'w-full h-full object-cover',
  controls = false,
  autoPlay = false,
  muted = true,
}) => {
  if (videoUrl) {
    return (
      <div className={className}>
        <video
          src={videoUrl}
          poster={imageUrl || undefined}
          className={videoClassName}
          controls={controls}
          autoPlay={autoPlay}
          muted={muted}
          loop={autoPlay}
          playsInline
          onClick={(e) => {
            if (controls) e.stopPropagation();
          }}
        />
      </div>
    );
  }

  if (imageUrl) {
    return (
      <div className={className}>
        <img
          src={imageUrl}
          alt={alt}
          referrerPolicy="no-referrer"
          className={imgClassName}
        />
      </div>
    );
  }

  return (
    <div className={`bg-neutral-200 flex items-center justify-center ${className}`}>
      <span className="text-xs text-neutral-500 font-medium">No media</span>
    </div>
  );
};
