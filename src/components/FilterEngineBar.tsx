import React, { useState } from 'react';
import {
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Filter,
  FolderTree,
  Hash,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Terminal,
  X,
} from 'lucide-react';
import { AVAILABLE_TAGS, CATEGORY_TREE } from '../data/mockPosts';
import {
  CategorySlug,
  ContentType,
  DateRangeFilter,
  FilterState,
  SortOption,
  TagName,
} from '../types/platform';
import { formatNumber } from '../utils/engine';

interface FilterEngineBarProps {
  rawSearchInput: string;
  onRawSearchChange: (val: string) => void;
  isDebouncing: boolean;
  debounceTriggerCount: number;
  savedApiCallsCount: number;
  filters: FilterState;
  onUpdateContentType: (type: ContentType) => void;
  onUpdateCategory: (category: CategorySlug) => void;
  onToggleTag: (tag: TagName) => void;
  onUpdateDateRange: (range: DateRangeFilter) => void;
  onUpdateSort: (sort: SortOption) => void;
  onResetAllFilters: () => void;
  liveQueryString: string;
  totalMatchingCount: number;
}

export const FilterEngineBar: React.FC<FilterEngineBarProps> = ({
  rawSearchInput,
  onRawSearchChange,
  isDebouncing,
  debounceTriggerCount,
  savedApiCallsCount,
  filters,
  onUpdateContentType,
  onUpdateCategory,
  onToggleTag,
  onUpdateDateRange,
  onUpdateSort,
  onResetAllFilters,
  liveQueryString,
  totalMatchingCount,
}) => {
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);

  const contentTypes: { id: ContentType; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'article', label: 'Articles' },
    { id: 'classified', label: 'Roles & Contracts' },
    { id: 'product', label: 'Tools' },
  ];

  const dateRanges: { id: DateRangeFilter; label: string }[] = [
    { id: 'all', label: 'All Time' },
    { id: '24h', label: 'Last 24h' },
    { id: 'week', label: 'Past 7 Days' },
    { id: 'month', label: 'Past 30 Days' },
  ];

  const sortOptions: { id: SortOption; label: string }[] = [
    { id: 'popular', label: 'Most Viewed' },
    { id: 'newest', label: 'Newest' },
    { id: 'engaged', label: 'Most Discussed' },
  ];

  const hasActiveFilters =
    filters.contentType !== 'all' ||
    filters.category !== 'all' ||
    filters.tags.length > 0 ||
    filters.dateRange !== 'all' ||
    filters.searchQuery.trim().length > 0 ||
    Boolean(filters.onlyBookmarked);

  const handleCopyQuery = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(liveQueryString).catch(() => {});
    }
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 1800);
  };

  return (
    <section
      aria-label="Multi-faceted search and filter engine"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-4 shadow-2xs"
    >
      {/* Row 1: Debounced Live Search Input + Sorting Selector */}
      <div className="flex flex-col lg:flex-row gap-3">
        {/* Search Input with Live Debounce: 300ms Indicator */}
        <div className="relative flex-1">
          <label htmlFor="live-faceted-search" className="sr-only">
            Search articles, roles, tools, authors, or tags
          </label>
          <div className="relative flex items-center">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
            <input
              id="live-faceted-search"
              type="text"
              value={rawSearchInput}
              onChange={(e) => onRawSearchChange(e.target.value)}
              placeholder="Live search articles, roles, and tools..."
              className="w-full pl-10 pr-24 sm:pr-44 py-2.5 text-xs sm:text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500 dark:focus:border-indigo-400 transition-colors"
            />
            {rawSearchInput && (
              <button
                type="button"
                onClick={() => onRawSearchChange('')}
                aria-label="Clear search query"
                className="absolute right-20 sm:right-36 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}

            {/* Debounce: 300ms Visual Badge */}
            <div
              className={`absolute right-2 px-1.5 sm:px-2 py-0.5 sm:py-1 rounded text-[10px] sm:text-[11px] font-mono tabular-nums border transition-colors ${
                isDebouncing
                  ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/30'
                  : 'bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300/70 dark:border-slate-700'
              }`}
              title={`API calls executed after debounce: ${debounceTriggerCount} | Keystroke calls saved: ${savedApiCallsCount}`}
            >
              <span className="hidden sm:inline">
                {isDebouncing ? 'Debouncing (300ms)...' : 'Debounce: 300ms'}
              </span>
              <span className="sm:hidden">
                {isDebouncing ? '300ms...' : '300ms'}
              </span>
            </div>
          </div>
        </div>

        {/* Sort Selector */}
        <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-950 p-1 rounded-lg border border-slate-200/80 dark:border-slate-800 shrink-0 overflow-x-auto no-scrollbar max-w-full">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 px-2 flex items-center gap-1 whitespace-nowrap shrink-0">
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Sort:</span>
          </span>
          {sortOptions.map((option) => {
            const active = filters.sortBy === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => onUpdateSort(option.id)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 font-semibold shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Mobile Collapsible Filter Toggle Button (< lg) */}
      <div className="lg:hidden pt-1 border-t border-slate-100 dark:border-slate-800/80">
        <button
          type="button"
          onClick={() => setIsMobileFiltersOpen((prev) => !prev)}
          className="w-full flex items-center justify-between px-3 py-2 text-xs font-semibold rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-750 transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-indigo-500" />
            <span>Advanced Filters (Type, Categories, Tags &amp; Date)</span>
          </span>
          {isMobileFiltersOpen ? (
            <ChevronUp className="w-4 h-4 text-slate-400" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-400" />
          )}
        </button>
      </div>

      {/* Row 2: Content Type & Date Range Segmented Controls */}
      <div
        className={`${
          isMobileFiltersOpen ? 'flex' : 'hidden lg:flex'
        } flex-col xl:flex-row xl:items-center justify-between gap-3 pt-1 border-t border-slate-100 dark:border-slate-800/80`}
      >
        {/* Content Type Filter */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 mr-1 flex items-center gap-1 whitespace-nowrap">
            <Filter className="w-3.5 h-3.5 text-indigo-500" />
            <span>Type:</span>
          </span>
          {contentTypes.map((ct) => {
            const active = filters.contentType === ct.id;
            return (
              <button
                key={ct.id}
                type="button"
                onClick={() => onUpdateContentType(ct.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-indigo-600 text-white font-semibold'
                    : 'bg-slate-100 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                {ct.label}
              </button>
            );
          })}
        </div>

        {/* Date Range Filter */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 mr-1 flex items-center gap-1 whitespace-nowrap">
            <Calendar className="w-3.5 h-3.5 text-indigo-500" />
            <span>Timeframe:</span>
          </span>
          {dateRanges.map((dr) => {
            const active = filters.dateRange === dr.id;
            return (
              <button
                key={dr.id}
                type="button"
                onClick={() => onUpdateDateRange(dr.id)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white dark:bg-indigo-500/20 dark:text-indigo-300 dark:border dark:border-indigo-500/40 font-semibold'
                    : 'bg-slate-100 dark:bg-slate-800/70 text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                {dr.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Row 3: Categories & Multi-Select Interactive Tag Buttons */}
      <div
        className={`${
          isMobileFiltersOpen ? 'grid' : 'hidden lg:grid'
        } grid-cols-1 lg:grid-cols-12 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800/80`}
      >
        {/* Category Selector */}
        <div className="lg:col-span-6 flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 mr-1 flex items-center gap-1 whitespace-nowrap">
            <FolderTree className="w-3.5 h-3.5 text-indigo-500" />
            <span>Domain:</span>
          </span>
          <button
            type="button"
            onClick={() => onUpdateCategory('all')}
            className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              filters.category === 'all'
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 font-semibold'
                : 'bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            All Domains
          </button>
          {CATEGORY_TREE.map((cat) => {
            const active = filters.category === cat.slug;
            return (
              <button
                key={cat.slug}
                type="button"
                onClick={() =>
                  onUpdateCategory(active ? 'all' : cat.slug)
                }
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-indigo-600 text-white font-semibold'
                    : 'bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                {cat.name}
              </button>
            );
          })}
        </div>

        {/* Multi-select Interactive Tags */}
        <div className="lg:col-span-6 flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 mr-1 flex items-center gap-1 whitespace-nowrap">
            <Hash className="w-3.5 h-3.5 text-amber-500" />
            <span>Multi-Select Tags:</span>
          </span>
          {AVAILABLE_TAGS.map((tagObj) => {
            const isSelected = filters.tags.includes(tagObj.id);
            return (
              <button
                key={tagObj.id}
                type="button"
                onClick={() => onToggleTag(tagObj.id)}
                aria-pressed={isSelected}
                className={`px-2.5 py-1 rounded-md text-xs font-mono transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                  isSelected
                    ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/50 font-semibold'
                    : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                {tagObj.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Row 4: Live Query String Bar + Active Filter Chips */}
      <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex flex-col gap-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-900 dark:bg-slate-950 text-slate-200 px-3.5 py-2 rounded-lg border border-slate-800">
          <div className="flex items-center gap-2 overflow-x-auto min-w-0 max-w-full no-scrollbar">
            <Terminal className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="text-[11px] text-slate-400 whitespace-nowrap shrink-0">
              Live API Query:
            </span>
            <code
              data-testid="live-query-string"
              className="text-xs font-mono text-emerald-300 whitespace-nowrap"
            >
              {liveQueryString}
            </code>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0 self-end sm:self-center">
            <span className="text-[11px] text-slate-400 tabular-nums whitespace-nowrap">
              {formatNumber(totalMatchingCount)} {totalMatchingCount === 1 ? 'match' : 'matches'}
            </span>
            <button
              type="button"
              onClick={handleCopyQuery}
              className="flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200 transition-colors whitespace-nowrap cursor-pointer"
            >
              {copiedUrl ? (
                <>
                  <Check className="w-3 h-3 text-emerald-400" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  <span>Copy Endpoint</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Active Filter Removable Chips */}
        {hasActiveFilters && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
                <span>Active Filters:</span>
              </span>

              {filters.contentType !== 'all' && (
                <button
                  type="button"
                  onClick={() => onUpdateContentType('all')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/70 hover:bg-indigo-100 cursor-pointer"
                >
                  <span>
                    Type:{' '}
                    {
                      contentTypes.find((c) => c.id === filters.contentType)
                        ?.label
                    }
                  </span>
                  <X className="w-3 h-3" />
                </button>
              )}

              {filters.category !== 'all' && (
                <button
                  type="button"
                  onClick={() => onUpdateCategory('all')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/70 hover:bg-indigo-100 cursor-pointer"
                >
                  <span>
                    Domain:{' '}
                    {
                      CATEGORY_TREE.find((c) => c.slug === filters.category)
                        ?.name
                    }
                  </span>
                  <X className="w-3 h-3" />
                </button>
              )}

              {filters.tags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => onToggleTag(tag)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/70 hover:bg-amber-100 cursor-pointer font-mono"
                >
                  <span>#{tag}</span>
                  <X className="w-3 h-3" />
                </button>
              ))}

              {filters.dateRange !== 'all' && (
                <button
                  type="button"
                  onClick={() => onUpdateDateRange('all')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 cursor-pointer"
                >
                  <span>
                    Range:{' '}
                    {dateRanges.find((d) => d.id === filters.dateRange)?.label}
                  </span>
                  <X className="w-3 h-3" />
                </button>
              )}

              {filters.searchQuery.trim() && (
                <button
                  type="button"
                  onClick={() => onRawSearchChange('')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 cursor-pointer"
                >
                  <span>Query: &ldquo;{filters.searchQuery}&rdquo;</span>
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={onResetAllFilters}
              className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Clear all filters</span>
            </button>
          </div>
        )}
      </div>
    </section>
  );
};
