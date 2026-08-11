import React from 'react';

const Bone = ({ className = '' }: { className?: string }) => (
  <div className={`animate-pulse rounded-md bg-neutral-200/90 ${className}`} />
);

/** Home feed placeholder while live articles load (no demo content). */
export const HomeFeedSkeleton: React.FC = () => {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading news">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6">
        <div className="lg:col-span-8 min-w-0 space-y-3">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5">
            <div className="lg:col-span-7">
              <Bone className="w-full aspect-[16/10] sm:aspect-[5/4] rounded-xl" />
            </div>
            <div className="lg:col-span-5 space-y-3 py-1">
              <div className="flex justify-between gap-3">
                <Bone className="h-3 w-20" />
                <Bone className="h-3 w-16" />
              </div>
              <Bone className="h-8 w-full" />
              <Bone className="h-8 w-5/6" />
              <Bone className="h-8 w-4/5" />
              <Bone className="h-3.5 w-full" />
              <Bone className="h-3.5 w-11/12" />
              <Bone className="h-3.5 w-3/4" />
              <div className="pt-3 border-t border-neutral-200 flex justify-end">
                <Bone className="h-3 w-24" />
              </div>
            </div>
          </div>
        </div>
        <div className="lg:col-span-4 lg:border-l lg:border-neutral-200 lg:pl-6 space-y-4">
          <Bone className="h-6 w-36" />
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="space-y-2 py-2 border-b border-dotted border-neutral-200">
              <Bone className="h-4 w-full" />
              <Bone className="h-4 w-4/5" />
              <Bone className="h-3 w-20" />
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-3 pt-2">
        <div className="flex items-center justify-between pb-2 border-b-2 border-neutral-200">
          <Bone className="h-5 w-28" />
          <Bone className="h-3 w-14" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="space-y-3">
              <Bone className="w-full aspect-[16/10] rounded-2xl" />
              <Bone className="h-3 w-16" />
              <Bone className="h-4 w-full" />
              <Bone className="h-4 w-5/6" />
              <Bone className="h-3 w-24" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
