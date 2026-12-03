import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Database,
  PlusCircle,
  Sparkles,
  X,
} from 'lucide-react';
import { AVAILABLE_TAGS, CATEGORY_TREE } from '../data/mockPosts';
import {
  CategorySlug,
  ContentType,
  CurrentUser,
  PostItem,
  TagName,
} from '../types/platform';

interface BackendCategoryOption {
  id: number;
  name: string;
  slug: string;
}

interface CreatePostModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPublishPost: (
    newPost: Omit<PostItem, 'id'> & { backendCategoryId?: number }
  ) => Promise<void> | void;
  currentUser?: CurrentUser;
  backendCategories?: BackendCategoryOption[];
}

export const CreatePostModal: React.FC<CreatePostModalProps> = ({
  isOpen,
  onClose,
  onPublishPost,
  currentUser,
  backendCategories = [],
}) => {
  const [title, setTitle] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [bodyText, setBodyText] = useState('');
  const [contentType, setContentType] = useState<Exclude<ContentType, 'all'>>('article');
  const [category, setCategory] = useState<Exclude<CategorySlug, 'all'>>('web-laravel');
  const [backendCategoryId, setBackendCategoryId] = useState<number | ''>('');
  const [selectedTags, setSelectedTags] = useState<TagName[]>(['Laravel', 'Redis']);
  const [authorName, setAuthorName] = useState(currentUser?.name || '');
  const [authorRole, setAuthorRole] = useState(
    currentUser?.role === 'admin' ? 'Principal Systems Architect' : 'Software Engineer'
  );
  const [projectBudget, setProjectBudget] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (backendCategories.length > 0 && backendCategoryId === '') {
      setBackendCategoryId(backendCategories[0].id);
    }
  }, [backendCategories, backendCategoryId]);

  useEffect(() => {
    if (currentUser && isOpen) {
      setAuthorName(currentUser.name);
      setAuthorRole(
        currentUser.role === 'admin' ? 'Principal Systems Architect' : 'Software Engineer'
      );
    }
  }, [currentUser, isOpen]);

  if (!isOpen) {
    return null;
  }

  const toggleTag = (tag: TagName) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !excerpt.trim()) {
      setErrorMessage('Please enter both a title and an executive summary.');
      return;
    }
    if (selectedTags.length === 0) {
      setErrorMessage('Please select at least one topic tag.');
      return;
    }

    const catNode = CATEGORY_TREE.find((c) => c.slug === category);
    const initials = authorName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0] ?? '')
      .join('')
      .toUpperCase();

    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      await onPublishPost({
        title: title.trim(),
        slug: `post-${Date.now()}`,
        excerpt: excerpt.trim(),
        content: bodyText.trim()
          ? bodyText.trim().split('\n\n')
          : [
              excerpt.trim(),
              'This entry was published through the submission pipeline. Upon persistence, PostObserver immediately invalidated cached feed and trending keys in Redis.',
            ],
        contentType,
        category,
        categoryLabel: catNode ? catNode.name : 'Laravel & Backend',
        backendCategoryId:
          typeof backendCategoryId === 'number' ? backendCategoryId : undefined,
        tags: selectedTags,
        author: {
          id: currentUser?.id || 1,
          name: authorName.trim() || currentUser?.name || 'ScaleStack Author',
          role: authorRole.trim() || 'Principal Systems Architect',
          company: 'ScaleStack Community',
          avatarInitials: initials || 'SS',
          verified: true,
        },
        publishedAtHoursAgo: 0,
        publishedDate: 'Just now',
        readingTimeMinutes: Math.max(3, Math.ceil((bodyText.length || 450) / 180)),
        views: 1,
        commentsCount: 0,
        upvotes: 1,
        projectBudget:
          contentType === 'classified'
            ? projectBudget.trim() || 'Competitive'
            : undefined,
        collaborationType:
          contentType === 'classified' ? 'Full-Time / Contract' : undefined,
        productVersion:
          contentType === 'product' ? 'v1.0.0 Release' : undefined,
      });

      setTitle('');
      setExcerpt('');
      setBodyText('');
      setProjectBudget('');
      setErrorMessage(null);
      onClose();
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Failed to save entry on the server.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-post-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/75 backdrop-blur-xs"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-2xl w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header - Fixed & Always Visible at top */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 shrink-0 bg-white dark:bg-slate-900">
          <div>
            <h2
              id="create-post-modal-title"
              className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2"
            >
              <PlusCircle className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <span>Publish Article, Role, or Tool (Auto Cache Invalidation)</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Submitting automatically triggers <code className="font-mono text-indigo-600 dark:text-indigo-400 text-[11px]">Cache::tags([&apos;posts&apos;])-&gt;flush()</code> via model observer.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close publish entry dialog"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-4">
            {errorMessage && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Type & Category */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              <div>
                <label
                  htmlFor="post-type-select"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  Entry Type
                </label>
                <select
                  id="post-type-select"
                  value={contentType}
                  onChange={(e) =>
                    setContentType(e.target.value as Exclude<ContentType, 'all'>)
                  }
                  className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
                >
                  <option value="article">Technical Engineering Article</option>
                  <option value="classified">Role / Contract Listing</option>
                  <option value="product">Developer Tool / Package</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="post-category-select"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  Technical Domain
                </label>
                {backendCategories.length > 0 ? (
                  <select
                    id="post-category-select"
                    value={backendCategoryId}
                    onChange={(e) => setBackendCategoryId(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
                  >
                    {backendCategories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <select
                    id="post-category-select"
                    value={category}
                    onChange={(e) =>
                      setCategory(e.target.value as Exclude<CategorySlug, 'all'>)
                    }
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
                  >
                    {CATEGORY_TREE.map((cat) => (
                      <option key={cat.slug} value={cat.slug}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            {/* Title */}
            <div>
              <label
                htmlFor="post-title-input"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                Headline / Title *
              </label>
              <input
                id="post-title-input"
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (errorMessage) setErrorMessage(null);
                }}
                placeholder="e.g., Optimizing Laravel Horizon Queues on Redis Cluster at 20k RPS"
                className="w-full px-3.5 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
              />
            </div>

            {/* Excerpt */}
            <div>
              <label
                htmlFor="post-excerpt-input"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                Executive Summary (Directory Card Preview) *
              </label>
              <textarea
                id="post-excerpt-input"
                rows={2}
                value={excerpt}
                onChange={(e) => {
                  setExcerpt(e.target.value);
                  if (errorMessage) setErrorMessage(null);
                }}
                placeholder="Brief summary covering the engineering problem, architecture, or role scope..."
                className="w-full px-3.5 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
              />
            </div>

            {/* Optional Classified Budget */}
            {contentType === 'classified' && (
              <div>
                <label
                  htmlFor="post-budget-input"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  Budget or Salary Range (USD)
                </label>
                <input
                  id="post-budget-input"
                  type="text"
                  value={projectBudget}
                  onChange={(e) => setProjectBudget(e.target.value)}
                  placeholder="e.g., 145000 (annual USD or sprint budget)"
                  className="w-full px-3.5 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
                />
              </div>
            )}

            {/* Full Content */}
            <div>
              <label
                htmlFor="post-body-input"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                Full Body &amp; Technical Specifications
              </label>
              <textarea
                id="post-body-input"
                rows={3}
                value={bodyText}
                onChange={(e) => setBodyText(e.target.value)}
                placeholder="Write the full deep-dive, benchmarks, or project requirements..."
                className="w-full px-3.5 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
              />
            </div>

            {/* Tags */}
            <div>
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Topic Tags (select at least one) *
              </span>
              <div className="flex flex-wrap gap-1.5">
                {AVAILABLE_TAGS.map((tag) => {
                  const active = selectedTags.includes(tag.id);
                  return (
                    <button
                      key={tag.id}
                      type="button"
                      onClick={() => toggleTag(tag.id)}
                      className={`px-2.5 py-1 rounded-md text-xs font-mono border transition-colors cursor-pointer ${
                        active
                          ? 'bg-indigo-600 text-white border-indigo-600 font-semibold shadow-2xs'
                          : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:border-slate-300'
                      }`}
                    >
                      {tag.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Author Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              <div>
                <label
                  htmlFor="author-name-input"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  Author / Publisher Name
                </label>
                <input
                  id="author-name-input"
                  type="text"
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label
                  htmlFor="author-role-input"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  Engineering Title
                </label>
                <input
                  id="author-role-input"
                  type="text"
                  value={authorRole}
                  onChange={(e) => setAuthorRole(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            {/* Cache Invalidation Preview Note */}
            <div className="p-3 rounded-lg bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200/70 dark:border-indigo-800/60 flex items-center gap-2.5 text-xs text-indigo-900 dark:text-indigo-200">
              <Database className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <span>
                Publishing triggers <code>PostObserver@created</code> to evict the <strong>posts</strong> registry keys in Redis and place your entry at the top of the feed.
              </span>
            </div>
          </div>

          {/* Footer - Fixed & Always Visible at bottom */}
          <div className="p-3.5 sm:p-4 border-t border-slate-200 dark:border-slate-800 shrink-0 bg-slate-50/90 dark:bg-slate-950/80 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex items-center gap-1.5 px-5 py-2 rounded-lg text-xs sm:text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 shadow-xs cursor-pointer transition-colors"
            >
              <Sparkles className="w-4 h-4" />
              <span>
                {isSubmitting
                  ? 'Submitting to server...'
                  : 'Publish & Invalidate Cache'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
