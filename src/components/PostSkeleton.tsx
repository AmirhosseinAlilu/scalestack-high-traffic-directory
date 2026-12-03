import React from 'react';

export const PostSkeleton: React.FC<{ count?: number }> = ({ count = 4 }) => {
  return (
    <div
      data-testid="feed-skeleton-loader"
      aria-busy="true"
      aria-label="Loading directory entries from database"
      className="space-y-4"
    >
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4 animate-pulse"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="h-3.5 w-24 bg-slate-200 dark:bg-slate-800 rounded" />
              <div className="h-3.5 w-28 bg-slate-200 dark:bg-slate-800 rounded" />
              <div className="h-3.5 w-20 bg-slate-200 dark:bg-slate-800 rounded" />
            </div>
            <div className="h-6 w-6 bg-slate-200 dark:bg-slate-800 rounded" />
          </div>

          <div className="h-5 w-3/4 bg-slate-200 dark:bg-slate-800 rounded" />

          <div className="space-y-2">
            <div className="h-3.5 w-full bg-slate-100 dark:bg-slate-800/70 rounded" />
            <div className="h-3.5 w-5/6 bg-slate-100 dark:bg-slate-800/70 rounded" />
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-800" />
              <div className="space-y-1.5">
                <div className="h-3 w-24 bg-slate-200 dark:bg-slate-800 rounded" />
                <div className="h-2.5 w-32 bg-slate-100 dark:bg-slate-800/70 rounded" />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="h-4 w-14 bg-slate-200 dark:bg-slate-800 rounded" />
              <div className="h-4 w-14 bg-slate-200 dark:bg-slate-800 rounded" />
              <div className="h-4 w-20 bg-slate-200 dark:bg-slate-800 rounded" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};
