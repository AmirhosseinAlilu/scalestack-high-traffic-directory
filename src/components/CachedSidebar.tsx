import React from 'react';
import {
  ChevronRight,
  Database,
  Flame,
  FolderTree,
  Layers,
} from 'lucide-react';
import { CATEGORY_TREE } from '../data/mockPosts';
import { CategorySlug, PostItem } from '../types/platform';
import { formatNumber } from '../utils/engine';

interface CachedSidebarProps {
  posts: PostItem[];
  activeCategory: CategorySlug;
  onSelectCategory: (category: CategorySlug) => void;
  onSelectPost: (post: PostItem) => void;
  cacheVersion: number;
}

export const CachedSidebar: React.FC<CachedSidebarProps> = ({
  posts,
  activeCategory,
  onSelectCategory,
  onSelectPost,
  cacheVersion,
}) => {
  const trendingPosts = [...posts]
    .sort((a, b) => b.views - a.views)
    .slice(0, 5);

  const totalViews = posts.reduce((acc, p) => acc + p.views, 0);

  return (
    <aside
      aria-label="Server-cached sidebar widgets"
      className="space-y-5"
    >
      {/* Widget 1: Trending Posts (Cached via Redis) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="space-y-1.5 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-amber-500" />
              <span>Trending This Week</span>
            </h2>
          </div>
          <div
            dir="ltr"
            className="inline-flex items-center gap-1.5 text-[11px] font-mono text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded border border-emerald-200/70 dark:border-emerald-800/60"
          >
            <Database className="w-3 h-3" />
            <span>Cached via Redis (Key: home:trending:v{cacheVersion})</span>
          </div>
        </div>

        <ol className="space-y-3.5">
          {trendingPosts.map((post, idx) => (
            <li
              key={post.id}
              className="group flex items-start gap-3 pb-3 last:pb-0 border-b last:border-b-0 border-slate-100 dark:border-slate-800/60"
            >
              <span className="text-xs font-mono font-bold text-slate-400 dark:text-slate-500 pt-0.5 tabular-nums">
                {String(idx + 1).padStart(2, '0')}.
              </span>
              <div className="space-y-1 flex-1 min-w-0">
                <button
                  type="button"
                  onClick={() => onSelectPost(post)}
                  className="text-xs font-semibold text-slate-800 dark:text-slate-200 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 text-left leading-relaxed line-clamp-2 transition-colors cursor-pointer"
                >
                  {post.title}
                </button>
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  <span>{post.author.name}</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatNumber(post.views)} views</span>
                </div>
              </div>
            </li>
          ))}
        </ol>
      </div>

      {/* Widget 2: Category Tree & Platform Stats (Cached via Redis) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="space-y-1.5 pb-3 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
            <FolderTree className="w-4 h-4 text-indigo-500" />
            <span>Category Tree &amp; Metrics</span>
          </h2>
          <div
            dir="ltr"
            className="inline-flex items-center gap-1.5 text-[11px] font-mono text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/40 px-2 py-0.5 rounded border border-indigo-200/70 dark:border-indigo-800/60"
          >
            <Layers className="w-3 h-3" />
            <span>Cached via Redis (Key: taxonomy:tree:v{cacheVersion})</span>
          </div>
        </div>

        {/* Category Tree List */}
        <div className="space-y-2">
          {CATEGORY_TREE.map((cat) => {
            const count = posts.filter((p) => p.category === cat.slug).length;
            const isSelected = activeCategory === cat.slug;

            return (
              <div
                key={cat.slug}
                className={`rounded-lg border p-2.5 transition-colors ${
                  isSelected
                    ? 'bg-indigo-50/70 dark:bg-indigo-950/40 border-indigo-200 dark:border-indigo-800'
                    : 'bg-slate-50/60 dark:bg-slate-950/50 border-slate-200/70 dark:border-slate-800/80'
                }`}
              >
                <button
                  type="button"
                  onClick={() =>
                    onSelectCategory(isSelected ? 'all' : cat.slug)
                  }
                  className="w-full flex items-center justify-between text-left cursor-pointer"
                >
                  <span
                    className={`text-xs font-bold flex items-center gap-1 ${
                      isSelected
                        ? 'text-indigo-700 dark:text-indigo-300'
                        : 'text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>{cat.name}</span>
                  </span>
                  <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                    {count} {count === 1 ? 'item' : 'items'}
                  </span>
                </button>

                <div className="mt-1.5 pl-4 flex flex-wrap gap-x-2 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                  {cat.subcategories.map((sub, idx) => (
                    <React.Fragment key={sub}>
                      <span>{sub}</span>
                      {idx < cat.subcategories.length - 1 && (
                        <span aria-hidden="true">·</span>
                      )}
                    </React.Fragment>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* Summary Aggregate Stat Footer */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 gap-2 text-center">
          <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Total Entries
            </div>
            <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
              {posts.length} records
            </div>
          </div>
          <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Total Views
            </div>
            <div className="text-sm font-bold text-indigo-600 dark:text-indigo-400 mt-0.5 tabular-nums">
              {formatNumber(totalViews)}
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
};
