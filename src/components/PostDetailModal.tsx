import React from 'react';
import {
  Bookmark,
  CheckCircle2,
  Clock,
  Code2,
  Eye,
  MessageSquare,
  ThumbsUp,
  User,
  X,
} from 'lucide-react';
import { PostItem, TagName } from '../types/platform';
import { formatNumber } from '../utils/engine';

interface PostDetailModalProps {
  post: PostItem | null;
  allPosts: PostItem[];
  isBookmarked: boolean;
  onClose: () => void;
  onToggleBookmark: (postId: number) => void;
  onUpvote: (postId: number) => void;
  onSelectRelatedPost: (post: PostItem) => void;
  onSelectTagAndClose: (tag: TagName) => void;
}

export const PostDetailModal: React.FC<PostDetailModalProps> = ({
  post,
  allPosts,
  isBookmarked,
  onClose,
  onToggleBookmark,
  onUpvote,
  onSelectRelatedPost,
  onSelectTagAndClose,
}) => {
  if (!post) {
    return null;
  }

  const relatedPosts = allPosts
    .filter(
      (item) =>
        item.id !== post.id &&
        (item.category === post.category ||
          item.tags.some((t) => post.tags.includes(t)))
    )
    .slice(0, 3);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/75 backdrop-blur-xs"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-3xl w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Top Metadata Bar & Close */}
        <div className="flex items-center justify-between gap-4 p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 shrink-0 bg-white dark:bg-slate-900">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-indigo-600 dark:text-indigo-400">
              {post.categoryLabel}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{post.publishedDate}</span>
            <span aria-hidden="true">·</span>
            <span className="flex items-center gap-1 tabular-nums">
              <Clock className="w-3.5 h-3.5" />
              <span>{post.readingTimeMinutes} min read</span>
            </span>
            <span aria-hidden="true">·</span>
            <span className="flex items-center gap-1 tabular-nums">
              <Eye className="w-3.5 h-3.5" />
              <span>{formatNumber(post.views)} views</span>
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onToggleBookmark(post.id)}
              className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                isBookmarked
                  ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-300'
                  : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
              }`}
            >
              <Bookmark
                className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-current' : ''}`}
              />
              <span className="hidden sm:inline">
                {isBookmarked ? 'Saved' : 'Save Bookmark'}
              </span>
              <span className="sm:hidden">
                {isBookmarked ? 'Saved' : 'Save'}
              </span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close entry detail view"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Reader Body */}
        <div className="p-4 sm:p-7 overflow-y-auto flex-1 space-y-6">
          <h2
            id="detail-modal-title"
            className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white leading-snug"
          >
            {post.title}
          </h2>

          {/* Author & Classified / Product Highlights */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-indigo-600 text-white font-bold text-sm flex items-center justify-center shrink-0 shadow-xs">
                <User className="w-5 h-5 text-white" />
              </div>
              <div>
                <div className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <span>{post.author.name}</span>
                  {post.author.verified && (
                    <CheckCircle2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  )}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {post.author.role} — {post.author.company}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onUpvote(post.id)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors tabular-nums cursor-pointer"
              >
                <ThumbsUp className="w-3.5 h-3.5" />
                <span>Upvote ({formatNumber(post.upvotes)})</span>
              </button>
              <div className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                <MessageSquare className="w-3.5 h-3.5" />
                <span>{formatNumber(post.commentsCount)} comments</span>
              </div>
            </div>
          </div>

          {/* Classified / Product Metadata Banner */}
          {(post.projectBudget || post.productVersion) && (
            <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 flex flex-wrap items-center justify-between gap-3 text-xs">
              {post.projectBudget && (
                <div>
                  <span className="text-slate-500 dark:text-slate-400">
                    Proposed Budget / Compensation:{' '}
                  </span>
                  <strong className="text-slate-900 dark:text-white font-bold">
                    {post.projectBudget}
                  </strong>
                </div>
              )}
              {post.collaborationType && (
                <div>
                  <span className="text-slate-500 dark:text-slate-400">
                    Engagement Model:{' '}
                  </span>
                  <strong className="text-slate-900 dark:text-white font-bold">
                    {post.collaborationType}
                  </strong>
                </div>
              )}
              {post.productVersion && (
                <div>
                  <span className="text-slate-500 dark:text-slate-400">
                    Stable Release:{' '}
                  </span>
                  <code className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                    {post.productVersion}
                  </code>
                </div>
              )}
            </div>
          )}

          {/* Full Article / Listing Body */}
          <div className="space-y-4 text-sm sm:text-base text-slate-700 dark:text-slate-200 leading-7">
            <p className="font-semibold text-slate-900 dark:text-white bg-slate-100/70 dark:bg-slate-800/50 p-4 rounded-xl">
              {post.excerpt}
            </p>

            {post.content.map((paragraph, index) => (
              <p key={index} className="leading-7">
                {paragraph}
              </p>
            ))}
          </div>

          {/* Code / Architecture Block if present */}
          {post.codeSnippet && (
            <div className="rounded-xl overflow-hidden border border-slate-800 bg-slate-950 text-slate-100">
              <div className="px-4 py-2 bg-slate-900 border-b border-slate-800 flex items-center justify-between text-xs font-mono text-slate-400">
                <span className="flex items-center gap-2">
                  <Code2 className="w-4 h-4 text-indigo-400" />
                  <span>{post.codeSnippet.title}</span>
                </span>
                <span className="uppercase text-[10px] text-slate-500">
                  {post.codeSnippet.language}
                </span>
              </div>
              <pre className="p-4 text-xs font-mono leading-relaxed overflow-x-auto text-emerald-300">
                <code>{post.codeSnippet.code}</code>
              </pre>
            </div>
          )}

          {/* Tags */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Quick filter by topic tag:
            </span>
            <div className="flex flex-wrap gap-1.5">
              {post.tags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => onSelectTagAndClose(tag)}
                  className="px-2.5 py-1 rounded-md text-xs font-mono bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-indigo-600 hover:text-white transition-colors cursor-pointer"
                >
                  #{tag}
                </button>
              ))}
            </div>
          </div>

          {/* Related Items */}
          {relatedPosts.length > 0 && (
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Related Engineering Entries
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {relatedPosts.map((rel) => (
                  <button
                    key={rel.id}
                    type="button"
                    onClick={() => onSelectRelatedPost(rel)}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-indigo-500 dark:hover:border-indigo-500 text-left transition-colors flex flex-col justify-between gap-2 bg-slate-50/50 dark:bg-slate-950/50 cursor-pointer"
                  >
                    <div className="text-xs font-bold text-slate-800 dark:text-slate-200 line-clamp-2 leading-relaxed">
                      {rel.title}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {rel.author.name} · {formatNumber(rel.views)} views
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
