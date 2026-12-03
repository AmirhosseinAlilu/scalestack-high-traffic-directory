import React, { useState } from 'react';
import { ArrowUpRight, Search, X } from 'lucide-react';
import { PostItem } from '../types/platform';
import { formatNumber } from '../utils/engine';

interface QuickSearchModalProps {
  isOpen: boolean;
  posts: PostItem[];
  onClose: () => void;
  onSelectPost: (post: PostItem) => void;
  onApplySearchQuery: (query: string) => void;
}

export const QuickSearchModal: React.FC<QuickSearchModalProps> = ({
  isOpen,
  posts,
  onClose,
  onSelectPost,
  onApplySearchQuery,
}) => {
  const [query, setQuery] = useState('');

  if (!isOpen) {
    return null;
  }

  const trimmed = query.trim().toLowerCase();
  const quickResults =
    trimmed.length === 0
      ? posts.slice(0, 5)
      : posts
          .filter((p) =>
            [p.title, p.excerpt, p.author.name, p.categoryLabel, ...p.tags]
              .join(' ')
              .toLowerCase()
              .includes(trimmed)
          )
          .slice(0, 6);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Command palette quick search"
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 p-4 bg-slate-950/70 backdrop-blur-xs"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-xl w-full shadow-2xl overflow-hidden">
        <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-3">
          <Search className="w-4 h-4 text-indigo-500 shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && query.trim()) {
                onApplySearchQuery(query.trim());
                onClose();
              }
              if (e.key === 'Escape') {
                onClose();
              }
            }}
            placeholder="Quick search articles, code, tags, or roles (Enter to filter feed)..."
            className="w-full text-sm bg-transparent text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick search"
            className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
          {quickResults.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              No entries matched &ldquo;{query}&rdquo;.
            </div>
          ) : (
            quickResults.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectPost(item);
                  onClose();
                }}
                className="w-full py-2.5 px-2 hover:bg-slate-50 dark:hover:bg-slate-800/60 flex items-center justify-between gap-3 text-left transition-colors rounded-lg cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                    {item.title}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                    {item.categoryLabel} · {item.author.name} ·{' '}
                    {formatNumber(item.views)} views
                  </div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
