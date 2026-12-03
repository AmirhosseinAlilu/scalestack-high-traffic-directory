import React from 'react';
import {
  ArrowUpRight,
  Bookmark,
  Briefcase,
  CheckCircle2,
  Eye,
  FileText,
  MessageSquare,
  Package,
  ThumbsUp,
  User,
} from 'lucide-react';
import { PostItem, TagName } from '../types/platform';
import { formatNumber } from '../utils/engine';

interface PostFeedCardProps {
  post: PostItem;
  isBookmarked: boolean;
  onToggleBookmark: (postId: number) => void;
  onSelectPost: (post: PostItem) => void;
  onSelectTag: (tag: TagName) => void;
  selectedTags: TagName[];
}

export const PostFeedCard: React.FC<PostFeedCardProps> = ({
  post,
  isBookmarked,
  onToggleBookmark,
  onSelectPost,
  onSelectTag,
  selectedTags,
}) => {
  const typeMeta =
    post.contentType === 'article'
      ? {
          label: 'Technical Article',
          icon: FileText,
          accent: 'text-indigo-600 dark:text-indigo-400',
        }
      : post.contentType === 'classified'
      ? {
          label: 'Role / Contract',
          icon: Briefcase,
          accent: 'text-amber-600 dark:text-amber-400',
        }
      : {
          label: 'Developer Tool',
          icon: Package,
          accent: 'text-emerald-600 dark:text-emerald-400',
        };

  const TypeIcon = typeMeta.icon;

  return (
    <article className="group bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 rounded-xl p-5 transition-colors flex flex-col justify-between gap-4">
      <div className="space-y-2.5">
        {/* Clean unboxed metadata kicker with typographic separators */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className={`font-semibold flex items-center gap-1 ${typeMeta.accent}`}>
              <TypeIcon className="w-3.5 h-3.5" />
              <span>{typeMeta.label}</span>
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-medium text-slate-700 dark:text-slate-300">
              {post.categoryLabel}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{post.publishedDate}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {post.readingTimeMinutes} min read
            </span>
          </div>

          <button
            type="button"
            onClick={() => onToggleBookmark(post.id)}
            aria-label={
              isBookmarked
                ? `Remove bookmark for "${post.title}"`
                : `Bookmark "${post.title}"`
            }
            className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
              isBookmarked
                ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 text-amber-600 dark:text-amber-400'
                : 'border-transparent text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Bookmark
              className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`}
            />
          </button>
        </div>

        {/* Primary Title */}
        <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 leading-snug">
          <button
            type="button"
            onClick={() => onSelectPost(post)}
            className="text-left hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-600 rounded"
          >
            {post.title}
          </button>
        </h3>

        {/* Excerpt */}
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-2">
          {post.excerpt}
        </p>

        {/* Classified / Product Specific Context Row */}
        {(post.projectBudget || post.productVersion) && (
          <div className="pt-1 flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
            {post.projectBudget && (
              <span>
                <strong className="text-slate-900 dark:text-white">Budget / Compensation:</strong>{' '}
                {post.projectBudget}
              </span>
            )}
            {post.collaborationType && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  <strong className="text-slate-900 dark:text-white">Engagement:</strong>{' '}
                  {post.collaborationType}
                </span>
              </>
            )}
            {post.productVersion && (
              <span>
                <strong className="text-slate-900 dark:text-white">Latest Release:</strong>{' '}
                <code className="font-mono text-indigo-600 dark:text-indigo-400">
                  {post.productVersion}
                </code>
              </span>
            )}
          </div>
        )}
      </div>

      {/* Footer: Author, Interactive Filter Tags & Metrics */}
      <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Author Info */}
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200/80 dark:border-indigo-800/80 flex items-center justify-center text-xs font-bold text-indigo-700 dark:text-indigo-300 shrink-0 shadow-2xs">
            <User className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          </div>
          <div className="text-xs">
            <div className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1">
              <span>{post.author.name}</span>
              {post.author.verified && (
                <CheckCircle2
                  aria-label="Verified author"
                  className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400"
                />
              )}
            </div>
            <div className="text-slate-500 dark:text-slate-400">
              {post.author.role} at {post.author.company}
            </div>
          </div>
        </div>

        {/* Interactive Filter Tag Buttons & Tabular Metrics */}
        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3">
          {/* Interactive Tag Controls */}
          <div className="flex flex-wrap items-center gap-1">
            {post.tags.map((tag) => {
              const isSelected = selectedTags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => onSelectTag(tag)}
                  title={`Filter by #${tag}`}
                  className={`px-2 py-0.5 rounded text-[11px] font-mono transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-amber-500/20 text-amber-800 dark:text-amber-300 font-semibold'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400'
                  }`}
                >
                  #{tag}
                </button>
              );
            })}
          </div>

          {/* Metrics & Open Reader Action */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            <span className="flex items-center gap-1" title="Views">
              <Eye className="w-3.5 h-3.5" />
              <span>{formatNumber(post.views)} views</span>
            </span>
            <span className="flex items-center gap-1" title="Upvotes">
              <ThumbsUp className="w-3.5 h-3.5" />
              <span>{formatNumber(post.upvotes)}</span>
            </span>
            <span className="flex items-center gap-1" title="Comments">
              <MessageSquare className="w-3.5 h-3.5" />
              <span>{formatNumber(post.commentsCount)}</span>
            </span>

            <button
              type="button"
              onClick={() => onSelectPost(post)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline whitespace-nowrap cursor-pointer"
            >
              <span>Read More</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};
