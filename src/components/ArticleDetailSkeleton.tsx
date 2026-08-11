import React from 'react';

const Bone = ({ className = '' }: { className?: string }) => (
  <div className={`animate-pulse rounded-md bg-neutral-200/90 ${className}`} />
);

/** Placeholder that mirrors ArticleDetail layout while a deep-linked story resolves. */
export const ArticleDetailSkeleton: React.FC = () => {
  return (
    <div className="max-w-4xl mx-auto px-4 py-6" aria-busy="true" aria-label="Loading article">
      <div className="flex items-center gap-3 mb-6 pb-4 border-b border-neutral-200">
        <Bone className="h-4 w-4 rounded-full" />
        <Bone className="h-4 w-28" />
      </div>

      <div className="space-y-6">
        <div className="space-y-4">
          <Bone className="h-8 sm:h-10 w-full max-w-3xl" />
          <Bone className="h-8 sm:h-10 w-4/5 max-w-2xl" />
          <div className="border-l-[4px] border-neutral-200 bg-neutral-50 p-4 sm:p-5 rounded-r-xl space-y-2">
            <Bone className="h-3.5 w-full" />
            <Bone className="h-3.5 w-11/12" />
            <Bone className="h-3.5 w-3/4" />
          </div>
          <Bone className="h-3.5 w-56" />
        </div>

        <div className="rounded-2xl overflow-hidden border border-neutral-200 bg-neutral-100">
          <Bone className="h-56 sm:h-80 w-full rounded-none" />
          <div className="p-3 bg-neutral-50 border-t border-neutral-200 flex justify-center">
            <Bone className="h-3 w-32" />
          </div>
        </div>

        <div className="space-y-3 pt-2">
          <Bone className="h-3.5 w-full" />
          <Bone className="h-3.5 w-full" />
          <Bone className="h-3.5 w-5/6" />
          <Bone className="h-3.5 w-full" />
          <Bone className="h-3.5 w-4/5" />
          <Bone className="h-3.5 w-full" />
          <Bone className="h-3.5 w-2/3" />
        </div>

        <div className="pt-6 border-t border-neutral-200 flex flex-wrap gap-2">
          <Bone className="h-6 w-16 rounded-full" />
          <Bone className="h-6 w-20 rounded-full" />
          <Bone className="h-6 w-14 rounded-full" />
        </div>
      </div>
    </div>
  );
};
